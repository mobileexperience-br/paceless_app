import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { forgetPendingEfforts } from '@/lib/perceivedEffort';
import {
  activityStoredOnServer,
  flushPendingActivities,
  readQueue,
  subscribeActivityChanges,
} from '@/lib/activityQueue';

const QUEUE_RETRY_MS = 15000;

export type QueuedOutcome = 'synced' | 'synced_unlinked' | 'dropped';

async function resolveOutcome(queuedId: string, linkExpected: boolean): Promise<QueuedOutcome | null> {
  const queue = await readQueue();
  if (queue === null || queue.some((draft) => draft.id === queuedId)) return null;
  const stored = await activityStoredOnServer(queuedId);
  if (stored === null) return null;
  if (!stored.stored) return 'dropped';
  return linkExpected && !stored.linked ? 'synced_unlinked' : 'synced';
}

export function useQueuedSync(
  queuedId: string | null,
  linkExpected: boolean,
  onOutcome: (outcome: QueuedOutcome) => void,
): void {
  const outcomeRef = useRef(onOutcome);

  useEffect(() => {
    outcomeRef.current = onOutcome;
  });

  useEffect(() => {
    if (queuedId === null) return undefined;
    let active = true;
    const report = (outcome: QueuedOutcome | null): void => {
      if (!active || outcome === null) return;
      if (outcome !== 'dropped') void forgetPendingEfforts([queuedId]);
      outcomeRef.current(outcome);
    };
    const check = (): void => {
      void resolveOutcome(queuedId, linkExpected).then(report).catch(() => undefined);
    };
    const flushAndCheck = (): void => {
      void flushPendingActivities()
        .then((result) => {
          if (result.dropped.includes(queuedId)) report('dropped');
          else check();
        })
        .catch(() => undefined);
    };
    const intervalId = setInterval(flushAndCheck, QUEUE_RETRY_MS);
    const unsubscribe = subscribeActivityChanges(check);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return (): void => {
      active = false;
      clearInterval(intervalId);
      unsubscribe();
      appState.remove();
    };
  }, [queuedId, linkExpected]);
}
