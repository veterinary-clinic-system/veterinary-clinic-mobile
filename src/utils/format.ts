const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

const WEEKDAYS_VI = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
];

function toVnShiftedDate(value: string | Date): Date {
  const date = typeof value === 'string' ? new Date(value) : value;
  return new Date(date.getTime() + VN_OFFSET_MS);
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
}

export function formatDate(value: string | Date): string {
  const d = toVnShiftedDate(value);
  return `${pad2(d.getUTCDate())}/${pad2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

export function formatDateTime(value: string | Date): string {
  const d = toVnShiftedDate(value);
  return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())} ${pad2(d.getUTCDate())}/${pad2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

export function formatTime(value: string | Date): string {
  const d = toVnShiftedDate(value);
  return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}

export function formatWeekdayDateTimeVN(value: string | Date): string {
  const d = toVnShiftedDate(value);
  return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}, ${WEEKDAYS_VI[d.getUTCDay()]} ${pad2(d.getUTCDate())}/${pad2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

/**
 * Ngày hôm nay dạng YYYY-MM-DD theo múi giờ Việt Nam (UTC+7).
 */
export function todayLocalIso(date: Date = new Date()): string {
  const d = toVnShiftedDate(date);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}
