// Mirrors veterinary-clinic-web/src/api/account.api.ts.
import { apiClient } from './client';

/** Hồ sơ của chủ nuôi đang đăng nhập (`GET /users/me`). */
export interface OwnerProfile {
  id: string;
  phone: string;
  fullName: string;
  email: string | null;
  dateOfBirth: string | null;
  address: string | null;
  avatarUrl: string;
  customerCode: string | null;
}

export interface UpdateOwnerProfilePayload {
  fullName?: string;
  email?: string | null;
  dateOfBirth?: string | null;
  address?: string | null;
  avatarUrl?: string;
}

export const accountKeys = { me: ['users', 'me'] as const };

export const accountApi = {
  me: () => apiClient.get<OwnerProfile>('/users/me').then((r) => r.data),

  updateProfile: (payload: UpdateOwnerProfilePayload) =>
    apiClient.patch<OwnerProfile>('/users/me', payload).then((r) => r.data),

  /** Ẩn danh hoá tài khoản; hồ sơ khám của các bé vẫn được phòng khám lưu giữ. */
  deleteAccount: (password: string) => apiClient.post('/users/me/delete', { password }),
};
