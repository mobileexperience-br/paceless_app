const SKIP_WINDOW_MS = 1500;

let skipUntil = 0;

export function skipNextProfileRootReset(now: number = Date.now()): void {
  skipUntil = now + SKIP_WINDOW_MS;
}

export function takeProfileRootReset(now: number = Date.now()): boolean {
  const reset = now > skipUntil;
  skipUntil = 0;
  return reset;
}
