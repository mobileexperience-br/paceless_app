import { useEffect } from 'react';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { createKeepAwake } from '@/lib/keepAwake';

const api = { activate: activateKeepAwakeAsync, deactivate: deactivateKeepAwake };

export function useSafeKeepAwake(tag: string): void {
  useEffect(() => {
    const keepAwake = createKeepAwake(api, tag);
    void keepAwake.activate();
    return (): void => {
      void keepAwake.deactivate();
    };
  }, [tag]);
}
