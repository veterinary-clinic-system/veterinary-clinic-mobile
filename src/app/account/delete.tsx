// Xoá tài khoản ngay trong app (yêu cầu của Google Play). Backend ẩn danh hoá tài khoản; hồ sơ
// khám của các bé vẫn được phòng khám lưu giữ.
import { Ionicons } from '@expo/vector-icons';
import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { accountApi } from '@/api/account.api';
import { useAuth } from '@/auth/AuthProvider';
import { describeError } from '@/lib/errors';
import { Button, Card, colors, Field, KeyboardScreen, space } from '@/ui';

const REMOVED = [
  'Họ tên, số điện thoại, email, ngày sinh, địa chỉ, ảnh đại diện và mật khẩu',
  'Hộp thông báo và các máy đang nhận thông báo đẩy',
  'Mọi phiên đăng nhập trên các thiết bị khác',
];

const KEPT = [
  'Hồ sơ khám, đơn thuốc, xét nghiệm và hoá đơn của các bé - phòng khám phải lưu theo quy định, nhưng không còn gắn với thông tin của bạn',
];

function Bullets({ items, icon, color }: { items: string[]; icon: keyof typeof Ionicons.glyphMap; color: string }) {
  return (
    <View style={styles.list}>
      {items.map((item) => (
        <View key={item} style={styles.item}>
          <Ionicons name={icon} size={18} color={color} style={styles.icon} />
          <Text style={styles.itemText}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

export default function DeleteAccountScreen() {
  const { logout } = useAuth();
  const insets = useSafeAreaInsets();
  const [password, setPassword] = useState('');

  const mutation = useMutation({
    mutationFn: () => accountApi.deleteAccount(password),
    onSuccess: async () => {
      // Phiên và máy nhận push đã bị máy chủ thu hồi; logout chỉ dọn dữ liệu trên máy.
      await logout();
      Alert.alert('Đã xoá tài khoản', 'Cảm ơn bạn đã đồng hành cùng VetCare.');
    },
  });

  const confirm = () =>
    Alert.alert(
      'Xoá vĩnh viễn tài khoản?',
      'Thao tác này không hoàn tác được. Bạn sẽ bị đăng xuất khỏi mọi thiết bị.',
      [
        { text: 'Huỷ', style: 'cancel' },
        { text: 'Xoá tài khoản', style: 'destructive', onPress: () => mutation.mutate() },
      ],
    );

  return (
    <KeyboardScreen>
      <ScrollView
        contentContainerStyle={[
          styles.page,
          { paddingBottom: Math.max(insets.bottom, space.xl) + space.xl },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <Card style={styles.card}>
          <Text style={styles.heading}>Sẽ bị xoá ngay</Text>
          <Bullets items={REMOVED} icon="trash-outline" color={colors.danger} />
        </Card>
        <Card style={styles.card}>
          <Text style={styles.heading}>Vẫn được lưu giữ</Text>
          <Bullets items={KEPT} icon="document-text-outline" color={colors.primaryDark} />
        </Card>
        <Text style={styles.muted}>
          Lịch hẹn chưa khám phải được huỷ trước. Sau khi xoá, bạn có thể đăng ký lại bằng chính số
          điện thoại này như một tài khoản mới.{' '}
          <Text style={styles.link} onPress={() => router.push('/privacy')}>
            Chính sách quyền riêng tư
          </Text>
        </Text>

        <Field
          label="Nhập mật khẩu để xác nhận"
          secureTextEntry
          autoComplete="current-password"
          value={password}
          onChangeText={setPassword}
        />
        {mutation.isError ? <Text style={styles.error}>{describeError(mutation.error)}</Text> : null}
        <Button
          title="Xoá tài khoản"
          variant="danger"
          disabled={!password}
          loading={mutation.isPending}
          onPress={confirm}
        />
      </ScrollView>
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  page: { padding: space.xl, gap: space.lg, paddingBottom: space.xl * 2 },
  card: { gap: space.sm },
  heading: { fontSize: 16, fontWeight: '700', color: colors.text },
  list: { gap: space.sm },
  item: { flexDirection: 'row', gap: space.sm },
  icon: { marginTop: 1 },
  itemText: { flex: 1, fontSize: 15, lineHeight: 21, color: colors.text },
  muted: { fontSize: 14, lineHeight: 20, color: colors.muted },
  link: { color: colors.primaryDark, fontWeight: '600' },
  error: { color: colors.danger, fontSize: 14 },
});
