import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { SkeletonBlock, SkeletonPulse } from '@/components/motion/Skeleton';
import { layout, radius, sizes, spacing, typography } from '@/theme';

const STATS = [0, 1, 2];

export function DetailSkeleton(): ReactElement {
  return (
    <SkeletonPulse accessibilityLabel="Carregando atividade">
      <View style={styles.header}>
        <SkeletonBlock width={sizes.badgeLg} height={sizes.badgeLg} rounded={radius.full} />
        <View style={styles.headerText}>
          <SkeletonBlock width="50%" height={typography.title1.fontSize ?? spacing.xxl} />
          <SkeletonBlock width="70%" height={typography.caption.fontSize ?? spacing.md} />
        </View>
      </View>
      <View style={styles.stats}>
        {STATS.map((stat) => (
          <View key={stat} style={styles.stat}>
            <SkeletonBlock width="60%" height={typography.caption.fontSize ?? spacing.md} />
            <SkeletonBlock width="80%" height={typography.metricHero.fontSize ?? spacing.xxl} />
          </View>
        ))}
      </View>
      <View style={styles.chart}>
        <SkeletonBlock width="100%" height={sizes.chartHeight} rounded={radius.lg} />
      </View>
    </SkeletonPulse>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  headerText: {
    flex: 1,
    gap: spacing.sm,
  },
  stats: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: layout.sectionGap,
  },
  stat: {
    flex: 1,
    gap: spacing.sm,
  },
  chart: {
    marginTop: layout.sectionGap,
  },
});
