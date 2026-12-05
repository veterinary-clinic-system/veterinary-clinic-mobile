import { parseVnDateInput, todayLocalIso } from '@/utils/format';

/**
 * Định dạng và giới hạn dữ liệu hồ sơ thú cưng - dùng chung cho màn Đặt lịch (thêm bé mới) và
 * Sửa hồ sơ, để hai nơi không đòi hai định dạng ngày khác nhau. Khớp giới hạn của API
 * (CreatePetDto) & Web: tên 1-60 ký tự hợp lệ, cân nặng 0,05-200 kg, ngày sinh trong 40 năm gần đây.
 */
export const PET_NAME_MAX_LENGTH = 60;
export const UNNAMED_PET_LABEL = 'Thú cưng chưa đặt tên';
export const PET_MIN_WEIGHT_KG = 0.05;
export const PET_MAX_WEIGHT_KG = 200;
export const MAX_PET_AGE_YEARS = 40;
export const BIRTH_DATE_PLACEHOLDER = '20/05/2023';

const FORBIDDEN_PET_NAME_PATTERNS =
  /(?:--|[<>;=]|\/\*|\*\/|'\s*(?:or|and|union|select|drop|delete|insert|update)\b)/i;
const ALLOWED_PET_NAME_CHARS = /^[\p{L}\p{M}\p{N} .'\-()]+$/u;
const HAS_LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;

/** Chuẩn hoá tên thú cưng: chuẩn hóa Unicode NFC, bỏ khoảng trắng đầu/cuối và gộp khoảng trắng thừa. */
export function normalizePetName(raw: string): string {
  return raw.normalize('NFC').trim().replace(/\s+/g, ' ');
}

/**
 * Kiểm tra hợp lệ tên thú cưng khớp 100% Backend & Web.
 * Trả về chuỗi lỗi tiếng Việt nếu không hợp lệ, hoặc `undefined` nếu hợp lệ.
 */
export function validatePetName(raw: string): string | undefined {
  const normalized = normalizePetName(raw);
  if (!normalized) {
    return 'Vui lòng nhập tên thú cưng.';
  }
  if (normalized.length > PET_NAME_MAX_LENGTH) {
    return `Tên thú cưng tối đa ${PET_NAME_MAX_LENGTH} ký tự.`;
  }
  if (FORBIDDEN_PET_NAME_PATTERNS.test(normalized)) {
    return 'Tên thú cưng không được chứa ký tự đặc biệt hoặc chuỗi không hợp lệ (<, >, ;, =, --, /*).';
  }
  if (!ALLOWED_PET_NAME_CHARS.test(normalized)) {
    return "Tên thú cưng chỉ được chứa chữ cái, số, khoảng trắng và các dấu - . ' ( ).";
  }
  if (!HAS_LETTER_OR_DIGIT.test(normalized)) {
    return 'Tên thú cưng phải có ít nhất một chữ cái hoặc chữ số.';
  }
  return undefined;
}

/** "2023-05-01" -> "01/05/2023". */
export function toDisplayDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

/**
 * "01/05/2023" -> "2023-05-01"; null khi bỏ trống, undefined khi sai định dạng, ở tương lai
 * hoặc quá MAX_PET_AGE_YEARS năm (tính theo lịch Việt Nam UTC+7).
 */
export function toIsoDate(display: string, today: Date = new Date()): string | null | undefined {
  const iso = parseVnDateInput(display, today);
  if (!iso) return iso;

  const [ty, tm, td] = todayLocalIso(today).split('-').map(Number);
  const earliestUtc = new Date(0);
  earliestUtc.setUTCFullYear(ty - MAX_PET_AGE_YEARS, tm - 1, td);
  const earliestKey = `${String(earliestUtc.getUTCFullYear()).padStart(4, '0')}-${String(earliestUtc.getUTCMonth() + 1).padStart(2, '0')}-${String(earliestUtc.getUTCDate()).padStart(2, '0')}`;
  if (iso < earliestKey) return undefined;
  return iso;
}

export const BIRTH_DATE_ERROR = `Nhập theo dạng ngày/tháng/năm (vd. ${BIRTH_DATE_PLACEHOLDER}), không sau hôm nay và không quá ${MAX_PET_AGE_YEARS} năm`;

/** Loại bỏ số 0 đứng đầu dư thừa khi gõ số (05 -> 5, 00.5 -> 0.5, giữ 0 và 0.5 / 0,5). */
export function normalizeNumericInputValue(raw: string): string {
  if (raw === '') return '';
  const negative = raw.startsWith('-');
  const unsigned = negative ? raw.slice(1) : raw;
  const normalized = unsigned.replace(/^0+(?=\d)/, '');
  return negative ? `-${normalized}` : normalized;
}

/** Lỗi cân nặng (chuỗi người dùng gõ, cho phép dấu phẩy) hoặc undefined nếu hợp lệ/bỏ trống. */
export function weightError(raw: string): string | undefined {
  if (raw.trim() === '') return undefined;
  const value = Number(raw.replace(',', '.'));
  if (!Number.isFinite(value) || value < PET_MIN_WEIGHT_KG || value > PET_MAX_WEIGHT_KG) {
    return `Cân nặng phải từ ${PET_MIN_WEIGHT_KG} đến ${PET_MAX_WEIGHT_KG} kg`;
  }
  return undefined;
}

/** Hồ sơ cũ có thể mang tên toàn khoảng trắng (trước khi API chặn) - không để thẻ mất tiêu đề. */
export function petDisplayName(pet?: { name?: string | null } | null): string {
  return pet?.name?.trim() || UNNAMED_PET_LABEL;
}
