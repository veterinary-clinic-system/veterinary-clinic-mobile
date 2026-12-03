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
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { filesApi } from '@/api/files.api';
import {
  ChatMessage,
  Conversation,
  MESSAGING_PAGE_SIZE,
  messagingApi,
  messagingKeys,
  resolveMessageImages,
} from '@/api/messaging.api';
import { useAuth } from '@/auth/AuthProvider';
import { useCall } from '@/calls/call-context';
import { describeError } from '@/lib/errors';
import { formatDayDivider, formatMessageTime } from '@/messaging/format';
import {
  appendMessageToCache,
  MAX_CHAT_IMAGES,
  newestFirstMessages,
  updateConversationPreviewInCache,
} from '@/messaging/shared';
import { colors, ErrorState, KeyboardScreen, Loading, radius, space } from '@/ui';
import { toVnDateKey } from '@/utils/format';

const dayKey = (value: string) => toVnDateKey(value);

interface PendingImage {
  id: string;
  uri: string;
  name: string;
  mimeType: string;
}

interface LightboxState {
  urls: string[];
  index: number;
}

export default function ThreadScreen() {
  const { id, answerCall } = useLocalSearchParams<{ id: string; answerCall?: string }>();
  const insets = useSafeAreaInsets();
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
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);
  const pendingSeqRef = useRef(0);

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
    mutationFn: (payload: { body?: string; imageUrl?: string; imageUrls?: string[] }) =>
      messagingApi.send(id, payload),
    onSuccess: (message) => {
      queryClient.setQueryData<InfiniteData<ChatMessage[]>>(messagingKeys.messages(id), (data) =>
        appendMessageToCache(data, message),
      );
      queryClient.setQueryData<Conversation[]>(messagingKeys.conversations(), (convs) =>
        updateConversationPreviewInCache(convs, message),
      );
      void queryClient.invalidateQueries({ queryKey: messagingKeys.conversations() });
      setError(null);
    },
    onError: (e) => setError(describeError(e, 'Chưa gửi được tin nhắn')),
  });

  const busy = uploading || send.isPending;
  const canSend = (draft.trim().length > 0 || pendingImages.length > 0) && !busy;

  const pickImages = async () => {
    const remaining = MAX_CHAT_IMAGES - pendingImages.length;
    if (remaining <= 0) {
      setError(`Chỉ chọn tối đa ${MAX_CHAT_IMAGES} ảnh trong một tin nhắn.`);
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.8,
    });
    if (result.canceled || !result.assets.length) return;
    const picked: PendingImage[] = result.assets.slice(0, remaining).map((asset) => {
      const seq = ++pendingSeqRef.current;
      return {
        id: `img-${seq}`,
        uri: asset.uri,
        name: asset.fileName ?? `chat-${seq}.jpg`,
        mimeType: asset.mimeType ?? 'image/jpeg',
      };
    });
    setPendingImages((prev) => [...prev, ...picked].slice(0, MAX_CHAT_IMAGES));
    setError(null);
  };

  const removePendingImage = (imageId: string) => {
    setPendingImages((prev) => prev.filter((item) => item.id !== imageId));
  };

  const submit = async () => {
    const body = draft.trim();
    if ((!body && pendingImages.length === 0) || busy) return;
    setError(null);

    if (pendingImages.length === 0) {
      send.mutate({ body }, { onSuccess: () => setDraft('') });
      return;
    }

    setUploading(true);
    try {
      const uploadedUrls: string[] = [];
      for (const item of pendingImages) {
        const uploaded = await filesApi.upload('chat-images', {
          uri: item.uri,
          name: item.name,
          type: item.mimeType,
        });
        uploadedUrls.push(uploaded.url);
      }
      await send.mutateAsync({
        ...(body ? { body } : {}),
        imageUrls: uploadedUrls,
        imageUrl: uploadedUrls[0],
      });
      setDraft('');
      setPendingImages([]);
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
                    <Bubble
                      message={item}
                      mine={mine}
                      seen={mine && item.id === lastMine?.id && seenLastMine}
                      onOpenImages={(urls, startIndex) => setLightbox({ urls, index: startIndex })}
                    />
                  )}
                </View>
              );
            }}
          />
        )}

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {pendingImages.length > 0 ? (
          <View style={styles.previewTray}>
            <View style={styles.previewHead}>
              <Text style={styles.previewCount}>
                Đã chọn {pendingImages.length}/{MAX_CHAT_IMAGES} ảnh
              </Text>
              {!busy ? (
                <Pressable onPress={() => setPendingImages([])} hitSlop={8}>
                  <Text style={styles.clearLink}>Bỏ tất cả</Text>
                </Pressable>
              ) : null}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.previewList}>
              {pendingImages.map((img) => (
                <View key={img.id} style={styles.previewItem}>
                  <Image source={{ uri: img.uri }} style={styles.previewThumb} contentFit="cover" />
                  {!busy ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Xóa ảnh đã chọn"
                      onPress={() => removePendingImage(img.id)}
                      style={styles.previewRemove}
                      hitSlop={6}
                    >
                      <Ionicons name="close" size={14} color="#fff" />
                    </Pressable>
                  ) : null}
                </View>
              ))}
            </ScrollView>
          </View>
        ) : null}

        <View style={[styles.composer, { paddingBottom: insets.bottom + space.sm }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Chọn ảnh để gửi"
            disabled={busy || pendingImages.length >= MAX_CHAT_IMAGES}
            onPress={() => void pickImages()}
            style={[styles.iconBtn, (busy || pendingImages.length >= MAX_CHAT_IMAGES) && styles.sendDisabled]}
          >
            <Ionicons name="images-outline" size={26} color={colors.primaryDark} />
          </Pressable>
          <TextInput
            style={styles.input}
            placeholder={pendingImages.length > 0 ? 'Thêm chú thích (tùy chọn)…' : 'Nhập tin nhắn…'}
            placeholderTextColor={colors.muted}
            value={draft}
            onChangeText={setDraft}
            multiline
            maxLength={2000}
            editable={!busy}
            accessibilityLabel="Nội dung tin nhắn"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Gửi"
            disabled={!canSend}
            onPress={() => void submit()}
            style={[styles.sendBtn, !canSend && styles.sendDisabled]}
          >
            {busy ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="send" size={20} color="#fff" />}
          </Pressable>
        </View>
      </KeyboardScreen>

      <ImageLightbox lightbox={lightbox} onClose={() => setLightbox(null)} onChangeIndex={(index) => setLightbox((prev) => (prev ? { ...prev, index } : null))} />
    </>
  );
}

function Bubble({
  message,
  mine,
  seen,
  onOpenImages,
}: {
  message: ChatMessage;
  mine: boolean;
  seen: boolean;
  onOpenImages: (urls: string[], index: number) => void;
}) {
  const images = resolveMessageImages(message);
  const textBody = message.body?.trim() ?? '';
  const hasImages = images.length > 0;
  const imageOnly = hasImages && !textBody;

  if (imageOnly) {
    return (
      <View style={[styles.bubbleRow, mine ? styles.right : styles.left]}>
        <View style={[styles.mediaColumn, mine ? styles.alignEnd : styles.alignStart]}>
          <ImageAlbum images={images} onOpen={(index) => onOpenImages(images, index)} />
          <Text style={styles.mediaTime}>
            {formatMessageTime(message.createdAt)}
            {seen ? ' · Đã xem' : ''}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.bubbleRow, mine ? styles.right : styles.left]}>
      <View style={[styles.mediaColumn, mine ? styles.alignEnd : styles.alignStart]}>
        {hasImages ? <ImageAlbum images={images} onOpen={(index) => onOpenImages(images, index)} /> : null}
        <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
          <Text style={[styles.body, mine && styles.onPrimary]}>{textBody}</Text>
          <Text style={[styles.time, mine && styles.onPrimaryMuted]}>
            {formatMessageTime(message.createdAt)}
            {seen ? ' · Đã xem' : ''}
          </Text>
        </View>
      </View>
    </View>
  );
}

function ImageAlbum({ images, onOpen }: { images: string[]; onOpen: (index: number) => void }) {
  if (images.length === 1) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Xem ảnh phóng to"
        onPress={() => onOpen(0)}
      >
        <Image source={{ uri: images[0] }} style={styles.singleImage} contentFit="cover" />
      </Pressable>
    );
  }

  const isOdd = images.length % 2 === 1;
  return (
    <View style={styles.imageGrid}>
      {images.map((uri, index) => {
        const spanFull = isOdd && index === images.length - 1;
        return (
          <Pressable
            key={`${uri}-${index}`}
            accessibilityRole="button"
            accessibilityLabel={`Xem ảnh ${index + 1} trên ${images.length}`}
            onPress={() => onOpen(index)}
          >
            <Image
              source={{ uri }}
              style={[
                styles.gridImage,
                images.length === 2 && styles.gridImageTall,
                spanFull && styles.gridImageWide,
              ]}
              contentFit="cover"
            />
          </Pressable>
        );
      })}
    </View>
  );
}

function ImageLightbox({
  lightbox,
  onClose,
  onChangeIndex,
}: {
  lightbox: LightboxState | null;
  onClose: () => void;
  onChangeIndex: (index: number) => void;
}) {
  if (!lightbox) return null;
  const { urls, index } = lightbox;
  const current = urls[index] ?? urls[0];
  const hasMany = urls.length > 1;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <SafeAreaView style={styles.lightboxBackdrop}>
        <View style={styles.lightboxBar}>
          <Text style={styles.lightboxCounter}>{hasMany ? `${index + 1} / ${urls.length}` : 'Hình ảnh'}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Đóng xem ảnh"
            onPress={onClose}
            style={styles.lightboxClose}
            hitSlop={10}
          >
            <Ionicons name="close" size={26} color="#fff" />
          </Pressable>
        </View>
        <View style={styles.lightboxBody}>
          <Image source={{ uri: current }} style={styles.lightboxImage} contentFit="contain" />
        </View>
        {hasMany ? (
          <View style={styles.lightboxNav}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ảnh trước"
              disabled={index <= 0}
              onPress={() => onChangeIndex(Math.max(0, index - 1))}
              style={[styles.lightboxNavBtn, index <= 0 && styles.sendDisabled]}
            >
              <Ionicons name="chevron-back" size={24} color="#fff" />
              <Text style={styles.lightboxNavText}>Trước</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ảnh tiếp theo"
              disabled={index >= urls.length - 1}
              onPress={() => onChangeIndex(Math.min(urls.length - 1, index + 1))}
              style={[styles.lightboxNavBtn, index >= urls.length - 1 && styles.sendDisabled]}
            >
              <Text style={styles.lightboxNavText}>Sau</Text>
              <Ionicons name="chevron-forward" size={24} color="#fff" />
            </Pressable>
          </View>
        ) : null}
      </SafeAreaView>
    </Modal>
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
  mediaColumn: { maxWidth: '82%', gap: 4 },
  alignEnd: { alignItems: 'flex-end' },
  alignStart: { alignItems: 'flex-start' },
  bubble: { borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: space.sm, gap: 4 },
  mine: { backgroundColor: colors.primary },
  theirs: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  body: { fontSize: 15, color: colors.text },
  onPrimary: { color: '#fff' },
  onPrimaryMuted: { color: '#ccfbf1' },
  time: { fontSize: 11, color: colors.muted, alignSelf: 'flex-end' },
  mediaTime: { fontSize: 11, color: colors.muted, paddingHorizontal: 2 },
  singleImage: {
    width: 232,
    height: 232,
    borderRadius: radius.md,
    backgroundColor: colors.border,
  },
  imageGrid: {
    width: 232,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  gridImage: {
    width: 114,
    height: 114,
    borderRadius: radius.sm,
    backgroundColor: colors.border,
  },
  gridImageTall: {
    height: 144,
  },
  gridImageWide: {
    width: 232,
    height: 132,
  },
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
  error: { color: colors.danger, fontSize: 13, paddingHorizontal: space.lg, paddingBottom: space.xs },
  previewTray: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: space.md,
    paddingTop: space.sm,
    paddingBottom: space.xs,
    gap: space.xs,
  },
  previewHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  previewCount: { fontSize: 12, fontWeight: '600', color: colors.muted },
  clearLink: { fontSize: 12, fontWeight: '600', color: colors.danger },
  previewList: { gap: space.sm, paddingVertical: 2 },
  previewItem: { position: 'relative' },
  previewThumb: { width: 64, height: 64, borderRadius: radius.sm, backgroundColor: colors.border },
  previewRemove: {
    position: 'absolute',
    top: -5,
    right: -5,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(15,23,42,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  lightboxBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.94)',
  },
  lightboxBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  lightboxCounter: { color: '#fff', fontSize: 15, fontWeight: '600' },
  lightboxClose: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxBody: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: space.md },
  lightboxImage: { width: '100%', height: '100%' },
  lightboxNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: space.xl,
    paddingVertical: space.lg,
  },
  lightboxNavBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  lightboxNavText: { color: '#fff', fontSize: 14, fontWeight: '600' },
});
