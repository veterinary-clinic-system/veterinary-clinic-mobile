// Branches, doctors and services - the public pages of the web (BranchesPage,
// DoctorsPage, ServicesPage) on one screen, each with a shortcut into booking.
import { useQuery } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { FlatList, Linking, StyleSheet, Text, View } from 'react-native';

import { branchesApi } from '@/api/branches.api';
import { catalogApi } from '@/api/catalog.api';
import { doctorsApi } from '@/api/doctors.api';
import { Avatar } from '@/components/Avatar';
import { Segmented } from '@/components/Segmented';
import { describeError } from '@/lib/errors';
import { Button, Card, colors, ErrorState, Loading, space } from '@/ui';
import { specializationLabel } from '@/utils/display';
import { formatCurrency } from '@/utils/format';
import { groupOpeningHours } from '@/utils/opening-hours';

type Tab = 'branches' | 'doctors' | 'services';

export default function ClinicScreen() {
  const [tab, setTab] = useState<Tab>('branches');
  return (
    <>
      <Stack.Screen options={{ title: 'Phòng khám' }} />
      <View style={styles.tabs}>
        <Segmented<Tab>
          value={tab}
          onChange={setTab}
          items={[
            { id: 'branches', label: 'Chi nhánh' },
            { id: 'doctors', label: 'Bác sĩ' },
            { id: 'services', label: 'Dịch vụ' },
          ]}
        />
      </View>
      {tab === 'branches' && <Branches />}
      {tab === 'doctors' && <Doctors />}
      {tab === 'services' && <Services />}
    </>
  );
}

function Branches() {
  const q = useQuery({ queryKey: ['branches'], queryFn: branchesApi.list });
  if (q.isLoading) return <Loading />;
  if (q.isError) return <ErrorState message={describeError(q.error)} onRetry={() => void q.refetch()} />;
  return (
    <FlatList
      data={q.data}
      keyExtractor={(b) => b.id}
      contentContainerStyle={styles.list}
      ItemSeparatorComponent={() => <View style={{ height: space.md }} />}
      renderItem={({ item }) => (
        <Card>
          <Text style={styles.title}>{item.branchName}</Text>
          <Text style={styles.body}>{item.address}</Text>
          {item.description ? <Text style={styles.muted}>{item.description}</Text> : null}
          {groupOpeningHours(item.openingHours ?? []).map((h) => (
            <Text key={h.days} style={styles.muted}>
              {h.days}: {h.time}
            </Text>
          ))}
          <View style={styles.actions}>
            {item.phone ? (
              <Button
                title="Gọi"
                variant="secondary"
                style={styles.flex}
                onPress={() => void Linking.openURL(`tel:${item.phone.replace(/\s/g, '')}`)}
              />
            ) : null}
            <Button
              title="Đặt lịch"
              style={styles.flex}
              onPress={() => router.push({ pathname: '/booking', params: { branchId: item.id } })}
            />
          </View>
        </Card>
      )}
    />
  );
}

function Doctors() {
  const q = useQuery({ queryKey: ['doctors', 'public', ''], queryFn: () => doctorsApi.listPublic() });
  if (q.isLoading) return <Loading />;
  if (q.isError) return <ErrorState message={describeError(q.error)} onRetry={() => void q.refetch()} />;
  return (
    <FlatList
      data={q.data}
      keyExtractor={(d) => d.id}
      contentContainerStyle={styles.list}
      ItemSeparatorComponent={() => <View style={{ height: space.md }} />}
      renderItem={({ item }) => (
        <Card>
          <View style={styles.row}>
            <Avatar name={item.fullName} uri={item.avatarUrl} size={56} />
            <View style={styles.flex}>
              <Text style={styles.title}>{item.fullName}</Text>
              <Text style={styles.muted}>{item.branch?.branchName}</Text>
              {item.yearOfStart ? <Text style={styles.muted}>Hành nghề từ năm {item.yearOfStart}</Text> : null}
              {item.specialization.length > 0 ? (
                <Text style={styles.muted}>{item.specialization.map(specializationLabel).join(', ')}</Text>
              ) : null}
            </View>
          </View>
          <Button
            title="Đặt lịch với bác sĩ này"
            variant="secondary"
            onPress={() => router.push({ pathname: '/booking', params: { doctorId: item.id, branchId: item.branch?.id } })}
          />
        </Card>
      )}
    />
  );
}

function Services() {
  const q = useQuery({ queryKey: ['catalog', 'services'], queryFn: () => catalogApi.services({ limit: 100 }) });
  if (q.isLoading) return <Loading />;
  if (q.isError) return <ErrorState message={describeError(q.error)} onRetry={() => void q.refetch()} />;
  const services = (q.data?.data ?? []).filter((s) => s.active && s.item.active);
  return (
    <FlatList
      data={services}
      keyExtractor={(s) => s.id}
      contentContainerStyle={styles.list}
      ItemSeparatorComponent={() => <View style={{ height: space.md }} />}
      renderItem={({ item }) => (
        <Card onPress={() => router.push({ pathname: '/booking', params: { serviceId: item.id } })}>
          <Text style={styles.title}>{item.item.itemName}</Text>
          {item.item.describe ? <Text style={styles.muted}>{item.item.describe}</Text> : null}
          <Text style={styles.body}>
            {formatCurrency(item.item.unitPrice)} · {item.durationMinutes} phút
          </Text>
        </Card>
      )}
    />
  );
}

const styles = StyleSheet.create({
  tabs: { backgroundColor: colors.background },
  list: { padding: space.lg },
  title: { fontSize: 16, fontWeight: '700', color: colors.text },
  body: { fontSize: 14, color: colors.text },
  muted: { fontSize: 13, color: colors.muted },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  actions: { flexDirection: 'row', gap: space.sm, marginTop: space.xs },
  flex: { flex: 1 },
});
