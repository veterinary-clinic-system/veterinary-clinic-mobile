// Chủ nuôi tự thanh toán hoá đơn "Chưa thanh toán" bằng mã VietQR (trước đây chỉ là chữ tĩnh,
// API tạo QR chỉ mở cho thu ngân). Mirrors veterinary-clinic-web/src/zones/owner/pet-profile/InvoicePayButton.tsx.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { appointmentsApi } from '@/api/appointments.api';
import { SepayQrDetails } from '@/components/SepayQrDetails';
import { describeError } from '@/lib/errors';
import { PaymentStatus } from '@/types/enums';
import { Button, colors, space } from '@/ui';

export function InvoicePayButton({
  invoiceId,
  petId,
  appointmentId,
  title = 'Thanh toán QR',
}: {
  invoiceId: string;
  petId?: string;
  appointmentId?: string;
  title?: string;
}) {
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
    if (!paid) return;
    if (petId) void queryClient.invalidateQueries({ queryKey: ['pets', petId] });
    if (appointmentId) void queryClient.invalidateQueries({ queryKey: ['appointments', appointmentId] });
    void queryClient.invalidateQueries({ queryKey: ['appointments', 'mine'] });
  }, [paid, petId, appointmentId, queryClient]);

  if (paid) return <Text style={styles.success}>Đã thanh toán, cảm ơn bạn!</Text>;

  if (!ticket) {
    return (
      <View style={styles.stack}>
        <Button title={title} onPress={() => ticketMutation.mutate()} loading={ticketMutation.isPending} />
        {ticketMutation.isError ? (
          <Text style={styles.error}>{describeError(ticketMutation.error, 'Chưa tạo được mã thanh toán.')}</Text>
        ) : null}
      </View>
    );
  }

  return (
    <SepayQrDetails
      ticket={ticket}
      accessibilityLabel={`Mã QR thanh toán hóa đơn ${ticket.invoiceCode}`}
    />
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.xs },
  success: { color: colors.success, fontWeight: '600' },
  error: { color: colors.danger, fontSize: 12 },
});
