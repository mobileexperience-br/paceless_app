import { useEffect, useRef } from 'react';
import { activityStoredOnServer, flushPendingActivities, readQueue } from '@/lib/activityQueue';

const QUEUE_RETRY_MS = 15000;

export type QueuedOutcome = 'synced' | 'synced_unlinked' | 'dropped';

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
          if (result.unlinkedIds.includes(queuedId)) {
            outcomeRef.current('synced_unlinked');
            return;
          }
          const queue = await readQueue();
          if (queue === null || queue.some((draft) => draft.id === queuedId)) return;
          const stored = await activityStoredOnServer(queuedId);
          if (stored === null) return;
          outcomeRef.current(stored ? 'synced' : 'dropped');
        })
        .catch(() => undefined);
    }, QUEUE_RETRY_MS);
    return (): void => {
      active = false;
      clearInterval(id);
    };
  }, [queuedId]);
}
