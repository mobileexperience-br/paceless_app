import { classifySaveError, classifyThrown } from '@/lib/personalSaveError';
import { readProfileCache, storeProfileCache } from '@/lib/profileCache';
import { currentProfileRevision, isCurrentProfile } from '@/lib/profileGuard';
import { parseProfileRow } from '@/lib/profileRow';
import { supabase } from '@/lib/supabase';
import { withTimeout } from '@/lib/timeout';
import type { ProfileRow } from '@/types/database';

export interface LoadedRow {
  row: ProfileRow | null;
  failed: boolean;
  fromCache: boolean;
  offline: boolean;
}

const inflightLoads = new Map<string, Promise<LoadedRow>>();

const RETRY_AFTER_LOGIN_MS = 800;
const UNAUTHORIZED = 401;

export function loadProfileOnce(userId: string): Promise<LoadedRow> {
  const existing = inflightLoads.get(userId);
  if (existing) return existing;
  const request = fetchProfile(userId, currentProfileRevision()).finally(() => {
    inflightLoads.delete(userId);
  });
  inflightLoads.set(userId, request);
  return request;
}

async function cachedOrFailed(userId: string, offline: boolean): Promise<LoadedRow> {
  const cached = await readProfileCache(userId);
  return cached
    ? { row: cached, failed: false, fromCache: true, offline }
    : { row: null, failed: true, fromCache: false, offline };
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export async function fetchProfile(userId: string, since: number, canRetry = true): Promise<LoadedRow> {
  if (!supabase) return await cachedOrFailed(userId, false);
  try {
    const result = await withTimeout(supabase.from('profiles').select('*').eq('id', userId).maybeSingle());
    if (result.error && result.status === UNAUTHORIZED && canRetry) {
      await wait(RETRY_AFTER_LOGIN_MS);
      return await fetchProfile(userId, since, false);
    }
    if (result.error) return await cachedOrFailed(userId, classifySaveError(result.error) === 'offline');
    const row = parseProfileRow(result.data);
    if (row === null) return { row: null, failed: false, fromCache: false, offline: false };
    if (isCurrentProfile(userId, since)) void storeProfileCache(userId, row);
    return { row, failed: false, fromCache: false, offline: false };
  } catch (caught) {
    return await cachedOrFailed(userId, classifyThrown(caught) === 'offline');
  }
}
