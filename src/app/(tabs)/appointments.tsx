// Mirrors veterinary-clinic-web/src/zones/owner/pages/MyAppointmentsPage.tsx.
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { appointmentsApi } from '@/api/appointments.api';
import { AppointmentRow } from '@/components/AppointmentRow';
import { Segmented } from '@/components/Segmented';
import { describeError } from '@/lib/errors';
import { Appointment } from '@/types/models';
import { Button, colors, EmptyState, ErrorState, Loading, space } from '@/ui';
import { AppointmentGroup, appointmentGroupOf } from '@/utils/tones';

const GROUP_LABELS: Record<AppointmentGroup, string> = {
  upcoming: 'Sắp tới',
  completed: 'Đã khám',
  cancelled: 'Đã huỷ',
};

const EMPTY_TEXT: Record<AppointmentGroup, { title: string; hint: string }> = {
  upcoming: {
    title: 'Bạn chưa có lịch hẹn nào sắp tới',
    hint: 'Đặt lịch để bác sĩ chuẩn bị trước hồ sơ và dành khung giờ cho bé.',
  },
  completed: {
    title: 'Chưa có buổi khám nào hoàn tất',
    hint: 'Sau mỗi buổi khám, chẩn đoán và đơn thuốc sẽ được lưu tại đây.',
  },
  cancelled: {
    title: 'Không có lịch hẹn nào bị huỷ',
    hint: 'Các lịch hẹn bạn huỷ hoặc không đến sẽ được ghi lại tại đây.',
  },
};

export default function MyAppointmentsScreen() {
  const [group, setGroup] = useState<AppointmentGroup>('upcoming');
  const query = useQuery({ queryKey: ['appointments', 'mine'], queryFn: appointmentsApi.mine });

  const grouped = useMemo(() => {
    const buckets: Record<AppointmentGroup, Appointment[]> = { upcoming: [], completed: [], cancelled: [] };
    (query.data ?? []).forEach((a) => buckets[appointmentGroupOf(a.status, a.startAt)].push(a));
    buckets.upcoming.sort((a, b) => a.startAt.localeCompare(b.startAt));
    buckets.completed.sort((a, b) => b.startAt.localeCompare(a.startAt));
    buckets.cancelled.sort((a, b) => b.startAt.localeCompare(a.startAt));
    return buckets;
  }, [query.data]);

  if (query.isLoading) return <Loading />;
  if (query.isError) {
    return <ErrorState message={describeError(query.error)} onRetry={() => void query.refetch()} />;
  }

  return (
    <FlatList
      data={grouped[group]}
      keyExtractor={(a) => a.id}
      contentContainerStyle={styles.list}
      refreshControl={
        <RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} colors={[colors.primary]} />
      }
      ListHeaderComponent={
        <View style={styles.header}>
          <Button title="Đặt lịch khám" onPress={() => router.push('/booking')} />
          <View style={styles.tabs}>
            <Segmented<AppointmentGroup>
              value={group}
              onChange={setGroup}
              items={(['upcoming', 'completed', 'cancelled'] as AppointmentGroup[]).map((id) => ({
                id,
                label: GROUP_LABELS[id],
                count: grouped[id].length,
              }))}
            />
          </View>
        </View>
      }
      ListEmptyComponent={
        <EmptyState icon="calendar-outline" title={EMPTY_TEXT[group].title} hint={EMPTY_TEXT[group].hint} />
      }
      renderItem={({ item }) => <AppointmentRow appointment={item} />}
      ItemSeparatorComponent={() => <View style={{ height: space.md }} />}
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, flexGrow: 1 },
  header: { gap: space.sm, marginBottom: space.md },
  tabs: { marginHorizontal: -space.lg },
});
