// Mirrors veterinary-clinic-web/src/components/calls/call-types.ts (+ speakerOn for phones).
import type { CallMedia, CallStatus } from '@/api/messaging.api';

export type CallPhase = 'idle' | 'outgoing' | 'incoming' | 'connecting' | 'active' | 'ended';

export interface CallPeer {
  fullName: string;
  avatarUrl: string | null;
}

export interface CallState {
  phase: CallPhase;
  callId: string | null;
  conversationId: string | null;
  media: CallMedia;
  role: 'caller' | 'callee';
  peer: CallPeer;
  /** When both sides actually connected (drives the timer). */
  connectedAt: number | null;
  micOn: boolean;
  camOn: boolean;
  speakerOn: boolean;
  /** No microphone/camera permission: the call still receives the other side. */
  localMediaMissing: boolean;
  endedText: string | null;
}

export const IDLE_CALL: CallState = {
  phase: 'idle',
  callId: null,
  conversationId: null,
  media: 'AUDIO',
  role: 'caller',
  peer: { fullName: '', avatarUrl: null },
  connectedAt: null,
  micOn: true,
  camOn: true,
  speakerOn: false,
  localMediaMissing: false,
  endedText: null,
};

export type SessionInit = { type: string; sdp: string };
export type CandidateInit = { candidate: string; sdpMid?: string | null; sdpMLineIndex?: number | null };
/** WebRTC signalling packet relayed by the server. */
export type SignalPayload = { description: SessionInit } | { candidate: CandidateInit };

export function endedTextFor(status: CallStatus | 'ERROR', reason: string | undefined, peerName: string): string {
  if (reason === 'OFFLINE') return `${peerName} hiện không trực tuyến. Hãy nhắn tin để họ thấy khi mở ứng dụng.`;
  if (reason === 'BUSY') return `${peerName} đang trong một cuộc gọi khác.`;
  if (reason === 'DISCONNECTED') return 'Mất kết nối, cuộc gọi đã kết thúc.';
  if (reason === 'MEDIA_ERROR') return 'Không thiết lập được đường truyền âm thanh/hình ảnh.';
  switch (status) {
    case 'MISSED':
      return 'Không có người nhấc máy.';
    case 'REJECTED':
      return 'Cuộc gọi bị từ chối.';
    case 'CANCELLED':
      return 'Cuộc gọi đã huỷ.';
    case 'ENDED':
      return 'Cuộc gọi đã kết thúc.';
    default:
      return 'Không thực hiện được cuộc gọi.';
  }
}
