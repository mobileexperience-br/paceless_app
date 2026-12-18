import { useEffect, useState } from 'react';

const minuteMs = 60_000;

export function useCorraNow(): number {
  const [now, setNow] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = setInterval((): void => {
      setNow(Date.now());
    }, minuteMs);
    return (): void => {
      clearInterval(id);
    };
  }, []);
  return now;
}
