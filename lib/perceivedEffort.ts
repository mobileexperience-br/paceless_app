import AsyncStorage from '@react-native-async-storage/async-storage';
import { isPerceivedEffort, isRecord, type PerceivedEffort } from '@/lib/activities';
import { supabase } from '@/lib/supabase';

export const PENDING_EFFORTS_KEY = 'paceless:pending-efforts';

const UPDATE_TIMEOUT_MS = 10000;

export const perceivedEffortOptions: readonly PerceivedEffort[] = [
  'very_easy',
  'easy',
  'moderate',
  'hard',
  'very_hard',
];

export const perceivedEffortLabels: Record<PerceivedEffort, string> = {
  very_easy: 'Muito leve',
  easy: 'Leve',
  moderate: 'Moderado',
  hard: 'Difícil',
  very_hard: 'Muito difícil',
};

export type EffortSaveResult = 'saved' | 'queued' | 'failed';

export async function updateEffort(activityId: string, effort: PerceivedEffort): Promise<boolean> {
  if (!supabase) return false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => {
      resolve(false);
    }, UPDATE_TIMEOUT_MS);
  });
  const request = (async (): Promise<boolean> => {
    try {
      const { data, error } = await supabase
        .from('activities')
        .update({ perceived_effort: effort })
        .eq('id', activityId)
        .select('id');
      return error === null && data.length === 1;
    } catch {
      return false;
    }
  })();
  const updated = await Promise.race([request, timeout]);
  clearTimeout(timer);
  return updated;
}

interface PendingEffort {
  userId: string;
  effort: PerceivedEffort;
}

type PendingEfforts = Record<string, PendingEffort>;

function parsePendingEffort(value: unknown): PendingEffort | null {
  if (!isRecord(value)) return null;
  const userId = value['userId'];
  const effort = value['effort'];
  if (typeof userId !== 'string' || !isPerceivedEffort(effort)) return null;
  return { userId, effort };
}

async function readPendingEfforts(): Promise<PendingEfforts | null> {
  try {
    const stored = await AsyncStorage.getItem(PENDING_EFFORTS_KEY);
    if (stored === null) return {};
    const parsed: unknown = JSON.parse(stored);
    if (!isRecord(parsed)) return {};
    const efforts: PendingEfforts = {};
    for (const [activityId, value] of Object.entries(parsed)) {
      const entry = parsePendingEffort(value);
      if (entry) efforts[activityId] = entry;
    }
    return efforts;
  } catch {
    return null;
  }
}

async function writePendingEfforts(efforts: PendingEfforts): Promise<boolean> {
  try {
    if (Object.keys(efforts).length === 0) await AsyncStorage.removeItem(PENDING_EFFORTS_KEY);
    else await AsyncStorage.setItem(PENDING_EFFORTS_KEY, JSON.stringify(efforts));
    return true;
  } catch {
    return false;
  }
}

let effortLock: Promise<unknown> = Promise.resolve();

function withEffortLock<T>(job: () => Promise<T>): Promise<T> {
  const run = effortLock.then(job, job);
  effortLock = run.catch(() => undefined);
  return run;
}

export async function storePendingEffort(activityId: string, userId: string, effort: PerceivedEffort): Promise<boolean> {
  return withEffortLock(async () => {
    const pending = await readPendingEfforts();
    if (pending === null) return false;
    return writePendingEfforts({ ...pending, [activityId]: { userId, effort } });
  });
}

export async function hasPendingEffortsFor(userId: string): Promise<boolean> {
  const efforts = await readPendingEfforts();
  return efforts !== null && Object.values(efforts).some((entry) => entry.userId === userId);
}

export async function forgetPendingEfforts(activityIds: readonly string[]): Promise<void> {
  await withEffortLock(async () => {
    const pending = await readPendingEfforts();
    if (pending === null) return;
    const remaining = Object.fromEntries(Object.entries(pending).filter(([id]) => !activityIds.includes(id)));
    await writePendingEfforts(remaining);
  });
}

export async function clearPendingEffortsFor(userId: string): Promise<void> {
  await withEffortLock(async () => {
    const pending = await readPendingEfforts();
    if (pending === null) return;
    const remaining = Object.fromEntries(Object.entries(pending).filter(([, entry]) => entry.userId !== userId));
    await writePendingEfforts(remaining);
  });
}

let flushing = false;

async function sendPendingEfforts(userId: string): Promise<boolean> {
  const pending = await readPendingEfforts();
  if (pending === null) return false;
  const sent: [string, PerceivedEffort][] = [];
  for (const [activityId, entry] of Object.entries(pending)) {
    if (entry.userId !== userId) continue;
    if (await updateEffort(activityId, entry.effort)) sent.push([activityId, entry.effort]);
  }
  const latest = await readPendingEfforts();
  if (latest === null) return sent.length > 0;
  const remaining = Object.fromEntries(
    Object.entries(latest).filter(
      ([activityId, entry]) => !sent.some(([sentId, effort]) => sentId === activityId && effort === entry.effort),
    ),
  );
  await writePendingEfforts(remaining);
  return sent.length > 0;
}

export async function flushPendingEfforts(userId: string): Promise<boolean> {
  if (flushing || !supabase) return false;
  flushing = true;
  try {
    return await withEffortLock(() => sendPendingEfforts(userId));
  } finally {
    flushing = false;
  }
}
