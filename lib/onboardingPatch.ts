import { trainingDaysFor } from '@/lib/trainingDayCombos';
import type { ProfileRow } from '@/types/database';
import type { OnboardingStepKey, PartialOnboardingAnswers } from '@/types/onboarding';

export type ProfilePatch = Partial<Pick<ProfileRow, 'goal' | 'level' | 'days_per_week' | 'training_days' | 'strength'>>;

export function patchForStep(key: OnboardingStepKey, answers: PartialOnboardingAnswers): ProfilePatch | null {
  switch (key) {
    case 'goal':
      return answers.goal ? { goal: answers.goal } : null;
    case 'level':
      return answers.level ? { level: answers.level } : null;
    case 'strength':
      return answers.strength ? { strength: answers.strength } : null;
    case 'daysPerWeek':
      if (!answers.daysPerWeek) return null;
      return answers.trainingDays
        ? { days_per_week: answers.daysPerWeek }
        : { days_per_week: answers.daysPerWeek, training_days: [] };
    case 'trainingDays':
      return answers.trainingDays ? { training_days: [...trainingDaysFor(answers.trainingDays)] } : null;
  }
}
