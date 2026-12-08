// Mirrors veterinary-clinic-web/src/zones/public/pages/ForgotPasswordPage.tsx: mã 6 số qua
// Gmail, đặt mật khẩu mới rồi đăng nhập luôn.
import { passwordPolicyError } from '@/utils/password-policy';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { authApi } from '@/api/auth.api';
import { useAuth } from '@/auth/AuthProvider';
import { describeError } from '@/lib/errors';
import { Button, colors, Field, KeyboardScreen, radius, space } from '@/ui';

export default function ForgotPasswordScreen() {
  const { login } = useAuth();
  const insets = useSafeAreaInsets();
  const [phone, setPhone] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [simulated, setSimulated] = useState(false);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resent, setResent] = useState(false);

  const requestCode = async (value: string) => {
    setBusy(true);
    setServerError(null);
    try {
      const result = await authApi.forgotPassword(value);
      setSimulated(result.simulated);
      setSentTo(value);
      return true;
    } catch (error) {
      setServerError(describeError(error, 'Không gửi được mã. Vui lòng thử lại.'));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const submitPhone = () => {
    const value = phone.trim();
    if (!value) {
      setErrors({ phone: 'Vui lòng nhập số điện thoại' });
      return;
    }
    setErrors({});
    void requestCode(value);
  };

  const submitReset = async () => {
    if (!sentTo) return;
    const next: Record<string, string> = {};
    if (!/^\d{6}$/.test(code.trim())) next.code = 'Mã xác nhận gồm 6 chữ số';
    const passwordError = passwordPolicyError(password);
    if (passwordError) next.password = passwordError;
    if (confirm !== password) next.confirm = 'Mật khẩu nhập lại không khớp';
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    setServerError(null);
    try {
      await authApi.resetPassword({ phone: sentTo, code: code.trim(), newPassword: password });
      // Đăng nhập xong, RootNavigator tự chuyển sang các tab.
      await login(sentTo, password);
    } catch (error) {
      setServerError(describeError(error, 'Không đặt lại được mật khẩu. Vui lòng thử lại.'));
      setBusy(false);
    }
  };

  return (
    <KeyboardScreen>
      <Stack.Screen options={{ title: 'Quên mật khẩu' }} />
      <ScrollView
        contentContainerStyle={[
          styles.page,
          { paddingBottom: Math.max(insets.bottom, space.xl) + space.lg },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {!sentTo ? (
          <>
            <Text style={styles.title}>Quên mật khẩu</Text>
            <Text style={styles.muted}>
              Nhập số điện thoại đã đăng ký, chúng tôi sẽ gửi mã xác nhận tới Gmail đã lưu trong tài
              khoản. Nếu tài khoản chưa có email, vui lòng liên hệ chi nhánh để được hỗ trợ.
            </Text>
            <Field
              label="Số điện thoại"
              keyboardType="phone-pad"
              autoComplete="tel"
              value={phone}
              onChangeText={setPhone}
              onSubmitEditing={submitPhone}
              error={errors.phone}
            />
            {serverError ? <Text style={styles.error}>{serverError}</Text> : null}
            <Button title="Gửi mã xác nhận" loading={busy} onPress={submitPhone} />
          </>
        ) : (
          <>
            <Text style={styles.title}>Đặt mật khẩu mới</Text>
            <Text style={styles.muted}>
              Nếu {sentTo} đã đăng ký, mã 6 số vừa được gửi tới bạn. Mã có hiệu lực trong 10 phút.
            </Text>
            {simulated ? (
              <View style={styles.notice}>
                <Text style={styles.noticeText}>
                  Máy chủ đang ở chế độ thử nghiệm: mã chỉ được ghi vào log máy chủ, không gửi thật.
                </Text>
              </View>
            ) : null}
            <Field
              label="Mã xác nhận"
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              maxLength={6}
              value={code}
              onChangeText={setCode}
              error={errors.code}
            />
            <Field
              label="Mật khẩu mới"
              secureTextEntry
              autoComplete="new-password"
              value={password}
              onChangeText={setPassword}
              error={errors.password}
            />
            <Field
              label="Nhập lại mật khẩu mới"
              secureTextEntry
              autoComplete="new-password"
              value={confirm}
              onChangeText={setConfirm}
              onSubmitEditing={submitReset}
              error={errors.confirm}
            />
            {serverError ? <Text style={styles.error}>{serverError}</Text> : null}
            <Button title="Đặt mật khẩu và đăng nhập" loading={busy} onPress={submitReset} />
            <View style={styles.links}>
              <Button
                variant="ghost"
                title={resent ? 'Đã gửi lại mã' : 'Gửi lại mã'}
                disabled={resent || busy}
                onPress={async () => {
                  if (await requestCode(sentTo)) setResent(true);
                }}
              />
              <Button
                variant="ghost"
                title="Đổi số điện thoại"
                onPress={() => {
                  setSentTo(null);
                  setCode('');
                  setServerError(null);
                  setResent(false);
                }}
              />
            </View>
          </>
        )}
      </ScrollView>
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  page: { padding: space.xl, gap: space.lg },
  title: { fontSize: 24, fontWeight: '700', color: colors.text },
  muted: { fontSize: 15, color: colors.muted, lineHeight: 21 },
  error: { color: colors.danger, fontSize: 14 },
  notice: { backgroundColor: colors.warningSoft, borderRadius: radius.sm, padding: space.md },
  noticeText: { color: colors.warning, fontSize: 14 },
  links: { flexDirection: 'row', justifyContent: 'space-between' },
});
