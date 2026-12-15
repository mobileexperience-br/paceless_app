import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { formatElapsed } from '@/hooks/useStopwatch';
import { useTheme } from '@/hooks/useTheme';
import { heartRateSeries, sampleStats, zoneShares } from '@/lib/activityDetail/derive';
import type { HeartRateSample } from '@/lib/heartRate/heartRateStats.ts';
import { zoneLabels } from '@/lib/heartRate/heartRateZones.ts';
import { layout, radius, spacing } from '@/theme';
import { AreaChart } from './AreaChart';
import { DetailSection, ValueRows, type LabeledValue } from './DetailParts';

interface HeartRateSectionProps {
  samples: readonly HeartRateSample[];
  avgHeartRate: number | null;
  maxHeartRate: number | null;
  profileMaxHeartRate: number | null;
}

const MS_PER_SECOND = 1000;
const PERCENT = 100;

function zoneRange(minBpm: number, maxBpm: number | null): string {
  if (minBpm === 0 && maxBpm !== null) return `< ${String(maxBpm + 1)} bpm`;
  return maxBpm === null ? `> ${String(minBpm)} bpm` : `${String(minBpm)}–${String(maxBpm)} bpm`;
}

export function HeartRateSection({ samples, avgHeartRate, maxHeartRate, profileMaxHeartRate }: HeartRateSectionProps): ReactElement | null {
  const { colors } = useTheme();
  const stats = sampleStats(samples);
  const avg = avgHeartRate ?? stats?.avg ?? null;
  const max = maxHeartRate ?? stats?.max ?? null;
  if (avg === null && max === null) return null;
  const rows: LabeledValue[] = [];
  if (avg !== null) rows.push({ label: 'FC média', value: `${String(Math.round(avg))} bpm` });
  if (max !== null) rows.push({ label: 'FC máxima', value: `${String(Math.round(max))} bpm` });
  const zones = profileMaxHeartRate !== null && samples.length > 0 ? zoneShares(samples, profileMaxHeartRate) : [];

  return (
    <>
      <DetailSection title="Frequência cardíaca">
        <AreaChart
          points={heartRateSeries(samples)}
          color={colors.danger}
          formatY={(value) => String(Math.round(value))}
          formatX={(value) => formatElapsed(value * MS_PER_SECOND)}
          accessibilityLabel="Gráfico de frequência cardíaca ao longo do tempo"
        />
        <ValueRows rows={rows} />
      </DetailSection>
      {zones.length > 0 ? (
        <DetailSection title="Zonas de frequência cardíaca">
          <View style={styles.zones}>
            {[...zones].reverse().map((zone) => (
              <View key={zone.zone} style={styles.zoneRow}>
                <View style={styles.zoneText}>
                  <Text variant="captionStrong">{zoneLabels[zone.zone]}</Text>
                  <Text variant="label" color={colors.textSecondary}>
                    {zoneRange(zone.minBpm, zone.maxBpm)}
                  </Text>
                </View>
                <View style={[styles.track, { backgroundColor: colors.track }]}>
                  <View style={[styles.fill, { width: `${String(zone.share * PERCENT)}%`, backgroundColor: colors.danger }]} />
                </View>
                <Text variant="captionStrong" style={styles.share}>
                  {`${String(Math.round(zone.share * PERCENT))}%`}
                </Text>
              </View>
            ))}
          </View>
          <Text variant="caption" color={colors.textSecondary} style={styles.note}>
            {`Com base na sua FC máxima de ${String(profileMaxHeartRate)} bpm`}
          </Text>
        </DetailSection>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  zones: {
    gap: spacing.md,
  },
  zoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  zoneText: {
    minWidth: layout.zoneLabelMinWidth,
  },
  track: {
    flex: 1,
    height: layout.progressHeight,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  fill: {
    height: layout.progressHeight,
    borderRadius: radius.full,
  },
  share: {
    minWidth: spacing.huge,
    textAlign: 'right',
  },
  note: {
    marginTop: spacing.lg,
  },
});
