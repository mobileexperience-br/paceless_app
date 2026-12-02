import { effectiveRunDays } from '@/lib/planRunDays';
import { trainingDaysFor, type TrainingDayComboId } from '@/lib/trainingDayCombos';
import type { OnboardingAnswers } from '@/types/onboarding';

interface PlanStructureInput {
  trainingDays: TrainingDayComboId | null;
  strength: OnboardingAnswers['strength'] | null;
  level: OnboardingAnswers['level'] | null;
}

const shortDayNames: Readonly<Record<number, string>> = {
  1: 'seg',
  2: 'ter',
  3: 'qua',
  4: 'qui',
  5: 'sex',
  6: 'sáb',
  7: 'dom',
};

const dayNames: Readonly<Record<number, string>> = {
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

function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} e ${names.at(-1) ?? ''}`;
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

function strengthLine(day: number): string {
  return `Fortalecimento curto ${dayPrepositions[day] ?? ''} ${dayNames[day] ?? ''}, um dia sem corrida.`;
}

export function planStructureLines({ trainingDays, strength, level }: PlanStructureInput): string[] {
  if (trainingDays === null) return [];
  const runDays = effectiveRunDays(trainingDays);
  const lines = [
    `${String(runDays.length)} treinos de corrida por semana (${joinNames(runDays.map((day) => shortDayNames[day] ?? ''))}).`,
  ];
  const strengthDay = strength === 'yes' ? strengthDaysFor([...trainingDaysFor(trainingDays)], runDays).at(0) : undefined;
  if (strengthDay !== undefined) lines.push(strengthLine(strengthDay));
  if (level === 'total_beginner' || level === 'beginner') {
    lines.push('Cada corrida alterna trotes e caminhadas — é assim que se começa.');
  }
  lines.push('Você pode mudar dias e fortalecimento em Configurações do plano.');
  return lines;
}
