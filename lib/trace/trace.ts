import { randomUUID } from 'expo-crypto';
import { scrubObject, scrubString } from '../../supabase/functions/_shared/trace/scrub.ts';
import { createTraceBuffer } from './traceBuffer';
import { decideSampledFull, shouldKeep } from './traceRules';
import type { TraceEvent, TraceKind, TracePayload, TraceSettings, TraceSeverity, TraceSink } from './traceTypes';

export const TRACE_CAPACITY = 2000;
export const DEFAULT_SETTINGS: TraceSettings = { level: 'full', sampleRate: 1, flushMs: 15000 };

interface TraceExtra {
  durationMs?: number;
  traceId?: string;
  spanId?: string;
  parentSpanId?: string;
  error?: TracePayload;
}

interface TraceState {
  consent: boolean;
  settings: TraceSettings;
  sampledFull: boolean;
  sessionId: string;
  onPush: (() => void) | null;
}

export const traceBuffer = createTraceBuffer<TraceEvent>(TRACE_CAPACITY);

const state: TraceState = {
  consent: true,
  settings: DEFAULT_SETTINGS,
  sampledFull: decideSampledFull(DEFAULT_SETTINGS.sampleRate, Math.random()),
  sessionId: randomUUID(),
  onPush: null,
};

export function traceSessionId(): string {
  return state.sessionId;
}

export function traceConsent(): boolean {
  return state.consent;
}

export function setTraceConsentState(consent: boolean): void {
  state.consent = consent;
  if (!consent) traceBuffer.clear();
}

export function applyTraceSettings(settings: TraceSettings): void {
  const changedRate = settings.sampleRate !== state.settings.sampleRate;
  state.settings = settings;
  if (changedRate) state.sampledFull = decideSampledFull(settings.sampleRate, Math.random());
}

export function traceSettings(): TraceSettings {
  return state.settings;
}

export function setTracePushListener(listener: (() => void) | null): void {
  state.onPush = listener;
}

export function isTracing(): boolean {
  return state.consent && state.settings.level !== 'off';
}

export function isTraceFull(): boolean {
  return isTracing() && (state.settings.level === 'full' || state.sampledFull);
}

export function traceMode(): 'sampled' | 'full' {
  return isTraceFull() ? 'full' : 'sampled';
}

export function traceEvent(
  kind: TraceKind,
  name: string,
  payload: TracePayload = {},
  level: TraceSeverity = 'info',
  extra: TraceExtra = {},
): void {
  try {
    if (!state.consent || !shouldKeep(state.settings.level, state.sampledFull, kind, level)) return;
    traceBuffer.push({
      occurred_at: new Date().toISOString(),
      trace_id: extra.traceId ?? null,
      span_id: extra.spanId ?? null,
      parent_span_id: extra.parentSpanId ?? null,
      kind,
      name: scrubString(name),
      level,
      duration_ms: extra.durationMs === undefined ? null : Math.round(extra.durationMs),
      payload: scrubObject(payload),
      error: extra.error ? scrubObject(extra.error) : null,
    });
    state.onPush?.();
  } catch {
    return;
  }
}

export interface TraceSpan {
  traceId: string;
  spanId: string;
  end: (payload?: TracePayload, level?: TraceSeverity, error?: TracePayload) => void;
}

export function startSpan(kind: TraceKind, name: string, parent?: { traceId: string; spanId: string }): TraceSpan {
  const startedAt = Date.now();
  const traceId = parent?.traceId ?? randomUUID();
  const spanId = randomUUID().slice(0, 16);
  return {
    traceId,
    spanId,
    end: (payload: TracePayload = {}, level: TraceSeverity = 'info', error?: TracePayload): void => {
      traceEvent(kind, name, payload, level, {
        durationMs: Date.now() - startedAt,
        traceId,
        spanId,
        ...(parent ? { parentSpanId: parent.spanId } : {}),
        ...(error ? { error } : {}),
      });
    },
  };
}

export function errorPayload(error: unknown): TracePayload {
  if (error instanceof Error) {
    return { type: error.name, message: error.message, stack: (error.stack ?? '').split('\n').slice(0, 10) };
  }
  return { type: typeof error, message: String(error) };
}

export function traceError(error: unknown, context: string, payload: TracePayload = {}): void {
  traceEvent('error', context, payload, 'error', { error: errorPayload(error) });
}

export const traceSink: TraceSink = {
  event: (kind, name, payload, level) => {
    traceEvent(kind, name, payload ?? {}, level ?? 'info');
  },
  isFull: isTraceFull,
};
