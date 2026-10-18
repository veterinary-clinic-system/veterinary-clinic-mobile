import { apiClient } from './client';

export type DevicePlatform = 'ANDROID' | 'IOS';

/** Push tokens of the signed-in owner's devices (backend: DevicesController). */
export const devicesApi = {
  register: (token: string, platform: DevicePlatform) =>
    apiClient.post('/devices', { token, platform }).then((r) => r.data),
  unregister: (token: string) => apiClient.delete(`/devices/${encodeURIComponent(token)}`),
};
