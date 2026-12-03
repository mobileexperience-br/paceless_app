import type { ReactElement } from 'react';
import { Stack } from 'expo-router';
import { useTheme } from '@/hooks/useTheme';
import { palettes } from '@/theme';

export default function PreAuthLayout(): ReactElement {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen
        name="welcome"
        options={{ contentStyle: { backgroundColor: palettes.dark.background } }}
      />
    </Stack>
  );
}
