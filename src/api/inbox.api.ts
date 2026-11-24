// Hộp thông báo của chủ nuôi (`/me/notifications`) - chỉ có trên app.
import { apiClient } from './client';

export type OwnerNotificationType =
  | 'APPOINTMENT_BOOKED'
  | 'APPOINTMENT_CONFIRMED'
  | 'APPOINTMENT_REMINDER'
  | 'APPOINTMENT_UPDATED'
  | 'APPOINTMENT_CANCELLED'
  | 'VACCINATION_DUE';

export interface OwnerNotification {
  id: string;
  type: OwnerNotificationType;
  title: string;
  body: string;
  /** Màn hình app mở khi bấm (vd. `/appointments/<id>`). */
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface InboxPage {
  data: OwnerNotification[];
  total: number;
  page: number;
  limit: number;
}

export const INBOX_PAGE_SIZE = 20;

export const inboxKeys = {
  all: ['inbox'] as const,
  list: () => ['inbox', 'list'] as const,
  unread: () => ['inbox', 'unread'] as const,
};

export const inboxApi = {
  list: (page: number) =>
    apiClient
      .get<InboxPage>('/me/notifications', { params: { page, limit: INBOX_PAGE_SIZE } })
      .then((r) => r.data),

  unreadCount: () =>
    apiClient.get<{ unread: number }>('/me/notifications/unread-count').then((r) => r.data.unread),

  markRead: (id: string) => apiClient.patch(`/me/notifications/${id}/read`),

  markAllRead: () => apiClient.post('/me/notifications/read-all'),
};
