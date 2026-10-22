// Registers this device's Expo push token with the backend after sign-in, removes
// it on sign-out, and opens the screen a notification points at (data.url).
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { devicesApi } from '@/api/devices.api';
import { inboxKeys } from '@/api/inbox.api';
import { onBeforeLogout } from '@/auth/AuthProvider';
import { queryClient } from '@/lib/query-client';
import { registerForPush } from './register-push';

let registeredToken: string | null = null;

function openFromNotification(response: Notifications.NotificationResponse | null) {
  const url = response?.notification.request.content.data?.url;
  if (typeof url === 'string' && url.startsWith('/')) router.push(url as never);
}

export function usePushNotifications(signedIn: boolean) {
  useEffect(() => {
    if (!signedIn) return undefined;
    let cancelled = false;

    void (async () => {
      const result = await registerForPush();
      if (cancelled || !result.ok) return;
      try {
        await devicesApi.register(result.token, Platform.OS === 'ios' ? 'IOS' : 'ANDROID');
        registeredToken = result.token;
      } catch {
        // Not fatal: the next launch tries again.
      }
    })();

    const removeHook = onBeforeLogout(async () => {
      if (!registeredToken) return;
      const token = registeredToken;
      registeredToken = null;
      await devicesApi.unregister(token);
    });

    // Opened from a notification while the app was closed.
    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (!cancelled) openFromNotification(response);
    });
    const tap = Notifications.addNotificationResponseReceivedListener((response) => {
      void queryClient.invalidateQueries({ queryKey: inboxKeys.all });
      openFromNotification(response);
    });
    // Lịch hẹn/nhắc tiêm vừa tới: hộp thông báo có tin mới.
    const received = Notifications.addNotificationReceivedListener(() => {
      void queryClient.invalidateQueries({ queryKey: inboxKeys.all });
    });

    return () => {
      cancelled = true;
      removeHook();
      tap.remove();
      received.remove();
    };
  }, [signedIn]);
}
