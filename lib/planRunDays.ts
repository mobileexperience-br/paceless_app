import { trainingDaysFor, type TrainingDayComboId } from '@/lib/trainingDayCombos';

const MAX_RUN_SESSIONS = 3;

function nextDay(day: number): number {
  return (day % 7) + 1;
}

function adjacentPairs(days: readonly number[]): number {
  return days.filter((day) => days.includes(nextDay(day))).length;
}

function runPenalty(days: readonly number[]): number {
  const longDay = days.at(-1) ?? 0;
  const longAfterRun = days.includes(longDay - 1) ? 1 : 0;
  return adjacentPairs(days) * 2 + longAfterRun;
}

function combinations(days: readonly number[], size: number): number[][] {
  if (size === 0) return [[]];
  const [first, ...rest] = days;
  if (first === undefined) return [];
  return [
    ...combinations(rest, size - 1).map((combo) => [first, ...combo]),
    ...combinations(rest, size),
  ];
}

function pickRunDays(days: readonly number[], cap: number): number[] {
  if (days.length <= cap) return [...days];
  const [first = [], ...others] = combinations(days, cap);
  return others.reduce(
    (best, candidate) => (runPenalty(candidate) < runPenalty(best) ? candidate : best),
    first,
  );
}

export function runDaysFor(days: readonly number[]): number[] {
  return pickRunDays(days, Math.min(days.length, MAX_RUN_SESSIONS));
}

export function effectiveRunDays(id: TrainingDayComboId): number[] {
  return runDaysFor(trainingDaysFor(id));
}

export function runsKey(id: TrainingDayComboId | null): string {
  return id === null ? '' : effectiveRunDays(id).join(',');
}
