import { pickRunDays } from '@/supabase/functions/_shared/plan/days';
import { maxRunSessions } from '@/supabase/functions/_shared/plan/tables';
import { isoDaysFrom } from '@/lib/reminderTime';
import type { Weekday } from '@/lib/trainingDayCombos';

export function reminderDaysFor(trainingDays: readonly number[]): Weekday[] {
  return isoDaysFrom(pickRunDays(trainingDays, maxRunSessions.beginner));
}
