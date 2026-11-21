// Chủ nuôi tự thanh toán hoá đơn "Chưa thanh toán" bằng mã VietQR (trước đây chỉ là chữ tĩnh,
// API tạo QR chỉ mở cho thu ngân). Mirrors veterinary-clinic-web/src/zones/owner/pet-profile/InvoicePayButton.tsx.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { appointmentsApi } from '@/api/appointments.api';
import { describeError } from '@/lib/errors';
import { PaymentStatus } from '@/types/enums';
import { Button, colors, space } from '@/ui';
import { formatCurrency } from '@/utils/format';

export function InvoicePayButton({ invoiceId, petId }: { invoiceId: string; petId: string }) {
  const queryClient = useQueryClient();
  const ticketMutation = useMutation({ mutationFn: () => appointmentsApi.createOwnerInvoiceQr(invoiceId) });
  const ticket = ticketMutation.data;

  const statusQuery = useQuery({
    queryKey: ['owner-sepay-ticket', ticket?.paymentId],
    queryFn: () => appointmentsApi.publicPaymentStatus(ticket!.paymentId),
    enabled: !!ticket,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return !status || status === PaymentStatus.PENDING ? 3_000 : false;
    },
  });
  const paid = statusQuery.data?.status === PaymentStatus.SUCCESS;

  useEffect(() => {
    if (paid) void queryClient.invalidateQueries({ queryKey: ['pets', petId] });
  }, [paid, petId, queryClient]);

  if (paid) return <Text style={styles.success}>Đã thanh toán, cảm ơn bạn!</Text>;

  if (!ticket) {
    return (
      <View style={styles.stack}>
        <Button title="Thanh toán" onPress={() => ticketMutation.mutate()} loading={ticketMutation.isPending} />
        {ticketMutation.isError ? (
          <Text style={styles.error}>{describeError(ticketMutation.error, 'Chưa tạo được mã thanh toán.')}</Text>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.qrBox}>
      <Text style={styles.strong}>Quét mã để thanh toán {formatCurrency(ticket.amount)}</Text>
      <Image
        source={{ uri: ticket.qrImageUrl }}
        style={styles.qr}
        contentFit="contain"
        accessibilityLabel={`Mã QR thanh toán hóa đơn ${ticket.invoiceCode}`}
      />
      <Text style={styles.muted}>Nội dung chuyển khoản</Text>
      <Text selectable style={styles.code}>
        {ticket.transferContent}
      </Text>
      <Text style={styles.muted}>Hệ thống tự xác nhận khi nhận được tiền.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.xs },
  qrBox: { alignItems: 'center', gap: space.xs, paddingVertical: space.sm },
  qr: { width: 220, height: 220 },
  strong: { fontWeight: '600', color: colors.text },
  muted: { color: colors.muted, fontSize: 12 },
  code: { fontFamily: 'monospace', fontWeight: '700', color: colors.text },
  success: { color: colors.success, fontWeight: '600' },
  error: { color: colors.danger, fontSize: 12 },
});
