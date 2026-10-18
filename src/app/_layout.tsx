import { QueryClientProvider } from '@tanstack/react-query';
import { router, Stack, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { queryClient } from '@/lib/query-client';
import { MessagingProvider } from '@/messaging/MessagingProvider';
import { usePushNotifications } from '@/push/use-push-notifications';
import { colors } from '@/ui';

void SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { user, isLoading } = useAuth();
  const segments = useSegments();
  usePushNotifications(!!user);

  useEffect(() => {
    if (!isLoading) void SplashScreen.hideAsync();
  }, [isLoading]);

  // Signed out (or the session was lost) anywhere outside the auth screens -> login;
  // signed in on an auth screen -> the tabs.
  const inAuthGroup = segments[0] === '(auth)';
  useEffect(() => {
    if (isLoading) return;
    if (!user && !inAuthGroup) router.replace('/login');
    else if (user && inAuthGroup) router.replace('/');
  }, [user, isLoading, inAuthGroup]);

  if (isLoading) return null;

  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.primaryDark,
        headerTitleStyle: { color: colors.text },
        contentStyle: { backgroundColor: colors.background },
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="pets/[id]" options={{ title: 'Hồ sơ thú cưng' }} />
      <Stack.Screen name="appointments/[id]" options={{ title: 'Chi tiết lịch hẹn' }} />
      <Stack.Screen name="booking" options={{ title: 'Đặt lịch khám' }} />
      <Stack.Screen name="messages/[id]" options={{ title: 'Tin nhắn' }} />
      <Stack.Screen name="messages/new" options={{ title: 'Nhắn tin cho bác sĩ' }} />
      <Stack.Screen name="clinic" options={{ title: 'Phòng khám' }} />
      <Stack.Screen name="account/password" options={{ title: 'Đổi mật khẩu' }} />
      <Stack.Screen name="(auth)" options={{ headerShown: false }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MessagingProvider>
          <StatusBar style="dark" />
          <RootNavigator />
        </MessagingProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
