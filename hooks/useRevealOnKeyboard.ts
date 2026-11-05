import { useEffect, useRef } from 'react';
import { Keyboard } from 'react-native';

export function useRevealOnKeyboard(active: boolean, reveal: () => void): void {
  const revealRef = useRef(reveal);
  useEffect(() => {
    revealRef.current = reveal;
  }, [reveal]);
  useEffect(() => {
    if (!active) return undefined;
    const subscription = Keyboard.addListener('keyboardDidShow', () => {
      revealRef.current();
    });
    return (): void => {
      subscription.remove();
    };
  }, [active]);
}
