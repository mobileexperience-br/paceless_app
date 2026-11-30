import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { parseReturn } from '@/lib/watchParse';
import type { WatchReturn } from '@/types/watch';

interface ParamsNavigation {
  setParams: (params: Record<string, undefined>) => void;
}

interface UseWatchReturn {
  returned: WatchReturn | null;
  setReturned: (value: WatchReturn | null) => void;
}

export function useWatchReturn(): UseWatchReturn {
  const params = useLocalSearchParams();
  const navigation = useNavigation<ParamsNavigation>();
  const [returned, setReturned] = useState<WatchReturn | null>(null);
  const shownKey = useRef<string | null>(null);

  const parsed = parseReturn(params);
  const parsedKey = parsed === null ? null : JSON.stringify(parsed);

  useEffect(() => {
    if (parsedKey === null) {
      shownKey.current = null;
      return;
    }
    navigation.setParams({ provider: undefined, status: undefined, reason: undefined });
    if (shownKey.current === parsedKey) return;
    shownKey.current = parsedKey;
    setReturned(JSON.parse(parsedKey) as WatchReturn);
  }, [parsedKey, navigation]);

  useFocusEffect(
    useCallback(
      () => (): void => {
        setReturned(null);
      },
      [],
    ),
  );

  return { returned, setReturned };
}
