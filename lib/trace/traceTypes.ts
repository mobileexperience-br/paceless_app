import type { TraceJson } from '../../supabase/functions/_shared/trace/scrub.ts';

export type { TraceJson };
export type TraceKind = 'ble' | 'db' | 'fn' | 'nav' | 'ui' | 'error' | 'lifecycle' | 'log';
export type TraceSeverity = 'debug' | 'info' | 'warn' | 'error';
export type TraceLevel = 'off' | 'sampled' | 'full';
export type TracePayload = Record<string, unknown>;

export interface TraceEvent {
  occurred_at: string;
  trace_id: string | null;
  span_id: string | null;
  parent_span_id: string | null;
  kind: TraceKind;
  name: string;
  level: TraceSeverity;
  duration_ms: number | null;
  payload: Record<string, TraceJson>;
  error: Record<string, TraceJson> | null;
}

export interface TraceSettings {
  level: TraceLevel;
  sampleRate: number;
  flushMs: number;
}

export interface TraceSink {
  event: (kind: TraceKind, name: string, payload?: TracePayload, level?: TraceSeverity) => void;
  isFull: () => boolean;
}
