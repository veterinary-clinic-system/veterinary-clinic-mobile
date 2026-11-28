// One conversation - mirrors veterinary-clinic-web/src/components/messaging/MessageThread.tsx.
// The list is inverted (newest at the bottom, older pages load when scrolling up).
import { Ionicons } from '@expo/vector-icons';
import { InfiniteData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  FlatList,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { filesApi } from '@/api/files.api';
import { ChatMessage, MESSAGING_PAGE_SIZE, messagingApi, messagingKeys } from '@/api/messaging.api';
import { useAuth } from '@/auth/AuthProvider';
import { useCall } from '@/calls/call-context';
import { describeError } from '@/lib/errors';
import { formatDayDivider, formatMessageTime } from '@/messaging/format';
import { appendMessageToCache, newestFirstMessages } from '@/messaging/shared';
import { colors, ErrorState, Loading, radius, space, KeyboardScreen } from '@/ui';
import { toVnDateKey } from '@/utils/format';

const dayKey = (value: string) => toVnDateKey(value);

export default function ThreadScreen() {
  const { id, answerCall } = useLocalSearchParams<{ id: string; answerCall?: string }>();
  const { user } = useAuth();
  const myUserId = user?.sub ?? '';
  const queryClient = useQueryClient();
  const call = useCall();

  // Mở từ nút "Nghe" trên thông báo cuộc gọi (vetcare://messages/<id>?answerCall=<callId>).
  const answered = useRef<string | null>(null);
  useEffect(() => {
    if (!answerCall || !call || answered.current === answerCall) return;
    answered.current = answerCall;
    call.answerWhenRinging(answerCall);
  }, [answerCall, call]);
  const [draft, setDraft] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const conversations = useQuery({ queryKey: messagingKeys.conversations(), queryFn: messagingApi.conversations });
  const conversation = conversations.data?.find((c) => c.id === id);

  const messages = useInfiniteQuery({
    queryKey: messagingKeys.messages(id),
    queryFn: ({ pageParam }) => messagingApi.messages(id, { before: pageParam, limit: MESSAGING_PAGE_SIZE }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (oldest) => (oldest.length < MESSAGING_PAGE_SIZE ? undefined : oldest[0]?.createdAt),
    staleTime: Infinity,
  });

  // Newest first for the inverted list.
  const newestFirst = useMemo(() => (messages.data ? newestFirstMessages(messages.data.pages) : []), [messages.data]);
  const ordered = useMemo(() => newestFirst.slice().reverse(), [newestFirst]);

  // Mark read while the thread is open and the app is in the foreground.
  const unread = conversation?.unreadCount ?? 0;
  useEffect(() => {
    if (unread <= 0) return undefined;
    const markRead = () => {
      if (AppState.currentState !== 'active') return;
      void messagingApi.markRead(id).then(() => {
        void queryClient.invalidateQueries({ queryKey: messagingKeys.conversations() });
        void queryClient.invalidateQueries({ queryKey: messagingKeys.unread() });
      });
    };
    markRead();
    const sub = AppState.addEventListener('change', markRead);
    return () => sub.remove();
  }, [id, unread, queryClient]);

  const send = useMutation({
    mutationFn: (payload: { body?: string; imageUrl?: string }) => messagingApi.send(id, payload),
    onSuccess: (message) => {
      queryClient.setQueryData<InfiniteData<ChatMessage[]>>(messagingKeys.messages(id), (data) =>
        appendMessageToCache(data, message),
      );
      void queryClient.invalidateQueries({ queryKey: messagingKeys.conversations() });
      setError(null);
    },
    onError: (e) => setError(describeError(e, 'Chưa gửi được tin nhắn')),
  });

  const submit = () => {
    const body = draft.trim();
    if (!body || send.isPending) return;
    send.mutate({ body }, { onSuccess: () => setDraft('') });
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (result.canceled) return;
    const asset = result.assets[0];
    setUploading(true);
    try {
      const uploaded = await filesApi.upload('chat-images', {
        uri: asset.uri,
        name: asset.fileName ?? 'chat.jpg',
        type: asset.mimeType ?? 'image/jpeg',
      });
      send.mutate({ imageUrl: uploaded.url, body: draft.trim() || undefined }, { onSuccess: () => setDraft('') });
    } catch (e) {
      setError(describeError(e, 'Không tải được ảnh lên'));
    } finally {
      setUploading(false);
    }
  };

  const peer = conversation?.counterpart;
  const seenAt = conversation?.counterpartLastReadAt ? new Date(conversation.counterpartLastReadAt) : null;
  const lastMine = [...ordered].reverse().find((m) => m.senderUserId === myUserId && m.kind !== 'CALL');
  const seenLastMine = Boolean(lastMine && seenAt && seenAt >= new Date(lastMine.createdAt));
  const callBusy = !call || (call.state.phase !== 'idle' && call.state.phase !== 'ended');

  return (
    <>
      <Stack.Screen
        options={{
          title: peer?.fullName ?? 'Tin nhắn',
          headerRight: () =>
            peer && call ? (
              <View style={styles.headerActions}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Gọi thoại cho ${peer.fullName}`}
                  disabled={callBusy}
                  hitSlop={8}
                  onPress={() => void call.startCall(id, 'AUDIO', { fullName: peer.fullName, avatarUrl: peer.avatarUrl })}
                >
                  <Ionicons name="call-outline" size={24} color={callBusy ? colors.muted : colors.primaryDark} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Gọi video cho ${peer.fullName}`}
                  disabled={callBusy}
                  hitSlop={8}
                  onPress={() => void call.startCall(id, 'VIDEO', { fullName: peer.fullName, avatarUrl: peer.avatarUrl })}
                >
                  <Ionicons name="videocam-outline" size={26} color={callBusy ? colors.muted : colors.primaryDark} />
                </Pressable>
              </View>
            ) : null,
        }}
      />
      <KeyboardScreen>
        {messages.isLoading ? (
          <Loading />
        ) : messages.isError ? (
          <ErrorState message={describeError(messages.error)} onRetry={() => void messages.refetch()} />
        ) : (
          <FlatList
            inverted
            data={newestFirst}
            keyExtractor={(m) => m.id}
            contentContainerStyle={styles.thread}
            onEndReached={() => messages.hasNextPage && !messages.isFetchingNextPage && void messages.fetchNextPage()}
            onEndReachedThreshold={0.3}
            ListFooterComponent={messages.isFetchingNextPage ? <ActivityIndicator color={colors.primary} /> : undefined}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Text style={styles.emptyTitle}>Bắt đầu cuộc trò chuyện</Text>
                <Text style={styles.muted}>
                  Gửi câu hỏi hoặc ảnh của bé cho {peer?.fullName ?? 'bác sĩ'}. Trường hợp khẩn cấp, hãy gọi hoặc đến phòng
                  khám ngay.
                </Text>
              </View>
            }
            renderItem={({ item, index }) => {
              // In the inverted list the item above (older) is at index + 1.
              const older = newestFirst[index + 1];
              const showDay = !older || dayKey(older.createdAt) !== dayKey(item.createdAt);
              const mine = item.senderUserId === myUserId;
              return (
                <View>
                  {showDay ? <Text style={styles.day}>{formatDayDivider(item.createdAt)}</Text> : null}
                  {item.kind === 'CALL' ? (
                    <CallLog message={item} mine={mine} />
                  ) : (
                    <Bubble message={item} mine={mine} seen={mine && item.id === lastMine?.id && seenLastMine} />
                  )}
                </View>
              );
            }}
          />
        )}

        {error ? <Text style={styles.error}>{error}</Text> : null}
        <SafeAreaView edges={['bottom']} style={styles.composer}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Gửi ảnh"
            disabled={uploading || send.isPending}
            onPress={() => void pickImage()}
            style={styles.iconBtn}
          >
            {uploading ? <ActivityIndicator color={colors.primary} /> : <Ionicons name="image-outline" size={26} color={colors.primaryDark} />}
          </Pressable>
          <TextInput
            style={styles.input}
            placeholder="Nhập tin nhắn…"
            placeholderTextColor={colors.muted}
            value={draft}
            onChangeText={setDraft}
            multiline
            maxLength={2000}
            accessibilityLabel="Nội dung tin nhắn"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Gửi"
            disabled={!draft.trim() || send.isPending}
            onPress={submit}
            style={[styles.sendBtn, (!draft.trim() || send.isPending) && styles.sendDisabled]}
          >
            <Ionicons name="send" size={20} color="#fff" />
          </Pressable>
        </SafeAreaView>
      </KeyboardScreen>
    </>
  );
}

function Bubble({ message, mine, seen }: { message: ChatMessage; mine: boolean; seen: boolean }) {
  return (
    <View style={[styles.bubbleRow, mine ? styles.right : styles.left]}>
      <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
        {message.imageUrl ? (
          <Pressable accessibilityLabel="Mở ảnh đính kèm" onPress={() => void Linking.openURL(message.imageUrl!)}>
            <Image source={{ uri: message.imageUrl }} style={styles.image} contentFit="cover" />
          </Pressable>
        ) : null}
        {message.body ? <Text style={[styles.body, mine && styles.onPrimary]}>{message.body}</Text> : null}
        <Text style={[styles.time, mine && styles.onPrimaryMuted]}>
          {formatMessageTime(message.createdAt)}
          {seen ? ' · Đã xem' : ''}
        </Text>
      </View>
    </View>
  );
}

function CallLog({ message, mine }: { message: ChatMessage; mine: boolean }) {
  const missed = message.call && ['MISSED', 'REJECTED', 'CANCELLED'].includes(message.call.status);
  return (
    <View style={styles.callRow}>
      <View style={[styles.callPill, missed && !mine && styles.callMissed]}>
        <Ionicons
          name={message.call?.media === 'VIDEO' ? 'videocam-outline' : 'call-outline'}
          size={14}
          color={missed && !mine ? colors.danger : colors.muted}
        />
        <Text style={[styles.callText, missed && !mine && styles.callMissedText]}>
          {message.body} · {formatMessageTime(message.createdAt)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  headerActions: { flexDirection: 'row', gap: space.lg, marginRight: space.xs },
  thread: { padding: space.md, gap: space.xs, flexGrow: 1 },
  day: { textAlign: 'center', fontSize: 12, color: colors.muted, fontWeight: '600', marginVertical: space.sm },
  bubbleRow: { flexDirection: 'row', marginVertical: 2 },
  right: { justifyContent: 'flex-end' },
  left: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '80%', borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: space.sm, gap: 4 },
  mine: { backgroundColor: colors.primary },
  theirs: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  body: { fontSize: 15, color: colors.text },
  onPrimary: { color: '#fff' },
  onPrimaryMuted: { color: '#ccfbf1' },
  time: { fontSize: 11, color: colors.muted, alignSelf: 'flex-end' },
  image: { width: 220, height: 220, borderRadius: radius.sm, backgroundColor: colors.border },
  callRow: { alignItems: 'center', marginVertical: 4 },
  callPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: space.md,
    paddingVertical: 4,
  },
  callMissed: { backgroundColor: colors.dangerSoft, borderColor: '#fecaca' },
  callText: { fontSize: 12, color: colors.muted },
  callMissedText: { color: colors.danger },
  empty: { alignItems: 'center', padding: space.xl, gap: space.sm, transform: [{ scaleY: -1 }] },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  muted: { fontSize: 14, color: colors.muted, textAlign: 'center' },
  error: { color: colors.danger, fontSize: 13, paddingHorizontal: space.lg },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.sm,
    padding: space.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderRadius: 22,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space.lg,
    paddingTop: 11,
    paddingBottom: 11,
    fontSize: 15,
    color: colors.text,
  },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { opacity: 0.4 },
});
