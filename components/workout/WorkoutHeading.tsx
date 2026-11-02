import type { ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ChevronDown } from 'lucide-react-native';
import { Text } from '@/components';
import { activityLabels, type WorkoutType } from '@/lib/activities';
import { sizes, spacing, workout } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

interface WorkoutHeadingProps {
  type: WorkoutType;
  formatted: string;
  totalFormatted: string;
  paused: boolean;
  typeDisabled: boolean;
  sessionTitle: string | null;
  onPressType: () => void;
}

export function WorkoutHeading({
  type,
  formatted,
  totalFormatted,
  paused,
  typeDisabled,
  sessionTitle,
  onPressType,
}: WorkoutHeadingProps): ReactElement {
  const { colors } = useTheme();
  return (
    <>
      <View style={styles.heading}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Tipo de atividade: ${activityLabels[type]}`}
          accessibilityState={{ disabled: typeDisabled }}
          disabled={typeDisabled}
          onPress={onPressType}
          style={[styles.chip, typeDisabled && styles.disabled]}
        >
          <Text variant="title1" color={colors.ink}>
            {activityLabels[type]}
          </Text>
          <ChevronDown size={workout.menuIconSize} color={colors.textSecondary} strokeWidth={sizes.iconStroke} />
        </Pressable>
        <Text variant="caption" color={colors.textSecondary}>
          {sessionTitle ?? 'Treino livre'}
        </Text>
      </View>

      <View style={styles.timer}>
        <Text variant="caption" center color={colors.textSecondary}>
          Tempo ativo
        </Text>
        <Text
          variant="timer"
          center
          color={paused ? colors.textSecondary : colors.primary}
          style={paused && styles.pausedTimer}
        >
          {formatted}
        </Text>
        {paused ? (
          <Text variant="captionStrong" center color={colors.primary}>
            PAUSADO
          </Text>
        ) : null}
        <Text variant="caption" center color={colors.textSecondary}>
          {`Tempo total ${totalFormatted}`}
        </Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  heading: {
    gap: spacing.xs,
    marginTop: spacing.lg,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.sm,
    minHeight: workout.topBarHeight,
  },
  disabled: {
    opacity: workout.disabledOpacity,
  },
  pausedTimer: {
    opacity: workout.disabledOpacity,
  },
  timer: {
    flexShrink: 0,
    justifyContent: 'center',
    gap: spacing.sm,
  },
});
