import { passwordPolicyError } from '@/utils/password-policy';
import { useMutation } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usersApi } from '@/api/doctors.api';
import { describeError } from '@/lib/errors';
import { Button, colors, Field, space } from '@/ui';

export default function ChangePasswordScreen() {
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ current?: string; next?: string; confirm?: string }>({});

  const mutation = useMutation({
    mutationFn: () => usersApi.updatePassword(current, next),
    onSuccess: () => {
      Alert.alert('Đã đổi mật khẩu', 'Lần đăng nhập sau hãy dùng mật khẩu mới.');
      router.back();
    },
  });

  const submit = () => {
    const e: typeof errors = {};
    if (!current) e.current = 'Vui lòng nhập mật khẩu hiện tại';
    const passwordError = passwordPolicyError(next);
    if (passwordError) e.next = passwordError;
    if (confirm !== next) e.confirm = 'Mật khẩu xác nhận không khớp';
    setErrors(e);
    if (Object.keys(e).length === 0) mutation.mutate();
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Đổi mật khẩu' }} />
      <ScrollView
        contentContainerStyle={[
          styles.page,
          { paddingBottom: Math.max(insets.bottom, space.xl) + space.lg },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <Field label="Mật khẩu hiện tại" secureTextEntry value={current} onChangeText={setCurrent} error={errors.current} />
        <Field label="Mật khẩu mới" secureTextEntry autoComplete="new-password" value={next} onChangeText={setNext} error={errors.next} />
        <Field
          label="Nhập lại mật khẩu mới"
          secureTextEntry
          autoComplete="new-password"
          value={confirm}
          onChangeText={setConfirm}
          error={errors.confirm}
        />
        {mutation.isError ? <Text style={styles.error}>{describeError(mutation.error)}</Text> : null}
        <Button title="Lưu mật khẩu mới" loading={mutation.isPending} onPress={submit} />
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  page: { padding: space.xl, gap: space.lg },
  error: { color: colors.danger, fontSize: 14 },
});
