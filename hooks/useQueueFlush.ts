import { useEffect } from 'react';
import { AppState } from 'react-native';
import { currentUserId, flushPendingActivities, notifyActivitiesChanged, subscribeActivityChanges, type FlushResult } from '@/lib/activityQueue';
import { readQueue } from '@/lib/activityQueueStorage';
import { hasPendingSamplesFor } from '@/lib/activitySamples';
import { flushPendingEfforts, hasPendingEffortsFor } from '@/lib/perceivedEffort';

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

async function hasStoredSideItems(userId: string): Promise<boolean> {
  if (await hasPendingEffortsFor(userId)) return true;
  return hasPendingSamplesFor(userId);
}

async function queueHasItems(): Promise<boolean> {
  const userId = await currentUserId();
  if (userId === null) return false;
  if (await hasStoredSideItems(userId)) return true;
  const queue = await readQueue();
  if (queue === null || queue.length === 0) return false;
  return queue.some((draft) => draft.user_id === userId);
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
    void flushEverything().catch(() => undefined).finally(checkQueue);

    return (): void => {
      active = false;
      stopTimer();
      appState.remove();
      unsubscribe();
    };
  }, [enabled]);
}
