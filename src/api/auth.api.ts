// Copied from veterinary-clinic-web/src/api/auth.api.ts (+ the JWT decoder from src/utils/jwt.ts).
import { apiClient } from './client';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface AccessTokenPayload {
  sub: string;
  phone: string;
  role: string;
  branchId: string | null;
  exp: number;
}

export const authApi = {
  login: (phone: string, password: string) =>
    apiClient.post<TokenPair>('/auth/login', { phone, password }).then((r) => r.data),

  registerPetOwner: (payload: { phone: string; password: string; fullName: string; email?: string }) =>
    apiClient.post<TokenPair>('/auth/register', payload).then((r) => r.data),

  logout: (refreshToken: string) => apiClient.post('/auth/logout', { refreshToken }),
};

export function decodeAccessToken(token: string): AccessTokenPayload | null {
  try {
    const [, payload] = token.split('.');
    return JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
  } catch {
    return null;
  }
}
