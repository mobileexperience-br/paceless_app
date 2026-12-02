import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Heart, HeartOff } from 'lucide-react-native';
import { Text } from '@/components/Text';
import type { WorkoutHeartRate } from '@/hooks/useWorkoutHeartRate';
import { STALE_HINT } from '@/lib/strap/strapCopy.ts';
import { zoneLabels } from '@/lib/heartRate/heartRateZones.ts';
import { sizes, spacing, workout } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

type HeartRateNoticeProps = Pick<WorkoutHeartRate, 'status' | 'bpm' | 'zone' | 'dimmed' | 'reconnected'>;

const captions = {
  connecting: 'Conectando à cinta...',
  bluetoothOff: 'Bluetooth desligado. Ligue para ver sua frequência cardíaca.',
  unauthorized: 'Sem permissão de Bluetooth. Ative em Dispositivos e relógios.',
} as const;

const RECONNECTED_CAPTION = 'Cinta reconectada';
const unavailableCaption = 'Frequência cardíaca indisponível';

export function HeartRateNotice({ status, bpm, zone, dimmed, reconnected }: HeartRateNoticeProps): ReactElement {
  const { colors } = useTheme();
  if (status === 'none' || status === 'paired') {
    return <HeartRateUnavailable />;
  }

  if (status === 'connected' || status === 'stale') {
    const shown = bpm !== null && bpm > 0 ? `${String(bpm)} bpm` : '-- bpm';
    return (
      <View style={[styles.metric, dimmed ? styles.dimmed : null]}>
        <Heart size={workout.statusIconSize} color={colors.primary} strokeWidth={sizes.iconStroke} />
        <Text variant="metric" color={colors.ink}>{shown}</Text>
        {zone !== null && !dimmed ? (
          <Text variant="captionStrong" color={colors.primary}>{zoneLabels[zone]}</Text>
        ) : null}
        {reconnected ? (
          <Text variant="caption" center color={colors.textSecondary} style={styles.fullRow}>{RECONNECTED_CAPTION}</Text>
        ) : null}
        {status === 'stale' && bpm === null ? (
          <Text variant="caption" center color={colors.textSecondary} style={styles.fullRow}>{STALE_HINT}</Text>
        ) : null}
      </View>
    );
  }

  if (status === 'reconnecting') {
    return (
      <View style={styles.notice}>
        <HeartOff size={workout.statusIconSize} color={colors.textSecondary} strokeWidth={sizes.iconStroke} />
        <Text variant="caption" center color={colors.textSecondary}>
          Reconectando à cinta...
        </Text>
      </View>
    );
  }

  return (
    <Text variant="caption" center color={colors.textSecondary} style={styles.caption}>
      {captions[status]}
    </Text>
  );
}

function HeartRateUnavailable(): ReactElement {
  const { colors } = useTheme();
  return (
    <View style={styles.notice}>
      <HeartOff size={workout.statusIconSize} color={colors.textSecondary} strokeWidth={sizes.iconStroke} />
      <Text variant="caption" center color={colors.textSecondary}>
        {unavailableCaption}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  metric: {
    marginTop: spacing.lg,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  fullRow: {
    width: '100%',
  },
  dimmed: {
    opacity: workout.disabledOpacity,
  },
  notice: {
    marginTop: spacing.md,
    alignItems: 'center',
    gap: spacing.xs,
  },
  caption: {
    marginTop: spacing.md,
  },
});
