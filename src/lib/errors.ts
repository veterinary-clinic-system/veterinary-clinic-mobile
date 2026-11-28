import { isAxiosError } from 'axios';

const VIETNAMESE_DIACRITIC_RE = /[\u00C0-\u024F\u1E00-\u1EFF]/;
const STATUS_CODE_RE = /^Request failed with status code (\d{3})$/i;
const TIMEOUT_RE = /timeout of \d+ms exceeded|^timeout exceeded$|timed out/i;
const NETWORK_RE = /^(network error|network request failed|failed to fetch|load failed|econnrefused|enotfound|econnreset)$/i;
const CANCELED_RE = /^(request aborted|canceled|cancelled)$/i;

function hasVietnameseDiacritics(text: string): boolean {
  return VIETNAMESE_DIACRITIC_RE.test(text);
}

function describeHttpStatus(status: number, fallback: string): string {
  switch (status) {
    case 400:
      return 'Dữ liệu gửi lên chưa hợp lệ. Vui lòng kiểm tra lại.';
    case 401:
      return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    case 403:
      return 'Bạn không có quyền thực hiện thao tác này.';
    case 404:
      return 'Không tìm thấy dữ liệu.';
    case 408:
      return 'Kết nối quá thời gian chờ. Vui lòng thử lại.';
    case 409:
      return 'Dữ liệu đã thay đổi hoặc bị trùng. Vui lòng kiểm tra lại.';
    case 413:
      return 'Tệp tải lên vượt quá dung lượng cho phép.';
    case 415:
      return 'Định dạng tệp không được hỗ trợ.';
    case 422:
      return 'Dữ liệu chưa hợp lệ. Vui lòng kiểm tra lại.';
    case 429:
      return 'Bạn thao tác quá nhanh. Vui lòng chờ một lát rồi thử lại.';
    case 502:
    case 503:
    case 504:
      return 'Hệ thống đang bận hoặc bảo trì. Vui lòng thử lại sau.';
    default:
      if (status >= 500) return 'Máy chủ đang gặp sự cố. Vui lòng thử lại sau.';
      return fallback;
  }
}

function describeErrorCode(code: unknown): string | null {
  if (typeof code !== 'string') return null;
  switch (code) {
    case 'ERR_CANCELED':
      return 'Yêu cầu đã bị huỷ. Vui lòng thử lại.';
    case 'ECONNABORTED':
    case 'ETIMEDOUT':
      return 'Kết nối quá thời gian chờ. Vui lòng thử lại.';
    case 'ERR_NETWORK':
    case 'ECONNREFUSED':
    case 'ENOTFOUND':
    case 'ECONNRESET':
      return 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.';
    default:
      return null;
  }
}

function translateKnownRawMessage(raw: string, fallback: string): string | null {
  const text = raw.trim();
  if (!text) return null;

  if (TIMEOUT_RE.test(text)) return 'Kết nối quá thời gian chờ. Vui lòng thử lại.';
  if (NETWORK_RE.test(text)) return 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.';
  if (CANCELED_RE.test(text)) return 'Yêu cầu đã bị huỷ. Vui lòng thử lại.';

  const statusMatch = STATUS_CODE_RE.exec(text);
  if (statusMatch) {
    return describeHttpStatus(Number(statusMatch[1]), fallback);
  }

  if (/^(unauthorized|no refresh token available)$/i.test(text) || /jwt expired|invalid token/i.test(text)) {
    return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
  }
  if (/^forbidden( resource)?$/i.test(text)) {
    return 'Bạn không có quyền thực hiện thao tác này.';
  }
  if (/^not found$/i.test(text) || /^cannot (get|post|put|patch|delete) /i.test(text)) {
    return 'Không tìm thấy dữ liệu.';
  }
  if (/^bad request$/i.test(text)) {
    return 'Dữ liệu gửi lên chưa hợp lệ. Vui lòng kiểm tra lại.';
  }
  if (/^conflict$/i.test(text)) {
    return 'Dữ liệu đã thay đổi hoặc bị trùng. Vui lòng kiểm tra lại.';
  }
  if (/too many requests/i.test(text)) {
    return 'Bạn thao tác quá nhanh. Vui lòng chờ một lát rồi thử lại.';
  }
  if (/payload too large|file too large|request entity too large/i.test(text)) {
    return 'Tệp tải lên vượt quá dung lượng cho phép.';
  }
  if (/^unsupported media type$/i.test(text)) {
    return 'Định dạng tệp không được hỗ trợ.';
  }
  if (/^(bad gateway|service unavailable|gateway timeout)$/i.test(text)) {
    return 'Hệ thống đang bận hoặc bảo trì. Vui lòng thử lại sau.';
  }
  if (/^internal server error$/i.test(text)) {
    return 'Máy chủ đang gặp sự cố. Vui lòng thử lại sau.';
  }
  return null;
}

function extractServerMessage(raw: unknown, fallback: string): string | null {
  if (Array.isArray(raw)) {
    const items = raw
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .map((item) => item.trim());
    if (items.length === 0) return null;

    const localized: string[] = [];
    for (const item of items) {
      if (hasVietnameseDiacritics(item)) {
        localized.push(item);
      } else {
        const mapped = translateKnownRawMessage(item, fallback);
        if (mapped) localized.push(mapped);
      }
    }
    return localized.length > 0 ? Array.from(new Set(localized)).join('\n') : null;
  }

  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (hasVietnameseDiacritics(trimmed)) return trimmed;
    return translateKnownRawMessage(trimmed, fallback);
  }

  return null;
}

/** Turns an API or transport failure into a friendly Vietnamese sentence for the UI. */
export function describeError(error: unknown, fallback = 'Đã có lỗi xảy ra, vui lòng thử lại.'): string {
  if (isAxiosError(error)) {
    const codeMessage = describeErrorCode(error.code);
    if (!error.response) {
      if (codeMessage) return codeMessage;
      const fromMessage = translateKnownRawMessage(error.message ?? '', fallback);
      return fromMessage ?? 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.';
    }

    const data = error.response.data as { message?: unknown } | undefined;
    const serverMessage = extractServerMessage(data?.message, fallback);
    if (serverMessage) return serverMessage;

    return describeHttpStatus(error.response.status, fallback);
  }

  if (error instanceof Error) {
    const codeMessage = describeErrorCode((error as { code?: unknown }).code);
    if (codeMessage) return codeMessage;

    const trimmed = error.message.trim();
    if (trimmed) {
      if (hasVietnameseDiacritics(trimmed)) return trimmed;
      const mapped = translateKnownRawMessage(trimmed, fallback);
      if (mapped) return mapped;
    }
    return fallback;
  }

  if (typeof error === 'string') {
    const trimmed = error.trim();
    if (trimmed) {
      if (hasVietnameseDiacritics(trimmed)) return trimmed;
      const mapped = translateKnownRawMessage(trimmed, fallback);
      if (mapped) return mapped;
    }
  }

  return fallback;
}
