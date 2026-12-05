// Native port of veterinary-clinic-web/src/components/calls/CallProvider.tsx. Same
// invariants: one call at a time, the server only rings and relays, and the caller
// creates the offer AFTER `call:accepted` so only the device that picked up does the
// WebRTC handshake. Adds what a phone needs: ringtone/ringback and speaker routing
// through react-native-incall-manager, and camera switching.
import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import InCallManager from 'react-native-incall-manager';
import {
  mediaDevices,
  MediaStream,
  RTCIceCandidate,
  RTCPeerConnection,
  RTCSessionDescription,
} from 'react-native-webrtc';
import type { Socket } from 'socket.io-client';

import { CallMedia, CallStatus, messagingApi, RtcIceServer } from '@/api/messaging.api';
import { emitWithAck } from '@/api/messaging-socket';
import { dismissCallNotifications } from '@/push/register-push';
import { IncomingCall } from '../../modules/incoming-call';
import { CallContext, CallContextValue } from './call-context';
import { CallOverlay } from './CallOverlay';
import {
  CallPeer,
  CallState,
  CandidateInit,
  endedTextFor,
  IDLE_CALL,
  SessionInit,
  SignalPayload,
} from './call-types';

const ENDED_SCREEN_MS = 2500;

function isPeerOpen(pc: RTCPeerConnection): boolean {
  return pc.signalingState !== 'closed';
}

const DEFAULT_STUN_SERVERS: RtcIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  { urls: ['stun:stun.cloudflare.com:3478'] },
];

interface IncomingEvent {
  callId: string;
  conversationId: string;
  media: CallMedia;
  caller: { userId: string; fullName: string; avatarUrl: string | null };
}

async function acquireMedia(media: CallMedia): Promise<MediaStream | null> {
  try {
    const stream = await mediaDevices.getUserMedia({
      audio: true,
      video: media === 'VIDEO' ? { facingMode: 'user' } : false,
    });
    stream.getAudioTracks().forEach((track) => {
      track.enabled = true;
    });
    return stream;
  } catch {
    // No camera (or denied): try the microphone only - a video call still shows the other side.
    if (media === 'VIDEO') {
      try {
        const stream = await mediaDevices.getUserMedia({ audio: true, video: false });
        stream.getAudioTracks().forEach((track) => {
          track.enabled = true;
        });
        return stream;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export function CallProvider({ socket, children }: { socket: Socket | null; children: ReactNode }) {
  const [state, setStateValue] = useState<CallState>(IDLE_CALL);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);

  // Async handlers read the ref; every write goes through setState so it never lags.
  const stateRef = useRef(state);
  const setState = useCallback((next: CallState) => {
    stateRef.current = next;
    setStateValue(next);
  }, []);
  const patch = useCallback((next: Partial<CallState>) => setState({ ...stateRef.current, ...next }), [setState]);
  const phaseNow = useCallback(() => stateRef.current.phase, []);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localRef = useRef<MediaStream | null>(null);
  const pendingCandidates = useRef<CandidateInit[]>([]);
  const signalQueueRef = useRef<Promise<void>>(Promise.resolve());
  const iceServersRef = useRef<RtcIceServer[] | null>(null);
  const endedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopAudio = useCallback(() => {
    void dismissCallNotifications().catch(() => undefined);
    IncomingCall?.dismiss(null);
    InCallManager.stopRingtone();
    InCallManager.stopRingback();
    InCallManager.stop();
  }, []);

  const releaseMedia = useCallback(() => {
    pcRef.current?.close();
    pcRef.current = null;
    localRef.current?.getTracks().forEach((track) => track.stop());
    localRef.current?.release();
    localRef.current = null;
    pendingCandidates.current = [];
    signalQueueRef.current = Promise.resolve();
    setLocalStream(null);
    setRemoteStream(null);
    stopAudio();
  }, [stopAudio]);

  const showEnded = useCallback(
    (text: string) => {
      releaseMedia();
      patch({ phase: 'ended', endedText: text });
      if (endedTimer.current) clearTimeout(endedTimer.current);
      endedTimer.current = setTimeout(() => setState(IDLE_CALL), ENDED_SCREEN_MS);
    },
    [patch, releaseMedia, setState],
  );

  const iceServers = useCallback(async (): Promise<RtcIceServer[]> => {
    if (iceServersRef.current && iceServersRef.current.length > 0) {
      return iceServersRef.current;
    }
    try {
      const fetched = (await messagingApi.rtcConfig()).iceServers;
      if (Array.isArray(fetched) && fetched.length > 0) {
        iceServersRef.current = fetched;
        return fetched;
      }
    } catch {
      // Do not permanently cache an empty list when offline/failing so the next call retries.
    }
    return DEFAULT_STUN_SERVERS;
  }, []);

  const sendSignal = useCallback((callId: string, data: SignalPayload) => {
    void emitWithAck('call:signal', { callId, data });
  }, []);

  const startInCallAudio = useCallback((media: CallMedia) => {
    InCallManager.start({ media: media === 'VIDEO' ? 'video' : 'audio' });
    // Video calls start on loudspeaker; audio calls keep automatic routing (Bluetooth/headset/earpiece).
    if (media === 'VIDEO') {
      InCallManager.setForceSpeakerphoneOn(true);
    }
  }, []);

  const createPeer = useCallback(
    async (callId: string, media: CallMedia, isOfferer: boolean): Promise<RTCPeerConnection> => {
      const servers = await iceServers();
      if (pcRef.current) {
        pcRef.current.close();
        pcRef.current = null;
      }
      const pc = new RTCPeerConnection({ iceServers: servers });
      pcRef.current = pc;

      const local = localRef.current;
      if (local) local.getTracks().forEach((track) => pc.addTrack(track, local));
      // Only the offerer adds recvonly transceivers for missing local devices.
      if (isOfferer) {
        if (!local?.getAudioTracks().length) pc.addTransceiver('audio', { direction: 'recvonly' });
        if (media === 'VIDEO' && !local?.getVideoTracks().length) pc.addTransceiver('video', { direction: 'recvonly' });
      }

      const remote = new MediaStream();
      pc.addEventListener('track', (event) => {
        if (pcRef.current !== pc) return;
        const tracks = event.streams[0]?.getTracks().length
          ? [...event.streams[0].getTracks(), event.track]
          : [event.track];
        tracks.forEach((track) => {
          if (track && !remote.getTracks().some((t) => t.id === track.id)) remote.addTrack(track);
        });
        setRemoteStream(new MediaStream(remote.getTracks()));
      });
      pc.addEventListener('icecandidate', (event) => {
        if (pcRef.current !== pc) return;
        if (event.candidate && event.candidate.candidate) {
          sendSignal(callId, { candidate: event.candidate.toJSON() });
        }
      });

      const markConnected = () => {
        if (pcRef.current !== pc || stateRef.current.callId !== callId) return;
        if (stateRef.current.phase !== 'active') {
          InCallManager.stopRingback();
          patch({ phase: 'active', connectedAt: Date.now() });
        }
      };
      const markFailed = () => {
        if (pcRef.current !== pc || stateRef.current.callId !== callId) return;
        void emitWithAck('call:end', { callId, reason: 'MEDIA_ERROR' });
      };

      pc.addEventListener('connectionstatechange', () => {
        if (pc.connectionState === 'connected') markConnected();
        else if (pc.connectionState === 'failed') markFailed();
      });
      pc.addEventListener('iceconnectionstatechange', () => {
        if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
          markConnected();
        } else if (pc.iceConnectionState === 'failed') {
          markFailed();
        }
      });
      return pc;
    },
    [iceServers, patch, sendSignal],
  );

  const flushCandidates = useCallback(async (pc: RTCPeerConnection) => {
    const queued = pendingCandidates.current;
    pendingCandidates.current = [];
    for (const candidate of queued) {
      if (pc.signalingState === 'closed') break;
      await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => undefined);
    }
  }, []);

  // --- Server events -----------------------------------------------------------
  useEffect(() => {
    if (!socket) return undefined;

    const onIncoming = (event: IncomingEvent) => {
      if (stateRef.current.phase !== 'idle' && stateRef.current.phase !== 'ended') return;
      if (endedTimer.current) clearTimeout(endedTimer.current);
      void iceServers();
      setState({
        ...IDLE_CALL,
        phase: 'incoming',
        role: 'callee',
        callId: event.callId,
        conversationId: event.conversationId,
        media: event.media,
        peer: { fullName: event.caller.fullName, avatarUrl: event.caller.avatarUrl },
      });
      InCallManager.startRingtone('_DEFAULT_', [0, 800, 800], 'playback', 30);
    };

    const onAccepted = async (event: { callId: string; calleeSocketId: string }) => {
      const current = stateRef.current;
      if (current.callId !== event.callId) return;
      if (current.role === 'callee') {
        // Another device of this account picked up: stop ringing here.
        if (event.calleeSocketId !== socket.id) {
          releaseMedia();
          setState(IDLE_CALL);
        }
        return;
      }
      InCallManager.stopRingback();
      patch({ phase: 'connecting' });
      try {
        const pc = await createPeer(event.callId, current.media, true);
        if (
          stateRef.current.callId !== event.callId ||
          pcRef.current !== pc ||
          pc.signalingState === 'closed'
        ) {
          return;
        }
        const offer = (await pc.createOffer({})) as SessionInit;
        await pc.setLocalDescription(new RTCSessionDescription(offer));
        sendSignal(event.callId, { description: offer });
      } catch {
        if (stateRef.current.callId === event.callId) {
          void emitWithAck('call:end', { callId: event.callId, reason: 'MEDIA_ERROR' });
        }
      }
    };

    const onSignal = (event: { callId: string; data: SignalPayload }) => {
      signalQueueRef.current = signalQueueRef.current.then(async () => {
        const pc = pcRef.current;
        if (!pc || !isPeerOpen(pc) || stateRef.current.callId !== event.callId) {
          return;
        }
        try {
          if ('description' in event.data) {
            await pc.setRemoteDescription(new RTCSessionDescription(event.data.description));
            await flushCandidates(pc);
            if (
              event.data.description.type === 'offer' &&
              pcRef.current === pc &&
              isPeerOpen(pc)
            ) {
              const answer = (await pc.createAnswer()) as SessionInit;
              await pc.setLocalDescription(new RTCSessionDescription(answer));
              sendSignal(event.callId, { description: answer });
            }
          } else if ('candidate' in event.data) {
            const candidate = event.data.candidate;
            if (!candidate || !candidate.candidate) return;
            if (pc.remoteDescription) {
              // Ignore single incompatible candidates (e.g. desktop mDNS .local) instead of dropping the call.
              await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => undefined);
            } else {
              pendingCandidates.current.push(candidate);
            }
          }
        } catch {
          if (pcRef.current === pc && stateRef.current.callId === event.callId) {
            void emitWithAck('call:end', { callId: event.callId, reason: 'MEDIA_ERROR' });
          }
        }
      });
    };

    const onEnded = (event: { callId: string; status: CallStatus; reason?: string }) => {
      const current = stateRef.current;
      if (current.callId !== event.callId) return;
      if (current.phase === 'incoming') {
        // Missed/cancelled while ringing: no end screen (the CALL message shows it in the thread).
        releaseMedia();
        setState(IDLE_CALL);
        return;
      }
      showEnded(endedTextFor(event.status, event.reason, current.peer.fullName));
    };

    socket.on('call:incoming', onIncoming);
    socket.on('call:accepted', onAccepted);
    socket.on('call:signal', onSignal);
    socket.on('call:ended', onEnded);
    return () => {
      socket.off('call:incoming', onIncoming);
      socket.off('call:accepted', onAccepted);
      socket.off('call:signal', onSignal);
      socket.off('call:ended', onEnded);
    };
  }, [socket, createPeer, flushCandidates, iceServers, patch, releaseMedia, sendSignal, setState, showEnded]);

  useEffect(() => () => releaseMedia(), [releaseMedia]);

  // --- User actions ------------------------------------------------------------
  const startCall = useCallback(
    async (conversationId: string, media: CallMedia, peer: CallPeer) => {
      if (stateRef.current.phase !== 'idle' && stateRef.current.phase !== 'ended') return;
      if (endedTimer.current) clearTimeout(endedTimer.current);
      void iceServers();
      setState({ ...IDLE_CALL, phase: 'outgoing', role: 'caller', conversationId, media, peer, speakerOn: media === 'VIDEO' });

      const local = await acquireMedia(media);
      if (phaseNow() !== 'outgoing') {
        local?.getTracks().forEach((track) => track.stop());
        return;
      }
      localRef.current = local;
      setLocalStream(local);
      patch({ localMediaMissing: !local, camOn: Boolean(local?.getVideoTracks().length) });
      startInCallAudio(media);
      InCallManager.startRingback('_DTMF_');

      const ack = await emitWithAck<{ ok: boolean; error?: string; callId?: string; status?: CallStatus; reason?: string }>(
        'call:invite',
        { conversationId, media },
      );
      if (!ack.ok || !ack.callId) {
        showEnded(ack.error ?? 'Không thực hiện được cuộc gọi.');
        return;
      }
      if (phaseNow() !== 'outgoing') {
        // Hung up while waiting for the server: cancel the call it just created.
        void emitWithAck('call:end', { callId: ack.callId });
        return;
      }
      patch({ callId: ack.callId });
      if (ack.status && ack.status !== 'RINGING') showEnded(endedTextFor(ack.status, ack.reason, peer.fullName));
    },
    [iceServers, patch, phaseNow, setState, showEnded, startInCallAudio],
  );

  const accept = useCallback(async () => {
    const current = stateRef.current;
    if (current.phase !== 'incoming' || !current.callId) return;
    InCallManager.stopRingtone();
    void dismissCallNotifications().catch(() => undefined);
    patch({ phase: 'connecting', speakerOn: current.media === 'VIDEO' });

    const local = await acquireMedia(current.media);
    if (phaseNow() !== 'connecting' || stateRef.current.callId !== current.callId) {
      // The caller hung up while Android asked for microphone/camera permission.
      local?.getTracks().forEach((track) => track.stop());
      return;
    }
    localRef.current = local;
    setLocalStream(local);
    patch({ localMediaMissing: !local, camOn: Boolean(local?.getVideoTracks().length) });
    startInCallAudio(current.media);

    // Build the connection before accepting so an early offer is not lost.
    await createPeer(current.callId, current.media, false);
    if (phaseNow() !== 'connecting' || stateRef.current.callId !== current.callId) {
      releaseMedia();
      return;
    }
    const ack = await emitWithAck('call:accept', { callId: current.callId });
    if (!ack.ok) showEnded(ack.error ?? 'Cuộc gọi đã kết thúc.');
  }, [createPeer, patch, phaseNow, releaseMedia, showEnded, startInCallAudio]);

  // Nghe máy từ thông báo: lời mời tới qua socket ngay sau khi app mở.
  const pendingAnswer = useRef<string | null>(null);
  const answerWhenRinging = useCallback(
    (callId: string) => {
      const current = stateRef.current;
      if (current.phase === 'incoming' && current.callId === callId) {
        void accept();
        return;
      }
      pendingAnswer.current = callId;
    },
    [accept],
  );
  useEffect(() => {
    if (state.phase === 'incoming' && state.callId && state.callId === pendingAnswer.current) {
      pendingAnswer.current = null;
      void accept();
    }
    // Hết cuộc gọi: app thôi hiện trên màn khoá (được bật khi mở từ thông báo cuộc gọi).
    if (state.phase === 'idle') IncomingCall?.setShowWhenLocked(false);
  }, [state.phase, state.callId, accept]);

  const reject = useCallback(() => {
    const current = stateRef.current;
    if (!current.callId) return;
    void emitWithAck('call:reject', { callId: current.callId });
    releaseMedia();
    setState(IDLE_CALL);
  }, [releaseMedia, setState]);

  const hangUp = useCallback(() => {
    const current = stateRef.current;
    if (current.callId) {
      void emitWithAck('call:end', { callId: current.callId });
      showEnded('Cuộc gọi đã kết thúc.');
    } else {
      showEnded('Cuộc gọi đã huỷ.');
    }
  }, [showEnded]);

  const toggleMic = useCallback(() => {
    const next = !stateRef.current.micOn;
    localRef.current?.getAudioTracks().forEach((track) => (track.enabled = next));
    patch({ micOn: next });
  }, [patch]);

  const toggleCam = useCallback(() => {
    const tracks = localRef.current?.getVideoTracks() ?? [];
    if (tracks.length === 0) return;
    const next = !stateRef.current.camOn;
    tracks.forEach((track) => (track.enabled = next));
    patch({ camOn: next });
  }, [patch]);

  const toggleSpeaker = useCallback(() => {
    const next = !stateRef.current.speakerOn;
    InCallManager.setForceSpeakerphoneOn(next);
    patch({ speakerOn: next });
  }, [patch]);

  const switchCamera = useCallback(() => {
    localRef.current?.getVideoTracks().forEach((track) => track._switchCamera());
  }, []);

  const value = useMemo<CallContextValue | null>(
    () =>
      socket
        ? {
            state,
            startCall,
            accept,
            reject,
            hangUp,
            toggleMic,
            toggleCam,
            toggleSpeaker,
            switchCamera,
            answerWhenRinging,
            localStream,
            remoteStream,
          }
        : null,
    [
      socket,
      state,
      startCall,
      accept,
      reject,
      hangUp,
      toggleMic,
      toggleCam,
      toggleSpeaker,
      switchCamera,
      answerWhenRinging,
      localStream,
      remoteStream,
    ],
  );

  return (
    <CallContext.Provider value={value}>
      {children}
      <CallOverlay />
    </CallContext.Provider>
  );
}
