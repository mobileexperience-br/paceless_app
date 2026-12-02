import type { TraceKind, TraceLevel, TraceSeverity } from './traceTypes';

export const MAX_BACKOFF_MS = 300000;

export function shouldKeep(level: TraceLevel, sampledFull: boolean, kind: TraceKind, severity: TraceSeverity): boolean {
  if (level === 'off') return false;
  if (level === 'full' || sampledFull) return true;
  return severity === 'warn' || severity === 'error' || kind === 'error' || kind === 'lifecycle';
}

export function nextDelay(baseMs: number, failures: number): number {
  return Math.min(MAX_BACKOFF_MS, baseMs * 2 ** Math.max(0, Math.min(failures, 10)));
}

export function decideSampledFull(sampleRate: number, roll: number): boolean {
  return roll < Math.max(0, Math.min(1, sampleRate));
}

export function parseLevel(value: unknown): TraceLevel | null {
  return value === 'off' || value === 'sampled' || value === 'full' ? value : null;
}
