import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { colors } from '@/ui';
import { getInitial } from '@/utils/display';

export function Avatar({ name, uri, size = 48 }: { name: string; uri?: string | null; size?: number }) {
  const box = { width: size, height: size, borderRadius: size / 2 };
  if (uri) {
    return <Image source={{ uri }} style={[styles.base, box]} contentFit="cover" accessibilityLabel={name} />;
  }
  return (
    <View style={[styles.base, styles.fallback, box]} accessibilityLabel={name}>
      <Text style={[styles.initial, { fontSize: size * 0.4 }]}>{getInitial(name)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { backgroundColor: colors.primarySoft },
  fallback: { alignItems: 'center', justifyContent: 'center' },
  initial: { color: colors.primaryDark, fontWeight: '700' },
});
