// Conversation list - mirrors the owner side of veterinary-clinic-web/src/components/messaging/ConversationList.tsx.
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { messagingApi, messagingKeys } from '@/api/messaging.api';
import { Avatar } from '@/components/Avatar';
import { describeError } from '@/lib/errors';
import { formatConversationPreview, formatListTime } from '@/messaging/format';
import { Button, Card, colors, EmptyState, ErrorState, Loading, radius, space } from '@/ui';

export default function MessagesScreen() {
  const query = useQuery({ queryKey: messagingKeys.conversations(), queryFn: messagingApi.conversations });

  if (query.isLoading) return <Loading />;
  if (query.isError) return <ErrorState message={describeError(query.error)} onRetry={() => void query.refetch()} />;

  return (
    <FlatList
      data={query.data}
      keyExtractor={(c) => c.id}
      contentContainerStyle={styles.list}
      refreshControl={
        <RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} colors={[colors.primary]} />
      }
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.muted}>Hỏi thêm bác sĩ đã khám cho bé, gửi ảnh tình trạng, hoặc gọi thoại/video khi cần.</Text>
          <Button title="Nhắn tin cho bác sĩ" variant="secondary" onPress={() => router.push('/messages/new')} />
        </View>
      }
      ListEmptyComponent={
        <EmptyState
          icon="chatbubbles-outline"
          title="Chưa có cuộc trò chuyện nào"
          hint="Sau khi lịch hẹn được phòng khám xác nhận, bạn sẽ nhắn được với bác sĩ phụ trách."
        />
      }
      ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
      renderItem={({ item }) => (
        <Card
          style={styles.row}
          onPress={() => router.push(`/messages/${item.id}`)}
          accessibilityLabel={`${item.counterpart.fullName}${item.unreadCount ? `, ${item.unreadCount} tin chưa đọc` : ''}`}
        >
          <Avatar name={item.counterpart.fullName} uri={item.counterpart.avatarUrl} size={48} />
          <View style={styles.flex}>
            <View style={styles.line}>
              <Text style={[styles.name, item.unreadCount > 0 && styles.bold]} numberOfLines={1}>
                {item.counterpart.fullName}
              </Text>
              <Text style={styles.time}>{formatListTime(item.lastMessageAt)}</Text>
            </View>
            <View style={styles.line}>
              <Text style={[styles.preview, item.unreadCount > 0 && styles.unreadPreview]} numberOfLines={1}>
                {formatConversationPreview(item.lastMessagePreview)}
              </Text>
              {item.unreadCount > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{item.unreadCount > 99 ? '99+' : item.unreadCount}</Text>
                </View>
              ) : null}
            </View>
          </View>
        </Card>
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, flexGrow: 1 },
  header: { gap: space.md, marginBottom: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  flex: { flex: 1, gap: 2 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  name: { flex: 1, fontSize: 16, color: colors.text, fontWeight: '500' },
  bold: { fontWeight: '700' },
  time: { fontSize: 12, color: colors.muted },
  preview: { flex: 1, fontSize: 14, color: colors.muted },
  unreadPreview: { color: colors.text, fontWeight: '600' },
  badge: { minWidth: 22, height: 22, borderRadius: radius.pill, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  muted: { fontSize: 14, color: colors.muted },
});
