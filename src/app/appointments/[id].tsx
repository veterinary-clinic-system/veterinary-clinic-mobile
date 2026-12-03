// Mirrors veterinary-clinic-web/src/zones/owner/pages/MyAppointmentDetailPage.tsx
// (+ CancelAppointmentDialog and MessageDoctorButton).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { appointmentsApi } from '@/api/appointments.api';
import { messagingApi, messagingKeys } from '@/api/messaging.api';
import { InfoRows } from '@/components/InfoRows';
import { describeError } from '@/lib/errors';
import { MESSAGEABLE_APPOINTMENT_STATUSES } from '@/messaging/shared';
import { InvoicePayButton } from '@/pets/InvoicePayButton';
import { AppointmentStatus, COMMON_SYMPTOM_LABEL_VI, PRIORITY_COLOR_LABEL_VI } from '@/types/enums';
import { Appointment } from '@/types/models';
import { Badge, Button, Card, colors, ErrorState, Field, Loading, radius, space } from '@/ui';
import {
  canPayAppointment,
  paymentMethodSummaryLabel,
  paymentStatusLabel,
  paymentStatusTone,
} from '@/utils/appointment-payment';
import { formatCurrency, formatDateTime, formatWeekdayDateTimeVN } from '@/utils/format';
import { APPOINTMENT_STATUS_LABEL_VI } from '@/utils/labels';
import { petDisplayName } from '@/utils/pet-input';
import { APPOINTMENT_STATUS_TONE, canCancel, TRIAGE_TONE } from '@/utils/tones';

const MIN_REASON_LENGTH = 3;

export default function AppointmentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [cancelOpen, setCancelOpen] = useState(false);
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['appointments', id],
    queryFn: () => appointmentsApi.getOne(id),
    enabled: !!id,
  });

  const openChat = useMutation({
    mutationFn: (doctorId: string) => messagingApi.open({ doctorId }),
    onSuccess: (conversation) => {
      void queryClient.invalidateQueries({
        queryKey: messagingKeys.conversations(),
      });
      router.push(`/messages/${conversation.id}`);
    },
  });

  if (query.isLoading) return <Loading />;
  if (query.isError || !query.data) {
    return (
      <ErrorState
        message={describeError(query.error, 'Lịch hẹn không tồn tại, hoặc không thuộc về tài khoản của bạn.')}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const a = query.data;
  const status = a.status;
  const cancellable = canCancel(status);
  const service = a.service?.item.itemName ?? 'Khám thú y';
  const hasSymptoms =
    a.commonSymptoms.length > 0 || !!a.otherSymptoms || a.photoUrls.length > 0 || a.videoUrls.length > 0;
  const payment = a.paymentSummary;
  const paymentLabel = paymentStatusLabel(payment, status);
  const paymentTone = paymentStatusTone(payment);
  const paymentMethodLabel = paymentMethodSummaryLabel(payment, { detailed: true });
  const payable = canPayAppointment(a);

  return (
    <>
      <Stack.Screen options={{ title: 'Chi tiết lịch hẹn' }} />
      <ScrollView
        contentContainerStyle={[
          styles.page,
          { paddingBottom: Math.max(insets.bottom, space.lg) + space.xl },
        ]}
      >
        <View style={styles.head}>
          <Text style={styles.title}>{formatWeekdayDateTimeVN(a.startAt)}</Text>
          <Text style={styles.muted}>
            {service}
            {a.pet ? ` · ${petDisplayName(a.pet)}` : ''}
          </Text>
          <View style={styles.chips}>
            <Badge
              label={APPOINTMENT_STATUS_LABEL_VI[status]}
              tone={APPOINTMENT_STATUS_TONE[status] ?? 'neutral'}
            />
            {paymentLabel ? <Badge label={paymentLabel} tone={paymentTone} /> : null}
            {a.priorityColor ? (
              <Badge
                label={PRIORITY_COLOR_LABEL_VI[a.priorityColor]}
                tone={TRIAGE_TONE[a.priorityColor] ?? 'neutral'}
              />
            ) : null}
          </View>
        </View>

        <View style={styles.actions}>
          {cancellable && (
            <Button title="Huỷ lịch hẹn" variant="secondary" onPress={() => setCancelOpen(true)} />
          )}
          {MESSAGEABLE_APPOINTMENT_STATUSES.includes(status) && a.doctorId ? (
            <Button
              title="Nhắn tin cho bác sĩ"
              variant="secondary"
              loading={openChat.isPending}
              onPress={() => openChat.mutate(a.doctorId)}
            />
          ) : null}
          {!cancellable && (
            <Button
              title="Đặt lịch mới cho bé này"
              onPress={() =>
                router.push({
                  pathname: '/booking',
                  params: { petId: a.petId },
                })
              }
            />
          )}
          {a.branch?.phone ? (
            <Button
              title={`Gọi chi nhánh ${a.branch.phone}`}
              variant="ghost"
              onPress={() => void Linking.openURL(`tel:${a.branch!.phone.replace(/\s/g, '')}`)}
            />
          ) : null}
          {openChat.isError ? <Text style={styles.error}>{describeError(openChat.error)}</Text> : null}
        </View>

        {a.cancelledAt ? (
          <View style={styles.alert}>
            <Text style={styles.alertTitle}>
              {status === AppointmentStatus.NO_SHOW ? 'Ghi nhận không đến' : 'Lịch hẹn đã huỷ'}
            </Text>
            <Text style={styles.body}>{a.cancelReason ?? 'Không có lý do được ghi lại.'}</Text>
          </View>
        ) : null}

        <Card>
          <Text style={styles.cardTitle}>Thông tin buổi khám</Text>
          <InfoRows
            rows={[
              { label: 'Chi nhánh', value: a.branch?.branchName },
              { label: 'Địa chỉ', value: a.branch?.address },
              {
                label: 'Bác sĩ',
                value: a.doctor?.fullName ?? 'Phòng khám sắp xếp',
              },
              { label: 'Dịch vụ', value: a.service?.item.itemName },
              {
                label: 'Giá tham khảo',
                value:
                  a.service?.item.unitPrice !== undefined ? formatCurrency(a.service.item.unitPrice) : null,
              },
              { label: 'Kết thúc dự kiến', value: formatDateTime(a.endAt) },
            ]}
          />
        </Card>

        {payment?.invoiceId || paymentLabel ? (
          <Card>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>Thanh toán</Text>
              {paymentLabel ? <Badge label={paymentLabel} tone={paymentTone} /> : null}
            </View>
            {payment?.invoiceId ? (
              <>
                <InfoRows
                  rows={[
                    { label: 'Mã hóa đơn', value: payment.invoiceCode },
                    { label: 'Phương thức', value: paymentMethodLabel ?? 'Chưa ghi nhận' },
                    { label: 'Tổng cộng', value: formatCurrency(payment.totalAmount) },
                    { label: 'Đã thanh toán', value: formatCurrency(payment.paidAmount) },
                    ...(payment.remainingAmount > 0
                      ? [{ label: 'Còn lại', value: formatCurrency(payment.remainingAmount) }]
                      : []),
                    ...(payment.paidAt ? [{ label: 'Thanh toán lúc', value: formatDateTime(payment.paidAt) }] : []),
                  ]}
                />
                {payable ? (
                  <InvoicePayButton
                    invoiceId={payment.invoiceId}
                    petId={a.petId}
                    appointmentId={a.id}
                    title="Thanh toán bằng mã QR"
                  />
                ) : null}
              </>
            ) : (
              <Text style={styles.muted}>
                Chưa xuất hóa đơn cho lịch hẹn này. Hóa đơn sẽ được tạo khi bạn thanh toán trước hoặc hoàn tất buổi khám.
              </Text>
            )}
          </Card>
        ) : null}

        <Card onPress={a.petId ? () => router.push(`/pets/${a.petId}`) : undefined}>
          <Text style={styles.cardTitle}>Thú cưng</Text>
          <InfoRows
            rows={[
              { label: 'Tên', value: a.pet ? petDisplayName(a.pet) : null },
              { label: 'Giống', value: a.pet?.breed?.breedName },
              { label: 'Loài', value: a.pet?.breed?.species?.speciesName },
            ]}
          />
          {a.petId ? <Text style={styles.link}>Xem hồ sơ ›</Text> : null}
        </Card>

        <Card>
          <Text style={styles.cardTitle}>Triệu chứng đã khai</Text>
          {!hasSymptoms ? (
            <Text style={styles.muted}>Không có mô tả triệu chứng.</Text>
          ) : (
            <>
              <View style={styles.chips}>
                {a.commonSymptoms.map((s) => (
                  <Badge key={s} label={COMMON_SYMPTOM_LABEL_VI[s]} />
                ))}
              </View>
              {a.otherSymptoms ? <Text style={styles.body}>{a.otherSymptoms}</Text> : null}
              <View style={styles.chips}>
                {a.photoUrls.map((url, i) => (
                  <Pressable
                    key={url}
                    accessibilityLabel={`Ảnh triệu chứng ${i + 1}`}
                    onPress={() => void Linking.openURL(url)}
                  >
                    <Image source={{ uri: url }} style={styles.thumb} contentFit="cover" />
                  </Pressable>
                ))}
              </View>
              {a.videoUrls.map((url, i) => (
                <Text key={url} style={styles.link} onPress={() => void Linking.openURL(url)}>
                  Xem video {i + 1}
                </Text>
              ))}
            </>
          )}
        </Card>

        <Card>
          <Text style={styles.cardTitle}>Diễn biến</Text>
          <Timeline appointment={a} />
        </Card>
      </ScrollView>

      <CancelSheet
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        appointmentId={a.id}
        summary={`${formatDateTime(a.startAt)} · ${service}`}
      />
    </>
  );
}

function Timeline({ appointment: a }: { appointment: Appointment }) {
  const entries: {
    id: string;
    time: string;
    title: string;
    detail?: string | null;
    color: string;
  }[] = [
    {
      id: 'start',
      time: formatDateTime(a.startAt),
      title: 'Giờ hẹn khám',
      detail: a.service?.item.itemName,
      color: colors.primary,
    },
    {
      id: 'end',
      time: formatDateTime(a.endAt),
      title: 'Dự kiến kết thúc',
      color: colors.border,
    },
  ];
  if (a.cancelledAt) {
    entries.push({
      id: 'cancelled',
      time: formatDateTime(a.cancelledAt),
      title: a.status === AppointmentStatus.NO_SHOW ? 'Ghi nhận không đến' : 'Lịch hẹn đã huỷ',
      detail: [
        a.cancelledBy?.fullName && `Thực hiện bởi: ${a.cancelledBy.fullName}`,
        a.cancelReason && `Lý do: ${a.cancelReason}`,
      ]
        .filter(Boolean)
        .join('\n'),
      color: colors.danger,
    });
  } else if (a.status === AppointmentStatus.COMPLETED) {
    entries.push({
      id: 'done',
      time: formatDateTime(a.endAt),
      title: 'Buổi khám đã hoàn tất',
      detail: 'Chẩn đoán và đơn thuốc đã được lưu vào hồ sơ của bé.',
      color: colors.success,
    });
  }
  return (
    <View style={styles.timeline}>
      {entries.map((e) => (
        <View key={e.id} style={styles.tlRow}>
          <View style={[styles.dot, { backgroundColor: e.color }]} />
          <View style={styles.flex}>
            <Text style={styles.muted}>{e.time}</Text>
            <Text style={styles.strong}>{e.title}</Text>
            {e.detail ? <Text style={styles.body}>{e.detail}</Text> : null}
          </View>
        </View>
      ))}
    </View>
  );
}

function CancelSheet({
  open,
  onClose,
  appointmentId,
  summary,
}: {
  open: boolean;
  onClose: () => void;
  appointmentId: string;
  summary: string;
}) {
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const mutation = useMutation({
    mutationFn: (value: string) => appointmentsApi.cancel(appointmentId, value),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['appointments'] });
      setReason('');
      setTouched(false);
      onClose();
    },
  });
  const tooShort = reason.trim().length < MIN_REASON_LENGTH;

  const close = () => {
    if (mutation.isPending) return;
    setTouched(false);
    mutation.reset();
    onClose();
  };

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
      {/* A Modal is its own window on Android: it does not resize for the keyboard by itself. */}
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Đóng" />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, space.lg) + space.md }]}>
          <Text style={styles.cardTitle}>Huỷ lịch hẹn</Text>
          <Text style={styles.body}>
            Bạn sắp huỷ lịch hẹn <Text style={styles.strong}>{summary}</Text>. Khung giờ này sẽ được trả lại
            cho khách khác, và bạn cần đặt lại nếu đổi ý.
          </Text>
          <Field
            label="Lý do huỷ"
            multiline
            value={reason}
            onChangeText={setReason}
            onBlur={() => setTouched(true)}
            placeholder="Ví dụ: bận đột xuất, bé đã khoẻ lại, muốn đổi sang chi nhánh khác..."
            error={touched && tooShort ? `Vui lòng nhập ít nhất ${MIN_REASON_LENGTH} ký tự.` : null}
          />
          {mutation.isError ? (
            <Text style={styles.error}>
              {describeError(mutation.error, 'Không huỷ được lịch hẹn. Vui lòng thử lại.')}
            </Text>
          ) : null}
          <Button
            title="Huỷ lịch hẹn"
            variant="danger"
            loading={mutation.isPending}
            onPress={() => {
              setTouched(true);
              if (!tooShort) mutation.mutate(reason.trim());
            }}
          />
          <Button title="Giữ lịch hẹn" variant="secondary" onPress={close} disabled={mutation.isPending} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { padding: space.lg, gap: space.md },
  head: { gap: space.xs },
  title: { fontSize: 20, fontWeight: '700', color: colors.text },
  actions: { gap: space.sm },
  alert: {
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.md,
    padding: space.md,
    gap: 4,
  },
  alertTitle: { fontWeight: '700', color: colors.danger },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  thumb: {
    width: 88,
    height: 88,
    borderRadius: 8,
    backgroundColor: colors.border,
  },
  timeline: { gap: space.md },
  tlRow: { flexDirection: 'row', gap: space.md },
  dot: { width: 12, height: 12, borderRadius: 6, marginTop: 4 },
  flex: { flex: 1, gap: 2 },
  strong: { fontSize: 15, fontWeight: '600', color: colors.text },
  body: { fontSize: 14, color: colors.text },
  muted: { fontSize: 13, color: colors.muted },
  link: { fontSize: 14, color: colors.primaryDark, fontWeight: '600' },
  error: { color: colors.danger, fontSize: 14 },
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.4)' },
  sheet: {
    backgroundColor: colors.surface,
    padding: space.xl,
    gap: space.md,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
});
