// Mirrors veterinary-clinic-web/src/zones/owner/pet-profile/HealthRecordTab.tsx.
import { useQuery } from '@tanstack/react-query';
import { ReactNode } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { petsApi } from '@/api/pets.api';
import { describeError } from '@/lib/errors';
import { InvoiceStatus, VACCINATION_DUE_STATUS_LABEL_VI } from '@/types/enums';
import { Badge, Card, colors, ErrorState, Loading, space } from '@/ui';
import { formatCurrency, formatDate, formatDateTime } from '@/utils/format';
import { INVOICE_STATUS_LABEL_VI, LAB_TEST_STATUS_LABEL_VI, PAYMENT_METHOD_LABEL_VI } from '@/utils/labels';
import { INVOICE_STATUS_TONE, VACCINATION_DUE_TONE } from '@/utils/tones';

import { InvoicePayButton } from './InvoicePayButton';

export function HealthRecord({ petId }: { petId: string }) {
  const query = useQuery({
    queryKey: ['pets', petId, 'owner-health-record'],
    queryFn: () => petsApi.ownerHealthRecord(petId),
  });

  if (query.isLoading) return <Loading />;
  if (query.isError || !query.data) {
    return <ErrorState message={describeError(query.error)} onRetry={() => void query.refetch()} />;
  }

  const { vaccinations, prescriptions, labTests, invoices } = query.data;

  return (
    <View style={styles.stack}>
      <Section title="Sổ tiêm chủng" empty={vaccinations.length === 0}>
        {vaccinations.map(({ vaccination, dueStatus }) => (
          <View key={vaccination.id} style={styles.item}>
            <Text style={styles.strong}>
              {vaccination.vaccine?.item.itemName ?? 'Vaccine'} · Mũi {vaccination.doseNumber}
              {vaccination.vaccine ? `/${vaccination.vaccine.doseCount}` : ''}
            </Text>
            <Text style={styles.muted}>
              Tiêm ngày {formatDate(vaccination.vaccinatedAt)}
              {vaccination.doctor?.fullName ? ` · ${doctorLabel(vaccination.doctor.fullName)}` : ''}
            </Text>
            <Badge
              tone={VACCINATION_DUE_TONE[dueStatus]}
              label={
                vaccination.nextDueDate
                  ? `${VACCINATION_DUE_STATUS_LABEL_VI[dueStatus]} ${formatDate(vaccination.nextDueDate)}`
                  : VACCINATION_DUE_STATUS_LABEL_VI.NONE
              }
            />
            {vaccination.vaccine?.diseasePrevented ? (
              <Text style={styles.body}>Phòng bệnh: {vaccination.vaccine.diseasePrevented}</Text>
            ) : null}
            {vaccination.notes ? <Text style={styles.muted}>{vaccination.notes}</Text> : null}
          </View>
        ))}
      </Section>

      <Section title="Đơn thuốc" empty={prescriptions.length === 0}>
        {prescriptions.map((p) => (
          <View key={p.prescriptionId} style={styles.item}>
            <Text style={styles.strong}>{formatDateTime(p.examinedAt)}</Text>
            <Text style={styles.muted}>{doctorLabel(p.doctorName)}</Text>
            {p.items.map((item) => (
              <View key={item.id} style={styles.drug}>
                <Text style={styles.body}>
                  <Text style={styles.strong}>{item.medicationName}</Text>
                  {` · ${item.dosage}${item.unit ? ` (${item.unit})` : ''} · ${item.durationDays} ngày`}
                </Text>
                {item.instructions ? <Text style={styles.muted}>{item.instructions}</Text> : null}
              </View>
            ))}
            {p.notes ? <Text style={styles.muted}>Ghi chú: {p.notes}</Text> : null}
          </View>
        ))}
      </Section>

      <Section title="Kết quả xét nghiệm" empty={labTests.length === 0}>
        {labTests.map((test) => (
          <View key={test.labTestId} style={styles.item}>
            <Text style={styles.strong}>{test.testName}</Text>
            <Text style={styles.muted}>Chỉ định {formatDateTime(test.orderedAt)}</Text>
            <Badge label={LAB_TEST_STATUS_LABEL_VI[test.status]} />
            <Text style={test.resultText ? styles.body : styles.muted}>
              {test.resultText ?? 'Chưa có kết quả dạng văn bản.'}
            </Text>
            {test.resultFileUrls.map((url, index) => (
              <Text key={url} style={styles.link} onPress={() => void Linking.openURL(url)}>
                Xem tệp kết quả {index + 1}
              </Text>
            ))}
          </View>
        ))}
      </Section>

      <Section title="Hóa đơn khám bệnh" empty={invoices.length === 0}>
        {invoices.map((invoice) => (
          <View key={invoice.invoiceId} style={[styles.item, styles.invoice]}>
            <View style={styles.flex}>
              <Text style={styles.strong}>{formatCurrency(invoice.totalAmount)}</Text>
              <Text style={styles.muted}>
                Ngày khám {formatDateTime(invoice.visitedAt)}
                {invoice.paymentMethod ? ` · ${PAYMENT_METHOD_LABEL_VI[invoice.paymentMethod]}` : ''}
              </Text>
            </View>
            <Badge label={INVOICE_STATUS_LABEL_VI[invoice.status]} tone={INVOICE_STATUS_TONE[invoice.status]} />
            {invoice.status === InvoiceStatus.PENDING && !invoice.paid ? (
              <View style={styles.payRow}>
                <InvoicePayButton invoiceId={invoice.invoiceId} petId={petId} />
              </View>
            ) : null}
          </View>
        ))}
      </Section>
    </View>
  );
}

/** Seed/staff names may already carry the "BS." title - don't print it twice. */
function doctorLabel(name: string | null | undefined): string {
  if (!name) return 'BS. Chưa cập nhật';
  return /^(BS|Bác sĩ)/i.test(name.trim()) ? name : `BS. ${name}`;
}

function Section({ title, empty, children }: { title: string; empty: boolean; children: ReactNode }) {
  return (
    <Card>
      <Text style={styles.sectionTitle}>{title}</Text>
      {empty ? <Text style={styles.muted}>Chưa có dữ liệu.</Text> : <View style={styles.stack}>{children}</View>}
    </Card>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.md },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  item: { gap: 4, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.md },
  invoice: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
  payRow: { width: '100%' },
  flex: { flex: 1, gap: 2 },
  drug: { gap: 2, paddingLeft: space.sm },
  strong: { fontSize: 15, fontWeight: '600', color: colors.text },
  body: { fontSize: 14, color: colors.text },
  muted: { fontSize: 13, color: colors.muted },
  link: { fontSize: 14, color: colors.primaryDark, fontWeight: '600' },
});
