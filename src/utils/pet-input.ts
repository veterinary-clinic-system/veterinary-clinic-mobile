import { parseVnDateInput, todayLocalIso } from '@/utils/format';

/**
 * Định dạng và giới hạn dữ liệu hồ sơ thú cưng - dùng chung cho màn Đặt lịch (thêm bé mới) và
 * Sửa hồ sơ, để hai nơi không đòi hai định dạng ngày khác nhau. Khớp giới hạn của API
 * (CreatePetDto): tên 1-100 ký tự, cân nặng 0,05-200 kg, ngày sinh trong 40 năm gần đây.
 */
export const PET_NAME_MAX_LENGTH = 100;
export const PET_MIN_WEIGHT_KG = 0.05;
export const PET_MAX_WEIGHT_KG = 200;
export const MAX_PET_AGE_YEARS = 40;
export const BIRTH_DATE_PLACEHOLDER = '20/05/2023';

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
export function petDisplayName(pet: { name: string }): string {
  return pet.name?.trim() || 'Bé chưa đặt tên';
}
