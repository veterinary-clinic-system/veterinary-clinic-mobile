import { Ionicons } from '@expo/vector-icons';
import { Redirect, router, Tabs } from 'expo-router';
import { Pressable, StyleSheet, Text, View, type ColorValue } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { useInboxUnread } from '@/inbox/use-inbox-unread';
import { useUnreadCount } from '@/messaging/use-unread-count';
import { colors } from '@/ui';

type IconName = keyof typeof Ionicons.glyphMap;

function tabIcon(name: IconName, focusedName: IconName) {
  function TabIcon({ color, size, focused }: { color: ColorValue; size: number; focused: boolean }) {
    return <Ionicons name={focused ? focusedName : name} size={size} color={color as string} />;
  }
  return TabIcon;
}

function InboxBell() {
  const unread = useInboxUnread();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unread ? `Thông báo, ${unread} chưa đọc` : 'Thông báo'}
      onPress={() => router.push('/notifications')}
      hitSlop={8}
      style={styles.bell}
    >
      <Ionicons name="notifications-outline" size={24} color={colors.primaryDark} />
      {unread > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export default function TabsLayout() {
  const { user } = useAuth();
  if (!user) return <Redirect href="/login" />;
  return <SignedInTabs />;
}

function SignedInTabs() {
  const unread = useUnreadCount();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarHideOnKeyboard: true,
        headerTitleStyle: { color: colors.text },
        sceneStyle: { backgroundColor: colors.background },
        headerRight: () => <InboxBell />,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Thú cưng', tabBarIcon: tabIcon('paw-outline', 'paw') }}
      />
      <Tabs.Screen
        name="appointments"
        options={{ title: 'Lịch hẹn', tabBarIcon: tabIcon('calendar-outline', 'calendar') }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: 'Tin nhắn',
          tabBarIcon: tabIcon('chatbubbles-outline', 'chatbubbles'),
          tabBarBadge: unread > 0 ? (unread > 99 ? '99+' : unread) : undefined,
        }}
      />
      <Tabs.Screen
        name="assistant"
        options={{ title: 'Trợ lý', tabBarIcon: tabIcon('sparkles-outline', 'sparkles') }}
      />
      <Tabs.Screen
        name="account"
        options={{ title: 'Tài khoản', tabBarIcon: tabIcon('person-circle-outline', 'person-circle') }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bell: { marginRight: 16, padding: 2 },
  badge: {
    position: 'absolute',
    top: -2,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
});
