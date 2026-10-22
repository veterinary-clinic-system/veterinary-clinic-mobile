import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { accountApi, accountKeys } from '@/api/account.api';
import { useAuth } from '@/auth/AuthProvider';
import { Avatar } from '@/components/Avatar';
import { useInboxUnread } from '@/inbox/use-inbox-unread';
import { Card, colors, space } from '@/ui';
import { IncomingCall } from '../../../modules/incoming-call';

function Row({
  icon,
  label,
  onPress,
  danger,
  badge,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  danger?: boolean;
  badge?: number;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Ionicons name={icon} size={22} color={danger ? colors.danger : colors.primaryDark} />
      <Text style={[styles.rowLabel, danger && styles.danger]}>{label}</Text>
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge > 99 ? '99+' : badge}</Text>
        </View>
      ) : null}
      {!danger ? <Ionicons name="chevron-forward" size={18} color={colors.muted} /> : null}
    </Pressable>
  );
}

export default function AccountScreen() {
  const { user, logout } = useAuth();
  const me = useQuery({ queryKey: accountKeys.me, queryFn: accountApi.me });
  const unread = useInboxUnread();
  // Android 14+: không có quyền này thì cuộc gọi đến chỉ hiện như thông báo thường.
  const [fullScreenAllowed, setFullScreenAllowed] = useState(
    () => IncomingCall?.canUseFullScreenIntent() ?? true,
  );
  useEffect(() => {
    const sub = AppState.addEventListener('change', (status) => {
      if (status === 'active') setFullScreenAllowed(IncomingCall?.canUseFullScreenIntent() ?? true);
    });
    return () => sub.remove();
  }, []);
  const name = me.data?.fullName ?? user?.phone ?? '';

  const confirmLogout = () =>
    Alert.alert('Đăng xuất', 'Bạn có chắc muốn đăng xuất khỏi VetCare trên máy này?', [
      { text: 'Huỷ', style: 'cancel' },
      { text: 'Đăng xuất', style: 'destructive', onPress: () => void logout() },
    ]);

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Pressable accessibilityRole="button" onPress={() => router.push('/account/profile')}>
        <Card style={styles.profile}>
          <Avatar name={name} uri={me.data?.avatarUrl} size={64} />
          <View style={styles.flex}>
            <Text style={styles.name}>{name}</Text>
            <Text style={styles.muted}>{me.data?.phone ?? user?.phone}</Text>
            {me.data?.email ? <Text style={styles.muted}>{me.data.email}</Text> : null}
          </View>
          <Ionicons name="create-outline" size={22} color={colors.primaryDark} />
        </Card>
      </Pressable>

      {!fullScreenAllowed ? (
        <Card style={styles.group}>
          <Row
            icon="call-outline"
            label="Cho phép hiện cuộc gọi đến trên màn khoá"
            onPress={() => IncomingCall?.openFullScreenIntentSettings()}
          />
        </Card>
      ) : null}

      <Card style={styles.group}>
        <Row icon="notifications-outline" label="Thông báo" badge={unread} onPress={() => router.push('/notifications')} />
        <Row icon="calendar-outline" label="Đặt lịch khám" onPress={() => router.push('/booking')} />
        <Row icon="business-outline" label="Chi nhánh, bác sĩ và dịch vụ" onPress={() => router.push('/clinic')} />
      </Card>

      <Card style={styles.group}>
        <Row icon="person-outline" label="Thông tin cá nhân" onPress={() => router.push('/account/profile')} />
        <Row icon="key-outline" label="Đổi mật khẩu" onPress={() => router.push('/account/password')} />
        <Row icon="shield-checkmark-outline" label="Chính sách quyền riêng tư" onPress={() => router.push('/privacy')} />
      </Card>

      <Card style={styles.group}>
        <Row icon="log-out-outline" label="Đăng xuất" onPress={confirmLogout} danger />
        <Row icon="trash-outline" label="Xoá tài khoản" onPress={() => router.push('/account/delete')} danger />
      </Card>

      <Text style={styles.version}>VetCare {Constants.expoConfig?.version ?? ''}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: space.lg, gap: space.lg },
  profile: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  flex: { flex: 1, gap: 2 },
  name: { fontSize: 19, fontWeight: '700', color: colors.text },
  muted: { fontSize: 14, color: colors.muted },
  group: { padding: 0, gap: 0, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingHorizontal: space.lg },
  pressed: { backgroundColor: '#f1f5f9' },
  rowLabel: { flex: 1, fontSize: 16, color: colors.text },
  danger: { color: colors.danger, fontWeight: '600' },
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  version: { textAlign: 'center', fontSize: 12, color: colors.muted },
});
