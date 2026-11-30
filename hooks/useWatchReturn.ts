import { useCallback, useEffect, useState } from 'react';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { parseReturn } from '@/lib/watchParse';
import type { WatchReturn } from '@/types/watch';

export function useWatchReturn(): WatchReturn | null {
  const params = useLocalSearchParams();
  const [returned, setReturned] = useState<WatchReturn | null>(null);

  const parsed = parseReturn(params);
  const parsedKey = parsed === null ? null : JSON.stringify(parsed);
  if (parsed !== null && parsedKey !== JSON.stringify(returned)) setReturned(parsed);

  useEffect(() => {
    if (parsedKey === null) return;
    router.setParams({ provider: undefined, status: undefined, reason: undefined });
  }, [parsedKey]);

  useFocusEffect(
    useCallback(
      () => (): void => {
        setReturned(null);
      },
      [],
    ),
  );

  return returned;
}
