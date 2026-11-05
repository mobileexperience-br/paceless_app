import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { useSession } from '@/hooks/useSession';
import { avatarPublicUrl } from '@/lib/avatar';
import { classifySaveError, classifyThrown } from '@/lib/personalSaveError';
import { readProfileCache, storeProfileCache } from '@/lib/profileCache';
import {
  bumpProfileRevision,
  currentProfileRevision,
  isActiveProfileUser,
  isCurrentProfile,
  setActiveProfileUser,
} from '@/lib/profileGuard';
import { parseProfileRow } from '@/lib/profileRow';
import { supabase } from '@/lib/supabase';
import { withTimeout } from '@/lib/timeout';
import type { ProfileRow } from '@/types/database';

export type ProfileRefresh = 'ok' | 'offline' | 'failed';

interface Profile {
  name: string | null;
  email: string | null;
  avatarUrl: string | null;
  profile: ProfileRow | null;
  loading: boolean;
  cached: boolean;
  failed: boolean;
  offline: boolean;
  refreshing: boolean;
  refresh: () => Promise<ProfileRefresh>;
  applyLocal: (changes: Partial<ProfileRow>) => void;
}

interface LoadedRow {
  row: ProfileRow | null;
  failed: boolean;
  fromCache: boolean;
  offline: boolean;
}

interface Loaded extends LoadedRow {
  userId: string;
  seeded: boolean;
}

type Listener = Dispatch<SetStateAction<Loaded | null>>;

const listeners = new Set<Listener>();

const inflightLoads = new Map<string, Promise<LoadedRow>>();

function loadProfileOnce(userId: string): Promise<LoadedRow> {
  const existing = inflightLoads.get(userId);
  if (existing) return existing;
  const request = fetchProfile(userId, currentProfileRevision()).finally(() => {
    inflightLoads.delete(userId);
  });
  inflightLoads.set(userId, request);
  return request;
}

function nonEmpty(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

async function cachedOrFailed(userId: string, offline: boolean): Promise<LoadedRow> {
  const cached = await readProfileCache(userId);
  return cached
    ? { row: cached, failed: false, fromCache: true, offline }
    : { row: null, failed: true, fromCache: false, offline };
}

const RETRY_AFTER_LOGIN_MS = 800;
const UNAUTHORIZED = 401;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function fetchProfile(userId: string, since: number, canRetry = true): Promise<LoadedRow> {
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

export function useProfile(): Profile {
  const { user } = useSession();
  const userId = user?.id ?? null;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const currentUserId = useRef<string | null>(userId);
  const loadedRef = useRef<Loaded | null>(null);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  useEffect(() => {
    currentUserId.current = userId;
    setActiveProfileUser(userId);
  }, [userId]);

  useEffect(() => {
    loadedRef.current = loaded;
  }, [loaded]);

  useEffect(() => {
    listeners.add(setLoaded);
    return (): void => {
      listeners.delete(setLoaded);
    };
  }, []);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    void readProfileCache(userId).then((cached) => {
      if (!active || cached === null) return;
      setLoaded((previous) =>
        previous?.userId === userId
          ? previous
          : { userId, row: cached, failed: false, fromCache: true, offline: false, seeded: true },
      );
    });
    void loadProfileOnce(userId).then((loadedRow) => {
      if (active) setLoaded({ userId, ...loadedRow, seeded: false });
    });
    return (): void => {
      active = false;
    };
  }, [userId]);

  const refresh = useCallback(async (): Promise<ProfileRefresh> => {
    if (!userId) return 'failed';
    const since = currentProfileRevision();
    setRefreshing(true);
    try {
      const loadedRow = await fetchProfile(userId, since);
      if (loadedRow.failed || loadedRow.fromCache) return loadedRow.offline ? 'offline' : 'failed';
      if (currentUserId.current !== userId || !isActiveProfileUser(userId)) return 'failed';
      if (currentProfileRevision() !== since) return 'ok';
      const next: Loaded = { userId, ...loadedRow, seeded: false };
      listeners.forEach((listener) => {
        listener(next);
      });
      return 'ok';
    } finally {
      setRefreshing(false);
    }
  }, [userId]);

  const current = loaded?.userId === userId ? loaded : null;
  const profile = current?.row ?? null;

  const applyLocal = useCallback((changes: Partial<ProfileRow>): void => {
    if (!userId) return;
    const previous = loadedRef.current;
    if (previous?.userId !== userId || previous.row === null) return;
    const row: ProfileRow = { ...previous.row, ...changes };
    bumpProfileRevision();
    if (isActiveProfileUser(userId)) void storeProfileCache(userId, row);
    const apply = (state: Loaded | null): Loaded | null =>
      state?.userId === userId && state.row !== null
        ? {
            ...state,
            row,
            failed: false,
            fromCache: state.seeded ? state.fromCache : false,
            offline: false,
          }
        : state;
    listeners.forEach((listener) => {
      listener(apply);
    });
  }, [userId]);

  return {
    applyLocal,
    name: nonEmpty(profile?.name) ?? nonEmpty(user?.user_metadata['name']),
    email: nonEmpty(user?.email),
    avatarUrl: avatarPublicUrl(profile?.avatar_path ?? null),
    profile,
    loading: userId !== null && (current === null || current.seeded),
    cached: current?.fromCache ?? false,
    failed: current?.failed ?? false,
    offline: current?.offline ?? false,
    refreshing,
    refresh,
  };
}
