import { useQuery } from '@tanstack/react-query';
import { messagingApi, messagingKeys } from '@/api/messaging.api';

export function useUnreadCount(): number {
  const { data } = useQuery({
    queryKey: messagingKeys.unread(),
    queryFn: messagingApi.unreadCount,
    // Realtime events refresh this; polling is only a safety net when the socket drops.
    refetchInterval: 60_000,
  });
  return data?.unreadCount ?? 0;
}
