import { useCallback, useRef } from 'react';

const requiredTaps = 7;
const windowMs = 3000;

export function useSecretTap(onUnlock: () => void): () => void {
  const taps = useRef<number[]>([]);
  return useCallback(() => {
    const now = Date.now();
    const recent = [...taps.current.filter((time) => now - time < windowMs), now];
    if (recent.length >= requiredTaps) {
      taps.current = [];
      onUnlock();
      return;
    }
    taps.current = recent;
  }, [onUnlock]);
}
