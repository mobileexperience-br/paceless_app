import AsyncStorage from '@react-native-async-storage/async-storage';
import { isRecord } from '@/lib/activities';

export const ACTIVITY_REJECTIONS_KEY = 'paceless:activity-rejections';

export const MAX_ACTIVITY_REJECTIONS = 3;

type Rejections = Record<string, number>;

async function readRejections(): Promise<Rejections> {
  try {
    const stored = await AsyncStorage.getItem(ACTIVITY_REJECTIONS_KEY);
    if (stored === null) return {};
    const parsed: unknown = JSON.parse(stored);
    if (!isRecord(parsed)) return {};
    const counts: Rejections = {};
    for (const [id, value] of Object.entries(parsed)) {
      if (typeof value === 'number') counts[id] = value;
    }
    return counts;
  } catch {
    return {};
  }
}

async function writeRejections(counts: Rejections): Promise<void> {
  try {
    if (Object.keys(counts).length === 0) await AsyncStorage.removeItem(ACTIVITY_REJECTIONS_KEY);
    else await AsyncStorage.setItem(ACTIVITY_REJECTIONS_KEY, JSON.stringify(counts));
  } catch {
    return;
  }
}

export async function recordRejections(ids: readonly string[]): Promise<string[]> {
  const counts = await readRejections();
  const exhausted: string[] = [];
  for (const id of ids) {
    const next = (counts[id] ?? 0) + 1;
    counts[id] = next;
    if (next >= MAX_ACTIVITY_REJECTIONS) exhausted.push(id);
  }
  await writeRejections(counts);
  return exhausted;
}

export async function forgetRejections(ids: readonly string[]): Promise<void> {
  const counts = await readRejections();
  await writeRejections(Object.fromEntries(Object.entries(counts).filter(([id]) => !ids.includes(id))));
}

export async function clearRejections(): Promise<void> {
  try {
    await AsyncStorage.removeItem(ACTIVITY_REJECTIONS_KEY);
  } catch {
    return;
  }
}
