import { isAxiosError } from 'axios';

/** Turns an API failure into one Vietnamese sentence for the UI. */
export function describeError(error: unknown, fallback = 'Đã có lỗi xảy ra, vui lòng thử lại.'): string {
  if (isAxiosError(error)) {
    if (!error.response) return 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.';
    const message = (error.response.data as { message?: unknown } | undefined)?.message;
    if (Array.isArray(message)) return message.join('\n');
    if (typeof message === 'string' && message) return message;
    if (error.response.status === 403) return 'Bạn không có quyền thực hiện thao tác này.';
    if (error.response.status === 404) return 'Không tìm thấy dữ liệu.';
  }
  return error instanceof Error && error.message ? error.message : fallback;
}
