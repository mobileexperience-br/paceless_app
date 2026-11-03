import { useEffect, useRef } from 'react';
import { flushPendingActivities, readQueue } from '@/lib/activityQueue';

const QUEUE_RETRY_MS = 15000;

type QueuedOutcome = 'synced' | 'dropped';

export function useQueuedSync(queuedId: string | null, onOutcome: (outcome: QueuedOutcome) => void): void {
  const outcomeRef = useRef(onOutcome);

  useEffect(() => {
    outcomeRef.current = onOutcome;
  });

  useEffect(() => {
    if (queuedId === null) return undefined;
    let active = true;
    const id = setInterval(() => {
      void flushPendingActivities()
        .then(async (result) => {
          if (!active) return;
          if (result.dropped.includes(queuedId)) {
            outcomeRef.current('dropped');
            return;
          }
          const queue = await readQueue();
          if (queue !== null && !queue.some((draft) => draft.id === queuedId)) outcomeRef.current('synced');
        })
        .catch(() => undefined);
    }, QUEUE_RETRY_MS);
    return (): void => {
      active = false;
      clearInterval(id);
    };
  }, [queuedId]);
}
