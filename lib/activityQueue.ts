import { AppState } from 'react-native';
import { toRemoteActivity, type ActivityDraft, type PerceivedEffort } from '@/lib/activities';
import { outcomeOf, type InsertOutcome } from '@/lib/activityOutcome';
import { activityQuotaBlocked, markActivityQuotaExceeded } from '@/lib/activityQuota';
import { enqueueTransition } from '@/lib/planTransitionQueue';
import { activityStoredOnServer } from '@/lib/activityStored';
import { flushPendingSamples, forgetPendingSamples } from '@/lib/activitySamples';
import { flushPendingEfforts, forgetPendingEfforts, storePendingEffort, updateEffort } from '@/lib/perceivedEffort';
import { decimateRoute, readQueue, writeQueue } from '@/lib/activityQueueStorage';
import { addDroppedNotice, forgetRejections, recordRejections } from '@/lib/activityRejections';
import { exportToHealthHub } from '@/lib/healthExport';
import { supabase } from '@/lib/supabase';
import { withTimeout } from '@/lib/timeout';

export { PENDING_ACTIVITIES_KEY, readQueue } from '@/lib/activityQueueStorage';
export { activityStoredOnServer } from '@/lib/activityStored';

const INSERT_TIMEOUT_MS = 10000;
const ROW_SECURITY_VIOLATION = '42501';
const FOREIGN_KEY_VIOLATION = '23503';
const CHECK_VIOLATION = '23514';

type ActivityListener = () => void;

const listeners = new Set<ActivityListener>();
let appStateSubscription: ReturnType<typeof AppState.addEventListener> | null = null;

function startFlushOnForeground(): void {
  appStateSubscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') void flushPendingActivities();
  });
}

function stopFlushOnForeground(): void {
  appStateSubscription?.remove();
  appStateSubscription = null;
}

export function subscribeActivityChanges(listener: ActivityListener): () => void {
  listeners.add(listener);
  if (appStateSubscription === null) startFlushOnForeground();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) stopFlushOnForeground();
  };
}

export function notifyActivitiesChanged(): void {
  listeners.forEach((listener) => {
    listener();
  });
}

let flushing = false;
let queueLock: Promise<unknown> = Promise.resolve();

function withQueueLock<T>(job: () => Promise<T>): Promise<T> {
  const run = queueLock.then(job, job);
  queueLock = run.catch(() => undefined);
  return run;
}

export async function currentUserId(): Promise<string | null> {
  if (!supabase) return null;
  try {
    const { data } = await withTimeout(supabase.auth.getSession());
    return data.session?.user.id ?? null;
  } catch {
    return null;
  }
}

export async function insertActivity(draft: ActivityDraft): Promise<InsertOutcome> {
  if (!supabase) return 'transient';
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<InsertOutcome>((resolve) => {
    timer = setTimeout(() => {
      resolve('transient');
    }, INSERT_TIMEOUT_MS);
  });
  const request = (async (): Promise<InsertOutcome> => {
    try {
      const { error } = await supabase
        .from('activities')
        .upsert(toRemoteActivity(draft), { onConflict: 'id', ignoreDuplicates: true });
      if (error === null) return 'sent';
      if (error.code === ROW_SECURITY_VIOLATION && (await activityStoredOnServer(draft.id))?.stored === true) return 'sent';
      const linkRejected =
        error.code === ROW_SECURITY_VIOLATION ||
        error.code === FOREIGN_KEY_VIOLATION ||
        error.code === CHECK_VIOLATION;
      if (!linkRejected || draft.user_plan_workout_id === null) return outcomeOf(error);
      const retry = await supabase
        .from('activities')
        .upsert({ ...toRemoteActivity(draft), user_plan_workout_id: null }, { onConflict: 'id', ignoreDuplicates: true });
      if (retry.error === null) return 'sent_unlinked';
      return outcomeOf(retry.error);
    } catch {
      return 'transient';
    }
  })();
  const outcome = await Promise.race([request, timeout]);
  clearTimeout(timer);
  if (outcome === 'quota') markActivityQuotaExceeded();
  return outcome;
}

export async function enqueueActivity(draft: ActivityDraft): Promise<boolean> {
  const stored = await withQueueLock(async () => {
    const current = await readQueue();
    if (current === null) return false;
    const others = current.filter((item) => item.id !== draft.id);
    const compact: ActivityDraft = { ...draft, route: decimateRoute(draft.route) };
    if (await writeQueue([...others, compact])) return true;
    return writeQueue([...others, { ...compact, route: null }]);
  });
  if (stored) notifyActivitiesChanged();
  return stored;
}

export async function patchQueuedEffort(id: string, effort: PerceivedEffort): Promise<boolean> {
  return withQueueLock(async () => {
    const queue = await readQueue();
    if (queue === null) return false;
    if (!queue.some((item) => item.id === id)) return false;
    const patched = queue.map((item) => (item.id === id ? { ...item, perceived_effort: effort } : item));
    return writeQueue(patched);
  });
}

export interface FlushResult {
  sent: string[];
  dropped: string[];
  unlinkedIds: string[];
}

const NOTHING_FLUSHED: FlushResult = { sent: [], dropped: [], unlinkedIds: [] };

export async function flushPendingActivities(): Promise<FlushResult> {
  if (flushing || !supabase || activityQuotaBlocked()) return NOTHING_FLUSHED;
  flushing = true;
  try {
    const userId = await currentUserId();
    if (userId === null) return NOTHING_FLUSHED;
    const queue = await readQueue();
    if (queue === null) return NOTHING_FLUSHED;
    const sentIds = new Set<string>();
    const rejectedIds: string[] = [];
    const unlinkedIds: string[] = [];
    for (const draft of queue) {
      if (draft.user_id !== userId) continue;
      const outcome = await insertActivity(draft);
      if (outcome === 'sent' || outcome === 'sent_unlinked') {
        sentIds.add(draft.id);
        void exportToHealthHub(draft);
        if (outcome === 'sent_unlinked') unlinkedIds.push(draft.id);
        if (outcome === 'sent_unlinked' && draft.user_plan_workout_id !== null) await enqueueTransition(draft.user_plan_workout_id, 'interrupted', 'too_short');
        if (draft.perceived_effort !== null) {
          const effortSaved = await updateEffort(draft.id, draft.perceived_effort);
          if (!effortSaved) await storePendingEffort(draft.id, userId, draft.perceived_effort);
        }
      }
      if (outcome === 'rejected') rejectedIds.push(draft.id);
      if (outcome === 'quota' || outcome === 'transient') break;
    }
    const pendingIds = new Set(queue.filter((draft) => !sentIds.has(draft.id)).map((draft) => draft.id));
    void flushPendingSamples(userId, pendingIds);
    void flushPendingEfforts(userId);
    const exhausted = rejectedIds.length > 0 ? await recordRejections(rejectedIds) : [];
    await forgetRejections([...sentIds]);
    if (sentIds.size === 0 && exhausted.length === 0) return NOTHING_FLUSHED;
    const dropIds = new Set(exhausted);
    await withQueueLock(async () => {
      const latest = await readQueue();
      if (latest === null) return;
      const latestById = new Map(latest.map((draft) => [draft.id, draft]));
      for (const draft of queue) {
        const current = latestById.get(draft.id);
        if (!sentIds.has(draft.id) || current === undefined) continue;
        if (current.perceived_effort !== null && current.perceived_effort !== draft.perceived_effort) {
          await storePendingEffort(draft.id, userId, current.perceived_effort);
        }
      }
      await writeQueue(latest.filter((draft) => !sentIds.has(draft.id) && !dropIds.has(draft.id)));
    });
    if (exhausted.length > 0) {
      await forgetRejections(exhausted);
      await forgetPendingSamples(exhausted);
      await forgetPendingEfforts(exhausted);
      await addDroppedNotice(exhausted.length);
      console.warn('[activityQueue] atividades descartadas após falhas permanentes', exhausted);
    }
    notifyActivitiesChanged();
    return { sent: [...sentIds], dropped: exhausted, unlinkedIds };
  } finally {
    flushing = false;
  }
}
