import type { PlanDraft } from '@/lib/planDraft';
import { trainingDaysFor, type TrainingDayComboId } from '@/lib/trainingDayCombos';
import { supabase } from '@/lib/supabase';
import { withTimeout } from '@/lib/timeout';
import type { ProfileRow } from '@/types/database';

export type PlanSettingsValues = Pick<
  ProfileRow,
  'goal' | 'level' | 'days_per_week' | 'training_days' | 'strength'
>;

export function settingsFromDraft(draft: PlanDraft, days: TrainingDayComboId): PlanSettingsValues {
  return {
    goal: draft.goal,
    level: draft.level,
    days_per_week: draft.daysPerWeek,
    training_days: [...trainingDaysFor(days)],
    strength: draft.strength,
  };
}

export function settingsFromProfile(row: ProfileRow): PlanSettingsValues {
  return {
    goal: row.goal,
    level: row.level,
    days_per_week: row.days_per_week,
    training_days: row.training_days,
    strength: row.strength,
  };
}

export async function writePlanSettings(userId: string, values: PlanSettingsValues): Promise<boolean> {
  if (!supabase) return false;
  try {
    const result = await withTimeout(
      supabase.from('profiles').update(values).eq('id', userId).select('id'),
    );
    const rows: unknown = result.data;
    return !result.error && Array.isArray(rows) && rows.length > 0;
  } catch {
    return false;
  }
}
