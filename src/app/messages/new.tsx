// Pick a doctor to message - mirrors veterinary-clinic-web/src/components/messaging/NewConversationDialog.tsx.
// The server filters contacts: owners only see doctors who have treated their pets.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MessagingContact, messagingApi, messagingKeys } from '@/api/messaging.api';
import { Avatar } from '@/components/Avatar';
import { describeError } from '@/lib/errors';
import { Card, colors, EmptyState, ErrorState, Loading, space } from '@/ui';
import { formatDate } from '@/utils/format';
import { displayPetName } from '@/utils/pet-display';

export default function NewConversationScreen() {
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const contacts = useQuery({ queryKey: messagingKeys.contacts(), queryFn: messagingApi.contacts });
  const open = useMutation({
    mutationFn: (contact: MessagingContact) => messagingApi.open({ doctorId: contact.counterpart.id }),
    onSuccess: (conversation) => {
      void queryClient.invalidateQueries({ queryKey: messagingKeys.conversations() });
      void queryClient.invalidateQueries({ queryKey: messagingKeys.contacts() });
      router.replace(`/messages/${conversation.id}`);
    },
  });

  return (
    <>
      <Stack.Screen options={{ title: 'Nhắn tin cho bác sĩ' }} />
      {contacts.isLoading ? (
        <Loading />
      ) : contacts.isError ? (
        <ErrorState message={describeError(contacts.error)} onRetry={() => void contacts.refetch()} />
      ) : (
        <FlatList
          data={contacts.data}
          keyExtractor={(c) => c.counterpart.id}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: Math.max(insets.bottom, space.lg) + space.lg },
          ]}
          ListHeaderComponent={
            <View style={styles.header}>
              <Text style={styles.muted}>Bạn có thể nhắn cho các bác sĩ đã hoặc đang khám cho bé nhà mình.</Text>
              {open.isError ? <Text style={styles.error}>{describeError(open.error)}</Text> : null}
            </View>
          }
          ListEmptyComponent={
            <EmptyState
              icon="chatbubbles-outline"
              title="Chưa có bác sĩ nào khám cho bé"
              hint="Sau khi lịch hẹn được phòng khám xác nhận, bạn sẽ nhắn được với bác sĩ phụ trách."
              action={{ title: 'Đặt lịch khám', onPress: () => router.replace('/booking') }}
            />
          }
          ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
          renderItem={({ item }) => (
            <Card
              style={styles.row}
              onPress={() => !open.isPending && open.mutate(item)}
              accessibilityLabel={`Nhắn cho ${item.counterpart.fullName}`}
            >
              <Avatar name={item.counterpart.fullName} uri={item.counterpart.avatarUrl} size={48} />
              <View style={styles.flex}>
                <Text style={styles.name}>{item.counterpart.fullName}</Text>
                {item.petNames.length > 0 ? (
                  <Text style={styles.muted}>Đã khám: {item.petNames.map(displayPetName).join(', ')}</Text>
                ) : null}
                {item.lastVisitAt ? <Text style={styles.muted}>Lần khám gần nhất {formatDate(item.lastVisitAt)}</Text> : null}
              </View>
            </Card>
          )}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, flexGrow: 1 },
  header: { gap: space.sm, marginBottom: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1, gap: 2 },
  name: { fontSize: 16, fontWeight: '600', color: colors.text },
  muted: { fontSize: 14, color: colors.muted },
  error: { fontSize: 14, color: colors.danger },
});
