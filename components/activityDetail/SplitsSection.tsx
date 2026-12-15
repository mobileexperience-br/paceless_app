import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useTheme } from '@/hooks/useTheme';
import { splitBarShares, splitPace } from '@/lib/activityDetail/derive';
import { splitMetersFor, type Split } from '@/lib/splits';
import { formatDistance, formatPaceForUnit } from '@/lib/units';
import { radius, sizes, spacing, workout } from '@/theme';
import type { DistanceUnit } from '@/types/preferences';
import { DetailSection } from './DetailParts';

interface SplitsSectionProps {
  splits: readonly Split[];
  heartRates: readonly (number | null)[];
  unit: DistanceUnit;
}

const PERCENT = 100;
const EMPTY = '—';

function splitLabel(split: Split, unit: DistanceUnit): string {
  if (split.meters >= splitMetersFor(unit)) return String(split.index);
  return formatDistance(split.meters, unit, 2);
}

export function SplitsSection({ splits, heartRates, unit }: SplitsSectionProps): ReactElement | null {
  const { colors } = useTheme();
  if (splits.length === 0) return null;
  const paces = splits.map(splitPace);
  const shares = splitBarShares(splits);
  const showHeartRate = heartRates.some((value) => value !== null);

  return (
    <DetailSection title="Parciais">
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
        const share = shares[position] ?? 0;
        const heartRate = heartRates[position] ?? null;
        return (
          <View key={split.index} style={[styles.row, { borderBottomColor: colors.border }]}>
            <Text variant="body" style={styles.index}>
              {splitLabel(split, unit)}
            </Text>
            <Text variant="bodyStrong" style={styles.pace}>
              {formatPaceForUnit(pace, unit)}
            </Text>
            <View style={styles.barTrack}>
              <View
                style={[
                  styles.bar,
                  { width: `${String(Math.round(share * PERCENT))}%`, backgroundColor: colors.primary },
                ]}
              />
            </View>
            {showHeartRate ? (
              <Text variant="body" style={styles.heart}>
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
  bar: {
    height: sizes.splitBarHeight,
    borderRadius: radius.full,
  },
  heart: {
    flex: 1,
    textAlign: 'right',
  },
});
