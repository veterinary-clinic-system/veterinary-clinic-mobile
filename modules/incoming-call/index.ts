// Local Expo module (Android): chuông cuộc gọi đến kiểu điện thoại - thông báo CallStyle
// với màn hình toàn màn hình trên màn khoá. iOS (CallKit) chưa làm: module trả null và app
// giữ cách cũ.
import { requireOptionalNativeModule } from 'expo';

export interface ShowCallOptions {
  callId: string;
  callerName: string;
  video: boolean;
  /** Deep link mở khi chạm thông báo / màn hình toàn màn hình. */
  openUrl: string;
  /** Deep link của nút "Nghe". */
  answerUrl: string;
  /** `POST` khi bấm "Từ chối" (không cần đăng nhập). */
  declineUrl: string;
  declineToken: string;
  timeoutMs: number;
}

interface IncomingCallNative {
  show(options: ShowCallOptions): void;
  dismiss(callId: string | null): void;
  canUseFullScreenIntent(): boolean;
  openFullScreenIntentSettings(): void;
  setShowWhenLocked(enabled: boolean): void;
}

/** Null trên iOS, web, và bản build cũ chưa có module. */
export const IncomingCall = requireOptionalNativeModule<IncomingCallNative>('IncomingCall');
