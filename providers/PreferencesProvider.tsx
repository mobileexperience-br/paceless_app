import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { useSession } from '@/hooks/useSession';
import { parseProfileRow } from '@/lib/profileRow';
import { loadPreferences, savePreferences } from '@/lib/preferencesStorage';
import { supabase } from '@/lib/supabase';
import { withTimeout } from '@/lib/timeout';
import {
  defaultPreferences,
  type DistanceUnit,
  type Preferences,
  type ThemePreference,
} from '@/types/preferences';

export interface PreferencesValue extends Preferences {
  error: string | null;
  hydrated: boolean;
  setDistanceUnit: (unit: DistanceUnit) => Promise<void>;
  setTheme: (theme: ThemePreference) => Promise<void>;
  setMaxHeartRate: (value: number | null) => Promise<void>;
  clearError: () => void;
}

const SAVE_ERROR = 'Não foi possível salvar a preferência. Tente novamente.';

export const PreferencesContext = createContext<PreferencesValue | null>(null);

async function fetchPreferences(userId: string): Promise<Preferences | null> {
  if (!supabase) return null;
  try {
    const result = await withTimeout(
      supabase.from('profiles').select('id,created_at,updated_at,distance_unit,theme,max_heart_rate').eq('id', userId).maybeSingle(),
    );
    if (result.error) return null;
    const raw: unknown = result.data;
    const row = parseProfileRow(raw);
    return row
      ? { distanceUnit: row.distance_unit, theme: row.theme, maxHeartRate: row.max_heart_rate }
      : null;
  } catch {
    return null;
  }
}

async function pushPreferences(userId: string, patch: Partial<Preferences>): Promise<boolean> {
  if (!supabase) return false;
  try {
    const result = await withTimeout(
      supabase
        .from('profiles')
        .update({
          ...(patch.distanceUnit !== undefined && { distance_unit: patch.distanceUnit }),
          ...(patch.theme !== undefined && { theme: patch.theme }),
          ...(patch.maxHeartRate !== undefined && { max_heart_rate: patch.maxHeartRate }),
        })
        .eq('id', userId)
        .select('id'),
    );
    const rows: unknown = result.data;
    return !result.error && Array.isArray(rows) && rows.length > 0;
  } catch {
    return false;
  }
}

function withoutKeys(edits: Partial<Preferences>, patch: Partial<Preferences>): Partial<Preferences> {
  const dropped = new Set<string>(Object.keys(patch));
  return Object.fromEntries(Object.entries(edits).filter(([key]) => !dropped.has(key)));
}

function revertPatch(
  current: Preferences,
  previous: Preferences,
  patch: Partial<Preferences>,
): Preferences {
  return {
    distanceUnit:
      patch.distanceUnit !== undefined && current.distanceUnit === patch.distanceUnit
        ? previous.distanceUnit
        : current.distanceUnit,
    theme:
      patch.theme !== undefined && current.theme === patch.theme ? previous.theme : current.theme,
    maxHeartRate:
      patch.maxHeartRate !== undefined && current.maxHeartRate === patch.maxHeartRate
        ? previous.maxHeartRate
        : current.maxHeartRate,
  };
}

export function PreferencesProvider({ children }: { children: ReactNode }): ReactElement {
  const { user } = useSession();
  const userId = user?.id ?? null;
  const [preferences, setPreferences] = useState<Preferences>(defaultPreferences);
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const latest = useRef<Preferences>(defaultPreferences);
  const editedSinceFetch = useRef<Partial<Preferences>>({});
  const previousUserId = useRef<string | null>(null);

  const apply = useCallback((next: Preferences): void => {
    latest.current = next;
    setPreferences(next);
  }, []);

  useEffect(() => {
    let active = true;
    void loadPreferences().then((cached) => {
      if (!active) return;
      apply(cached);
      setHydrated(true);
    });
    return (): void => {
      active = false;
    };
  }, [apply]);

  useEffect(() => {
    if (previousUserId.current !== userId) {
      if (previousUserId.current !== null) {
        apply(defaultPreferences);
        void savePreferences(defaultPreferences);
      }
      previousUserId.current = userId;
    }
    if (!userId) return;
    let active = true;
    editedSinceFetch.current = {};
    void fetchPreferences(userId).then((remote) => {
      if (!active || !remote) return;
      const merged = { ...remote, ...editedSinceFetch.current };
      apply(merged);
      void savePreferences(merged);
    }).catch(() => undefined);
    return (): void => {
      active = false;
    };
  }, [userId, apply]);

  const update = useCallback(
    async (patch: Partial<Preferences>): Promise<void> => {
      const previous = latest.current;
      const next = { ...previous, ...patch };
      setError(null);
      editedSinceFetch.current = { ...editedSinceFetch.current, ...patch };
      apply(next);
      void savePreferences(next);
      if (!userId) return;
      if (await pushPreferences(userId, patch)) return;
      const reverted = revertPatch(latest.current, previous, patch);
      editedSinceFetch.current = withoutKeys(editedSinceFetch.current, patch);
      apply(reverted);
      void savePreferences(reverted);
      setError(SAVE_ERROR);
    },
    [userId, apply],
  );

  const clearError = useCallback((): void => {
    setError(null);
  }, []);

  const setDistanceUnit = useCallback(
    (distanceUnit: DistanceUnit): Promise<void> => update({ distanceUnit }),
    [update],
  );
  const setTheme = useCallback(
    (theme: ThemePreference): Promise<void> => update({ theme }),
    [update],
  );
  const setMaxHeartRate = useCallback(
    (maxHeartRate: number | null): Promise<void> => update({ maxHeartRate }),
    [update],
  );

  const value = useMemo<PreferencesValue>(
    () => ({ ...preferences, error, hydrated, setDistanceUnit, setTheme, setMaxHeartRate, clearError }),
    [preferences, error, hydrated, setDistanceUnit, setTheme, setMaxHeartRate, clearError],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}
