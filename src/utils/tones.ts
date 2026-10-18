// Badge tones for statuses - the React Native counterpart of the web's
// APPOINTMENT_STATUS_TONE / INVOICE_STATUS_VARIANT / vaccinationDueClasses.
import { AppointmentStatus, InvoiceStatus, VaccinationDueStatus } from '@/types/enums';
import type { Tone } from '@/ui';

export const APPOINTMENT_STATUS_TONE: Record<AppointmentStatus, Tone> = {
  [AppointmentStatus.PENDING]: 'warning',
  [AppointmentStatus.CONFIRMED]: 'info',
  [AppointmentStatus.CHECKED_IN]: 'info',
  [AppointmentStatus.IN_PROGRESS]: 'primary',
  [AppointmentStatus.COMPLETED]: 'success',
  [AppointmentStatus.CANCELLED]: 'neutral',
  [AppointmentStatus.NO_SHOW]: 'danger',
};

export const INVOICE_STATUS_TONE: Record<InvoiceStatus, Tone> = {
  [InvoiceStatus.PENDING]: 'warning',
  [InvoiceStatus.PARTIALLY_PAID]: 'warning',
  [InvoiceStatus.PAID]: 'success',
  [InvoiceStatus.CANCELLED]: 'neutral',
  [InvoiceStatus.REFUNDED]: 'danger',
};

export const VACCINATION_DUE_TONE: Record<VaccinationDueStatus, Tone> = {
  OVERDUE: 'danger',
  DUE_SOON: 'warning',
  SCHEDULED: 'success',
  NONE: 'neutral',
};

export type AppointmentGroup = 'upcoming' | 'completed' | 'cancelled';

export function appointmentGroupOf(status: AppointmentStatus): AppointmentGroup {
  if (status === AppointmentStatus.COMPLETED) return 'completed';
  if (status === AppointmentStatus.CANCELLED || status === AppointmentStatus.NO_SHOW) return 'cancelled';
  return 'upcoming';
}

export function canCancel(status: AppointmentStatus): boolean {
  return status === AppointmentStatus.PENDING || status === AppointmentStatus.CONFIRMED;
}
