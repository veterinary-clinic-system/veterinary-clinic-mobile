// Badge tones for statuses - the React Native counterpart of the web's
// APPOINTMENT_STATUS_TONE / INVOICE_STATUS_VARIANT / vaccinationDueClasses.
import { AppointmentStatus, InvoiceStatus, PriorityColor, VaccinationDueStatus } from '@/types/enums';
import type { Tone } from '@/ui';
import { startOfVnDay } from '@/utils/format';

export const TRIAGE_COLOR_HEX: Record<PriorityColor, string> = {
  [PriorityColor.RED]: '#dc2626',
  [PriorityColor.ORANGE]: '#ea580c',
  [PriorityColor.YELLOW]: '#ca8a04',
  [PriorityColor.BLUE]: '#2563eb',
  [PriorityColor.GREEN]: '#16a34a',
};

export const TRIAGE_TONE: Record<PriorityColor, Tone> = {
  [PriorityColor.RED]: 'danger',
  [PriorityColor.ORANGE]: 'warning',
  [PriorityColor.YELLOW]: 'warning',
  [PriorityColor.BLUE]: 'info',
  [PriorityColor.GREEN]: 'success',
};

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

// PENDING/CONFIRMED of an earlier day is no longer "upcoming": the backend cancels or
// marks it no-show hourly, and this sorts it there already so the tab never lags.
export function appointmentGroupOf(
  status: AppointmentStatus,
  startAt: string,
  now: Date = new Date(),
): AppointmentGroup {
  if (status === AppointmentStatus.COMPLETED) return 'completed';
  if (status === AppointmentStatus.CANCELLED || status === AppointmentStatus.NO_SHOW) return 'cancelled';
  const startOfToday = startOfVnDay(now);
  const missed =
    (status === AppointmentStatus.PENDING || status === AppointmentStatus.CONFIRMED) &&
    new Date(startAt) < startOfToday;
  return missed ? 'cancelled' : 'upcoming';
}

export function canCancel(status: AppointmentStatus): boolean {
  return status === AppointmentStatus.PENDING || status === AppointmentStatus.CONFIRMED;
}
