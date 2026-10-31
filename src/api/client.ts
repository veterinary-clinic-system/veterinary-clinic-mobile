// Mirrors veterinary-clinic-web/src/api/client.ts. Differences: the base URL
// comes from src/config.ts, and losing the session calls `onSessionLost`
// instead of redirecting with window.location.
import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { API_BASE_URL, API_EXTRA_HEADERS } from '@/config';
import { tokenStore } from './token-store';

export const apiClient = axios.create({ baseURL: API_BASE_URL, timeout: 15_000, headers: API_EXTRA_HEADERS });

let onSessionLost: () => void = () => {};
export function setSessionLostHandler(handler: () => void) {
  onSessionLost = handler;
}

apiClient.interceptors.request.use((config) => {
  const token = tokenStore.getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

interface RetriableConfig extends InternalAxiosRequestConfig {
  _retried?: boolean;
}

let refreshPromise: Promise<string> | null = null;

export async function refreshAccessToken(): Promise<string> {
  const refreshToken = tokenStore.getRefreshToken();
  if (!refreshToken) {
    throw new Error('No refresh token available');
  }

  if (!refreshPromise) {
    refreshPromise = axios
      .post(`${API_BASE_URL}/auth/refresh`, { refreshToken }, { headers: API_EXTRA_HEADERS })
      .then(async ({ data }) => {
        tokenStore.setAccessToken(data.accessToken);
        await tokenStore.setRefreshToken(data.refreshToken);
        return data.accessToken as string;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as RetriableConfig | undefined;

    if (error.response?.status === 401 && config && !config._retried && tokenStore.getRefreshToken()) {
      config._retried = true;
      try {
        const newAccessToken = await refreshAccessToken();
        config.headers.Authorization = `Bearer ${newAccessToken}`;
        return apiClient(config);
      } catch {
        await tokenStore.clear();
        onSessionLost();
      }
    }

    return Promise.reject(error);
  },
);
