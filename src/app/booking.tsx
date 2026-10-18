// Mirrors veterinary-clinic-web/src/zones/public/pages/BookingPage.tsx (+ BookingSuccess).
import { useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { format, parseISO } from 'date-fns';
import { vi } from 'date-fns/locale';
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { appointmentsApi } from '@/api/appointments.api';
import { StepBranch, StepConfirm, StepDoctor, StepPet, StepSchedule, StepService, StepSymptoms } from '@/booking/steps';
import { BookingForm, LAST_STEP, Step, STEP_LABELS, useBookingForm } from '@/booking/use-booking-form';
import { PaymentStatus } from '@/types/enums';
import { Button, Card, colors, radius, space, KeyboardScreen } from '@/ui';
import { formatCurrency } from '@/utils/format';

export default function BookingScreen() {
  const params = useLocalSearchParams<{ petId?: string; doctorId?: string; branchId?: string; serviceId?: string }>();
  const form = useBookingForm(params);
  const { step, setStep, canProceed, result } = form;
  // Remounting the ScrollView per step (key) starts every step at the top.
  const go = (next: Step) => setStep(next);

  if (result.booking) return <BookingSuccess form={form} />;

  return (
    <>
      <Stack.Screen options={{ title: 'Đặt lịch khám' }} />
      <KeyboardScreen>
        <View style={styles.progressWrap} accessibilityLabel={`Bước ${step} trên 7: ${STEP_LABELS[step - 1]}`}>
          <Text style={styles.stepLabel}>
            BƯỚC {step}/7 · {STEP_LABELS[step - 1].toUpperCase()}
          </Text>
          <View style={styles.progress}>
            <View style={[styles.progressBar, { width: `${(step / 7) * 100}%` }]} />
          </View>
        </View>
        <ScrollView key={step} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
          {step === 1 && <StepBranch branch={form.branch} />}
          {step === 2 && <StepService service={form.service} />}
          {step === 3 && <StepDoctor doctor={form.doctor} branchName={form.branch.selected?.branchName} />}
          {step === 4 && <StepSchedule schedule={form.schedule} service={form.service} />}
          {step === 5 && <StepPet owner={form.owner} pet={form.pet} />}
          {step === 6 && <StepSymptoms symptoms={form.symptoms} />}
          {step === LAST_STEP && <StepConfirm form={form} />}
        </ScrollView>
        <SafeAreaView edges={['bottom']} style={styles.actions}>
          {step > 1 ? (
            <Button title="Quay lại" variant="secondary" onPress={() => go((step - 1) as Step)} style={styles.back} />
          ) : null}
          {step < LAST_STEP ? (
            <Button
              title={`Tiếp: ${STEP_LABELS[step as 1 | 2 | 3 | 4 | 5 | 6]}`}
              disabled={!canProceed}
              onPress={() => go((step + 1) as Step)}
              style={styles.flex}
            />
          ) : (
            <Button
              title={form.payment.option === 'SEPAY_QR' ? 'Đặt lịch & thanh toán' : 'Xác nhận đặt lịch'}
              loading={result.isSubmitting}
              onPress={result.submit}
              style={styles.flex}
            />
          )}
        </SafeAreaView>
      </KeyboardScreen>
    </>
  );
}

function BookingSuccess({ form }: { form: BookingForm }) {
  const appointment = form.result.booking!;
  const { payment } = form;
  const status = useQuery({
    queryKey: ['public-sepay-ticket', payment.ticket?.paymentId],
    queryFn: () => appointmentsApi.publicPaymentStatus(payment.ticket!.paymentId),
    enabled: !!payment.ticket,
    refetchInterval: (q) => (q.state.data?.status === PaymentStatus.PENDING ? 3_000 : false),
  });
  const paid = status.data?.status === PaymentStatus.SUCCESS;

  const rows: [string, string | undefined][] = [
    ['Thời gian', format(parseISO(appointment.startAt), 'HH:mm, EEEE dd/MM/yyyy', { locale: vi })],
    ['Bác sĩ', appointment.doctor?.fullName ?? form.doctor.selected?.fullName ?? 'Phòng khám sắp xếp'],
    ['Chi nhánh', form.branch.selected?.branchName],
    ['Dịch vụ', form.service.selected?.item.itemName],
  ];

  return (
    <>
      <Stack.Screen options={{ title: 'Đặt lịch thành công', headerBackVisible: false }} />
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.successHead}>
          <View style={styles.check}>
            <Text style={styles.checkMark}>✓</Text>
          </View>
          <Text style={styles.title} accessibilityRole="header">
            Đặt lịch thành công
          </Text>
          <Text style={styles.muted}>Mã lịch hẹn: #{appointment.id.slice(0, 8).toUpperCase()}</Text>
        </View>
        <Card>
          {rows.map(([label, value]) => (
            <View key={label} style={styles.row}>
              <Text style={styles.muted}>{label}</Text>
              <Text style={styles.body}>{value ?? '—'}</Text>
            </View>
          ))}
        </Card>

        {payment.option === 'SEPAY_QR' && (
          <Card>
            {payment.isStarting ? (
              <Text style={styles.muted}>Đang tạo mã QR thanh toán...</Text>
            ) : payment.error || !payment.ticket ? (
              <>
                <Text style={styles.error}>{payment.error ?? 'Chưa thể tạo mã QR thanh toán.'}</Text>
                <Button title="Thử mở thanh toán lại" variant="secondary" onPress={() => payment.retry()} />
              </>
            ) : paid ? (
              <>
                <Text style={styles.paid}>Thanh toán thành công</Text>
                <Text style={styles.muted}>Phòng khám đã nhận {formatCurrency(payment.ticket.amount)}.</Text>
              </>
            ) : (
              <>
                <Text style={styles.strong}>Quét mã để thanh toán {formatCurrency(payment.ticket.amount)}</Text>
                <Image
                  source={{ uri: payment.ticket.qrImageUrl }}
                  style={styles.qr}
                  contentFit="contain"
                  accessibilityLabel="Mã QR thanh toán phí đặt lịch"
                />
                <Text style={styles.muted}>Nội dung chuyển khoản</Text>
                <Text style={styles.mono} selectable>
                  {payment.ticket.transferContent}
                </Text>
                <Button
                  title="Sao chép nội dung"
                  variant="secondary"
                  onPress={() => void Clipboard.setStringAsync(payment.ticket!.transferContent)}
                />
                <Text style={styles.muted}>Hệ thống đang tự động chờ xác nhận thanh toán.</Text>
              </>
            )}
          </Card>
        )}

        <Button title="Xem lịch hẹn của tôi" onPress={() => router.replace(`/appointments/${appointment.id}`)} />
        <Button title="Về trang chính" variant="secondary" onPress={() => router.dismissTo('/')} />
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { padding: space.lg, gap: space.lg, paddingBottom: space.xl },
  progressWrap: { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.sm, backgroundColor: colors.background },
  stepLabel: { fontSize: 12, fontWeight: '700', color: colors.primaryDark, letterSpacing: 0.5 },
  progress: { height: 6, borderRadius: radius.pill, backgroundColor: colors.border, overflow: 'hidden' },
  progressBar: { height: 6, backgroundColor: colors.primary },
  actions: {
    flexDirection: 'row',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  back: { minWidth: 110 },
  successHead: { alignItems: 'center', gap: space.sm },
  check: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  checkMark: { fontSize: 32, color: colors.primaryDark, fontWeight: '700' },
  title: { fontSize: 22, fontWeight: '700', color: colors.text },
  row: { gap: 2 },
  strong: { fontSize: 15, fontWeight: '600', color: colors.text },
  body: { fontSize: 15, color: colors.text },
  muted: { fontSize: 13, color: colors.muted },
  error: { fontSize: 14, color: colors.danger },
  paid: { fontSize: 17, fontWeight: '700', color: colors.primaryDark },
  qr: { width: 220, height: 220, alignSelf: 'center' },
  mono: { fontFamily: 'monospace', fontSize: 15, fontWeight: '700', color: colors.text },
});
