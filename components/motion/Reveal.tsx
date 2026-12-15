import type { ReactElement, ReactNode } from 'react';
import Animated, { FadeIn, FadeInDown, ReduceMotion, useReducedMotion } from 'react-native-reanimated';
import { motion } from '@/theme';

interface RevealProps {
  delay: number;
  duration: number;
  offset: number;
  children: ReactNode;
}

export function Reveal({ delay, duration, offset, children }: RevealProps): ReactElement {
  const reduced = useReducedMotion();
  const entering = reduced
    ? FadeIn.duration(motion.reducedFade).reduceMotion(ReduceMotion.Never)
    : FadeInDown.duration(duration)
        .delay(delay)
        .easing(motion.emphasizedDecel)
        .withInitialValues({ opacity: 0, translateY: offset });
  return <Animated.View entering={entering}>{children}</Animated.View>;
}
