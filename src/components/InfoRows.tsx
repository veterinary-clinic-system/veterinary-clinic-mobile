// Label/value list, the mobile counterpart of the web's <DescriptionList>.
// Rows without a value show a dash so the layout stays stable.
import { StyleSheet, Text, View } from 'react-native';
import { colors, space } from '@/ui';

export interface InfoRow {
  label: string;
  value: string | number | null | undefined;
}

export function InfoRows({ rows }: { rows: InfoRow[] }) {
  return (
    <View style={styles.list}>
      {rows.map((row) => (
        <View key={row.label} style={styles.row}>
          <Text style={styles.label}>{row.label}</Text>
          <Text style={styles.value}>{row.value === '' || row.value == null ? '—' : String(row.value)}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.md },
  row: { gap: 2 },
  label: { fontSize: 13, color: colors.muted },
  value: { fontSize: 15, color: colors.text },
});
