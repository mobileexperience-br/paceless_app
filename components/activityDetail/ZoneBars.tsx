import type { ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { GrowBar } from '@/components/motion/GrowBar';
import { Text } from '@/components/Text';
import { useTheme } from '@/hooks/useTheme';
import type { ZoneShare } from '@/lib/activityDetail/derive';
import { formatClock, highZoneSummary } from '@/lib/activityDetail/insights';
import { zoneLabels, type HeartRateZone } from '@/lib/heartRate/heartRateZones.ts';
import { layout, motion, radius, sizes, spacing, type Palette } from '@/theme';

interface ZoneBarsProps {
  zones: readonly ZoneShare[];
  durationSeconds: number;
  profileMaxHeartRate: number;
}

const PERCENT = 100;
const START_DELAY = motion.chartDelay + motion.slow;

function zoneColor(colors: Palette, zone: HeartRateZone): string {
  const map: Record<HeartRateZone, string> = { 1: colors.zone1, 2: colors.zone2, 3: colors.zone3, 4: colors.zone4, 5: colors.zone5 };
  return map[zone];
}

function zoneRange(minBpm: number, maxBpm: number | null): string {
  if (minBpm === 0 && maxBpm !== null) return `< ${String(maxBpm + 1)} bpm`;
  return maxBpm === null ? `> ${String(minBpm)} bpm` : `${String(minBpm)}–${String(maxBpm)} bpm`;
}

export function ZoneBars({ zones, durationSeconds, profileMaxHeartRate }: ZoneBarsProps): ReactElement {
  const { colors } = useTheme();
  const router = useRouter();
  const reduced = useReducedMotion();
  const summary = highZoneSummary(zones);
  const ordered = [...zones].reverse();

  return (
    <View>
      {summary !== null ? (
        <Text variant="bodyStrong" style={styles.summary}>
          {summary}
        </Text>
      ) : null}
      <View style={styles.zones}>
        {ordered.map((zone, position) => {
          const color = zoneColor(colors, zone.zone);
          const delay = START_DELAY + position * motion.barStagger;
          const share = `${String(Math.round(zone.share * PERCENT))}% · ${formatClock(zone.share * durationSeconds)}`;
          return (
            <View key={zone.zone} style={styles.zoneRow} accessible accessibilityLabel={`${zoneLabels[zone.zone]}, ${share}`}>
              <View style={styles.zoneText}>
                <View style={styles.zoneTitle}>
                  <View style={[styles.dot, { backgroundColor: color }]} />
                  <Text variant="captionStrong">{zoneLabels[zone.zone]}</Text>
                </View>
                <Text variant="axis" color={colors.textSecondary}>
                  {zoneRange(zone.minBpm, zone.maxBpm)}
                </Text>
              </View>
              <View style={[styles.track, { backgroundColor: colors.track }]}>
                <GrowBar share={zone.share} color={color} height={layout.progressHeight} delay={delay} duration={motion.barDuration} />
              </View>
              <Animated.View {...(reduced ? {} : { entering: FadeIn.duration(motion.fast).delay(delay + motion.barDuration) })}>
                <Text variant="captionStrong" style={styles.share}>
                  {share}
                </Text>
              </Animated.View>
            </View>
          );
        })}
      </View>
      <Pressable
        accessibilityRole="link"
        hitSlop={sizes.hitSlop}
        onPress={() => { router.push('/profile/heart-rate'); }}
        style={styles.note}
      >
        <Text variant="caption" color={colors.textSecondary}>
          Com base na sua FC máxima de{' '}
          <Text variant="captionStrong" color={colors.primaryDeep}>
            {`${String(profileMaxHeartRate)} bpm`}
          </Text>
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  summary: {
    marginBottom: spacing.lg,
  },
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
  zoneTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  dot: {
    width: sizes.dot,
    height: sizes.dot,
    borderRadius: radius.full,
  },
  track: {
    flex: 1,
    height: layout.progressHeight,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  share: {
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  note: {
    marginTop: spacing.lg,
  },
});
