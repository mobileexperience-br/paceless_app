export function normalizeDays(days: readonly number[]): number[] {
  const valid = days.filter((day) => Number.isInteger(day) && day >= 1 && day <= 7);
  return [...new Set(valid)].sort((a, b) => a - b);
}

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

export function pickRunDays(trainingDays: readonly number[], cap: number): number[] {
  const days = normalizeDays(trainingDays);
  if (days.length <= cap) return days;
  const [first = [], ...others] = combinations(days, cap);
  return others.reduce(
    (best, candidate) => (runPenalty(candidate) < runPenalty(best) ? candidate : best),
    first,
  );
}

export function longRunDay(runDays: readonly number[]): number {
  return runDays.at(-1) ?? 0;
}

const weekDays: readonly number[] = [1, 2, 3, 4, 5, 6, 7];

function strengthPool(trainingDays: readonly number[], runDays: readonly number[]): number[] {
  const spare = trainingDays.filter((day) => !runDays.includes(day));
  const rest = weekDays.filter((day) => !trainingDays.includes(day));
  return (spare.length > 0 ? spare : rest).sort((a, b) => a - b);
}

function strengthScore(day: number, runDays: readonly number[], betweenRuns: boolean): number {
  const first = runDays[0] ?? 0;
  const longDay = longRunDay(runDays);
  const beforeLongRun = nextDay(day) === longDay ? 2 : 0;
  const afterLongRun = day === nextDay(longDay) ? 1 : 0;
  const beforeFirstRun = betweenRuns && day < first ? 1 : 0;
  return beforeLongRun + afterLongRun + beforeFirstRun;
}

export function strengthDays(trainingDays: readonly number[], runDays: readonly number[]): number[] {
  if (runDays.length === 0) return [];
  const pool = strengthPool(normalizeDays(trainingDays), runDays);
  const first = runDays[0] ?? 0;
  const last = longRunDay(runDays);
  const betweenRuns = pool.some((day) => day > first && day < last);
  const best = pool.reduce<number | null>((chosen, day) => {
    if (chosen === null) return day;
    return strengthScore(day, runDays, betweenRuns) < strengthScore(chosen, runDays, betweenRuns) ? day : chosen;
  }, null);
  return best === null ? [] : [best];
}
