// Mirrors veterinary-clinic-web/src/api/token-store.ts, but the refresh token
// lives in the OS keystore (expo-secure-store) instead of localStorage.
import * as SecureStore from 'expo-secure-store';

const REFRESH_TOKEN_KEY = 'vetclinic.refreshToken';

let accessToken: string | null = null;
let refreshToken: string | null = null;

export const tokenStore = {
  /** Loads the persisted refresh token once at startup. */
  hydrate: async () => {
    refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
    return refreshToken;
  },
  getAccessToken: () => accessToken,
  setAccessToken: (token: string | null) => {
    accessToken = token;
  },
  getRefreshToken: () => refreshToken,
  setRefreshToken: async (token: string | null) => {
    refreshToken = token;
    if (token) {
      await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token);
    } else {
      await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
    }
  },
  clear: async () => {
    accessToken = null;
    refreshToken = null;
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
  },
};
