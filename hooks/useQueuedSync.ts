import { useEffect, useRef } from 'react';
import { flushPendingActivities, readQueue } from '@/lib/activityQueue';

const QUEUE_RETRY_MS = 15000;

export function useQueuedSync(queuedId: string | null, onSynced: () => void): void {
  const onSyncedRef = useRef(onSynced);

  useEffect(() => {
    onSyncedRef.current = onSynced;
  });

  useEffect(() => {
    if (queuedId === null) return undefined;
    let active = true;
    const id = setInterval(() => {
      void flushPendingActivities()
        .then(() => readQueue())
        .then((queue) => {
          if (active && !queue.some((draft) => draft.id === queuedId)) onSyncedRef.current();
        })
        .catch(() => undefined);
    }, QUEUE_RETRY_MS);
    return (): void => {
      active = false;
      clearInterval(id);
    };
  }, [queuedId]);
}
