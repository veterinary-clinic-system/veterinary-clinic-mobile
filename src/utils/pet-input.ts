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
 * hoặc quá MAX_PET_AGE_YEARS năm.
 */
export function toIsoDate(display: string, today: Date = new Date()): string | null | undefined {
  const value = display.trim();
  if (!value) return null;
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
  if (!match) return undefined;
  const [, d, m, y] = match;
  const date = new Date(Number(y), Number(m) - 1, Number(d));
  if (date.getDate() !== Number(d) || date.getMonth() !== Number(m) - 1 || date > today) {
    return undefined;
  }
  const earliest = new Date(today.getFullYear() - MAX_PET_AGE_YEARS, today.getMonth(), today.getDate());
  if (date < earliest) return undefined;
  return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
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
