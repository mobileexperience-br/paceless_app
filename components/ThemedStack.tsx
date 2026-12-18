import type { ReactElement, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack, useSegments } from 'expo-router';
import { SystemBars } from '@/components/SystemBars';
import { useTheme } from '@/hooks/useTheme';
import { useWindowBackground } from '@/hooks/useWindowBackground';
import { palettes } from '@/theme';

export function ThemedStack({ children }: { children: ReactNode }): ReactElement {
  const { colors } = useTheme();
  useWindowBackground();
  const segments: string[] = useSegments();
  const launching = segments.length === 0 || segments[segments.length - 1] === 'welcome';
  const background = launching ? palettes.dark.background : colors.background;

  return (
    <View style={[styles.root, { backgroundColor: background }]}>
      <SystemBars />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: background },
        }}
      >
        {children}
      </Stack>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
