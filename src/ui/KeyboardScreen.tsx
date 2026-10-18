// Keeps inputs above the keyboard. Android 15+ draws edge-to-edge, so the window no
// longer resizes for the keyboard ("adjustResize" is ignored) - pad on both platforms.
import { ReactNode, useContext } from 'react';
import { KeyboardAvoidingView, StyleSheet, ViewStyle } from 'react-native';
import { HeaderHeightContext } from 'expo-router/react-navigation';

export function KeyboardScreen({
  children,
  style,
  extraOffset = 0,
}: {
  children: ReactNode;
  style?: ViewStyle;
  /** Space below the screen that the keyboard also covers (e.g. none) or above it. */
  extraOffset?: number;
}) {
  // Context instead of useHeaderHeight(): that hook throws on screens without a header.
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={headerHeight + extraOffset}
      style={[styles.flex, style]}
    >
      {children}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 } });
