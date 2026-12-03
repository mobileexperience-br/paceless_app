export function sameData(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

export function keepIfSame<T>(previous: T, next: T): T {
  return sameData(previous, next) ? previous : next;
}

export const FOCUS_FRESH_MS = 45000;

export function isFresh(fetchedAt: number, now: number = Date.now()): boolean {
  return fetchedAt > 0 && now - fetchedAt < FOCUS_FRESH_MS;
}
