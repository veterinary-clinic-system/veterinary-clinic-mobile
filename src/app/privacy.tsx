// Chính sách quyền riêng tư - cùng nội dung với trang /privacy của web. Mở được cả khi chưa
// đăng nhập (RootNavigator cho phép), vì màn đăng ký dẫn tới đây.
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  PRIVACY_POLICY_INTRO,
  PRIVACY_POLICY_SECTIONS,
  PRIVACY_POLICY_UPDATED_AT,
} from '@/legal/privacy-policy';
import { colors, space } from '@/ui';

export default function PrivacyScreen() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      contentContainerStyle={[
        styles.page,
        { paddingBottom: Math.max(insets.bottom, space.xl) + space.xl },
      ]}
    >
      <Text style={styles.updated}>Có hiệu lực từ {PRIVACY_POLICY_UPDATED_AT}</Text>
      <Text style={styles.paragraph}>{PRIVACY_POLICY_INTRO}</Text>
      {PRIVACY_POLICY_SECTIONS.map((section) => (
        <View key={section.title} style={styles.section}>
          <Text style={styles.heading}>{section.title}</Text>
          {section.paragraphs?.map((paragraph) => (
            <Text key={paragraph} style={styles.paragraph}>
              {paragraph}
            </Text>
          ))}
          {section.bullets?.map((bullet) => (
            <View key={bullet} style={styles.bullet}>
              <Text style={styles.dot}>•</Text>
              <Text style={[styles.paragraph, styles.flex]}>{bullet}</Text>
            </View>
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: space.xl, gap: space.lg, paddingBottom: space.xl * 2 },
  updated: { fontSize: 13, color: colors.muted },
  section: { gap: space.sm },
  heading: { fontSize: 17, fontWeight: '700', color: colors.text },
  paragraph: { fontSize: 15, lineHeight: 22, color: colors.text },
  bullet: { flexDirection: 'row', gap: space.sm },
  dot: { fontSize: 15, lineHeight: 22, color: colors.primaryDark },
  flex: { flex: 1 },
});
