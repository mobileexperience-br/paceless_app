import { pickRunDays } from '@/supabase/functions/_shared/plan/days';
import { eligibleLevels, type EligibleLevel } from '@/supabase/functions/_shared/plan/types';
import { maxRunSessions } from '@/supabase/functions/_shared/plan/tables';
import { isoDaysFrom } from '@/lib/reminderTime';
import type { Weekday } from '@/lib/trainingDayCombos';
import type { OnboardingAnswers } from '@/types/onboarding';

export interface ReminderContext {
  level: OnboardingAnswers['level'] | null;
  trainingDays: readonly number[];
  hasActivePlan: boolean;
}

function isEligibleLevel(level: OnboardingAnswers['level'] | null): level is EligibleLevel {
  return level !== null && (eligibleLevels as readonly string[]).includes(level);
}

export function reminderDaysFor({ level, trainingDays, hasActivePlan }: ReminderContext): Weekday[] {
  if (!hasActivePlan || !isEligibleLevel(level)) return [];
  return isoDaysFrom(pickRunDays(trainingDays, maxRunSessions[level]));
}
