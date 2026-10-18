import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility } from 'expo-notifications';
import { AppState, Platform } from 'react-native';

/** Push of an incoming call (backend sends `data.kind = 'call'` on the 'calls' channel). */
export function isCallNotification(n: Notifications.Notification): boolean {
  return n.request.content.data?.kind === 'call';
}

Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    // App open: the full-screen call UI is already ringing, a banner on top is just noise.
    const hide = isCallNotification(notification) && AppState.currentState === 'active';
    return {
      shouldShowBanner: !hide,
      shouldShowList: !hide,
      shouldPlaySound: !hide,
      shouldSetBadge: false,
    };
  },
});

/** Removes ringing-call notifications once the call was answered, declined or ended. */
export async function dismissCallNotifications(): Promise<void> {
  const presented = await Notifications.getPresentedNotificationsAsync();
  await Promise.all(
    presented
      .filter(isCallNotification)
      .map((n) => Notifications.dismissNotificationAsync(n.request.identifier)),
  );
}

export type PushRegistration =
  | { ok: true; token: string }
  | { ok: false; reason: string };

/**
 * Asks for notification permission and returns this device's Expo push token.
 * Needs a development build and an EAS projectId (`npx eas-cli init`).
 */
export async function registerForPush(): Promise<PushRegistration> {
  // Android 13+ only shows the permission prompt once a channel exists.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Thông báo chung',
      importance: AndroidImportance.HIGH,
    });
    // Incoming calls while the app is closed ring through this channel (T9).
    await Notifications.setNotificationChannelAsync('calls', {
      name: 'Cuộc gọi đến',
      importance: AndroidImportance.MAX,
      vibrationPattern: [0, 800, 600, 800, 600, 800],
      lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
      bypassDnd: false,
    });
  }

  if (!Device.isDevice && Platform.OS === 'ios') {
    return { ok: false, reason: 'Máy ảo iOS không nhận được push.' };
  }

  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') {
    ({ status } = await Notifications.requestPermissionsAsync());
  }
  if (status !== 'granted') {
    return { ok: false, reason: 'Chưa cấp quyền thông báo.' };
  }

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) {
    return { ok: false, reason: 'Thiếu EAS projectId — chạy `npx eas-cli init` trong repo mobile.' };
  }

  try {
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    return { ok: true, token: data };
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : String(error) };
  }
}
