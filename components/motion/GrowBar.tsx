import { useEffect, type ReactElement } from 'react';
import { StyleSheet, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { motion, radius } from '@/theme';

interface GrowBarProps {
  share: number;
  color: string;
  height: number;
  delay: number;
  duration: number;
  opacity?: number;
}

const PERCENT = 100;

export function GrowBar({ share, color, height, delay, duration, opacity = 1 }: GrowBarProps): ReactElement {
  const reduced = useReducedMotion();
  const progress = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    if (reduced) {
      progress.value = 1;
      return;
    }
    progress.value = withDelay(delay, withTiming(1, { duration, easing: motion.emphasizedDecel }));
  }, [reduced, delay, duration, progress]);

  const animated = useAnimatedStyle(() => ({ transform: [{ scaleX: progress.value }] }));
  const base: ViewStyle = {
    width: `${String(Math.round(share * PERCENT))}%`,
    height,
    backgroundColor: color,
    opacity,
  };
  return <Animated.View style={[styles.bar, base, animated]} />;
}

const styles = StyleSheet.create({
  bar: {
    borderRadius: radius.full,
    transformOrigin: 'left',
  },
});
