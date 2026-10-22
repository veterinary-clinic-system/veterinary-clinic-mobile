import { useQuery } from '@tanstack/react-query';
import { inboxApi, inboxKeys } from '@/api/inbox.api';

/** Số thông báo chưa đọc - push mới đến sẽ làm mới (xem use-push-notifications). */
export function useInboxUnread(): number {
  const { data } = useQuery({
    queryKey: inboxKeys.unread(),
    queryFn: inboxApi.unreadCount,
    refetchInterval: 5 * 60_000,
  });
  return data ?? 0;
}
