export const VN_TIME_ZONE = 'Asia/Ho_Chi_Minh';

// Việt Nam luôn dùng UTC+7 không có DST; tính offset cố định giúp nhất quán trên cả Hermes/Android/iOS
// mà không phụ thuộc bộ ICU timezone của thiết bị.
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const WEEKDAYS_VI = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
];

const WEEKDAYS_SHORT_VI = ['CN', 'Th 2', 'Th 3', 'Th 4', 'Th 5', 'Th 6', 'Th 7'];

/**
 * Chuyển chuỗi ISO hoặc ngày YYYY-MM-DD sang Date an toàn theo múi giờ Việt Nam.
 * Chuỗi ngày thuần (YYYY-MM-DD) luôn được hiểu là 00:00:00+07:00 để tránh lệch ngày khi thiết bị ở múi giờ khác.
 */
function toDate(value: string | Date): Date {
  if (value instanceof Date) return value;
  if (DATE_ONLY_RE.test(value)) {
    return new Date(`${value}T00:00:00+07:00`);
  }
  return new Date(value);
}

function toVnShiftedDate(value: string | Date): Date {
  return new Date(toDate(value).getTime() + VN_OFFSET_MS);
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatYmd(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`;
}

function splitDateKey(value: string | Date): [number, number, number] {
  const [y, m, d] = toVnDateKey(value).split('-').map(Number);
  return [y, m, d];
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
}

/**
 * Trả về khoá ngày YYYY-MM-DD theo múi giờ Việt Nam (Asia/Ho_Chi_Minh / UTC+7).
 */
export function toVnDateKey(value: string | Date = new Date()): string {
  if (typeof value === 'string' && DATE_ONLY_RE.test(value)) {
    return value;
  }
  const d = toVnShiftedDate(value);
  return formatYmd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/**
 * Phân tích khoá ngày YYYY-MM-DD (hoặc Date/ISO) thành mốc 00:00:00+07:00 của ngày đó tại Việt Nam.
 */
export function parseVnDateKey(value: string | Date): Date {
  return new Date(`${toVnDateKey(value)}T00:00:00+07:00`);
}

/**
 * Mốc bắt đầu ngày hôm nay (00:00:00+07:00) theo múi giờ Việt Nam.
 */
export function startOfVnDay(date: Date = new Date()): Date {
  return parseVnDateKey(todayLocalIso(date));
}

/**
 * Ngày hôm nay dạng YYYY-MM-DD theo múi giờ Việt Nam (UTC+7).
 */
export function todayLocalIso(date: Date = new Date()): string {
  return toVnDateKey(date);
}

export function addVnDays(value: string | Date, days: number): string {
  const [y, m, d] = splitDateKey(value);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  return formatYmd(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate());
}

export function addVnWeeks(value: string | Date, weeks: number): string {
  return addVnDays(value, weeks * 7);
}

/**
 * Thứ trong tuần theo lịch Việt Nam (0 = Chủ Nhật .. 6 = Thứ Bảy).
 */
export function getVnDayOfWeek(value: string | Date): number {
  const [y, m, d] = splitDateKey(value);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Số năm trọn vẹn giữa hai mốc theo lịch Việt Nam (to - from). */
export function diffVnYears(from: string | Date, to: string | Date = new Date()): number {
  const [y1, m1, d1] = splitDateKey(from);
  const [y2, m2, d2] = splitDateKey(to);
  let years = y2 - y1;
  if (m2 < m1 || (m2 === m1 && d2 < d1)) years -= 1;
  return years;
}

/** Số tháng trọn vẹn giữa hai mốc theo lịch Việt Nam (to - from). */
export function diffVnMonths(from: string | Date, to: string | Date = new Date()): number {
  const [y1, m1, d1] = splitDateKey(from);
  const [y2, m2, d2] = splitDateKey(to);
  let months = (y2 - y1) * 12 + (m2 - m1);
  if (d2 < d1) months -= 1;
  return months;
}

/**
 * Chuyển chuỗi người dùng nhập dạng "dd/mm/yyyy" sang "YYYY-MM-DD" theo lịch Việt Nam.
 * Trả về null khi bỏ trống, undefined khi sai định dạng, ngày không hợp lệ hoặc sau hôm nay (VN).
 */
export function parseVnDateInput(display: string, today: Date = new Date()): string | null | undefined {
  const value = display.trim();
  if (!value) return null;
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
  if (!match) return undefined;
  const [, dStr, mStr, yStr] = match;
  const day = Number(dStr);
  const month = Number(mStr);
  const year = Number(yStr);
  const utc = new Date(0);
  utc.setUTCFullYear(year, month - 1, day);
  if (utc.getUTCFullYear() !== year || utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day) {
    return undefined;
  }
  const iso = formatYmd(year, month, day);
  if (iso > todayLocalIso(today)) return undefined;
  return iso;
}

export function formatDate(value: string | Date): string {
  const [y, m, d] = splitDateKey(value);
  return `${pad2(d)}/${pad2(m)}/${String(y).padStart(4, '0')}`;
}

export function formatDayMonth(value: string | Date): string {
  const [, m, d] = splitDateKey(value);
  return `${pad2(d)}/${pad2(m)}`;
}

export function formatTime(value: string | Date): string {
  const d = toVnShiftedDate(value);
  return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}

export function formatDateTime(value: string | Date): string {
  const date = toDate(value);
  return `${formatTime(date)} ${formatDate(date)}`;
}

export function formatWeekday(value: string | Date): string {
  return WEEKDAYS_VI[getVnDayOfWeek(value)];
}

export function formatShortWeekday(value: string | Date): string {
  return WEEKDAYS_SHORT_VI[getVnDayOfWeek(value)];
}

export function formatWeekdayDayMonth(value: string | Date): string {
  return `${formatWeekday(value)} ${formatDayMonth(value)}`;
}

export function formatWeekdayDayMonthLong(value: string | Date): string {
  const [, m, d] = splitDateKey(value);
  return `${formatWeekday(value)}, ${pad2(d)} tháng ${pad2(m)}`;
}

export function formatWeekdayDateTimeVN(value: string | Date): string {
  const date = toDate(value);
  return `${formatTime(date)}, ${formatWeekday(date)} ${formatDate(date)}`;
}
