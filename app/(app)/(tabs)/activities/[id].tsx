import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Button, EmptyState, Screen, ScreenHeader } from '@/components';
import { CadenceSection } from '@/components/activityDetail/CadenceSection';
import { DetailSkeleton } from '@/components/activityDetail/DetailSkeleton';
import { DetailSummary } from '@/components/activityDetail/DetailSummary';
import { ElevationSection } from '@/components/activityDetail/ElevationSection';
import { HeartRateSection } from '@/components/activityDetail/HeartRateSection';
import { PaceSection } from '@/components/activityDetail/PaceSection';
import { SplitsSection } from '@/components/activityDetail/SplitsSection';
import { useActivityDetail } from '@/hooks/useActivityDetail';
import { usePreferences } from '@/hooks/usePreferences';
import { useProfile } from '@/hooks/useProfile';
import { Reveal } from '@/components/motion/Reveal';
import { heartRateBySplit } from '@/lib/activityDetail/derive';
import { layout, motion, spacing } from '@/theme';

export default function ActivityDetailScreen(): ReactElement {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { detail, samples, streams, loading, error, reload } = useActivityDetail(id);
  const { distanceUnit } = usePreferences();
  const { profile } = useProfile();

  const renderBody = (): ReactElement => {
    if (detail === null && loading) {
      return <DetailSkeleton />;
    }
    if (detail === null) {
      return (
        <EmptyState
          title={error ?? 'Atividade não encontrada'}
          action={<Button label="Tentar novamente" variant="secondary" onPress={() => { void reload(); }} />}
        />
      );
    }
    const hasCharts = detail.splits.length > 0 || streams.length > 0 || detail.route.length > 1;
    const sections = [
      <DetailSummary key="summary" detail={detail} unit={distanceUnit} hasHeartRateChart={samples.length > 0} hasCharts={hasCharts} />,
      <SplitsSection key="splits" splits={detail.splits} heartRates={heartRateBySplit(detail.splits, samples, detail.route, detail.startedAt.getTime())} unit={distanceUnit} />,
      <PaceSection key="pace" detail={detail} unit={distanceUnit} streams={streams} />,
      <HeartRateSection
        key="heart"
        samples={samples}
        maxHeartRate={detail.maxHeartRate}
        profileMaxHeartRate={profile?.max_heart_rate ?? null}
        durationSeconds={detail.durationSeconds}
      />,
      <CadenceSection key="cadence" streams={streams} perLeg={detail.source === 'garmin'} />,
      <ElevationSection key="elevation" streams={streams} unit={distanceUnit} />,
    ];
    return (
      <>
        {sections.map((section, index) => (
          <Reveal
            key={section.key}
            delay={index * motion.sectionStagger}
            duration={motion.sectionDuration}
            offset={motion.sectionOffset}
          >
            {section}
          </Reveal>
        ))}
      </>
    );
  };

  return (
    <Screen scroll flush edges={['top', 'left', 'right']}>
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
});
