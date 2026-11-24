// Chủ nuôi tự sửa hồ sơ - như mục "Thông tin cá nhân" ở /my/account của web.
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { accountApi, accountKeys, OwnerProfile } from '@/api/account.api';
import { filesApi } from '@/api/files.api';
import { Avatar } from '@/components/Avatar';
import { describeError } from '@/lib/errors';
import { Button, colors, ErrorState, Field, KeyboardScreen, Loading, space } from '@/ui';

/** "1990-05-01" -> "01/05/1990". */
function toDisplayDate(iso: string | null): string {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

/** "01/05/1990" -> "1990-05-01"; null khi bỏ trống, undefined khi sai. */
function toIsoDate(display: string): string | null | undefined {
  const value = display.trim();
  if (!value) return null;
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
  if (!match) return undefined;
  const [, d, m, y] = match;
  const date = new Date(Number(y), Number(m) - 1, Number(d));
  if (date.getDate() !== Number(d) || date.getMonth() !== Number(m) - 1 || date > new Date()) {
    return undefined;
  }
  return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
}

function ProfileForm({ profile }: { profile: OwnerProfile }) {
  const queryClient = useQueryClient();
  const [fullName, setFullName] = useState(profile.fullName);
  const [email, setEmail] = useState(profile.email ?? '');
  const [birthday, setBirthday] = useState(toDisplayDate(profile.dateOfBirth));
  const [address, setAddress] = useState(profile.address ?? '');
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const mutation = useMutation({
    mutationFn: accountApi.updateProfile,
    onSuccess: (updated) => {
      queryClient.setQueryData(accountKeys.me, updated);
      Alert.alert('Đã lưu', 'Thông tin cá nhân đã được cập nhật.');
      router.back();
    },
  });

  const pickAvatar = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    setUploading(true);
    try {
      const uploaded = await filesApi.upload('user-avatars', {
        uri: asset.uri,
        name: asset.fileName ?? 'avatar.jpg',
        type: asset.mimeType ?? 'image/jpeg',
      });
      setAvatarUrl(uploaded.url);
    } catch (e) {
      Alert.alert('Không tải được ảnh', describeError(e));
    } finally {
      setUploading(false);
    }
  };

  const submit = () => {
    const next: Record<string, string> = {};
    if (fullName.trim().length < 2) next.fullName = 'Họ tên phải có ít nhất 2 ký tự';
    else if (fullName.trim().length > 255) next.fullName = 'Họ tên không được vượt quá 255 ký tự';
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) next.email = 'Email không đúng định dạng';
    const dateOfBirth = toIsoDate(birthday);
    if (dateOfBirth === undefined) next.birthday = 'Nhập theo dạng ngày/tháng/năm, ví dụ 01/05/1990';
    setErrors(next);
    if (Object.keys(next).length) return;

    mutation.mutate({
      fullName: fullName.trim(),
      email: email.trim() || null,
      dateOfBirth: dateOfBirth ?? null,
      address: address.trim() || null,
      avatarUrl,
    });
  };

  return (
    <KeyboardScreen>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Đổi ảnh đại diện"
          onPress={pickAvatar}
          disabled={uploading}
          style={styles.avatarWrap}
        >
          <Avatar name={fullName} uri={avatarUrl} size={88} />
          <View style={styles.avatarBadge}>
            <Ionicons name={uploading ? 'hourglass-outline' : 'camera'} size={16} color="#fff" />
          </View>
          <Text style={styles.avatarHint}>{uploading ? 'Đang tải ảnh…' : 'Đổi ảnh đại diện'}</Text>
        </Pressable>

        <Field
          label="Số điện thoại (tên đăng nhập)"
          value={profile.phone}
          editable={false}
          style={styles.readonly}
        />
        <Text style={styles.hint}>Muốn đổi số điện thoại, vui lòng liên hệ lễ tân.</Text>
        <Field label="Họ và tên" autoComplete="name" value={fullName} onChangeText={setFullName} error={errors.fullName} />
        <Field
          label="Email"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          value={email}
          onChangeText={setEmail}
          error={errors.email}
        />
        <Text style={styles.hint}>Nhận xác nhận lịch hẹn và mã khôi phục mật khẩu qua Gmail.</Text>
        <Field
          label="Ngày sinh"
          placeholder="dd/mm/yyyy"
          keyboardType="numbers-and-punctuation"
          value={birthday}
          onChangeText={setBirthday}
          error={errors.birthday}
        />
        <Field label="Địa chỉ" autoComplete="street-address" value={address} onChangeText={setAddress} multiline />
        {mutation.isError ? <Text style={styles.error}>{describeError(mutation.error)}</Text> : null}
        <Button title="Lưu thay đổi" loading={mutation.isPending} disabled={uploading} onPress={submit} />
      </ScrollView>
    </KeyboardScreen>
  );
}

export default function ProfileScreen() {
  const me = useQuery({ queryKey: accountKeys.me, queryFn: accountApi.me });
  if (me.isLoading) return <Loading />;
  if (me.isError || !me.data) {
    return <ErrorState message={describeError(me.error)} onRetry={() => void me.refetch()} />;
  }
  return <ProfileForm profile={me.data} />;
}

const styles = StyleSheet.create({
  page: { padding: space.xl, gap: space.md, paddingBottom: space.xl * 2 },
  avatarWrap: { alignItems: 'center', gap: space.sm, marginBottom: space.md },
  avatarBadge: {
    position: 'absolute',
    top: 62,
    left: '55%',
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  avatarHint: { color: colors.primaryDark, fontWeight: '600', fontSize: 14 },
  readonly: { backgroundColor: colors.background, color: colors.muted },
  hint: { fontSize: 13, color: colors.muted, marginTop: -space.sm },
  error: { color: colors.danger, fontSize: 14 },
});
