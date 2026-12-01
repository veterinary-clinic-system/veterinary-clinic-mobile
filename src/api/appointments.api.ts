// Owner subset of veterinary-clinic-web/src/api/appointments.api.ts (staff-only routes dropped).
import { apiClient } from './client';
import { PaymentStatus } from '@/types/enums';
import {
  Appointment,
  CommonSymptom,
  DayAvailability,
} from '@/types/models';

export interface CreateBookingPayload {
  phone: string;
  ownerFullName?: string;
  email?: string;
  petId?: string;
  newPet?: {
    name: string;

    speciesId?: string;
    breedId: string;
    gender: string;
    weight?: number;
    birthDate?: string;
  };
  branchId: string;

  doctorId?: string;
  serviceId: string;
  startAt: string;
  commonSymptoms?: CommonSymptom[];
  otherSymptoms?: string;
  photoUrls?: string[];
  videoUrls?: string[];
  address?: string;
}

export interface SepayQrTicket {
  paymentId: string;
  invoiceId: string;
  invoiceCode: string;
  amount: number;
  qrImageUrl: string;
  transferContent: string;
  accountNumber: string;
  bankCode: string;
  bankName?: string | null;
}

const KNOWN_BANK_NAMES: Record<string, string> = {
  TCB: 'Techcombank',
  VCB: 'Vietcombank',
  MB: 'MB Bank',
  BIDV: 'BIDV',
  ICB: 'VietinBank',
  ACB: 'ACB',
  TPB: 'TPBank',
  VPB: 'VPBank',
  STB: 'Sacombank',
  AGR: 'Agribank',
};

export function formatBankDisplay(bankName?: string | null, bankCode?: string | null): string {
  const code = bankCode?.trim().toUpperCase() || '';
  const name = bankName?.trim() || (code ? KNOWN_BANK_NAMES[code] ?? '' : '');
  if (name && code) {
    return name.toUpperCase().includes(`(${code})`) ? name : `${name} (${code})`;
  }
  return name || code || 'Ngân hàng thụ hưởng';
}

export const appointmentsApi = {
  createPublicBooking: (payload: CreateBookingPayload) =>
    apiClient.post<Appointment>('/appointments', payload).then((r) => r.data),
  createPublicCheckout: (appointmentId: string, phone: string) =>
    apiClient
      .post<SepayQrTicket>(`/appointments/${appointmentId}/checkout`, { phone })
      .then((r) => r.data),
  publicCalendar: (branchId: string, doctorId: string | undefined, weekOf?: string) =>
    apiClient
      .get<DayAvailability[]>('/appointments/calendar/public', {
        params: { branchId, doctorId: doctorId || undefined, weekOf },
      })
      .then((r) => r.data),
  mine: () => apiClient.get<Appointment[]>('/appointments/mine').then((r) => r.data),
  getOne: (id: string) => apiClient.get<Appointment>(`/appointments/${id}`).then((r) => r.data),
  /** Status of the booking deposit QR (same route the web polls after booking). */
  publicPaymentStatus: (paymentId: string) =>
    apiClient
      .get<{ status: PaymentStatus; paidAt: string | null }>(`/billing/sepay/public/tickets/${paymentId}`)
      .then((r) => r.data),
  /** Chủ nuôi tự tạo mã VietQR cho hoá đơn chưa thanh toán của chính mình. */
  createOwnerInvoiceQr: (invoiceId: string) =>
    apiClient.post<SepayQrTicket>(`/billing/sepay/mine/invoices/${invoiceId}/qr`).then((r) => r.data),
  cancel: (id: string, reason: string) =>
    apiClient.post<Appointment>(`/appointments/${id}/cancel`, { reason }).then((r) => r.data),
};
