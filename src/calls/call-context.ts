import { createContext, useContext } from 'react';
import type { MediaStream } from 'react-native-webrtc';
import type { CallMedia } from '@/api/messaging.api';
import type { CallPeer, CallState } from './call-types';

export interface CallContextValue {
  state: CallState;
  startCall: (conversationId: string, media: CallMedia, peer: CallPeer) => Promise<void>;
  accept: () => Promise<void>;
  reject: () => void;
  hangUp: () => void;
  toggleMic: () => void;
  toggleCam: () => void;
  toggleSpeaker: () => void;
  switchCamera: () => void;
  /** Nút "Nghe" trên thông báo: tự nhận cuộc gọi này khi lời mời tới (hoặc ngay nếu đang đổ chuông). */
  answerWhenRinging: (callId: string) => void;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
}

export const CallContext = createContext<CallContextValue | null>(null);

/** Null while signed out (no messaging socket). */
export function useCall(): CallContextValue | null {
  return useContext(CallContext);
}
