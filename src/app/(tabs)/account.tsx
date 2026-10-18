import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { usersApi } from '@/api/doctors.api';
import { useAuth } from '@/auth/AuthProvider';
import { Avatar } from '@/components/Avatar';
import { Card, colors, space } from '@/ui';

function Row({ icon, label, onPress, danger }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Ionicons name={icon} size={22} color={danger ? colors.danger : colors.primaryDark} />
      <Text style={[styles.rowLabel, danger && styles.danger]}>{label}</Text>
      {!danger ? <Ionicons name="chevron-forward" size={18} color={colors.muted} /> : null}
    </Pressable>
  );
}

export default function AccountScreen() {
  const { user, logout } = useAuth();
  const me = useQuery({ queryKey: ['users', 'me'], queryFn: usersApi.me });
  const name = me.data?.fullName ?? user?.phone ?? '';

  const confirmLogout = () =>
    Alert.alert('Đăng xuất', 'Bạn có chắc muốn đăng xuất khỏi VetCare trên máy này?', [
      { text: 'Huỷ', style: 'cancel' },
      { text: 'Đăng xuất', style: 'destructive', onPress: () => void logout() },
    ]);

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Card style={styles.profile}>
        <Avatar name={name} uri={me.data?.avatarUrl} size={64} />
        <View style={styles.flex}>
          <Text style={styles.name}>{name}</Text>
          <Text style={styles.muted}>{me.data?.phone ?? user?.phone}</Text>
          {me.data?.email ? <Text style={styles.muted}>{me.data.email}</Text> : null}
        </View>
      </Card>

      <Card style={styles.group}>
        <Row icon="calendar-outline" label="Đặt lịch khám" onPress={() => router.push('/booking')} />
        <Row icon="business-outline" label="Chi nhánh, bác sĩ và dịch vụ" onPress={() => router.push('/clinic')} />
        <Row icon="key-outline" label="Đổi mật khẩu" onPress={() => router.push('/account/password')} />
      </Card>

      <Card style={styles.group}>
        <Row icon="log-out-outline" label="Đăng xuất" onPress={confirmLogout} danger />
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
  version: { textAlign: 'center', fontSize: 12, color: colors.muted },
});
