import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Flag } from 'lucide-react-native';
import { Text } from '@/components/Text';
import { useTheme } from '@/hooks/useTheme';
import { splitBarShares, splitPace } from '@/lib/activityDetail/derive';
import { splitMetersFor, type Split } from '@/lib/splits';
import { formatDistance, formatPaceForUnit } from '@/lib/units';
import { GrowBar } from '@/components/motion/GrowBar';
import { staggerDelay } from '@/lib/motionTiming';
import { motion, sizes, spacing, workout } from '@/theme';
import type { DistanceUnit } from '@/types/preferences';
import { DetailSection } from './DetailParts';

interface SplitsSectionProps {
  splits: readonly Split[];
  heartRates: readonly (number | null)[];
  unit: DistanceUnit;
}

const EMPTY = '—';

function splitLabel(split: Split, unit: DistanceUnit): string {
  if (split.meters >= splitMetersFor(unit)) return String(split.index);
  return formatDistance(split.meters, unit, 2);
}

export function SplitsSection({ splits, heartRates, unit }: SplitsSectionProps): ReactElement | null {
  const { colors } = useTheme();
  if (splits.length === 0) return null;
  const paces = splits.map(splitPace);
  const fullMeters = splitMetersFor(unit);
  const shares = splitBarShares(splits, fullMeters);
  const showHeartRate = heartRates.some((value) => value !== null);

  return (
    <DetailSection title="Parciais" icon={Flag}>
      <View style={[styles.row, { borderBottomColor: colors.border }]}>
        <Text variant="captionStrong" color={colors.textSecondary} style={styles.index}>
          {unit === 'mi' ? 'Mi' : 'Km'}
        </Text>
        <Text variant="captionStrong" color={colors.textSecondary} style={styles.pace}>
          Ritmo
        </Text>
        <View style={styles.barTrack} />
        {showHeartRate ? (
          <Text variant="captionStrong" color={colors.textSecondary} style={styles.heart}>
            FC
          </Text>
        ) : null}
      </View>
      {splits.map((split, position) => {
        const pace = paces[position] ?? 0;
        const share = shares[position] ?? null;
        const heartRate = heartRates[position] ?? null;
        const partial = split.meters < fullMeters;
        const muted = partial ? colors.textSecondary : colors.ink;
        const paceText = formatPaceForUnit(pace, unit);
        const label = `${partial ? `Parcial de ${splitLabel(split, unit)}` : `${unit === 'mi' ? 'Milha' : 'Km'} ${String(split.index)}`}, ritmo ${paceText}${heartRate === null ? '' : `, FC ${String(heartRate)}`}`;
        return (
          <View key={split.index} accessible accessibilityLabel={label} style={[styles.row, { borderBottomColor: colors.border }]}>
            <Text variant="body" color={muted} style={styles.index}>
              {splitLabel(split, unit)}
            </Text>
            <Text variant={partial ? 'body' : 'bodyStrong'} color={muted} style={styles.pace}>
              {paceText}
            </Text>
            <View style={styles.barTrack}>
              {share !== null ? (
                <GrowBar
                  share={share}
                  color={colors.primary}
                  opacity={share === 1 ? 1 : sizes.splitBarMutedOpacity}
                  height={sizes.splitBarHeight}
                  delay={staggerDelay(position, motion.stagger)}
                  duration={motion.splitBarDuration}
                />
              ) : null}
            </View>
            {showHeartRate ? (
              <Text variant="body" color={muted} style={styles.heart}>
                {heartRate === null ? EMPTY : String(heartRate)}
              </Text>
            ) : null}
          </View>
        );
      })}
    </DetailSection>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: workout.splitRowHeight,
    borderBottomWidth: sizes.hairline,
  },
  index: {
    flex: 1,
  },
  pace: {
    flex: 1.4,
  },
  barTrack: {
    flex: 3,
    marginHorizontal: spacing.sm,
  },
  heart: {
    flex: 1,
    textAlign: 'right',
  },
});
