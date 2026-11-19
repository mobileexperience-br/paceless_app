import type { ReactElement } from 'react';
import { Redirect, Stack } from 'expo-router';
import { corraJuntoEnabled } from '@/lib/featureFlags';
import { useTheme } from '@/hooks/useTheme';

export default function CorraLayout(): ReactElement {
  const { colors } = useTheme();
  if (!corraJuntoEnabled) return <Redirect href="/" />;
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
