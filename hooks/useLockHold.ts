import { useEffect, useRef, useState } from 'react';
import { Animated } from 'react-native';

const UNLOCK_HOLD_MS = 1000;
const UNLOCK_FILL_OPACITY = 0.35;

interface LockHold {
  fillOpacity: Animated.AnimatedInterpolation<number>;
  startHold: () => void;
  cancelHold: () => void;
  onLockPress: () => void;
}

export function useLockHold(locked: boolean, onToggleLock: () => void): LockHold {
  const [hold] = useState<Animated.Value>(() => new Animated.Value(0));
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const justUnlockedRef = useRef<boolean>(false);

  useEffect(() => {
    return (): void => {
      if (holdTimer.current !== null) clearTimeout(holdTimer.current);
    };
  }, []);

  const cancelHold = (): void => {
    if (holdTimer.current !== null) {
      clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
    hold.stopAnimation();
    hold.setValue(0);
  };

  const startHold = (): void => {
    justUnlockedRef.current = false;
    if (!locked) return;
    cancelHold();
    Animated.timing(hold, {
      toValue: 1,
      duration: UNLOCK_HOLD_MS,
      useNativeDriver: true,
    }).start();
    holdTimer.current = setTimeout(() => {
      holdTimer.current = null;
      justUnlockedRef.current = true;
      hold.setValue(0);
      onToggleLock();
    }, UNLOCK_HOLD_MS);
  };

  const onLockPress = (): void => {
    if (justUnlockedRef.current) {
      justUnlockedRef.current = false;
      return;
    }
    if (!locked) onToggleLock();
  };

  const fillOpacity = hold.interpolate({
    inputRange: [0, 1],
    outputRange: [0, UNLOCK_FILL_OPACITY],
  });

  return { fillOpacity, startHold, cancelHold, onLockPress };
}
