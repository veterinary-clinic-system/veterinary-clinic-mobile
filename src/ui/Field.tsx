import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { colors, radius, space } from './theme';

interface FieldProps extends TextInputProps {
  label: string;
  error?: string | null;
}

export function Field({ label, error, style, secureTextEntry, ...input }: FieldProps) {
  const [hidden, setHidden] = useState(true);
  const isPassword = Boolean(secureTextEntry);

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputWrap}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.muted}
          secureTextEntry={isPassword ? hidden : false}
          style={[
            styles.input,
            isPassword && styles.inputWithEye,
            input.multiline && styles.multiline,
            error ? styles.invalid : null,
            style,
          ]}
          {...input}
        />
        {isPassword ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Hiện mật khẩu' : 'Ẩn mật khẩu'}
            onPress={() => setHidden((prev) => !prev)}
            hitSlop={8}
            style={styles.eyeBtn}
          >
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xs },
  label: { fontSize: 14, fontWeight: '500', color: colors.text },
  inputWrap: { position: 'relative', justifyContent: 'center' },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: space.md,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  inputWithEye: { paddingRight: 44 },
  eyeBtn: { position: 'absolute', right: 12, padding: 4 },
  multiline: { minHeight: 96, paddingTop: space.md, textAlignVertical: 'top' },
  invalid: { borderColor: colors.danger },
  error: { fontSize: 13, color: colors.danger },
});
