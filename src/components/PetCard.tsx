// Mirrors veterinary-clinic-web/src/zones/owner/components/PetCard.tsx.
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Appointment, Pet } from '@/types/models';
import { Badge, Button, Card, colors, radius, space } from '@/ui';
import { formatDateTime } from '@/utils/format';
import { petAgeLabel, petAlerts, petBreedLabel } from '@/utils/pet-display';
import { Avatar } from './Avatar';
import { petDisplayName } from '@/utils/pet-input';

export function PetCard({ pet, nextAppointment }: { pet: Pet; nextAppointment?: Appointment }) {
  const age = petAgeLabel(pet.birthDate);
  const alerts = petAlerts(pet);

  return (
    <Card onPress={() => router.push(`/pets/${pet.id}`)} accessibilityLabel={`Hồ sơ của ${petDisplayName(pet)}`}>
      <View style={styles.head}>
        <Avatar name={petDisplayName(pet)} uri={pet.avatarUrl} size={56} />
        <View style={styles.flex}>
          <Text style={styles.name}>{petDisplayName(pet)}</Text>
          <Text style={styles.muted} numberOfLines={1}>
            {petBreedLabel(pet)}
          </Text>
          <Text style={styles.muted}>
            {age ?? 'Chưa rõ tuổi'}
            {pet.weight != null ? ` · ${pet.weight} kg` : ''}
          </Text>
        </View>
      </View>

      {alerts.length > 0 && (
        <View style={styles.alerts}>
          {alerts.map((alert) => (
            <Badge key={alert.label} label={alert.label} tone={alert.tone === 'danger' ? 'danger' : 'warning'} />
          ))}
        </View>
      )}

      <View style={styles.next}>
        {nextAppointment ? (
          <>
            <Text style={styles.small}>Lịch hẹn sắp tới</Text>
            <Text style={styles.nextTime}>{formatDateTime(nextAppointment.startAt)}</Text>
            {nextAppointment.service?.item.itemName ? (
              <Text style={styles.muted}>{nextAppointment.service.item.itemName}</Text>
            ) : null}
          </>
        ) : (
          <Text style={styles.muted}>Chưa có lịch hẹn nào sắp tới</Text>
        )}
      </View>

      <Button
        title="Đặt lịch cho bé"
        variant="secondary"
        onPress={() => router.push({ pathname: '/booking', params: { petId: pet.id } })}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1, gap: 2 },
  name: { fontSize: 17, fontWeight: '700', color: colors.text },
  muted: { fontSize: 14, color: colors.muted },
  small: { fontSize: 12, color: colors.muted },
  alerts: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  next: { backgroundColor: colors.background, borderRadius: radius.sm, padding: space.md, gap: 2 },
  nextTime: { fontSize: 15, fontWeight: '600', color: colors.text },
});
