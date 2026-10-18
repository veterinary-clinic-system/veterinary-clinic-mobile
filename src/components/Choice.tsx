// Selectable card row used by the booking steps (branch, service, doctor, pet).
import { Ionicons } from '@expo/vector-icons';
import { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius, space } from '@/ui';

export function Choice({
  selected,
  onPress,
  children,
  accessibilityLabel,
  disabled,
}: {
  selected: boolean;
  onPress: () => void;
  children: ReactNode;
  accessibilityLabel?: string;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.card, selected && styles.selected, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <View style={styles.body}>{children}</View>
      <Ionicons
        name={selected ? 'radio-button-on' : 'radio-button-off'}
        size={22}
        color={selected ? colors.primary : colors.muted}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  selected: { borderColor: colors.primary, backgroundColor: '#f0fdfa' },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
  body: { flex: 1, gap: 4 },
});
