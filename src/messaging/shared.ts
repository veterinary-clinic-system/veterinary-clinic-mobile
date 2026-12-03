// Mirrors veterinary-clinic-web/src/components/messaging/messaging-shared.ts.
import { InfiniteData } from '@tanstack/react-query';
import { ChatMessage, Conversation, resolveMessageImages } from '@/api/messaging.api';
import { AppointmentStatus } from '@/types/enums';

export const MAX_CHAT_IMAGES = 10;

/** Matches MESSAGING_ELIGIBLE_APPOINTMENT_STATUSES on the backend - the server still decides. */
export const MESSAGEABLE_APPOINTMENT_STATUSES: AppointmentStatus[] = [
  AppointmentStatus.CONFIRMED,
  AppointmentStatus.CHECKED_IN,
  AppointmentStatus.IN_PROGRESS,
  AppointmentStatus.COMPLETED,
];

/** Tạo preview khớp backend cho tin nhắn văn bản hoặc 1/nhiều hình ảnh. */
export function formatMessagePreview(
  message: Pick<ChatMessage, 'kind' | 'body' | 'imageUrl' | 'imageUrls'>,
): string {
  const body = message.body?.trim();
  if (body) return body;
  const images = resolveMessageImages(message);
  if (images.length > 1) return `[Đã gửi ${images.length} hình ảnh]`;
  if (images.length === 1) return '[Hình ảnh]';
  return '';
}

/** Cập nhật nhanh preview & thời gian cuộc trò chuyện trong cache khi có tin mới. */
export function updateConversationPreviewInCache(
  conversations: Conversation[] | undefined,
  message: ChatMessage,
): Conversation[] | undefined {
  if (!conversations) return conversations;
  const preview = formatMessagePreview(message);
  return conversations
    .map((conv) =>
      conv.id === message.conversationId
        ? {
            ...conv,
            lastMessageAt: message.createdAt,
            lastMessagePreview: preview || conv.lastMessagePreview,
          }
        : conv,
    )
    .sort((a, b) => (b.lastMessageAt ?? b.createdAt).localeCompare(a.lastMessageAt ?? a.createdAt));
}

/**
 * Newest-first list for the inverted thread. Pages come newest batch first, each page
 * oldest-to-newest, so reverse each page in place - reversing the flattened list would
 * drop older pages BELOW the latest messages once a thread passes one page.
 */
export function newestFirstMessages(pages: ChatMessage[][]): ChatMessage[] {
  return pages.flatMap((page) => page.slice().reverse());
}

/** Adds a message to the newest page of a cached thread (deduplicated by id). */
export function appendMessageToCache(
  data: InfiniteData<ChatMessage[]> | undefined,
  message: ChatMessage,
): InfiniteData<ChatMessage[]> | undefined {
  if (!data) return data;
  if (data.pages.some((page) => page.some((m) => m.id === message.id))) return data;
  const [latest = [], ...older] = data.pages;
  return { ...data, pages: [[...latest, message], ...older] };
}
