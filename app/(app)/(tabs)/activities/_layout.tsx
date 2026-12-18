import type { ReactElement } from 'react';
import { Stack } from 'expo-router';
import { useTheme } from '@/hooks/useTheme';

export const unstable_settings = { initialRouteName: 'index' };

export default function ActivitiesLayout(): ReactElement {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
