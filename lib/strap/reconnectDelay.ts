const DELAYS_MS = [1000, 2000, 4000, 8000] as const;
const STEADY_MS = 15000;

export function reconnectDelayMs(attempt: number): number {
  return DELAYS_MS[attempt] ?? STEADY_MS;
}
