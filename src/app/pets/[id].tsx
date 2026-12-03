// Mirrors veterinary-clinic-web/src/zones/owner/pages/PetProfilePage.tsx. Owners edit the
// pet's basic info through /pets/edit (PATCH /pets/mine/:id).
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Link, router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { appointmentsApi } from '@/api/appointments.api';
import { petsApi, PetTimelineEntry } from '@/api/pets.api';
import { AppointmentRow } from '@/components/AppointmentRow';
import { Avatar } from '@/components/Avatar';
import { InfoRows } from '@/components/InfoRows';
import { Segmented } from '@/components/Segmented';
import { describeError } from '@/lib/errors';
import { HealthRecord } from '@/pets/HealthRecord';
import { AppointmentStatus } from '@/types/enums';
import { Badge, Button, Card, colors, EmptyState, ErrorState, Loading, space } from '@/ui';
import { GENDER_LABEL_VI } from '@/utils/display';
import { formatDate, formatDateTime } from '@/utils/format';
import { APPOINTMENT_STATUS_LABEL_VI } from '@/utils/labels';
import { petAgeLabel, petAlerts, petBreedLabel } from '@/utils/pet-display';
import { APPOINTMENT_STATUS_TONE } from '@/utils/tones';
import { petDisplayName } from '@/utils/pet-input';

type TabId = 'overview' | 'history' | 'health' | 'appointments' | 'documents';

export default function PetProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<TabId>('overview');

  const pet = useQuery({ queryKey: ['pets', id], queryFn: () => petsApi.getOne(id), enabled: !!id });
  const timeline = useQuery({
    queryKey: ['pets', id, 'timeline'],
    queryFn: () => petsApi.timeline(id),
    enabled: !!id,
  });
  const appointments = useQuery({ queryKey: ['appointments', 'mine'], queryFn: appointmentsApi.mine });
  const petAppointments = (appointments.data ?? []).filter((a) => a.petId === id);

  if (pet.isLoading) return <Loading />;
  if (pet.isError || !pet.data) {
    return <ErrorState message={describeError(pet.error)} onRetry={() => void pet.refetch()} />;
  }
  const p = pet.data;
  const age = petAgeLabel(p.birthDate);

  return (
    <>
      <Stack.Screen options={{ title: petDisplayName(p) }} />
      <ScrollView
        contentContainerStyle={[
          styles.page,
          { paddingBottom: Math.max(insets.bottom, space.lg) + space.xl },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={pet.isRefetching}
            onRefresh={() => {
              void pet.refetch();
              void timeline.refetch();
              void appointments.refetch();
            }}
            colors={[colors.primary]}
          />
        }
      >
        <Card style={styles.header}>
          <Avatar name={petDisplayName(p)} uri={p.avatarUrl} size={72} />
          <View style={styles.flex}>
            <Text style={styles.name}>{petDisplayName(p)}</Text>
            <Text style={styles.muted}>{petBreedLabel(p)}</Text>
            <Text style={styles.muted}>
              Mã {p.petCode}
              {age ? ` · ${age}` : ''}
            </Text>
            <View style={styles.alerts}>
              {petAlerts(p).map((a) => (
                <Badge key={a.label} label={a.label} tone={a.tone === 'danger' ? 'danger' : 'warning'} />
              ))}
            </View>
          </View>
        </Card>
        <Button title="Đặt lịch cho bé" onPress={() => router.push({ pathname: '/booking', params: { petId: p.id } })} />
        <Button
          title="Sửa thông tin bé"
          variant="secondary"
          onPress={() => router.push({ pathname: '/pets/edit', params: { id: p.id } })}
        />

        <View style={styles.tabs}>
          <Segmented<TabId>
            value={tab}
            onChange={setTab}
            items={[
              { id: 'overview', label: 'Tổng quan' },
              { id: 'history', label: 'Lịch sử khám', count: timeline.data?.length },
              { id: 'health', label: 'Sức khỏe' },
              { id: 'appointments', label: 'Lịch hẹn', count: petAppointments.length },
              { id: 'documents', label: 'Tài liệu' },
            ]}
          />
        </View>

        {tab === 'overview' && (
          <Card>
            <InfoRows
              rows={[
                { label: 'Giống', value: p.breed?.breedName },
                { label: 'Loài', value: p.breed?.species?.speciesName },
                { label: 'Giới tính', value: GENDER_LABEL_VI[p.gender] },
                { label: 'Cân nặng', value: p.weight != null ? `${p.weight} kg` : null },
                { label: 'Ngày sinh', value: p.birthDate ? `${formatDate(p.birthDate)} (${age})` : null },
                { label: 'Màu lông', value: p.color },
                { label: 'Mã chip', value: p.microchipId },
                { label: 'Dị ứng', value: p.allergies.join(', ') },
                { label: 'Bệnh mãn tính', value: p.chronicConditions.join(', ') },
                { label: 'Ghi chú của bác sĩ', value: p.notes },
              ]}
            />
          </Card>
        )}

        {tab === 'history' && <History entries={timeline.data} loading={timeline.isLoading} />}
        {tab === 'health' && <HealthRecord petId={p.id} />}
        {tab === 'appointments' &&
          (petAppointments.length === 0 ? (
            <EmptyState
              icon="calendar-outline"
              title={`${petDisplayName(p)} chưa có lịch hẹn nào`}
              hint="Đặt lịch khám để hệ thống theo dõi sức khoẻ của bé theo thời gian."
            />
          ) : (
            <View style={styles.stack}>
              {petAppointments.map((a) => (
                <AppointmentRow key={a.id} appointment={a} />
              ))}
            </View>
          ))}
        {tab === 'documents' && <Documents entries={timeline.data} loading={timeline.isLoading} />}
      </ScrollView>
    </>
  );
}

function History({ entries, loading }: { entries?: PetTimelineEntry[]; loading: boolean }) {
  if (loading) return <Loading />;
  if (!entries?.length) {
    return (
      <EmptyState
        icon="clipboard-outline"
        title="Chưa có lần khám nào"
        hint="Lịch sử khám của bé sẽ xuất hiện tại đây sau buổi khám đầu tiên."
      />
    );
  }
  return (
    <View style={styles.stack}>
      {entries.map((entry) => {
        const status = entry.status as AppointmentStatus;
        return (
          <Link key={entry.id} href={`/appointments/${entry.id}`} asChild>
            <Pressable>
              <Card>
                <Text style={styles.muted}>{formatDateTime(entry.startAt)}</Text>
                <Text style={styles.strong}>{entry.examination?.diagnosisText || 'Buổi khám'}</Text>
                {entry.doctor?.fullName ? (
                  <Text style={styles.body}>Bác sĩ phụ trách: {entry.doctor.fullName}</Text>
                ) : null}
                {entry.examination?.notes ? <Text style={styles.body}>{entry.examination.notes}</Text> : null}
                <Badge
                  label={APPOINTMENT_STATUS_LABEL_VI[status] ?? entry.status}
                  tone={APPOINTMENT_STATUS_TONE[status] ?? 'neutral'}
                />
              </Card>
            </Pressable>
          </Link>
        );
      })}
    </View>
  );
}

function Documents({ entries, loading }: { entries?: PetTimelineEntry[]; loading: boolean }) {
  if (loading) return <Loading />;
  const withFiles = (entries ?? []).filter((e) => (e.examination?.attachmentUrls?.length ?? 0) > 0);
  if (withFiles.length === 0) {
    return (
      <EmptyState
        icon="attach-outline"
        title="Chưa có tài liệu nào"
        hint="Ảnh và kết quả bác sĩ đính kèm trong các buổi khám sẽ xuất hiện tại đây."
      />
    );
  }
  return (
    <View style={styles.stack}>
      {withFiles.map((entry) => (
        <Card key={entry.id}>
          <Text style={styles.strong}>Buổi khám ngày {formatDate(entry.startAt)}</Text>
          <View style={styles.grid}>
            {entry.examination?.attachmentUrls.map((url, index) => (
              <Pressable
                key={url}
                accessibilityRole="link"
                accessibilityLabel={`Mở tài liệu ${index + 1}`}
                onPress={() => void Linking.openURL(url)}
              >
                <Image source={{ uri: url }} style={styles.thumb} contentFit="cover" />
              </Pressable>
            ))}
          </View>
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: space.lg, gap: space.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  flex: { flex: 1, gap: 2 },
  name: { fontSize: 22, fontWeight: '700', color: colors.text },
  alerts: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  tabs: { marginHorizontal: -space.lg },
  stack: { gap: space.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  thumb: { width: 96, height: 96, borderRadius: 8, backgroundColor: colors.border },
  strong: { fontSize: 15, fontWeight: '600', color: colors.text },
  body: { fontSize: 14, color: colors.text },
  muted: { fontSize: 13, color: colors.muted },
});
