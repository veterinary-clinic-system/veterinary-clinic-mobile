// Chủ nuôi tự sửa hồ sơ - như mục "Thông tin cá nhân" ở /my/account của web.
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { ComponentRef, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { accountApi, accountKeys, OwnerProfile } from '@/api/account.api';
import { filesApi } from '@/api/files.api';
import { Avatar } from '@/components/Avatar';
import { describeError } from '@/lib/errors';
import { Button, colors, ErrorState, Field, KeyboardScreen, Loading, radius, space } from '@/ui';
import { parseVnDateInput } from '@/utils/format';

type ProfileField = 'fullName' | 'email' | 'birthday';
const FIELD_ORDER: readonly ProfileField[] = ['fullName', 'email', 'birthday'];

/** "1990-05-01" -> "01/05/1990". */
function toDisplayDate(iso: string | null): string {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

function ProfileForm({ profile }: { profile: OwnerProfile }) {
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const fieldYRef = useRef<Partial<Record<ProfileField, number>>>({});
  const [fullName, setFullName] = useState(profile.fullName);
  const [email, setEmail] = useState(profile.email ?? '');
  const [birthday, setBirthday] = useState(toDisplayDate(profile.dateOfBirth));
  const [address, setAddress] = useState(profile.address ?? '');
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<ProfileField, string>>>({});

  const mutation = useMutation({
    mutationFn: accountApi.updateProfile,
    onSuccess: (updated) => {
      queryClient.setQueryData(accountKeys.me, updated);
      Alert.alert('Đã lưu', 'Thông tin cá nhân đã được cập nhật.');
      router.back();
    },
  });

  const clearFieldError = (field: ProfileField) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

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
    const next: Partial<Record<ProfileField, string>> = {};
    if (fullName.trim().length < 2) next.fullName = 'Họ tên phải có ít nhất 2 ký tự';
    else if (fullName.trim().length > 255) next.fullName = 'Họ tên không được vượt quá 255 ký tự';
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) next.email = 'Email không hợp lệ';
    const dateOfBirth = parseVnDateInput(birthday);
    if (dateOfBirth === undefined) next.birthday = 'Nhập theo dạng ngày/tháng/năm, ví dụ 01/05/1990';
    setErrors(next);
    const firstInvalid = FIELD_ORDER.find((field) => Boolean(next[field]));
    if (firstInvalid) {
      mutation.reset();
      const y = fieldYRef.current[firstInvalid];
      if (typeof y === 'number') {
        scrollRef.current?.scrollTo({ y: Math.max(0, y - space.lg), animated: true });
      }
      return;
    }

    mutation.mutate({
      fullName: fullName.trim(),
      email: email.trim() || null,
      dateOfBirth: dateOfBirth ?? null,
      address: address.trim() || null,
      avatarUrl,
    });
  };

  const validationMessages = FIELD_ORDER.map((field) => errors[field]).filter((msg): msg is string => Boolean(msg));

  return (
    <KeyboardScreen>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          styles.page,
          { paddingBottom: Math.max(insets.bottom, space.xl) + space.xl },
        ]}
        keyboardShouldPersistTaps="handled"
      >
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
        <View
          onLayout={(e) => {
            fieldYRef.current.fullName = e.nativeEvent.layout.y;
          }}
        >
          <Field
            label="Họ và tên"
            autoComplete="name"
            value={fullName}
            onChangeText={(text) => {
              setFullName(text);
              clearFieldError('fullName');
            }}
            error={errors.fullName}
          />
        </View>
        <View
          onLayout={(e) => {
            fieldYRef.current.email = e.nativeEvent.layout.y;
          }}
        >
          <Field
            label="Email"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              clearFieldError('email');
            }}
            error={errors.email}
          />
        </View>
        <Text style={styles.hint}>Nhận xác nhận lịch hẹn và mã khôi phục mật khẩu qua Gmail.</Text>
        <View
          onLayout={(e) => {
            fieldYRef.current.birthday = e.nativeEvent.layout.y;
          }}
        >
          <Field
            label="Ngày sinh"
            placeholder="dd/mm/yyyy"
            keyboardType="numbers-and-punctuation"
            value={birthday}
            onChangeText={(text) => {
              setBirthday(text);
              clearFieldError('birthday');
            }}
            error={errors.birthday}
          />
        </View>
        <Field label="Địa chỉ" autoComplete="street-address" value={address} onChangeText={setAddress} multiline />
        {validationMessages.length > 0 ? (
          <View style={styles.validationSummary} accessibilityRole="alert">
            <Text style={styles.validationSummaryTitle}>Vui lòng kiểm tra lại thông tin:</Text>
            {validationMessages.map((msg) => (
              <Text key={msg} style={styles.validationSummaryItem}>
                • {msg}
              </Text>
            ))}
          </View>
        ) : null}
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
  validationSummary: {
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: radius.sm,
    padding: space.md,
    gap: space.xs,
  },
  validationSummaryTitle: { color: colors.danger, fontSize: 14, fontWeight: '600' },
  validationSummaryItem: { color: colors.danger, fontSize: 13 },
  error: { color: colors.danger, fontSize: 14 },
});
