import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useActivePlan } from '@/hooks/useActivePlan';
import { useSession } from '@/hooks/useSession';
import {
  fetchNotificationSettings,
  upsertNotificationSettings,
} from '@/lib/notificationSettings';
import { registerPushToken } from '@/lib/pushTokens';
import { isReminderActive } from '@/lib/platform/reminderPermission';
import {
  cancelReminders,
  getReminderPermission,
  requestReminderPermission,
  scheduleReminders,
} from '@/lib/platform/reminders';
import { noPlanReminderMessage } from '@/lib/reminderCopy';
import { reminderDaysFor, runSlotsOf } from '@/lib/reminderDays';
import { formatReminderTime, parseReminderTime } from '@/lib/reminderTime';
import type { Weekday } from '@/lib/trainingDayCombos';
import type { ReminderPermission, ReminderTime } from '@/types/notifications';

export interface UseNotificationSettings {
  loading: boolean;
  enabled: boolean;
  time: ReminderTime;
  days: readonly Weekday[];
  permission: ReminderPermission;
  saving: boolean;
  error: string | null;
  toggle: (next: boolean) => Promise<void>;
  changeTime: (next: ReminderTime) => void;
}

interface SavedSettings {
  enabled: boolean;
  time: ReminderTime;
}

const defaultSettings: SavedSettings = { enabled: false, time: { hour: 7, minute: 0 } };
const saveError = 'Não foi possível salvar. Tente novamente.';
const debounceMs = 600;

export function useNotificationSettings(): UseNotificationSettings {
  const { user } = useSession();
  const userId = user?.id ?? null;
  const { plan, loading: planLoading, error: planError } = useActivePlan();
  const days = useMemo(() => reminderDaysFor(runSlotsOf(plan)), [plan]);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedSettings>(defaultSettings);
  const [enabled, setEnabled] = useState(false);
  const [time, setTime] = useState<ReminderTime>(defaultSettings.time);
  const [permission, setPermission] = useState<ReminderPermission>('undetermined');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingTime = useRef<ReminderTime | null>(null);
  const persistRef = useRef<(value: ReminderTime) => Promise<void>>(() => Promise.resolve());

  useEffect(() => {
    if (!userId) return;
    let active = true;
    void Promise.all([fetchNotificationSettings(userId), getReminderPermission()]).then(
      ([row, current]) => {
        if (!active) return;
        const next: SavedSettings = row
          ? { enabled: row.training_reminders, time: parseReminderTime(row.reminder_time) }
          : defaultSettings;
        setSaved(next);
        setEnabled(next.enabled && current === 'granted');
        setTime(next.time);
        setPermission(current);
        setLoadedFor(userId);
      },
    );
    return (): void => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state): void => {
      if (state === 'active') void getReminderPermission().then(setPermission);
    });
    return (): void => {
      subscription.remove();
    };
  }, []);

  const clearPending = useCallback((): void => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    pendingTime.current = null;
  }, []);

  const persistTime = useCallback(
    async (value: ReminderTime): Promise<void> => {
      if (!userId || planError !== null) return;
      setSaving(true);
      const ok = await upsertNotificationSettings(userId, {
        training_reminders: true,
        reminder_time: formatReminderTime(value),
        training_days: [...days],
      });
      setSaving(false);
      if (!ok) {
        setEnabled(saved.enabled);
        setTime(saved.time);
        setError(saveError);
        return;
      }
      setSaved({ enabled: true, time: value });
      await scheduleReminders({ enabled: true, time: value, days });
    },
    [userId, days, saved, planError],
  );

  useEffect(() => {
    persistRef.current = persistTime;
  }, [persistTime]);

  useEffect(() => {
    return (): void => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      if (pendingTime.current) void persistRef.current(pendingTime.current);
      pendingTime.current = null;
    };
  }, []);

  const toggle = useCallback(
    async (next: boolean): Promise<void> => {
      if (saving || !userId) return;
      if (planError !== null || (next && days.length === 0)) {
        setError(planError ?? noPlanReminderMessage);
        return;
      }
      clearPending();
      setError(null);
      if (next && permission !== 'granted') {
        const result = await requestReminderPermission();
        setPermission(result);
        if (result !== 'granted') return;
        void registerPushToken(userId);
      }
      setSaving(true);
      const ok = await upsertNotificationSettings(userId, {
        training_reminders: next,
        reminder_time: formatReminderTime(time),
        training_days: [...days],
      });
      setSaving(false);
      if (!ok) {
        setEnabled(saved.enabled);
        setError(saveError);
        return;
      }
      setEnabled(next);
      setSaved({ enabled: next, time });
      if (next) {
        await scheduleReminders({ enabled: true, time, days });
      } else {
        await cancelReminders();
      }
    },
    [saving, userId, clearPending, permission, time, days, saved, planError],
  );

  const changeTime = useCallback(
    (next: ReminderTime): void => {
      if (planError !== null) {
        setError(planError);
        return;
      }
      clearPending();
      setTime(next);
      setError(null);
      pendingTime.current = enabled ? next : null;
      timer.current = setTimeout(() => {
        timer.current = null;
        pendingTime.current = null;
        if (enabled) void persistTime(next);
      }, debounceMs);
    },
    [clearPending, enabled, persistTime, planError],
  );

  return {
    loading: planLoading || (userId !== null && loadedFor !== userId),
    enabled: isReminderActive(enabled, permission),
    time,
    days,
    permission,
    saving,
    error: error ?? planError,
    toggle,
    changeTime,
  };
}
