import { AppointmentStatus, InvoiceStatus, PaymentMethod } from '@/types/enums';
import { Appointment, AppointmentPaymentSummary } from '@/types/models';
import type { Tone } from '@/ui';
import { PAYMENT_METHOD_LABEL_VI } from '@/utils/labels';

export const APPOINTMENT_PAYMENT_METHOD_LABEL_VI: Record<PaymentMethod, string> = {
  [PaymentMethod.CASH]: 'Tiền mặt',
  [PaymentMethod.E_WALLET]: 'Ví điện tử',
  [PaymentMethod.CREDIT_CARD]: 'Thẻ tín dụng',
  [PaymentMethod.BANK_TRANSFER]: 'Chuyển khoản',
  [PaymentMethod.QR]: 'Chuyển khoản SePay',
};

export function paymentStatusLabel(
  summary?: AppointmentPaymentSummary | null,
  appointmentStatus?: AppointmentStatus,
): string | null {
  const closedWithoutInvoice =
    !summary?.invoiceId &&
    (appointmentStatus === AppointmentStatus.CANCELLED ||
      appointmentStatus === AppointmentStatus.NO_SHOW);
  if (closedWithoutInvoice) {
    return null;
  }
  if (!summary || !summary.invoiceId || !summary.status) {
    return 'Chưa xuất hóa đơn';
  }
  switch (summary.status) {
    case InvoiceStatus.PENDING:
      return 'Chưa thanh toán';
    case InvoiceStatus.PARTIALLY_PAID:
      return 'Thanh toán một phần';
    case InvoiceStatus.PAID:
      return 'Đã thanh toán';
    case InvoiceStatus.CANCELLED:
      return 'Đã hủy';
    case InvoiceStatus.REFUNDED:
      return 'Đã hoàn tiền';
    default:
      return 'Chưa xuất hóa đơn';
  }
}

export function paymentStatusTone(summary?: AppointmentPaymentSummary | null): Tone {
  if (!summary || !summary.invoiceId || !summary.status) {
    return 'neutral';
  }
  switch (summary.status) {
    case InvoiceStatus.PAID:
      return 'success';
    case InvoiceStatus.PENDING:
    case InvoiceStatus.PARTIALLY_PAID:
      return 'warning';
    case InvoiceStatus.REFUNDED:
      return 'danger';
    case InvoiceStatus.CANCELLED:
    default:
      return 'neutral';
  }
}

export function paymentMethodSummaryLabel(
  summary?: AppointmentPaymentSummary | null,
  options?: { detailed?: boolean },
): string | null {
  if (!summary) return null;
  const rawList =
    summary.paymentMethods && summary.paymentMethods.length > 0
      ? summary.paymentMethods
      : summary.paymentMethod
        ? [summary.paymentMethod]
        : [];
  const unique = Array.from(new Set(rawList));
  if (unique.length === 0) return null;
  if (unique.length === 1) {
    const method = unique[0];
    return APPOINTMENT_PAYMENT_METHOD_LABEL_VI[method] ?? PAYMENT_METHOD_LABEL_VI[method] ?? method;
  }
  if (options?.detailed) {
    const names = unique.map((m) => APPOINTMENT_PAYMENT_METHOD_LABEL_VI[m] ?? PAYMENT_METHOD_LABEL_VI[m] ?? m);
    return `Nhiều phương thức (${names.join(', ')})`;
  }
  return 'Nhiều phương thức';
}

export function canPayAppointment(appointment: Appointment): boolean {
  const summary = appointment.paymentSummary;
  if (!summary || !summary.invoiceId || summary.paid) return false;
  if (
    appointment.status === AppointmentStatus.CANCELLED ||
    appointment.status === AppointmentStatus.NO_SHOW
  ) {
    return false;
  }
  return (
    summary.status === InvoiceStatus.PENDING &&
    summary.paidAmount <= 0 &&
    summary.remainingAmount > 0
  );
}
