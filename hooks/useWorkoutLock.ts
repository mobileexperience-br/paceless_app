import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated } from 'react-native';
import { nextResumeBanner } from '@/lib/workoutLock';
import { workout } from '@/theme';

export interface WorkoutLock {
  locked: boolean;
  notice: boolean;
  shake: Animated.Value;
  toggleLock: () => void;
  onLockedPress: () => void;
}

export function useWorkoutLock(): WorkoutLock {
  const [locked, setLocked] = useState<boolean>(false);
  const [notice, setNotice] = useState<boolean>(false);
  const [shake] = useState<Animated.Value>(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearNotice = useCallback((): void => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    setNotice(false);
  }, []);

  useEffect(() => clearNotice, [clearNotice]);

  const toggleLock = useCallback((): void => {
    setLocked(!locked);
    clearNotice();
  }, [locked, clearNotice]);

  const onLockedPress = useCallback((): void => {
    const offset = workout.lockShakeOffset;
    const step = (toValue: number): Animated.CompositeAnimation =>
      Animated.timing(shake, { toValue, duration: 50, useNativeDriver: true });
    Animated.sequence([step(offset), step(-offset), step(offset), step(0)]).start();
    if (timer.current !== null) clearTimeout(timer.current);
    setNotice(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      setNotice(false);
    }, workout.lockNoticeMs);
  }, [shake]);

  return { locked, notice, shake, toggleLock, onLockedPress };
}

export function useResumeBanner(resumed: boolean, running: boolean): boolean {
  const [visible, setVisible] = useState<boolean>(resumed);
  if (visible !== nextResumeBanner(visible, running)) setVisible(false);
  return visible;
}
