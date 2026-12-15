import type { ReactElement } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Button, EmptyState, Screen, ScreenHeader } from '@/components';
import { DetailSummary } from '@/components/activityDetail/DetailSummary';
import { HeartRateSection } from '@/components/activityDetail/HeartRateSection';
import { PaceSection } from '@/components/activityDetail/PaceSection';
import { SplitsSection } from '@/components/activityDetail/SplitsSection';
import { useActivityDetail } from '@/hooks/useActivityDetail';
import { usePreferences } from '@/hooks/usePreferences';
import { useProfile } from '@/hooks/useProfile';
import { useTheme } from '@/hooks/useTheme';
import { heartRateBySplit } from '@/lib/activityDetail/derive';
import { layout, spacing } from '@/theme';

export default function ActivityDetailScreen(): ReactElement {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { detail, samples, loading, error, reload } = useActivityDetail(id);
  const { distanceUnit } = usePreferences();
  const { profile } = useProfile();

  const renderBody = (): ReactElement => {
    if (detail === null && loading) {
      return <ActivityIndicator color={colors.primaryDeep} style={styles.loader} accessibilityLabel="Carregando atividade" />;
    }
    if (detail === null) {
      return (
        <EmptyState
          title={error ?? 'Atividade não encontrada'}
          action={<Button label="Tentar novamente" variant="secondary" onPress={() => { void reload(); }} />}
        />
      );
    }
    return (
      <>
        <DetailSummary detail={detail} unit={distanceUnit} />
        <SplitsSection splits={detail.splits} heartRates={heartRateBySplit(detail.splits, samples, detail.route, detail.startedAt.getTime())} unit={distanceUnit} />
        <PaceSection detail={detail} unit={distanceUnit} />
        <HeartRateSection
          samples={samples}
          avgHeartRate={detail.avgHeartRate}
          maxHeartRate={detail.maxHeartRate}
          profileMaxHeartRate={profile?.max_heart_rate ?? null}
        />
      </>
    );
  };

  return (
    <Screen scroll flush>
      <ScreenHeader showBack fallbackHref="/activities" />
      <View style={styles.body}>{renderBody()}</View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: layout.screenBottom,
  },
  loader: {
    paddingVertical: spacing.huge,
  },
});
