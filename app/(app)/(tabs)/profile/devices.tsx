import { useCallback, useEffect, type ReactElement } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { HealthHubSection } from '@/components/devices/HealthHubSection';
import { SectionHeader } from '@/components/devices/SectionHeader';
import { StrapCard } from '@/components/devices/StrapCard';
import { WatchesSection } from '@/components/devices/WatchesSection';
import { useHealthHub } from '@/hooks/useHealthHub';
import { bleSupported } from '@/lib/platform/heartRateBle';
import { ANDROID_WATCH_PLATFORM_NOTE, APPLE_WATCH_PLATFORM_NOTE } from '@/lib/watchCopy';
import { WATCH_INTEGRATIONS_ENABLED } from '@/lib/watchIntegrations';
import { layout, spacing } from '@/theme';
import type { HealthProvider } from '@/types/healthHub';

function platformNoteOf(provider: HealthProvider | null): string | null {
  if (provider === 'healthkit') return APPLE_WATCH_PLATFORM_NOTE;
  if (provider === 'health_connect') return ANDROID_WATCH_PLATFORM_NOTE;
  return null;
}

export default function DevicesScreen(): ReactElement {
  const hub = useHealthHub();
  const { refresh } = hub;

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state): void => {
      if (state === 'active') void refresh();
    });
    return (): void => {
      subscription.remove();
    };
  }, [refresh]);

  return (
    <Screen scroll flush>
      <ScreenHeader showBack title="Dispositivos e relógios" />
      <View style={styles.body}>
        {WATCH_INTEGRATIONS_ENABLED ? <WatchesSection platformNote={platformNoteOf(hub.provider)} /> : null}
        <HealthHubSection hub={hub} />
        {bleSupported() ? (
          <View style={styles.section}>
            <SectionHeader title="Sensores" />
            <StrapCard />
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: layout.screenPadding,
    gap: layout.sectionGap,
  },
  section: {
    gap: spacing.lg,
  },
});
