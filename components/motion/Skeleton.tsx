import { useEffect, type ReactElement, type ReactNode } from 'react';
import { StyleSheet, View, type DimensionValue } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/hooks/useTheme';
import { motion, radius } from '@/theme';

interface SkeletonPulseProps {
  accessibilityLabel: string;
  children: ReactNode;
}

export function SkeletonPulse({ accessibilityLabel, children }: SkeletonPulseProps): ReactElement {
  const reduced = useReducedMotion();
  const pulse = useSharedValue(reduced ? motion.skeletonStatic : 1);

  useEffect(() => {
    if (reduced) {
      pulse.value = motion.skeletonStatic;
      return;
    }
    pulse.value = withRepeat(
      withTiming(motion.skeletonMin, { duration: motion.skeletonPulse, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
    return (): void => {
      cancelAnimation(pulse);
    };
  }, [reduced, pulse]);

  const animated = useAnimatedStyle(() => ({ opacity: pulse.value }));
  return (
    <Animated.View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      style={animated}
    >
      {children}
    </Animated.View>
  );
}

interface SkeletonBlockProps {
  width: DimensionValue;
  height: number;
  rounded?: number;
}

export function SkeletonBlock({ width, height, rounded = radius.sm }: SkeletonBlockProps): ReactElement {
  const { colors } = useTheme();
  return <View style={[styles.block, { width, height, borderRadius: rounded, backgroundColor: colors.track }]} />;
}

const styles = StyleSheet.create({
  block: {
    overflow: 'hidden',
  },
});
