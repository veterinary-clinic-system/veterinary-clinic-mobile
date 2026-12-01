// One appointment in a list - mirrors veterinary-clinic-web/src/zones/owner/components/AppointmentList.tsx.
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Appointment } from '@/types/models';
import { Badge, Card, colors, space } from '@/ui';
import {
  paymentMethodSummaryLabel,
  paymentStatusLabel,
  paymentStatusTone,
} from '@/utils/appointment-payment';
import { formatDate, formatTime } from '@/utils/format';
import { APPOINTMENT_STATUS_LABEL_VI } from '@/utils/labels';
import { petDisplayName } from '@/utils/pet-input';
import { APPOINTMENT_STATUS_TONE } from '@/utils/tones';

export function AppointmentRow({ appointment }: { appointment: Appointment }) {
  const service = appointment.service?.item.itemName ?? 'Khám thú y';
  const doctorName = appointment.doctor?.fullName?.trim();
  const paymentLabel = paymentStatusLabel(appointment.paymentSummary, appointment.status);
  const paymentTone = paymentStatusTone(appointment.paymentSummary);
  const paymentMethodLabel = paymentMethodSummaryLabel(appointment.paymentSummary);

  return (
    <Card
      onPress={() => router.push(`/appointments/${appointment.id}`)}
      accessibilityLabel={`${service}, ${formatTime(appointment.startAt)} ${formatDate(appointment.startAt)}`}
      style={styles.card}
    >
      <View style={styles.when}>
        <Text style={styles.time}>{formatTime(appointment.startAt)}</Text>
        <Text style={styles.date}>{formatDate(appointment.startAt)}</Text>
      </View>
      <View style={styles.body}>
        <Text style={styles.service} numberOfLines={2}>
          {service}
        </Text>
        <View style={styles.badges}>
          <Badge
            label={APPOINTMENT_STATUS_LABEL_VI[appointment.status] ?? appointment.status}
            tone={APPOINTMENT_STATUS_TONE[appointment.status] ?? 'neutral'}
          />
          {paymentLabel ? <Badge label={paymentLabel} tone={paymentTone} /> : null}
        </View>
        {appointment.pet ? <Meta icon="paw-outline" text={petDisplayName(appointment.pet)} /> : null}
        {doctorName ? (
          <Meta icon="medkit-outline" text={doctorName} />
        ) : (
          <Text style={styles.unassigned}>Chưa chỉ định bác sĩ</Text>
        )}
        {appointment.branch?.branchName ? (
          <Meta icon="business-outline" text={appointment.branch.branchName} lines={2} />
        ) : null}
        {paymentMethodLabel ? <Meta icon="card-outline" text={paymentMethodLabel} /> : null}
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.muted} />
    </Card>
  );
}

function Meta({
  icon,
  text,
  lines = 1,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
  lines?: number;
}) {
  return (
    <View style={styles.meta}>
      <Ionicons name={icon} size={14} color={colors.muted} />
      <Text style={styles.metaText} numberOfLines={lines}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  when: { width: 92, alignItems: 'center', borderRightWidth: 1, borderRightColor: colors.border, paddingRight: space.md },
  time: { fontSize: 18, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  date: { fontSize: 12, color: colors.muted, fontVariant: ['tabular-nums'] },
  body: { flex: 1, gap: 4 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  service: { fontSize: 15, fontWeight: '600', color: colors.text },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { fontSize: 13, color: colors.muted, flexShrink: 1 },
  unassigned: { fontSize: 13, color: colors.muted, fontStyle: 'italic' },
});
