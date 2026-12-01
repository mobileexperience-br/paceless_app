import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { parseReturn } from '@/lib/watchParse';
import { createWatchReturnGate } from '@/lib/watchReturnGate';
import type { WatchReturn } from '@/types/watch';

interface ParamsNavigation {
  setParams: (params: Record<string, undefined>) => void;
}

interface UseWatchReturn {
  returned: WatchReturn | null;
  accept: (value: WatchReturn) => boolean;
  reset: () => void;
}

export function useWatchReturn(): UseWatchReturn {
  const params = useLocalSearchParams();
  const navigation = useNavigation<ParamsNavigation>();
  const [returned, setReturned] = useState<WatchReturn | null>(null);
  const gate = useRef(createWatchReturnGate());

  const accept = useCallback(
    (value: WatchReturn): boolean => {
      if (!gate.current.accept(value)) return false;
      setReturned(value);
      return true;
    },
    [],
  );

  const reset = useCallback((): void => {
    gate.current.reset();
    setReturned(null);
  }, []);

  const parsed = parseReturn(params);
  const parsedKey = parsed === null ? null : JSON.stringify(parsed);

  useEffect(() => {
    if (parsedKey === null) return;
    navigation.setParams({ provider: undefined, status: undefined, reason: undefined });
    const value = JSON.parse(parsedKey) as WatchReturn;
    if (!gate.current.accept(value)) return;
    setReturned(value);
  }, [parsedKey, navigation]);

  useFocusEffect(
    useCallback(
      () => (): void => {
        setReturned(null);
      },
      [],
    ),
  );

  return { returned, accept, reset };
}
