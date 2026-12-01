// Copied from veterinary-clinic-web/src/api/messaging.api.ts - keep in sync by hand.
// RTCIceServer is a DOM type, so RtcIceServer is declared here instead.
import { apiClient } from './client';

export type MessageKind = 'TEXT' | 'IMAGE' | 'CALL';
export type CallMedia = 'AUDIO' | 'VIDEO';
export type CallStatus = 'RINGING' | 'ACCEPTED' | 'REJECTED' | 'MISSED' | 'CANCELLED' | 'ENDED';

export interface Counterpart {
  /** doctorId nếu đối phương là bác sĩ, userId nếu là chủ nuôi - dùng để mở cuộc trò chuyện. */
  id: string;
  userId: string;
  role: 'DOCTOR' | 'PET_OWNER';
  fullName: string;
  avatarUrl: string | null;
  phone: string | null;
}

export interface Conversation {
  id: string;
  counterpart: Counterpart;
  lastMessageAt: string | null;
  lastMessagePreview: string | null;
  unreadCount: number;
  counterpartLastReadAt: string | null;
  createdAt: string;
}

export interface MessagingContact {
  counterpart: Counterpart;
  petNames: string[];
  lastVisitAt: string | null;
  conversationId: string | null;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderUserId: string;
  kind: MessageKind;
  body: string | null;
  imageUrl: string | null;
  imageUrls?: string[] | null;
  createdAt: string;
  call: {
    id: string;
    media: CallMedia;
    status: CallStatus;
    callerUserId: string;
    answeredAt: string | null;
    endedAt: string | null;
    endReason: string | null;
  } | null;
}

export function resolveMessageImages(
  message: Pick<ChatMessage, 'imageUrl' | 'imageUrls'>,
): string[] {
  const list = Array.isArray(message.imageUrls)
    ? message.imageUrls.filter((url): url is string => typeof url === 'string' && url.trim().length > 0)
    : [];
  if (list.length > 0) return list;
  const single = message.imageUrl?.trim();
  return single ? [single] : [];
}

export interface RtcIceServer {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export interface RtcConfig {
  iceServers: RtcIceServer[];
}

export const MESSAGING_PAGE_SIZE = 30;

export const messagingKeys = {
  all: ['messaging'] as const,
  conversations: () => ['messaging', 'conversations'] as const,
  contacts: () => ['messaging', 'contacts'] as const,
  unread: () => ['messaging', 'unread'] as const,
  messages: (conversationId: string) => ['messaging', 'messages', conversationId] as const,
};

export const messagingApi = {
  contacts: async (): Promise<MessagingContact[]> =>
    (await apiClient.get('/messaging/contacts')).data,

  conversations: async (): Promise<Conversation[]> =>
    (await apiClient.get('/messaging/conversations')).data,

  open: async (target: { doctorId?: string; ownerId?: string }): Promise<Conversation> =>
    (await apiClient.post('/messaging/conversations', target)).data,

  messages: async (
    conversationId: string,
    params: { before?: string; limit?: number } = {},
  ): Promise<ChatMessage[]> =>
    (await apiClient.get(`/messaging/conversations/${conversationId}/messages`, { params })).data,

  send: async (
    conversationId: string,
    payload: { body?: string; imageUrl?: string; imageUrls?: string[] },
  ): Promise<ChatMessage> =>
    (await apiClient.post(`/messaging/conversations/${conversationId}/messages`, payload)).data,

  markRead: async (conversationId: string): Promise<{ readAt: string }> =>
    (await apiClient.post(`/messaging/conversations/${conversationId}/read`)).data,

  unreadCount: async (): Promise<{ unreadCount: number }> =>
    (await apiClient.get('/messaging/unread-count')).data,

  rtcConfig: async (): Promise<RtcConfig> => (await apiClient.get('/messaging/rtc-config')).data,
};
