// Chuông cuộc gọi khi app ở nền hoặc đã tắt (Android). Backend gửi push CHỈ DỮ LIỆU
// (`kind: 'call'`), Android không tự hiện gì mà đánh thức tác vụ này; tác vụ dựng thông báo
// kiểu cuộc gọi có màn hình toàn màn hình trên màn khoá (module native incoming-call).
// `kind: 'call-ended'` tắt chuông khi người gọi huỷ/hết giờ/đã nghe ở máy khác.
//
// File này phải được nạp ở entry (index.ts) trước expo-router: tác vụ nền chạy JS không
// dựng giao diện, nên các route/layout không bao giờ được nạp.
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { AppState, Platform } from 'react-native';

import { API_BASE_URL } from '@/config';
import { IncomingCall } from '../../modules/incoming-call';

export const INCOMING_CALL_TASK = 'vetcare-incoming-call';

type PushData = Record<string, unknown>;

/**
 * Tìm phần `data` của push trong payload của tác vụ. Hình dạng payload khác nhau theo phiên
 * bản/nền tảng (đôi khi `data` là chuỗi JSON trong `body`/`dataString`), nên dò theo khoá
 * `kind` thay vì giả định một đường dẫn cố định.
 */
export function findCallData(payload: unknown, depth = 0): PushData | null {
  if (depth > 5 || payload == null) return null;
  if (typeof payload === 'string') {
    if (!payload.includes('kind')) return null;
    try {
      return findCallData(JSON.parse(payload), depth + 1);
    } catch {
      return null;
    }
  }
  if (typeof payload !== 'object') return null;
  const record = payload as PushData;
  if (typeof record.kind === 'string') return record;
  for (const value of Object.values(record)) {
    const found = findCallData(value, depth + 1);
    if (found) return found;
  }
  return null;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

TaskManager.defineTask<unknown>(INCOMING_CALL_TASK, async ({ data, error }) => {
  if (error || !IncomingCall) return;
  const push = findCallData(data);
  if (!push) return;

  const callId = text(push.callId);
  if (!callId) return;

  if (push.kind === 'call-ended') {
    IncomingCall.dismiss(callId);
    return;
  }
  // App đang mở: giao diện cuộc gọi trong app đã đổ chuông qua socket.
  if (push.kind !== 'call' || AppState.currentState === 'active') return;

  const conversationId = text(push.conversationId);
  const thread = `vetcare://messages/${conversationId}`;
  IncomingCall.show({
    callId,
    callerName: text(push.callerName) || 'Phòng khám',
    video: push.media === 'VIDEO',
    openUrl: thread,
    answerUrl: `${thread}?answerCall=${encodeURIComponent(callId)}`,
    declineUrl: `${API_BASE_URL}/messaging/calls/${callId}/decline`,
    declineToken: text(push.declineToken),
    timeoutMs: (Number(push.ringSeconds) || 45) * 1000,
  });
});

if (Platform.OS === 'android' && IncomingCall) {
  void Notifications.registerTaskAsync(INCOMING_CALL_TASK).catch(() => undefined);
}
