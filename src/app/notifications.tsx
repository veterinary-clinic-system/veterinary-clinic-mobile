// Hộp thông báo: xác nhận/nhắc/đổi/huỷ lịch hẹn và nhắc tiêm, xem lại được sau khi push đã
// trôi khỏi thanh thông báo. Bấm một tin -> đánh dấu đã đọc và mở màn hình liên quan.
import { Ionicons } from '@expo/vector-icons';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { inboxApi, inboxKeys, OwnerNotification, OwnerNotificationType } from '@/api/inbox.api';
import { describeError } from '@/lib/errors';
import { colors, EmptyState, ErrorState, Loading, radius, space } from '@/ui';
import { formatDateTime } from '@/utils/format';

const ICONS: Record<OwnerNotificationType, keyof typeof Ionicons.glyphMap> = {
  APPOINTMENT_BOOKED: 'calendar-outline',
  APPOINTMENT_CONFIRMED: 'checkmark-circle-outline',
  APPOINTMENT_REMINDER: 'alarm-outline',
  APPOINTMENT_UPDATED: 'swap-horizontal-outline',
  APPOINTMENT_CANCELLED: 'close-circle-outline',
  VACCINATION_DUE: 'medkit-outline',
};

function Row({ item, onPress }: { item: OwnerNotification; onPress: () => void }) {
  const unread = !item.readAt;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${unread ? 'Chưa đọc. ' : ''}${item.title}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, unread && styles.unreadRow, pressed && styles.pressed]}
    >
      <View style={[styles.iconWrap, unread && styles.iconUnread]}>
        <Ionicons name={ICONS[item.type] ?? 'notifications-outline'} size={20} color={colors.primaryDark} />
      </View>
      <View style={styles.flex}>
        <View style={styles.titleLine}>
          <Text style={[styles.title, unread && styles.bold]} numberOfLines={1}>
            {item.title}
          </Text>
          {unread ? <View style={styles.dot} /> : null}
        </View>
        <Text style={styles.body} numberOfLines={3}>
          {item.body}
        </Text>
        <Text style={styles.time}>{formatDateTime(item.createdAt)}</Text>
      </View>
    </Pressable>
  );
}

export default function NotificationsScreen() {
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const query = useInfiniteQuery({
    queryKey: inboxKeys.list(),
    queryFn: ({ pageParam }) => inboxApi.list(pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * last.limit < last.total ? last.page + 1 : undefined),
  });
  const items = useMemo(() => query.data?.pages.flatMap((p) => p.data) ?? [], [query.data]);
  const hasUnread = items.some((item) => !item.readAt);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: inboxKeys.all });
  };

  const markRead = useMutation({ mutationFn: inboxApi.markRead, onSettled: refresh });
  const markAll = useMutation({ mutationFn: inboxApi.markAllRead, onSettled: refresh });

  const open = (item: OwnerNotification) => {
    if (!item.readAt) markRead.mutate(item.id);
    if (item.link?.startsWith('/')) router.push(item.link as never);
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: hasUnread
            ? () => (
                <Pressable accessibilityRole="button" onPress={() => markAll.mutate()} hitSlop={8}>
                  <Text style={styles.headerAction}>Đọc tất cả</Text>
                </Pressable>
              )
            : undefined,
        }}
      />
      {query.isLoading ? (
        <Loading />
      ) : query.isError ? (
        <ErrorState message={describeError(query.error)} onRetry={() => void query.refetch()} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <Row item={item} onPress={() => open(item)} />}
          contentContainerStyle={[
            items.length === 0 ? styles.emptyPage : styles.list,
            { paddingBottom: Math.max(insets.bottom, space.lg) + space.md },
          ]}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          onEndReached={() => {
            if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
          }}
          refreshControl={
            <RefreshControl refreshing={query.isRefetching && !query.isFetchingNextPage} onRefresh={refresh} />
          }
          ListEmptyComponent={
            <EmptyState
              icon="notifications-outline"
              title="Chưa có thông báo nào"
              hint="Xác nhận và nhắc lịch hẹn, nhắc tiêm phòng sẽ được lưu ở đây."
            />
          }
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  list: { paddingVertical: space.sm },
  emptyPage: { flexGrow: 1, justifyContent: 'center', padding: space.xl },
  row: { flexDirection: 'row', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  unreadRow: { backgroundColor: '#f0fdfa' },
  pressed: { backgroundColor: '#f1f5f9' },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconUnread: { backgroundColor: colors.primarySoft },
  flex: { flex: 1, gap: 2 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  title: { flex: 1, fontSize: 15, color: colors.text },
  bold: { fontWeight: '700' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  body: { fontSize: 14, lineHeight: 19, color: colors.muted },
  time: { fontSize: 12, color: colors.muted, marginTop: 2 },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 68 },
  headerAction: { color: colors.primaryDark, fontWeight: '600', fontSize: 15 },
});
