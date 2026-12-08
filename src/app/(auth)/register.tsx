// Same rules as veterinary-clinic-web/src/zones/public/pages/RegisterPage.tsx.
import { passwordPolicyError } from '@/utils/password-policy';
import { Link } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { describeError } from '@/lib/errors';
import { Button, colors, Field, space, KeyboardScreen } from '@/ui';

interface Values {
  fullName: string;
  phone: string;
  email: string;
  password: string;
  confirmPassword: string;
}

function validate(v: Values): Partial<Record<keyof Values, string>> {
  const e: Partial<Record<keyof Values, string>> = {};
  const trimmedName = v.fullName.trim();
  const trimmedPhone = v.phone.trim();
  if (!trimmedName) e.fullName = 'Vui lòng nhập họ tên';
  else if (trimmedName.length < 2) e.fullName = 'Họ tên phải có ít nhất 2 ký tự';
  else if (trimmedName.length > 255) e.fullName = 'Họ tên không được vượt quá 255 ký tự';
  if (!trimmedPhone) e.phone = 'Vui lòng nhập số điện thoại';
  else if (!/^0\d{9}$/.test(trimmedPhone)) e.phone = 'Số điện thoại phải gồm 10 chữ số và bắt đầu bằng 0';
  if (v.email.trim() && !/^\S+@\S+\.\S+$/.test(v.email.trim())) e.email = 'Email không hợp lệ';
  const passwordError = passwordPolicyError(v.password);
  if (passwordError) e.password = passwordError;
  if (v.confirmPassword !== v.password) e.confirmPassword = 'Mật khẩu xác nhận không khớp';
  return e;
}

export default function RegisterScreen() {
  const { registerPetOwner } = useAuth();
  const insets = useSafeAreaInsets();
  const [values, setValues] = useState<Values>({
    fullName: '',
    phone: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof Values, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (key: keyof Values) => (text: string) => setValues((v) => ({ ...v, [key]: text }));

  const submit = async () => {
    const next = validate(values);
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    setServerError(null);
    try {
      await registerPetOwner({
        phone: values.phone.trim(),
        password: values.password,
        fullName: values.fullName.trim(),
        email: values.email.trim() || undefined,
      });
    } catch (error) {
      setServerError(describeError(error, 'Đăng ký thất bại. Vui lòng thử lại.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardScreen>
      <ScrollView
        contentContainerStyle={[
          styles.page,
          { paddingBottom: Math.max(insets.bottom, space.xl) + space.lg },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Đăng ký tài khoản</Text>
        <Text style={styles.subtitle}>
          Tạo tài khoản để quản lý hồ sơ thú cưng, lịch hẹn và đơn thuốc.
        </Text>
        <Field label="Họ và tên" autoComplete="name" value={values.fullName} onChangeText={set('fullName')} error={errors.fullName} />
        <Field
          label="Số điện thoại"
          keyboardType="phone-pad"
          autoComplete="tel"
          value={values.phone}
          onChangeText={set('phone')}
          error={errors.phone}
        />
        <Text style={styles.hint}>Dùng làm tên đăng nhập, và để phòng khám liên hệ khi cần đổi lịch.</Text>
        <Field
          label="Email (không bắt buộc)"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          value={values.email}
          onChangeText={set('email')}
          error={errors.email}
        />
        <Field
          label="Mật khẩu"
          secureTextEntry
          autoComplete="new-password"
          value={values.password}
          onChangeText={set('password')}
          error={errors.password}
        />
        <Field
          label="Nhập lại mật khẩu"
          secureTextEntry
          autoComplete="new-password"
          value={values.confirmPassword}
          onChangeText={set('confirmPassword')}
          error={errors.confirmPassword}
        />
        {serverError ? <Text style={styles.serverError}>{serverError}</Text> : null}
        <Button title="Tạo tài khoản" onPress={submit} loading={busy} />
        <Text style={styles.hint}>
          Khi tạo tài khoản, bạn đồng ý với{' '}
          <Link href="/privacy" style={styles.link}>
            chính sách quyền riêng tư
          </Link>{' '}
          của VetCare.
        </Text>
      </ScrollView>
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { padding: space.xl, gap: space.lg },
  title: { fontSize: 26, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: 15, color: colors.muted, marginTop: -space.sm },
  hint: { fontSize: 13, color: colors.muted, marginTop: -space.sm },
  serverError: { color: colors.danger, fontSize: 14 },
  link: { color: colors.primaryDark, fontWeight: '600' },
});
