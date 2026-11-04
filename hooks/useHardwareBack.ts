import { useCallback, useEffect, useRef } from 'react';
import { useFocusEffect } from 'expo-router';
import { BackHandler } from 'react-native';

export function useHardwareBack(handler: () => void, enabled = true): void {
  const handlerRef = useRef<() => void>(handler);

  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  useFocusEffect(
    useCallback(() => {
      if (!enabled) return undefined;
      const subscription = BackHandler.addEventListener('hardwareBackPress', (): boolean => {
        handlerRef.current();
        return true;
      });
      return (): void => {
        subscription.remove();
      };
    }, [enabled]),
  );
}

export function useMountedHardwareBack(handler: () => void): void {
  const handlerRef = useRef<() => void>(handler);

  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', (): boolean => {
      handlerRef.current();
      return true;
    });
    return (): void => {
      subscription.remove();
    };
  }, []);
}
