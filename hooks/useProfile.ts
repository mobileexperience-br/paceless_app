import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { useSession } from '@/hooks/useSession';
import { avatarPublicUrl } from '@/lib/avatar';
import { readProfileCache, storeProfileCache } from '@/lib/profileCache';
import { fetchProfile, loadProfileOnce, type LoadedRow } from '@/lib/profileFetch';
import {
  bumpProfileRevision,
  currentProfileRevision,
  isActiveProfileUser,
  setActiveProfileUser,
} from '@/lib/profileGuard';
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

interface Loaded extends LoadedRow {
  userId: string;
  seeded: boolean;
}

type Listener = Dispatch<SetStateAction<Loaded | null>>;

const listeners = new Set<Listener>();

function nonEmpty(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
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
    const loadCurrent = (): Promise<void> => {
      const since = currentProfileRevision();
      return loadProfileOnce(userId).then((loadedRow) => {
        if (!active || !isActiveProfileUser(userId)) return undefined;
        if (currentProfileRevision() !== since) return loadCurrent();
        setLoaded({ userId, ...loadedRow, seeded: false });
        return undefined;
      });
    };
    void loadCurrent();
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
            row: { ...state.row, ...changes },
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
