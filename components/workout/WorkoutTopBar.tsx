import type { ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ArrowLeft, Ellipsis } from 'lucide-react-native';
import { palettes, workout } from '@/theme';
import { guardLocked, LOCKED_MESSAGE } from '@/lib/workoutLock';

interface WorkoutTopBarProps {
  disabled: boolean;
  locked: boolean;
  onLockedPress: () => void;
  onBack: () => void;
  onMore: () => void;
}

export function WorkoutTopBar({ disabled, locked, onLockedPress, onBack, onMore }: WorkoutTopBarProps): ReactElement {
  const dimmed = (disabled || locked) && styles.disabled;
  const state = { disabled: disabled || locked };
  const hint = locked ? LOCKED_MESSAGE : undefined;
  return (
    <View style={styles.bar}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Voltar"
        accessibilityState={state}
        accessibilityHint={hint}
        disabled={disabled}
        hitSlop={12}
        onPress={guardLocked(locked, onBack, onLockedPress)}
        style={dimmed}
      >
        <ArrowLeft size={workout.topBarIconSize} color={palettes.dark.ink} strokeWidth={2} />
      </Pressable>
      <View style={styles.grow} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Mais opções"
        accessibilityState={state}
        accessibilityHint={hint}
        disabled={disabled}
        hitSlop={12}
        onPress={guardLocked(locked, onMore, onLockedPress)}
        style={dimmed}
      >
        <Ellipsis size={workout.topBarIconSize} color={palettes.dark.ink} strokeWidth={2} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: workout.topBarHeight,
  },
  grow: {
    flex: 1,
  },
  disabled: {
    opacity: workout.disabledOpacity,
  },
});
