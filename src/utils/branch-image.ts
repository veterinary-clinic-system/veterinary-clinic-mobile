import type { ImageSource } from 'expo-image';

import type { Branch } from '@/types/models';

export const LOCAL_BRANCH_IMAGES = {
  q1: require('../../assets/images/branches/branch-q1.png') as ImageSource,
  q7: require('../../assets/images/branches/branch-q7.png') as ImageSource,
  default: require('../../assets/images/branches/branch-default.png') as ImageSource,
} as const;

const normalizeText = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');

/**
 * Chọn ảnh PNG đóng gói cục bộ theo đường dẫn `/images/branches/...` (nếu có)
 * hoặc theo mã/tên/địa chỉ chi nhánh (`Q1`, `Q7`, mặc định).
 */
export function resolveLocalBranchImage(
  branch: Pick<Branch, 'branchName' | 'address' | 'imageUrl'>,
): ImageSource {
  const rawUrl = branch.imageUrl?.trim().toLowerCase() ?? '';
  if (/\/?images\/branches\/branch-q1\./.test(rawUrl)) {
    return LOCAL_BRANCH_IMAGES.q1;
  }
  if (/\/?images\/branches\/branch-q7\./.test(rawUrl)) {
    return LOCAL_BRANCH_IMAGES.q7;
  }
  if (/\/?images\/branches\/branch-default\./.test(rawUrl)) {
    return LOCAL_BRANCH_IMAGES.default;
  }

  const haystack = normalizeText(`${branch.branchName} ${branch.address ?? ''}`);
  if (/\b(quan\s*1|q\.?\s*1|q1)\b/.test(haystack)) {
    return LOCAL_BRANCH_IMAGES.q1;
  }
  if (/\b(quan\s*7|q\.?\s*7|q7)\b/.test(haystack)) {
    return LOCAL_BRANCH_IMAGES.q7;
  }
  return LOCAL_BRANCH_IMAGES.default;
}

/**
 * Ưu tiên URL `https://` (hoặc `http://`) hợp lệ do admin tải lên cho chi nhánh.
 * Đường dẫn tương đối `/images/branches/...` không ghép vào API_BASE_URL mà trả null
 * để dùng trực tiếp asset PNG cục bộ tương ứng.
 */
export function resolveBranchRemoteImageUri(imageUrl?: string | null): string | null {
  const trimmed = imageUrl?.trim();
  if (!trimmed) return null;
  if (/^\/?images\/branches\//i.test(trimmed)) {
    return null;
  }
  if (!/^https?:\/\//i.test(trimmed)) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (/\/images\/branches\/branch-(q1|q7|default)\.svg$/i.test(parsed.pathname)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}
