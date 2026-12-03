import { useEffect, useState, type ReactElement } from 'react';
import {
  Animated,
  PanResponder,
  type PanResponderInstance,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { ArrowRight } from 'lucide-react-native';
import { Text } from '../Text';
import { createStyles, palettes, radius, spacing, workout } from '@/theme';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import { LOCKED_MESSAGE } from '@/lib/workoutLock';

interface SlideToFinishProps {
  disabled: boolean;
  locked: boolean;
  onFinish: () => void;
  onLockedPress: () => void;
}

class Gate {
  max = 0;
  disabled: boolean;
  locked: boolean;
  onFinish: () => void;
  onLockedPress: () => void;

  constructor(props: SlideToFinishProps) {
    this.disabled = props.disabled;
    this.locked = props.locked;
    this.onFinish = props.onFinish;
    this.onLockedPress = props.onLockedPress;
  }

  sync(props: SlideToFinishProps): void {
    this.disabled = props.disabled;
    this.locked = props.locked;
    this.onFinish = props.onFinish;
    this.onLockedPress = props.onLockedPress;
  }

  setMax(max: number): void {
    this.max = max;
  }
}

export function SlideToFinish({ disabled, locked, onFinish, onLockedPress }: SlideToFinishProps): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [x] = useState<Animated.Value>(() => new Animated.Value(0));
  const [maxX, setMaxX] = useState<number>(0);
  const [gate] = useState<Gate>(() => new Gate({ disabled, locked, onFinish, onLockedPress }));

  useEffect(() => {
    gate.sync({ disabled, locked, onFinish, onLockedPress });
  }, [gate, disabled, locked, onFinish, onLockedPress]);

  const [panResponder] = useState<PanResponderInstance>(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !gate.disabled,
        onMoveShouldSetPanResponder: () => !gate.disabled,
        onPanResponderMove: (_event, gesture) => {
          if (gate.locked) return;
          x.setValue(Math.min(Math.max(gesture.dx, 0), gate.max));
        },
        onPanResponderRelease: (_event, gesture) => {
          if (gate.locked) {
            gate.onLockedPress();
            return;
          }
          const reached =
            gate.max > 0 && gesture.dx >= gate.max * workout.finishThreshold;
          if (reached) {
            Animated.timing(x, {
              toValue: gate.max,
              duration: 120,
              useNativeDriver: true,
            }).start(() => {
              gate.onFinish();
              x.setValue(0);
            });
            return;
          }
          Animated.spring(x, { toValue: 0, useNativeDriver: true }).start();
        },
        onPanResponderTerminate: () => {
          Animated.spring(x, { toValue: 0, useNativeDriver: true }).start();
        },
      }),
  );

  const handleLayout = (event: LayoutChangeEvent): void => {
    const next = Math.max(
      0,
      event.nativeEvent.layout.width - spacing.xs * 2 - workout.thumbWidth,
    );
    gate.setMax(next);
    setMaxX(next);
  };

  const labelOpacity = x.interpolate({
    inputRange: [0, Math.max(maxX, 1)],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  return (
    <View
      onLayout={handleLayout}
      {...panResponder.panHandlers}
      style={[styles.track, (disabled || locked) && styles.disabled]}
      accessible
      accessibilityRole="button"
      accessibilityLabel="Finalizar treino"
      accessibilityState={{ disabled: disabled || locked }}
      accessibilityHint={locked ? LOCKED_MESSAGE : undefined}
      accessibilityActions={[{ name: 'activate', label: 'Finalizar treino' }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName !== 'activate' || disabled) return;
        if (locked) onLockedPress();
        else onFinish();
      }}
    >
      <Animated.View style={[styles.thumb, { transform: [{ translateX: x }] }]}>
        <ArrowRight size={workout.thumbIconSize} color={colors.onPrimary} strokeWidth={2.5} />
      </Animated.View>
      <Animated.View style={[styles.label, { opacity: labelOpacity }]}>
        <Text variant="caption" center color={palettes.dark.textSecondary}>
          Deslize para finalizar
        </Text>
      </Animated.View>
    </View>
  );
}

const makeStyles = createStyles((colors) =>
  StyleSheet.create({
    track: {
      height: workout.sliderHeight,
      borderRadius: radius.md,
      backgroundColor: palettes.dark.surface,
      flexDirection: 'row',
      alignItems: 'center',
      padding: spacing.xs,
    },
    thumb: {
      width: workout.thumbWidth,
      height: workout.thumbHeight,
      borderRadius: radius.sm,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1,
    },
    label: {
      flex: 1,
    },
    disabled: {
      opacity: workout.disabledOpacity,
    },
  }),
);
