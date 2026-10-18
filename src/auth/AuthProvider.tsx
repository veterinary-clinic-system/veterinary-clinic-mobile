// Mirrors veterinary-clinic-web/src/context/AuthContext.tsx. Differences: the
// refresh token is restored from the OS keystore before bootstrapping, the app
// only accepts PET_OWNER accounts, and losing the session (refresh rejected)
// drops back to the login screen through setSessionLostHandler.
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { AccessTokenPayload, authApi, decodeAccessToken } from '@/api/auth.api';
import { refreshAccessToken, setSessionLostHandler } from '@/api/client';
import { disconnectMessagingSocket } from '@/api/messaging-socket';
import { tokenStore } from '@/api/token-store';
import { Role } from '@/types/enums';
import { queryClient } from '@/lib/query-client';

export const NOT_OWNER_MESSAGE = 'Ứng dụng dành cho chủ nuôi. Nhân viên vui lòng dùng bản web.';

interface AuthContextValue {
  user: AccessTokenPayload | null;
  isLoading: boolean;
  login: (phone: string, password: string) => Promise<void>;
  registerPetOwner: (payload: {
    phone: string;
    password: string;
    fullName: string;
    email?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

/** Called on logout so device-bound state (push token, sockets) can be released first. */
type LogoutHook = () => Promise<void> | void;
const logoutHooks = new Set<LogoutHook>();
export function onBeforeLogout(hook: LogoutHook) {
  logoutHooks.add(hook);
  return () => {
    logoutHooks.delete(hook);
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AccessTokenPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const resetSession = useCallback(async () => {
    disconnectMessagingSocket();
    await tokenStore.clear();
    queryClient.clear();
    setUser(null);
  }, []);

  useEffect(() => {
    setSessionLostHandler(() => void resetSession());
    void (async () => {
      try {
        if (await tokenStore.hydrate()) {
          const payload = decodeAccessToken(await refreshAccessToken());
          if (payload?.role === Role.PET_OWNER) setUser(payload);
          else await resetSession();
        }
      } catch {
        // Refresh token expired or revoked: start signed out.
        await tokenStore.clear();
      } finally {
        setIsLoading(false);
      }
    })();
  }, [resetSession]);

  const applyTokens = useCallback(async (accessToken: string, refreshToken: string) => {
    const payload = decodeAccessToken(accessToken);
    if (payload?.role !== Role.PET_OWNER) {
      await authApi.logout(refreshToken).catch(() => undefined);
      throw new Error(NOT_OWNER_MESSAGE);
    }
    tokenStore.setAccessToken(accessToken);
    await tokenStore.setRefreshToken(refreshToken);
    setUser(payload);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      login: async (phone, password) => {
        const tokens = await authApi.login(phone, password);
        await applyTokens(tokens.accessToken, tokens.refreshToken);
      },
      registerPetOwner: async (payload) => {
        const tokens = await authApi.registerPetOwner(payload);
        await applyTokens(tokens.accessToken, tokens.refreshToken);
      },
      logout: async () => {
        for (const hook of logoutHooks) await Promise.resolve(hook()).catch(() => undefined);
        const refreshToken = tokenStore.getRefreshToken();
        if (refreshToken) await authApi.logout(refreshToken).catch(() => undefined);
        await resetSession();
      },
    }),
    [user, isLoading, applyTokens, resetSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
