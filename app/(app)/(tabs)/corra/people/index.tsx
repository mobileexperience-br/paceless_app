import type { ReactElement } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Redirect } from 'expo-router';
import { Screen, ScreenHeader } from '@/components';
import { PeopleSection } from '@/components/corra/PeopleSection';
import { useCorraProfile } from '@/hooks/useCorraProfile';
import { layout, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

export default function PeopleScreen(): ReactElement {
  const { colors } = useTheme();
  const { profile, loading } = useCorraProfile();
  if (!loading && profile?.status !== 'active') return <Redirect href="/corra" />;
  return (
    <Screen scroll flush>
      <ScreenHeader showBack title="Pessoas" fallbackHref="/corra" />
      <View style={styles.body}>
        {profile ? <PeopleSection cityId={profile.cityId} /> : <ActivityIndicator color={colors.primaryDeep} accessibilityLabel="Carregando" style={styles.loader} />}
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
