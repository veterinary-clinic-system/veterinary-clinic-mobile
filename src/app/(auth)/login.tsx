import { Ionicons } from '@expo/vector-icons';
import { Link } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { describeError } from '@/lib/errors';
import { Button, colors, Field, space, KeyboardScreen } from '@/ui';

export default function LoginScreen() {
  const { login } = useAuth();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ phone?: string; password?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const next: typeof errors = {};
    if (!phone.trim()) next.phone = 'Vui lòng nhập số điện thoại';
    if (!password) next.password = 'Vui lòng nhập mật khẩu';
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    setServerError(null);
    try {
      await login(phone.trim(), password);
    } catch (error) {
      setServerError(describeError(error, 'Đăng nhập thất bại. Vui lòng thử lại.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardScreen>
        <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <View style={styles.logo}>
              <Ionicons name="paw" size={36} color="#fff" />
            </View>
            <Text style={styles.title}>VetCare</Text>
            <Text style={styles.subtitle}>Chăm sóc thú cưng, đặt lịch và trò chuyện với bác sĩ.</Text>
          </View>

          <Field
            label="Số điện thoại"
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            value={phone}
            onChangeText={setPhone}
            error={errors.phone}
          />
          <Field
            label="Mật khẩu"
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={submit}
            error={errors.password}
          />
          <Link href="/forgot-password" style={[styles.link, styles.forgot]}>
            Quên mật khẩu?
          </Link>
          {serverError ? <Text style={styles.serverError}>{serverError}</Text> : null}
          <Button title="Đăng nhập" onPress={submit} loading={busy} />

          <Text style={styles.footer}>
            Chưa có tài khoản?{' '}
            <Link href="/register" style={styles.link}>
              Đăng ký
            </Link>
          </Text>
          <Link href="/privacy" style={styles.privacy}>
            Chính sách quyền riêng tư
          </Link>
        </ScrollView>
      </KeyboardScreen>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  page: { flexGrow: 1, justifyContent: 'center', padding: space.xl, gap: space.lg },
  brand: { alignItems: 'center', gap: space.sm, marginBottom: space.lg },
  logo: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 28, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: 15, color: colors.muted, textAlign: 'center' },
  serverError: { color: colors.danger, fontSize: 14 },
  footer: { textAlign: 'center', color: colors.muted, fontSize: 15 },
  link: { color: colors.primaryDark, fontWeight: '600' },
  forgot: { alignSelf: 'flex-end', marginTop: -space.sm },
  privacy: { textAlign: 'center', color: colors.muted, fontSize: 13, textDecorationLine: 'underline' },
});
