// Mirrors veterinary-clinic-web/src/components/messaging/messaging-shared.ts.
import { InfiniteData } from '@tanstack/react-query';
import { ChatMessage } from '@/api/messaging.api';
import { AppointmentStatus } from '@/types/enums';

/** Matches MESSAGING_ELIGIBLE_APPOINTMENT_STATUSES on the backend - the server still decides. */
export const MESSAGEABLE_APPOINTMENT_STATUSES: AppointmentStatus[] = [
  AppointmentStatus.CONFIRMED,
  AppointmentStatus.CHECKED_IN,
  AppointmentStatus.IN_PROGRESS,
  AppointmentStatus.COMPLETED,
];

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
