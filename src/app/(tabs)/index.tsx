// Mirrors veterinary-clinic-web/src/zones/owner/pages/MyPetsPage.tsx.
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { appointmentsApi } from '@/api/appointments.api';
import { petsApi } from '@/api/pets.api';
import { PetCard } from '@/components/PetCard';
import { describeError } from '@/lib/errors';
import { AppointmentStatus } from '@/types/enums';
import { Appointment } from '@/types/models';
import { Button, colors, EmptyState, ErrorState, Loading, space } from '@/ui';

const UPCOMING = [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED, AppointmentStatus.CHECKED_IN];

function nextAppointmentByPet(appointments: Appointment[]): Map<string, Appointment> {
  const now = Date.now();
  const map = new Map<string, Appointment>();
  appointments
    .filter((a) => UPCOMING.includes(a.status) && new Date(a.startAt).getTime() >= now)
    .sort((a, b) => a.startAt.localeCompare(b.startAt))
    .forEach((a) => {
      if (!map.has(a.petId)) map.set(a.petId, a);
    });
  return map;
}

export default function MyPetsScreen() {
  const pets = useQuery({ queryKey: ['pets', 'mine'], queryFn: petsApi.mine });
  const appointments = useQuery({ queryKey: ['appointments', 'mine'], queryFn: appointmentsApi.mine });
  const nextByPet = nextAppointmentByPet(appointments.data ?? []);

  if (pets.isLoading) return <Loading />;
  if (pets.isError) {
    return <ErrorState message={describeError(pets.error)} onRetry={() => void pets.refetch()} />;
  }

  return (
    <FlatList
      data={pets.data}
      keyExtractor={(pet) => pet.id}
      contentContainerStyle={styles.list}
      refreshControl={
        <RefreshControl
          refreshing={pets.isRefetching}
          onRefresh={() => {
            void pets.refetch();
            void appointments.refetch();
          }}
          colors={[colors.primary]}
        />
      }
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.title}>Hôm nay bé nhà bạn thế nào?</Text>
          <Text style={styles.subtitle}>Hồ sơ sức khoẻ, lịch sử khám và lịch hẹn của từng bé.</Text>
          <View style={styles.stats}>
            <Stat label="Thành viên nhỏ" value={String(pets.data?.length ?? 0)} />
            <Stat label="Bé có lịch sắp tới" value={appointments.data ? String(nextByPet.size) : '—'} />
          </View>
          <Button title="Đặt lịch khám" onPress={() => router.push('/booking')} />
          <Button title="Thêm thú cưng" variant="secondary" onPress={() => router.push('/pets/edit')} />
        </View>
      }
      ListEmptyComponent={
        <EmptyState
          icon="paw-outline"
          title="Bạn chưa có thú cưng nào trong hồ sơ"
          hint="Bấm 'Thêm thú cưng' để tạo hồ sơ cho bé, hoặc hồ sơ sẽ được tạo khi bạn đặt lịch khám lần đầu."
        />
      }
      renderItem={({ item }) => <PetCard pet={item} nextAppointment={nextByPet.get(item.id)} />}
      ItemSeparatorComponent={() => <View style={{ height: space.md }} />}
    />
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, flexGrow: 1 },
  header: { gap: space.md, marginBottom: space.lg },
  title: { fontSize: 22, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: 14, color: colors.muted, marginTop: -space.sm },
  stats: { flexDirection: 'row', gap: space.md },
  stat: {
    flex: 1,
    backgroundColor: colors.primarySoft,
    borderRadius: 12,
    padding: space.md,
  },
  statValue: { fontSize: 22, fontWeight: '700', color: colors.primaryDark },
  statLabel: { fontSize: 13, color: colors.primaryDark },
});
