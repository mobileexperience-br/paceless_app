import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Footprints, Dumbbell, PersonStanding, Watch, type LucideIcon } from 'lucide-react-native';
import { IconBadge } from '@/components/IconBadge';
import { Text } from '@/components/Text';
import { formatElapsed } from '@/hooks/useStopwatch';
import { useTheme } from '@/hooks/useTheme';
import type { ActivityType } from '@/lib/activities';
import type { ActivityDetail } from '@/lib/activityDetail/parse';
import { sourceLabel } from '@/lib/healthHubLabels';
import { perceivedEffortLabels } from '@/lib/perceivedEffort';
import { formatWorkoutDateTime } from '@/lib/workoutSummary';
import { distanceLabel, formatDistance, formatPaceForUnit, paceLabel } from '@/lib/units';
import { sizes, spacing } from '@/theme';
import type { DistanceUnit } from '@/types/preferences';
import { MetricGrid, type LabeledValue } from './DetailParts';

interface DetailSummaryProps {
  detail: ActivityDetail;
  unit: DistanceUnit;
}

const MS_PER_SECOND = 1000;

const icons: Record<ActivityType, LucideIcon> = {
  run: Footprints,
  walk: PersonStanding,
  strength: Dumbbell,
};

function metricsOf(detail: ActivityDetail, unit: DistanceUnit): LabeledValue[] {
  const items: LabeledValue[] = [];
  if (detail.type !== 'strength' && detail.distanceMeters > 0) {
    items.push({ label: 'Distância', value: `${formatDistance(detail.distanceMeters, unit, 2)} ${distanceLabel(unit)}` });
  }
  if (detail.type !== 'strength' && detail.avgPaceSecondsPerKm !== null) {
    items.push({ label: 'Ritmo médio', value: `${formatPaceForUnit(detail.avgPaceSecondsPerKm, unit)} ${paceLabel(unit)}` });
  }
  items.push({ label: 'Tempo', value: formatElapsed(detail.durationSeconds * MS_PER_SECOND) });
  if (detail.avgHeartRate !== null) items.push({ label: 'FC média', value: `${String(Math.round(detail.avgHeartRate))} bpm` });
  if (detail.maxHeartRate !== null) items.push({ label: 'FC máxima', value: `${String(Math.round(detail.maxHeartRate))} bpm` });
  if (detail.perceivedEffort !== null) items.push({ label: 'Esforço', value: perceivedEffortLabels[detail.perceivedEffort] });
  return items;
}

export function DetailSummary({ detail, unit }: DetailSummaryProps): ReactElement {
  const { colors } = useTheme();
  const Icon = icons[detail.type];
  const origin = detail.deviceName ?? sourceLabel(detail.source, detail.sourceName);

  return (
    <View>
      <View style={styles.header}>
        <IconBadge size={sizes.badgeLg}>
          <Icon size={sizes.iconLg} color={colors.ink} strokeWidth={sizes.iconStroke} />
        </IconBadge>
        <View style={styles.headerText}>
          <Text variant="caption" color={colors.textSecondary}>
            {formatWorkoutDateTime(detail.startedAt.toISOString())}
          </Text>
          <Text variant="title1" header>
            {detail.title}
          </Text>
        </View>
      </View>
      {origin !== null ? (
        <View style={styles.origin}>
          <Watch size={sizes.iconSm} color={colors.textSecondary} strokeWidth={sizes.iconStroke} />
          <Text variant="caption" color={colors.textSecondary}>
            {origin}
          </Text>
        </View>
      ) : null}
      <MetricGrid items={metricsOf(detail, unit)} />
    </View>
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
  },
  origin: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
});
