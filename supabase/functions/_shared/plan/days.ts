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

export function strengthDays(runDays: readonly number[], longDay: number, key: number | null): number[] {
  const candidates = runDays.filter((day) => day !== longDay && day !== key);
  return candidates.filter((_, index) => index === 0 || index === 2);
}
