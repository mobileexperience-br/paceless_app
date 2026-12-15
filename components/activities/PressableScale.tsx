import type { ReactElement, ReactNode } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/hooks/useTheme';
import { motion } from '@/theme';

interface PressableScaleProps {
  onPress: () => void;
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function PressableScale({ onPress, accessibilityLabel, style, children }: PressableScaleProps): ReactElement {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const pressed = useSharedValue(0);
  const surface = colors.surface;
  const tint = colors.primarySoft;

  const animated = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(pressed.value, [0, 1], [surface, tint]),
    transform: [{ scale: reduced ? 1 : 1 - (1 - motion.pressScale) * pressed.value }],
  }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      onPressIn={() => {
        pressed.set(withTiming(motion.pressTint, { duration: motion.pressIn }));
      }}
      onPressOut={() => {
        pressed.set(withSpring(0, { damping: motion.springDamping, stiffness: motion.springStiffness }));
      }}
      style={[style, animated]}
    >
      {children}
    </AnimatedPressable>
  );
}
