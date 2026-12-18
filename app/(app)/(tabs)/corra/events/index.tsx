import type { ReactElement } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Redirect } from 'expo-router';
import { Screen, ScreenHeader } from '@/components';
import { EventsSection } from '@/components/corra/EventsSection';
import { useCorraProfile } from '@/hooks/useCorraProfile';
import { usePremium } from '@/hooks/usePremium';
import { layout, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

export default function EventsScreen(): ReactElement {
  const { colors } = useTheme();
  const { profile, loading } = useCorraProfile();
  const { isPremium } = usePremium();
  if (!loading && profile?.status !== 'active') return <Redirect href="/corra" />;
  return (
    <Screen scroll flush>
      <ScreenHeader showBack title="Eventos" fallbackHref="/corra" />
      <View style={styles.body}>
        {profile ? (
          <EventsSection cityId={profile.cityId} premium={isPremium} />
        ) : (
          <ActivityIndicator color={colors.primaryDeep} accessibilityLabel="Carregando" style={styles.loader} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: layout.screenBottom,
  },
  loader: {
    paddingVertical: spacing.huge,
  },
});
