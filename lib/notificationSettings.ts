import {
  cancelReminders,
  requestReminderPermission,
  scheduleReminders,
} from '@/lib/platform/reminders';
import { reminderDaysFor, runSlotsOf } from '@/lib/reminderDays';
import { registerPushToken } from '@/lib/pushTokens';
import { fetchActivePlan } from '@/lib/planQueries';
import { deviceTimezone, formatReminderTime, isoDaysFrom, parseReminderTime } from '@/lib/reminderTime';
import { supabase } from '@/lib/supabase';
import { withTimeout } from '@/lib/timeout';
import type { Weekday } from '@/lib/trainingDayCombos';
import type { NotificationSettingsRow, ReminderPermission } from '@/types/notifications';

export interface NotificationSettingsPatch {
  training_reminders: boolean;
  reminder_time: string;
  training_days: number[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseSettingsRow(raw: unknown): NotificationSettingsRow | null {
  if (!isRecord(raw)) return null;
  const userId = raw['user_id'];
  const reminders = raw['training_reminders'];
  const time = raw['reminder_time'];
  const days = raw['training_days'];
  const timezone = raw['timezone'];
  if (
    typeof userId !== 'string' ||
    typeof reminders !== 'boolean' ||
    typeof time !== 'string' ||
    typeof timezone !== 'string' ||
    !Array.isArray(days)
  ) {
    return null;
  }
  return {
    user_id: userId,
    training_reminders: reminders,
    reminder_time: time,
    training_days: days.filter((item): item is number => typeof item === 'number'),
    timezone,
  };
}

type SettingsLookup = { ok: true; row: NotificationSettingsRow | null } | { ok: false };

async function lookupNotificationSettings(userId: string): Promise<SettingsLookup> {
  if (!supabase) return { ok: false };
  try {
    const result = await supabase
      .from('notification_settings')
      .select('user_id, training_reminders, reminder_time, training_days, timezone')
      .eq('user_id', userId)
      .maybeSingle();
    if (result.error) return { ok: false };
    const raw: unknown = result.data;
    return { ok: true, row: parseSettingsRow(raw) };
  } catch {
    return { ok: false };
  }
}

export async function fetchNotificationSettings(userId: string): Promise<NotificationSettingsRow | null> {
  const lookup = await lookupNotificationSettings(userId);
  return lookup.ok ? lookup.row : null;
}

export async function upsertNotificationSettings(
  userId: string,
  patch: NotificationSettingsPatch,
): Promise<boolean> {
  if (!supabase) return false;
  try {
    const result = await supabase
      .from('notification_settings')
      .upsert({ user_id: userId, ...patch, timezone: deviceTimezone() }, { onConflict: 'user_id' })
      .select('user_id');
    const rows: unknown = result.data;
    return !result.error && Array.isArray(rows) && rows.length > 0;
  } catch {
    return false;
  }
}

export async function upsertDeviceTimezone(userId: string): Promise<void> {
  if (!supabase) return;
  try {
    await supabase
      .from('notification_settings')
      .upsert({ user_id: userId, timezone: deviceTimezone() }, { onConflict: 'user_id' });
  } catch {
    return;
  }
}

export async function planReminderDays(): Promise<Weekday[] | null> {
  try {
    const plan = await withTimeout(fetchActivePlan());
    return reminderDaysFor(runSlotsOf(plan));
  } catch {
    return null;
  }
}

export async function offerReminderPermission(
  userId: string,
  days: readonly Weekday[],
): Promise<ReminderPermission | null> {
  if (!supabase) return null;
  try {
    const lookup = await lookupNotificationSettings(userId);
    const permission = await requestReminderPermission();
    if (lookup.ok && lookup.row === null) {
      await upsertNotificationSettings(userId, {
        training_reminders: permission === 'granted',
        reminder_time: '07:00',
        training_days: [...days],
      });
    }
    return permission;
  } catch {
    return null;
  }
}

function sameDays(stored: readonly number[], days: readonly number[]): boolean {
  return isoDaysFrom(stored).join(',') === isoDaysFrom(days).join(',');
}

function timezoneIsStale(row: NotificationSettingsRow): boolean {
  return row.timezone !== deviceTimezone();
}

export async function syncReminders(userId: string, days: readonly Weekday[]): Promise<void> {
  const lookup = await lookupNotificationSettings(userId);
  if (!lookup.ok) return;
  const row = lookup.row;
  if (!row?.training_reminders) {
    await cancelReminders();
    if (row === null || timezoneIsStale(row)) await upsertDeviceTimezone(userId);
    return;
  }
  const time = parseReminderTime(row.reminder_time);
  await scheduleReminders({ enabled: true, time, days: [...days] });
  if (!sameDays(row.training_days, days) || timezoneIsStale(row)) {
    await upsertNotificationSettings(userId, {
      training_reminders: true,
      reminder_time: formatReminderTime(time),
      training_days: [...days],
    });
  }
}

export async function applyReminderSettings(userId: string): Promise<void> {
  const days = await planReminderDays();
  if (days === null) return;
  const permission = await offerReminderPermission(userId, days);
  if (permission === 'granted') void registerPushToken(userId);
  await syncReminders(userId, days).catch(() => undefined);
}
