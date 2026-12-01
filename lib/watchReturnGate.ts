import type { WatchReturn } from '@/types/watch';

export interface WatchReturnGate {
  accept: (value: WatchReturn) => boolean;
  reset: () => void;
}

export function watchReturnKey(value: WatchReturn): string {
  return `${value.provider}|${value.ok ? 'ok' : 'error'}|${value.reason ?? ''}`;
}

export function createWatchReturnGate(): WatchReturnGate {
  let shown: string | null = null;
  return {
    accept: (value: WatchReturn): boolean => {
      const key = watchReturnKey(value);
      if (key === shown) return false;
      shown = key;
      return true;
    },
    reset: (): void => {
      shown = null;
    },
  };
}

export function sessionResultCarriesReturn(platform: string, resultType: string): boolean {
  return resultType === 'success' && platform !== 'android';
}
