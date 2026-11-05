import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { useSession } from '@/hooks/useSession';
import { avatarPublicUrl } from '@/lib/avatar';
import { parseProfileRow } from '@/lib/profileRow';
import { readProfileCache, storeProfileCache } from '@/lib/profileCache';
import { supabase } from '@/lib/supabase';
import { withTimeout } from '@/lib/timeout';
import type { ProfileRow } from '@/types/database';

interface Profile {
  name: string | null;
  email: string | null;
  avatarUrl: string | null;
  profile: ProfileRow | null;
  loading: boolean;
  failed: boolean;
  refreshing: boolean;
  refresh: () => Promise<void>;
  applyLocal: (changes: Partial<ProfileRow>) => void;
}

interface LoadedRow {
  row: ProfileRow | null;
  failed: boolean;
  fromCache: boolean;
}

interface Loaded extends LoadedRow {
  userId: string;
}

type Listener = Dispatch<SetStateAction<Loaded | null>>;

const listeners = new Set<Listener>();

const inflightLoads = new Map<string, Promise<LoadedRow>>();

function loadProfileOnce(userId: string): Promise<LoadedRow> {
  const existing = inflightLoads.get(userId);
  if (existing) return existing;
  const request = fetchProfile(userId).finally(() => {
    inflightLoads.delete(userId);
  });
  inflightLoads.set(userId, request);
  return request;
}

function nonEmpty(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

async function cachedOrFailed(userId: string): Promise<LoadedRow> {
  const cached = await readProfileCache(userId);
  return cached ? { row: cached, failed: false, fromCache: true } : { row: null, failed: true, fromCache: false };
}

const RETRY_AFTER_LOGIN_MS = 800;
const UNAUTHORIZED = 401;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function fetchProfile(userId: string, canRetry = true): Promise<LoadedRow> {
  if (!supabase) return await cachedOrFailed(userId);
  try {
    const result = await withTimeout(supabase.from('profiles').select('*').eq('id', userId).maybeSingle());
    if (result.error && result.status === UNAUTHORIZED && canRetry) {
      await wait(RETRY_AFTER_LOGIN_MS);
      return await fetchProfile(userId, false);
    }
    if (result.error) return await cachedOrFailed(userId);
    const row = parseProfileRow(result.data);
    if (row) void storeProfileCache(userId, row);
    return { row, failed: false, fromCache: false };
  } catch {
    return await cachedOrFailed(userId);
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
    void loadProfileOnce(userId).then((loadedRow) => {
      if (active) setLoaded({ userId, ...loadedRow });
    });
    return (): void => {
      active = false;
    };
  }, [userId]);

  const refresh = useCallback(async (): Promise<void> => {
    if (!userId) return;
    setRefreshing(true);
    try {
      const loadedRow = await fetchProfile(userId);
      if (loadedRow.failed || loadedRow.fromCache) return;
      const next: Loaded = { userId, ...loadedRow };
      if (currentUserId.current !== userId) return;
      listeners.forEach((listener) => {
        listener(next);
      });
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
    void storeProfileCache(userId, row);
    const apply = (state: Loaded | null): Loaded | null =>
      state?.userId === userId && state.row !== null ? { ...state, row, failed: false, fromCache: false } : state;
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
    loading: userId !== null && current === null,
    failed: current?.failed ?? false,
    refreshing,
    refresh,
  };
}
