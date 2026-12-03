import { useEffect, useState } from 'react';

const SLOW_CONNECT_MS = 15000;

export function useSlowConnect(selectedId: string | null, waiting: boolean): boolean {
  const [slowId, setSlowId] = useState<string | null>(null);

  useEffect(() => {
    if (selectedId === null || !waiting) return undefined;
    const timer = setTimeout(() => { setSlowId(selectedId); }, SLOW_CONNECT_MS);
    return (): void => {
      clearTimeout(timer);
      setSlowId(null);
    };
  }, [selectedId, waiting]);

  return waiting && slowId !== null && slowId === selectedId;
}
