import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Dumbbell, Footprints, Info, PersonStanding, type LucideIcon } from 'lucide-react-native';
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
import { layout, radius, sizes, spacing } from '@/theme';
import type { DistanceUnit } from '@/types/preferences';
import { MetricRow, type LabeledValue } from './DetailParts';

interface DetailSummaryProps {
  detail: ActivityDetail;
  unit: DistanceUnit;
  hasHeartRateChart: boolean;
  hasCharts: boolean;
}

const MS_PER_SECOND = 1000;

const icons: Record<ActivityType, LucideIcon> = {
  run: Footprints,
  walk: PersonStanding,
  strength: Dumbbell,
};

function heroOf(detail: ActivityDetail, unit: DistanceUnit): LabeledValue[] {
  const items: LabeledValue[] = [];
  if (detail.type !== 'strength' && detail.distanceMeters > 0) {
    items.push({ label: `Distância (${distanceLabel(unit)})`, value: formatDistance(detail.distanceMeters, unit, 2) });
  }
  if (detail.type !== 'strength' && detail.avgPaceSecondsPerKm !== null) {
    items.push({ label: `Ritmo (${paceLabel(unit)})`, value: formatPaceForUnit(detail.avgPaceSecondsPerKm, unit) });
  }
  items.push({ label: 'Tempo', value: formatElapsed(detail.durationSeconds * MS_PER_SECOND).replace(/^00:/, '').replace(/^0(\d)/, '$1') });
  return items;
}

function secondaryOf(detail: ActivityDetail, hasHeartRateChart: boolean): LabeledValue[] {
  const items: LabeledValue[] = [];
  if (detail.avgHeartRate !== null) items.push({ label: 'FC média', value: `${String(Math.round(detail.avgHeartRate))} bpm` });
  if (!hasHeartRateChart && detail.maxHeartRate !== null) {
    items.push({ label: 'FC máxima', value: `${String(Math.round(detail.maxHeartRate))} bpm` });
  }
  if (detail.perceivedEffort !== null) {
    items.push({ label: 'Esforço percebido', value: perceivedEffortLabels[detail.perceivedEffort] });
  }
  return items;
}

export function DetailSummary({ detail, unit, hasHeartRateChart, hasCharts }: DetailSummaryProps): ReactElement {
  const { colors } = useTheme();
  const Icon = icons[detail.type];
  const origin = sourceLabel(detail.source, detail.sourceName);
  const subtitle = [formatWorkoutDateTime(detail.startedAt.toISOString()), origin].filter(Boolean).join(' · ');

  return (
    <View>
      <View style={styles.header}>
        <IconBadge size={sizes.badgeLg}>
          <Icon size={sizes.iconLg} color={colors.ink} strokeWidth={sizes.iconStroke} />
        </IconBadge>
        <View style={styles.headerText}>
          <Text variant="title1" header>
            {detail.title}
          </Text>
          <Text variant="caption" color={colors.textSecondary}>
            {subtitle}
          </Text>
        </View>
      </View>
      <View style={[styles.metrics, { borderBottomColor: colors.border }]}>
        <MetricRow items={heroOf(detail, unit)} hero />
        <MetricRow items={secondaryOf(detail, hasHeartRateChart)} />
      </View>
      {!hasCharts ? (
        <View style={[styles.note, { backgroundColor: colors.track }]}>
          <Info size={sizes.iconSm} color={colors.textSecondary} strokeWidth={sizes.iconStroke} />
          <Text variant="caption" color={colors.textSecondary} style={styles.noteText}>
            {origin !== null
              ? `Parciais e gráficos não disponíveis para atividades importadas do ${origin}.`
              : 'Parciais e gráficos não disponíveis para esta atividade.'}
          </Text>
        </View>
      ) : null}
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
  metrics: {
    paddingBottom: spacing.lg,
    borderBottomWidth: sizes.hairline,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginTop: layout.cardGap,
    padding: layout.cardPadding,
    borderRadius: radius.md,
  },
  noteText: {
    flex: 1,
  },
});
