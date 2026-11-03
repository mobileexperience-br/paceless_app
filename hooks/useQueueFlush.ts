import { useEffect } from 'react';
import { AppState } from 'react-native';
import { currentUserId, flushPendingActivities, notifyActivitiesChanged, subscribeActivityChanges, type FlushResult } from '@/lib/activityQueue';
import { readQueue } from '@/lib/activityQueueStorage';
import { flushPendingEfforts } from '@/lib/perceivedEffort';

const QUEUE_FLUSH_INTERVAL_MS = 15000;

function touchedRecords(result: FlushResult): boolean {
  return result.sent.length > 0 || result.dropped.length > 0;
}

async function flushEverything(): Promise<void> {
  const activities = await flushPendingActivities();
  const userId = await currentUserId();
  const efforts = userId !== null ? await flushPendingEfforts(userId) : false;
  if (touchedRecords(activities) || efforts) notifyActivitiesChanged();
}

async function queueHasItems(): Promise<boolean> {
  const queue = await readQueue();
  if (queue === null || queue.length === 0) return false;
  const userId = await currentUserId();
  return userId !== null && queue.some((draft) => draft.user_id === userId);
}

export function useQueueFlush(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return undefined;
    let timer: ReturnType<typeof setInterval> | null = null;
    let active = true;

    const stopTimer = (): void => {
      if (timer !== null) clearInterval(timer);
      timer = null;
    };

    const tick = async (): Promise<void> => {
      if (!(await queueHasItems())) {
        stopTimer();
        return;
      }
      await flushEverything().catch(() => undefined);
    };

    const ensureTimer = (): void => {
      if (timer !== null) return;
      timer = setInterval(() => {
        void tick();
      }, QUEUE_FLUSH_INTERVAL_MS);
    };

    const checkQueue = (): void => {
      void queueHasItems().then((hasItems) => {
        if (!active) return;
        if (hasItems) ensureTimer();
        else stopTimer();
      });
    };

    const appState = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void flushEverything().catch(() => undefined).finally(checkQueue);
    });
    const unsubscribe = subscribeActivityChanges(checkQueue);
    checkQueue();

    return (): void => {
      active = false;
      stopTimer();
      appState.remove();
      unsubscribe();
    };
  }, [enabled]);
}
