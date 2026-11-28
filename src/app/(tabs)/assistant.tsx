// AI assistant chat - mirrors veterinary-clinic-web/src/zones/public/pages/ChatPage.tsx,
// including the booking confirmation card (draft round-trip).
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { Fragment, ReactNode, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AiChatBooking, AiChatDraft, aiChatApi, AiChatResponse } from '@/api/assistant.api';
import { filesApi } from '@/api/files.api';
import { describeError } from '@/lib/errors';
import { PRIORITY_COLOR_LABEL_VI, PriorityColor } from '@/types/enums';
import { colors, radius, space, KeyboardScreen } from '@/ui';
import { formatWeekdayDateTimeVN } from '@/utils/format';

/** Khớp giới hạn của POST /ai-chat - báo lỗi tiếng Việt thay vì nhận 400 từ máy chủ. */
const MAX_MESSAGE_LENGTH = 2000;

interface DisplayMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  images?: string[];
  videos?: string[];
  response?: AiChatResponse;
}

interface Attachment {
  id: string;
  uri: string;
  name: string;
  mime: string;
  type: 'image' | 'video';
}

const MAX_IMAGES = 5;
const MAX_VIDEOS = 2;

const WELCOME: DisplayMessage = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Xin chào! Em là **Trợ lý AI VetCare**.\n\n' +
    '1. **Đánh giá sơ bộ sức khoẻ**: mô tả triệu chứng, hoặc gửi ảnh/video của bé.\n' +
    '2. **Đặt lịch khám tự động**: em sẽ hỏi những thông tin còn thiếu rồi đặt lịch ngay.\n' +
    '3. **Lịch tiêm phòng, lịch tái khám**: tra cứu cho các bé của bạn.\n\n' +
    'Xác nhận lịch hẹn, nhắc lịch tiêm và nhắc tái khám được gửi qua **Zalo** và **Gmail**.',
};

const QUICK_ACTIONS = [
  { label: 'Đặt lịch khám', message: 'Tôi muốn đặt lịch khám cho bé' },
  { label: 'Lịch tiêm phòng', message: 'Bé nhà em có lịch tiêm vắc-xin nào sắp tới không?' },
  { label: 'Lịch tái khám', message: 'Kiểm tra lịch tái khám cho bé' },
];

const TRIAGE_COLORS: Record<PriorityColor, string> = {
  [PriorityColor.RED]: '#dc2626',
  [PriorityColor.ORANGE]: '#ea580c',
  [PriorityColor.YELLOW]: '#ca8a04',
  [PriorityColor.GREEN]: '#16a34a',
  [PriorityColor.BLUE]: '#2563eb',
};

const CHANNEL_LABEL: Record<string, string> = { ZALO: 'Zalo', EMAIL: 'Gmail', SMS: 'SMS', PUSH: 'Thông báo app' };

let seq = 0;
const nextId = () => `m${++seq}`;

/** The assistant's tiny markdown: **bold**, _italic_ and "---" separators. */
function RichText({ content, style }: { content: string; style: object }): ReactNode {
  return (
    <Text style={style}>
      {content.split('\n').map((line, i, lines) => (
        <Fragment key={i}>
          {line.trim() === '---'
            ? '────────'
            : line.split(/(\*\*[^*]+\*\*|(?<![\p{L}\d])_[^_]+_(?![\p{L}\d]))/u).map((part, j) => {
                if (part.startsWith('**') && part.endsWith('**')) {
                  return (
                    <Text key={j} style={styles.bold}>
                      {part.slice(2, -2)}
                    </Text>
                  );
                }
                if (part.length > 2 && part.startsWith('_') && part.endsWith('_')) {
                  return (
                    <Text key={j} style={styles.italic}>
                      {part.slice(1, -1)}
                    </Text>
                  );
                }
                return part;
              })}
          {i < lines.length - 1 ? '\n' : null}
        </Fragment>
      ))}
    </Text>
  );
}

function formatWhen(iso: string) {
  return formatWeekdayDateTimeVN(iso);
}

function BookingCard({ booking, notifications }: { booking: AiChatBooking; notifications: AiChatResponse['notifications'] }) {
  return (
    <View style={styles.booking}>
      <Text style={styles.bookingTitle}>✓ Đã đặt lịch thành công</Text>
      <Text style={styles.small}>
        Bé: <Text style={styles.bold}>{booking.petName}</Text>
      </Text>
      <Text style={styles.small}>
        Thời gian: <Text style={styles.bold}>{formatWhen(booking.startAt)}</Text>
      </Text>
      <Text style={styles.small}>
        Chi nhánh: <Text style={styles.bold}>{booking.branchName}</Text> - {booking.branchAddress}
      </Text>
      <Text style={styles.small}>
        Dịch vụ: <Text style={styles.bold}>{booking.serviceName}</Text>
      </Text>
      {booking.doctorName ? (
        <Text style={styles.small}>
          Bác sĩ khám: <Text style={styles.bold}>{booking.doctorName}</Text>
        </Text>
      ) : null}
      <Text style={styles.small}>
        Mã lịch hẹn: <Text style={styles.bold}>#{booking.code}</Text>
      </Text>
      <View style={styles.deliveries}>
        {(notifications?.deliveries ?? []).map((d) => (
          <Text key={d.channel} style={[styles.delivery, d.status !== 'SENT' && styles.deliveryWarn]}>
            {CHANNEL_LABEL[d.channel] ?? d.channel}: {d.status === 'SENT' ? 'đã gửi' : 'chưa gửi được, sẽ thử lại'}
          </Text>
        ))}
        {!notifications?.deliveries.length ? (
          <Text style={[styles.delivery, styles.deliveryWarn]}>Chưa gửi được tin xác nhận - lễ tân sẽ liên hệ lại.</Text>
        ) : null}
      </View>
      {notifications?.simulated ? (
        <Text style={styles.small}>Môi trường thử nghiệm: tin nhắn chỉ được ghi log, chưa gửi thật.</Text>
      ) : null}
      <Pressable onPress={() => router.push(`/appointments/${booking.id}`)} accessibilityRole="link">
        <Text style={styles.link}>Xem lịch hẹn ›</Text>
      </Pressable>
    </View>
  );
}

export default function AssistantScreen() {
  const [messages, setMessages] = useState<DisplayMessage[]>([WELCOME]);
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sessionId, setSessionId] = useState<string | undefined>();
  const [draft, setDraft] = useState<AiChatDraft | undefined>();
  const [error, setError] = useState<string | null>(null);
  const list = useRef<FlatList<DisplayMessage>>(null);
  const sessionEpochRef = useRef(0);

  const queryClient = useQueryClient();
  const mutation = useMutation({ mutationFn: aiChatApi.send });
  const busy = isSending || uploading;

  const startNewSession = () => {
    // Tăng epoch để mọi kết quả upload hoặc phản hồi AI từ phiên cũ còn in-flight đều bị bỏ qua.
    sessionEpochRef.current += 1;
    setMessages([WELCOME]);
    setSessionId(undefined);
    setDraft(undefined);
    setInput('');
    setAttachments([]);
    setError(null);
    setUploading(false);
    setIsSending(false);
    mutation.reset();
    list.current?.scrollToOffset({ offset: 0, animated: false });
  };

  const pick = async () => {
    const pickEpoch = sessionEpochRef.current;
    const images = attachments.filter((a) => a.type === 'image').length;
    const videos = attachments.filter((a) => a.type === 'video').length;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      allowsMultipleSelection: true,
      selectionLimit: MAX_IMAGES + MAX_VIDEOS - images - videos,
      quality: 0.8,
    });
    if (result.canceled || sessionEpochRef.current !== pickEpoch) return;
    let i = images;
    let v = videos;
    const accepted: Attachment[] = [];
    let skipped = false;
    for (const asset of result.assets) {
      const isVideo = asset.type === 'video';
      if ((isVideo && v >= MAX_VIDEOS) || (!isVideo && i >= MAX_IMAGES)) {
        skipped = true;
        continue;
      }
      if (isVideo) v += 1;
      else i += 1;
      accepted.push({
        id: nextId(),
        uri: asset.uri,
        name: asset.fileName ?? (isVideo ? 'video.mp4' : 'photo.jpg'),
        mime: asset.mimeType ?? (isVideo ? 'video/mp4' : 'image/jpeg'),
        type: isVideo ? 'video' : 'image',
      });
    }
    setAttachments((prev) => [...prev, ...accepted]);
    setError(skipped ? `Tối đa ${MAX_IMAGES} ảnh và ${MAX_VIDEOS} video mỗi lần gửi.` : null);
  };

  const send = async (text: string) => {
    const trimmed = text.trim();
    if (trimmed.length > MAX_MESSAGE_LENGTH) {
      setError(`Tin nhắn quá dài - bạn vui lòng rút gọn dưới ${MAX_MESSAGE_LENGTH.toLocaleString('vi-VN')} ký tự.`);
      return;
    }
    const pendingAttachments = attachments;
    if ((!trimmed && pendingAttachments.length === 0) || busy) return;

    const requestEpoch = sessionEpochRef.current;
    const currentSessionId = sessionId;
    const currentDraft = draft;
    setError(null);

    let media = { images: [] as string[], videos: [] as string[] };
    if (pendingAttachments.length > 0) {
      setUploading(true);
      try {
        const uploaded = await Promise.all(
          pendingAttachments.map(async (a) => ({
            type: a.type,
            url: (
              await filesApi.upload(a.type === 'image' ? 'symptom-photos' : 'symptom-videos', {
                uri: a.uri,
                name: a.name,
                type: a.mime,
              })
            ).url,
          })),
        );
        if (sessionEpochRef.current !== requestEpoch) return;
        media = {
          images: uploaded.filter((u) => u.type === 'image').map((u) => u.url),
          videos: uploaded.filter((u) => u.type === 'video').map((u) => u.url),
        };
        setAttachments([]);
      } catch (e) {
        if (sessionEpochRef.current !== requestEpoch) return;
        setError(describeError(e, 'Không tải lên được ảnh/video. Vui lòng thử lại.'));
        return;
      } finally {
        if (sessionEpochRef.current === requestEpoch) {
          setUploading(false);
        }
      }
    }

    if (sessionEpochRef.current !== requestEpoch) return;

    const content = trimmed || (media.videos.length > 0 ? 'Em gửi video tình trạng của bé' : 'Em gửi ảnh triệu chứng của bé');
    const userMessageId = nextId();
    setMessages((prev) => [
      ...prev,
      {
        id: userMessageId,
        role: 'user',
        content,
        images: media.images.length ? media.images : undefined,
        videos: media.videos.length ? media.videos : undefined,
      },
    ]);
    setInput('');
    setIsSending(true);
    mutation.mutate(
      { sessionId: currentSessionId, message: content, images: media.images, videos: media.videos, draft: currentDraft },
      {
        onSuccess: (response) => {
          if (response.booking) {
            // Trợ lý vừa tạo lịch (và có thể cả hồ sơ bé mới): danh sách lịch/bé đang cache phải
            // tải lại, nếu không khách mở "Lịch hẹn" sẽ không thấy lịch vừa đặt.
            void queryClient.invalidateQueries({ queryKey: ['appointments'] });
            void queryClient.invalidateQueries({ queryKey: ['pets', 'mine'] });
          }
          if (sessionEpochRef.current !== requestEpoch) return;
          setIsSending(false);
          setSessionId(response.sessionId);
          setDraft(response.draft);
          setMessages((prev) => [...prev, { id: nextId(), role: 'assistant', content: response.reply, response }]);
        },
        onError: (e) => {
          if (sessionEpochRef.current !== requestEpoch) return;
          setIsSending(false);
          // Không giữ bong bóng của tin gửi thất bại; trả chữ về ô nhập để sửa/gửi lại.
          setMessages((prev) => prev.filter((m) => m.id !== userMessageId));
          setInput(trimmed);
          setError(describeError(e, 'Không gửi được tin nhắn. Vui lòng thử lại.'));
        },
      },
    );
  };

  const lastId = messages[messages.length - 1]?.id;

  return (
    <KeyboardScreen>
      <View style={styles.sessionBar}>
        <View style={styles.sessionMeta}>
          <Ionicons name="sparkles-outline" size={16} color={colors.primaryDark} />
          <Text style={styles.sessionLabel} numberOfLines={1}>
            {sessionId ? 'Đang trong phiên tư vấn' : 'Trợ lý AI VetCare'}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Bắt đầu phiên trò chuyện mới"
          onPress={startNewSession}
          hitSlop={8}
          style={({ pressed }) => [styles.newSessionBtn, pressed && styles.newSessionBtnPressed]}
        >
          <Ionicons name="refresh-outline" size={16} color={colors.primaryDark} />
          <Text style={styles.newSessionText}>Phiên mới</Text>
        </Pressable>
      </View>
      <FlatList
        ref={list}
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={styles.thread}
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
        ListHeaderComponent={
          <View style={styles.quick}>
            {QUICK_ACTIONS.map((a) => (
              <Pressable key={a.label} style={styles.chip} disabled={busy} onPress={() => void send(a.message)} accessibilityRole="button">
                <Text style={styles.chipText}>{a.label}</Text>
              </Pressable>
            ))}
          </View>
        }
        ListFooterComponent={
          busy ? (
            <View style={styles.typing}>
              <ActivityIndicator color={colors.primary} />
              <Text style={styles.muted}>{uploading ? 'Đang tải ảnh/video lên…' : 'Trợ lý đang trả lời…'}</Text>
            </View>
          ) : undefined
        }
        renderItem={({ item }) => {
          const mine = item.role === 'user';
          const r = item.response;
          const isLatest = item.id === lastId;
          return (
            <View style={[styles.row, mine ? styles.right : styles.left]}>
              <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
                {r?.triage ? (
                  <View style={[styles.triage, { borderColor: TRIAGE_COLORS[r.triage.priorityColor] }]}>
                    <View style={[styles.dot, { backgroundColor: TRIAGE_COLORS[r.triage.priorityColor] }]} />
                    <Text style={[styles.small, { color: TRIAGE_COLORS[r.triage.priorityColor] }]}>
                      {PRIORITY_COLOR_LABEL_VI[r.triage.priorityColor]}
                    </Text>
                  </View>
                ) : null}
                {item.images ? (
                  <View style={styles.media}>
                    {item.images.map((url) => (
                      <Image key={url} source={{ uri: url }} style={styles.thumb} contentFit="cover" accessibilityLabel="Ảnh triệu chứng" />
                    ))}
                  </View>
                ) : null}
                {item.videos?.map((url, i) => (
                  <Text key={url} style={[styles.link, mine && styles.onPrimary]} onPress={() => void Linking.openURL(url)}>
                    Video {i + 1}
                  </Text>
                ))}
                <RichText content={item.content} style={[styles.body, mine && styles.onPrimary]} />
                {r?.booking ? <BookingCard booking={r.booking} notifications={r.notifications} /> : null}
                {isLatest && r && r.quickReplies.length > 0 ? (() => {
                  const isRed = r.triage?.priorityColor === 'RED';
                  const uniqueReplies = Array.from(new Set(r.quickReplies)).filter(
                    (reply) => !(isRed && reply.toLowerCase().includes('đặt lịch')),
                  );
                  if (uniqueReplies.length === 0) return null;
                  return (
                    <View style={styles.quick}>
                      {uniqueReplies.map((reply) => (
                        <Pressable key={reply} style={styles.chip} disabled={busy} onPress={() => void send(reply)} accessibilityRole="button">
                          <Text style={styles.chipText}>{reply}</Text>
                        </Pressable>
                      ))}
                    </View>
                  );
                })() : null}
                {isLatest && r?.suggestBooking && !r.booking && r.triage?.priorityColor !== 'RED' ? (
                  <Text style={styles.link} onPress={() => router.push('/booking')}>
                    Hoặc tự chọn bác sĩ & giờ khám
                  </Text>
                ) : null}
              </View>
            </View>
          );
        }}
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {attachments.length > 0 ? (
        <View style={styles.pending}>
          {attachments.map((a) => (
            <View key={a.id} style={styles.pendingItem}>
              {a.type === 'image' ? (
                <Image source={{ uri: a.uri }} style={styles.pendingThumb} />
              ) : (
                <View style={[styles.pendingThumb, styles.videoThumb]}>
                  <Ionicons name="videocam" size={20} color="#fff" />
                </View>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Bỏ tệp này"
                style={styles.remove}
                onPress={() => setAttachments((prev) => prev.filter((x) => x.id !== a.id))}
              >
                <Ionicons name="close" size={14} color="#fff" />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
      {input.length > MAX_MESSAGE_LENGTH * 0.8 ? (
        <Text style={[styles.counter, input.length >= MAX_MESSAGE_LENGTH && styles.counterFull]}>
          {input.length.toLocaleString('vi-VN')}/{MAX_MESSAGE_LENGTH.toLocaleString('vi-VN')} ký tự
        </Text>
      ) : null}
      <View style={styles.composer}>
        <Pressable accessibilityRole="button" accessibilityLabel="Gửi ảnh hoặc video" disabled={busy} onPress={() => void pick()} style={styles.iconBtn}>
          <Ionicons name="images-outline" size={26} color={colors.primaryDark} />
        </Pressable>
        <TextInput
          style={styles.input}
          placeholder="Hỏi trợ lý hoặc mô tả triệu chứng…"
          placeholderTextColor={colors.muted}
          value={input}
          onChangeText={setInput}
          multiline
          maxLength={MAX_MESSAGE_LENGTH}
          accessibilityLabel="Tin nhắn cho trợ lý"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Gửi"
          disabled={busy || (!input.trim() && attachments.length === 0)}
          onPress={() => void send(input)}
          style={[styles.sendBtn, (busy || (!input.trim() && attachments.length === 0)) && styles.disabled]}
        >
          <Ionicons name="send" size={20} color="#fff" />
        </Pressable>
      </View>
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  sessionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  sessionMeta: { flexDirection: 'row', alignItems: 'center', gap: space.xs, flex: 1 },
  sessionLabel: { fontSize: 13, fontWeight: '600', color: colors.text, flexShrink: 1 },
  newSessionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  newSessionBtnPressed: { opacity: 0.75 },
  newSessionText: { fontSize: 13, fontWeight: '700', color: colors.primaryDark },
  counter: { alignSelf: 'flex-end', marginRight: 16, fontSize: 11, color: colors.muted },
  counterFull: { color: colors.danger },
  flex: { flex: 1 },
  thread: { padding: space.md, paddingBottom: space.xl, gap: space.sm },
  row: { flexDirection: 'row' },
  right: { justifyContent: 'flex-end' },
  left: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '88%', borderRadius: radius.md, padding: space.md, gap: space.sm },
  mine: { backgroundColor: colors.primary },
  theirs: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  body: { fontSize: 15, lineHeight: 21, color: colors.text },
  onPrimary: { color: '#fff' },
  bold: { fontWeight: '700' },
  italic: { fontStyle: 'italic', color: colors.muted },
  small: { fontSize: 13, color: colors.text },
  muted: { fontSize: 13, color: colors.muted },
  link: { fontSize: 14, color: colors.primaryDark, fontWeight: '600' },
  error: { color: colors.danger, fontSize: 13, paddingHorizontal: space.lg, paddingBottom: space.xs },
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.sm },
  chip: { borderRadius: radius.pill, borderWidth: 1, borderColor: colors.primary, paddingHorizontal: space.md, minHeight: 36, justifyContent: 'center', backgroundColor: colors.surface },
  chipText: { color: colors.primaryDark, fontSize: 13, fontWeight: '600' },
  triage: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', borderWidth: 1, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  media: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  thumb: { width: 110, height: 110, borderRadius: radius.sm, backgroundColor: colors.border },
  booking: { gap: 4, borderRadius: radius.md, borderWidth: 1, borderColor: '#86efac', backgroundColor: colors.successSoft, padding: space.md },
  bookingTitle: { fontWeight: '700', color: colors.success, fontSize: 15 },
  deliveries: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  delivery: { fontSize: 11, color: colors.success, backgroundColor: colors.surface, paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill },
  deliveryWarn: { color: colors.warning, backgroundColor: colors.warningSoft },
  typing: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.sm },
  pending: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingHorizontal: space.md, paddingTop: space.sm, backgroundColor: colors.surface },
  pendingItem: { position: 'relative' },
  pendingThumb: { width: 56, height: 56, borderRadius: 8, backgroundColor: colors.border },
  videoThumb: { backgroundColor: '#334155', alignItems: 'center', justifyContent: 'center' },
  remove: { position: 'absolute', top: -6, right: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: '#0f172a', alignItems: 'center', justifyContent: 'center' },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, padding: space.sm, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, minHeight: 44, maxHeight: 120, borderRadius: 22, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, paddingHorizontal: space.lg, paddingTop: 11, paddingBottom: 11, fontSize: 15, color: colors.text },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.4 },
});
