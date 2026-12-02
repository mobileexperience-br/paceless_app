import { effectiveRunDays } from '@/lib/planRunDays';
import { trainingDaysFor, type TrainingDayComboId } from '@/lib/trainingDayCombos';
import type { PlanSummary } from '@/hooks/useGeneratePlan';
import type { OnboardingAnswers } from '@/types/onboarding';

interface PlanStructureInput {
  trainingDays: TrainingDayComboId | null;
  strength: OnboardingAnswers['strength'] | null;
  level: OnboardingAnswers['level'] | null;
}

export interface PlanStructureFacts {
  runDays: number[];
  strengthDay: number | null;
  walkRun: boolean;
}

export const shortDayNames: Readonly<Record<number, string>> = {
  1: 'seg',
  2: 'ter',
  3: 'qua',
  4: 'qui',
  5: 'sex',
  6: 'sáb',
  7: 'dom',
};

export const dayNames: Readonly<Record<number, string>> = {
  1: 'segunda',
  2: 'terça',
  3: 'quarta',
  4: 'quinta',
  5: 'sexta',
  6: 'sábado',
  7: 'domingo',
};

const dayPrepositions: Readonly<Record<number, string>> = {
  1: 'na',
  2: 'na',
  3: 'na',
  4: 'na',
  5: 'na',
  6: 'no',
  7: 'no',
};

const weekDays: readonly number[] = [1, 2, 3, 4, 5, 6, 7];

export function joinDayNames(names: readonly string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} e ${names.at(-1) ?? ''}`;
}

export function dayPhrase(day: number): string {
  return `${dayPrepositions[day] ?? ''} ${dayNames[day] ?? ''}`;
}

export function weeksLabel(count: number): string {
  return count === 1 ? '1 semana' : `${String(count)} semanas`;
}

export function hasLockedWeeks(summary: PlanSummary): boolean {
  return summary.tier === 'free' && summary.fullWeeks > summary.weeks;
}

function nextDay(day: number): number {
  return (day % 7) + 1;
}

function strengthScore(day: number, runDays: readonly number[], betweenRuns: boolean): number {
  const first = runDays[0] ?? 0;
  const longDay = runDays.at(-1) ?? 0;
  const beforeLongRun = nextDay(day) === longDay ? 2 : 0;
  const afterLongRun = day === nextDay(longDay) ? 1 : 0;
  const beforeFirstRun = betweenRuns && day < first ? 1 : 0;
  return beforeLongRun + afterLongRun + beforeFirstRun;
}

export function strengthDaysFor(trainingDays: readonly number[], runDays: readonly number[]): number[] {
  if (runDays.length === 0) return [];
  const spare = trainingDays.filter((day) => !runDays.includes(day));
  const rest = weekDays.filter((day) => !trainingDays.includes(day));
  const pool = (spare.length > 0 ? spare : rest).sort((a, b) => a - b);
  const first = runDays[0] ?? 0;
  const last = runDays.at(-1) ?? 0;
  const betweenRuns = pool.some((day) => day > first && day < last);
  const best = pool.reduce<number | null>((chosen, day) => {
    if (chosen === null) return day;
    return strengthScore(day, runDays, betweenRuns) < strengthScore(chosen, runDays, betweenRuns) ? day : chosen;
  }, null);
  return best === null ? [] : [best];
}

export function planStructureFacts({ trainingDays, strength, level }: PlanStructureInput): PlanStructureFacts {
  const runDays = trainingDays === null ? [] : effectiveRunDays(trainingDays);
  const strengthDay =
    strength === 'yes' && trainingDays !== null
      ? (strengthDaysFor([...trainingDaysFor(trainingDays)], runDays).at(0) ?? null)
      : null;
  return {
    runDays,
    strengthDay,
    walkRun: level === 'total_beginner' || level === 'beginner',
  };
}

export function shortDayName(day: number): string {
  return shortDayNames[day] ?? '';
}
