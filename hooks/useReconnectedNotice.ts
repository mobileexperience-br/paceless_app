import { useEffect, useRef, useState } from 'react';
import type { StrapView } from '@/lib/strap/strapView.ts';

const NOTICE_MS = 4000;
const MIN_INTERVAL_MS = 60000;

export function useReconnectedNotice(view: StrapView): boolean {
  const [visible, setVisible] = useState<boolean>(false);
  const previousRef = useRef<StrapView>(view);
  const lastShownRef = useRef<number>(0);

  useEffect(() => {
    const previous = previousRef.current;
    previousRef.current = view;
    if (previous !== 'reconnecting' || view !== 'connected') return undefined;
    const now = Date.now();
    if (now - lastShownRef.current < MIN_INTERVAL_MS) return undefined;
    lastShownRef.current = now;
    setVisible(true);
    const timer = setTimeout(() => { setVisible(false); }, NOTICE_MS);
    return (): void => { clearTimeout(timer); };
  }, [view]);

  return visible;
}
