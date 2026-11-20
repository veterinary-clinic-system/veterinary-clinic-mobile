// Chủ nuôi tự thêm bé mới hoặc sửa thông tin bé (POST /pets/mine, PATCH /pets/mine/:id).
// Không có ?id là thêm mới. Microchip, ghi chú và bệnh mãn tính do phòng khám ghi nhận,
// nên không có ở đây.
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { filesApi } from '@/api/files.api';
import { OwnerPetPayload, petsApi, speciesApi } from '@/api/pets.api';
import { Avatar } from '@/components/Avatar';
import { Segmented } from '@/components/Segmented';
import { SelectField } from '@/components/SelectField';
import { describeError } from '@/lib/errors';
import { Gender } from '@/types/enums';
import { Pet } from '@/types/models';
import { Button, colors, ErrorState, Field, KeyboardScreen, Loading, space } from '@/ui';
import { GENDER_LABEL_VI } from '@/utils/display';
import {
  BIRTH_DATE_ERROR,
  BIRTH_DATE_PLACEHOLDER,
  PET_NAME_MAX_LENGTH,
  toDisplayDate,
  toIsoDate,
  weightError,
} from '@/utils/pet-input';

const GENDERS = [Gender.MALE, Gender.FEMALE, Gender.ASEXUAL].map((g) => ({
  id: g,
  label: GENDER_LABEL_VI[g],
}));

function PetForm({ pet }: { pet: Pet | null }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(pet?.name ?? '');
  const [speciesId, setSpeciesId] = useState(pet?.breed?.speciesId ?? '');
  const [pickedBreedId, setBreedId] = useState(pet?.breedId ?? '');
  const [gender, setGender] = useState<Gender>(pet?.gender ?? Gender.MALE);
  const [weight, setWeight] = useState(pet?.weight != null ? String(pet.weight) : '');
  const [birthday, setBirthday] = useState(toDisplayDate(pet?.birthDate ?? null));
  const [color, setColor] = useState(pet?.color ?? '');
  const [allergies, setAllergies] = useState((pet?.allergies ?? []).join(', '));
  const [avatarUrl, setAvatarUrl] = useState(pet?.avatarUrl);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const species = useQuery({ queryKey: ['species'], queryFn: speciesApi.list });
  const breeds = useQuery({
    queryKey: ['breeds', speciesId],
    queryFn: () => speciesApi.breedsFor(speciesId),
    enabled: !!speciesId,
  });

  // Đổi loài thì giống cũ không còn hợp lệ: dùng sẵn "giống khác / không rõ" nếu có.
  const breedList = breeds.data;
  const breedId =
    !breedList || breedList.some((b) => b.id === pickedBreedId)
      ? pickedBreedId
      : (breedList.find((b) => /kh[aá]c|kh[oô]ng r[oõ]|lai|mix/i.test(b.breedName))?.id ?? '');

  const mutation = useMutation({
    mutationFn: (payload: OwnerPetPayload) =>
      pet ? petsApi.updateMine(pet.id, payload) : petsApi.createMine(payload),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['pets'] });
      queryClient.setQueryData(['pets', saved.id], saved);
      Alert.alert('Đã lưu', pet ? 'Thông tin của bé đã được cập nhật.' : `Đã thêm bé ${saved.name}.`);
      if (pet) router.back();
      else router.replace({ pathname: '/pets/[id]', params: { id: saved.id } });
    },
  });

  // Xoá hồ sơ tạo nhầm. Bé đã có lịch sử khám thì API trả 409 kèm lý do - hiện nguyên văn.
  const removeMutation = useMutation({
    mutationFn: () => petsApi.removeMine(pet!.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['pets'] });
      router.dismissTo('/');
    },
    onError: (e) => Alert.alert('Chưa xoá được hồ sơ', describeError(e)),
  });

  const confirmRemove = () =>
    Alert.alert('Xoá hồ sơ thú cưng?', `Hồ sơ của ${pet?.name.trim() || 'bé'} sẽ bị xoá khỏi tài khoản của bạn.`, [
      { text: 'Huỷ', style: 'cancel' },
      { text: 'Xoá hồ sơ', style: 'destructive', onPress: () => removeMutation.mutate() },
    ]);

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
      const uploaded = await filesApi.upload('pet-avatars', {
        uri: asset.uri,
        name: asset.fileName ?? 'pet.jpg',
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
    if (!name.trim()) next.name = 'Vui lòng nhập tên bé';
    if (!speciesId) next.species = 'Vui lòng chọn loài';
    else if (!breedId) next.breed = 'Vui lòng chọn giống';
    const weightValue = weight.trim() ? Number(weight.replace(',', '.')) : null;
    const badWeight = weightError(weight);
    if (badWeight) next.weight = badWeight;
    const birthDate = toIsoDate(birthday);
    if (birthDate === undefined) next.birthday = BIRTH_DATE_ERROR;
    setErrors(next);
    if (Object.keys(next).length) return;

    mutation.mutate({
      name: name.trim(),
      speciesId,
      breedId,
      gender,
      ...(weightValue !== null ? { weight: weightValue } : {}),
      ...(birthDate ? { birthDate } : {}),
      ...(color.trim() ? { color: color.trim() } : {}),
      ...(avatarUrl ? { avatarUrl } : {}),
      allergies: allergies
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean),
    });
  };

  return (
    <KeyboardScreen>
      <Stack.Screen options={{ title: pet ? `Sửa thông tin ${pet.name}` : 'Thêm thú cưng' }} />
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Đổi ảnh của bé"
          onPress={pickAvatar}
          disabled={uploading}
          style={styles.avatarWrap}
        >
          <Avatar name={name || '?'} uri={avatarUrl} size={88} />
          <View style={styles.avatarBadge}>
            <Ionicons name={uploading ? 'hourglass-outline' : 'camera'} size={16} color="#fff" />
          </View>
          <Text style={styles.avatarHint}>{uploading ? 'Đang tải ảnh…' : 'Chọn ảnh của bé'}</Text>
        </Pressable>

        <Field
          label="Tên bé *"
          value={name}
          onChangeText={setName}
          maxLength={PET_NAME_MAX_LENGTH}
          error={errors.name}
        />
        <SelectField
          label="Loài *"
          value={speciesId}
          placeholder="Chọn loài"
          onChange={setSpeciesId}
          options={(species.data ?? []).map((s) => ({ value: s.id, label: s.speciesName }))}
        />
        {errors.species ? <Text style={styles.error}>{errors.species}</Text> : null}
        <SelectField
          label="Giống *"
          value={breedId}
          disabled={!speciesId}
          placeholder={speciesId ? 'Chọn giống' : 'Chọn loài trước'}
          onChange={setBreedId}
          options={(breeds.data ?? []).map((b) => ({ value: b.id, label: b.breedName }))}
        />
        {errors.breed ? <Text style={styles.error}>{errors.breed}</Text> : null}

        <Text style={styles.label}>Giới tính</Text>
        <Segmented items={GENDERS} value={gender} onChange={setGender} />

        <Field
          label="Cân nặng (kg)"
          keyboardType="decimal-pad"
          value={weight}
          onChangeText={setWeight}
          error={errors.weight}
        />
        <Field
          label="Ngày sinh"
          placeholder={BIRTH_DATE_PLACEHOLDER}
          keyboardType="numbers-and-punctuation"
          value={birthday}
          onChangeText={setBirthday}
          error={errors.birthday}
        />
        <Field label="Màu lông" value={color} onChangeText={setColor} />
        <Field
          label="Dị ứng (cách nhau bằng dấu phẩy)"
          placeholder="Ví dụ: Penicillin, thịt bò"
          value={allergies}
          onChangeText={setAllergies}
        />
        {mutation.isError ? <Text style={styles.error}>{describeError(mutation.error)}</Text> : null}
        <Button
          title={pet ? 'Lưu thay đổi' : 'Thêm thú cưng'}
          loading={mutation.isPending}
          disabled={uploading}
          onPress={submit}
        />
        {pet ? (
          <Button
            title="Xoá hồ sơ thú cưng"
            variant="danger"
            loading={removeMutation.isPending}
            onPress={confirmRemove}
          />
        ) : null}
      </ScrollView>
    </KeyboardScreen>
  );
}

export default function PetEditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const pet = useQuery({ queryKey: ['pets', id], queryFn: () => petsApi.getOne(id!), enabled: !!id });
  if (!id) return <PetForm pet={null} />;
  if (pet.isLoading) return <Loading />;
  if (pet.isError || !pet.data) {
    return <ErrorState message={describeError(pet.error)} onRetry={() => void pet.refetch()} />;
  }
  return <PetForm pet={pet.data} />;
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
  label: { fontSize: 14, fontWeight: '600', color: colors.text },
  error: { color: colors.danger, fontSize: 14, marginTop: -space.sm },
});
