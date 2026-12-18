import { scrubObject, scrubString, type TraceJson } from './scrub.ts';

export type TraceLevel = 'off' | 'sampled' | 'full';
export type TraceKind = 'ble' | 'db' | 'fn' | 'nav' | 'ui' | 'error' | 'lifecycle' | 'log';
export type TraceSeverity = 'debug' | 'info' | 'warn' | 'error';

export const MAX_EVENTS = 200;
export const MAX_BODY_BYTES = 256 * 1024;
export const MAX_PAYLOAD_CHARS = 6000;
export const LINK_WINDOW_HOURS = 24;

const kinds = new Set<string>(['ble', 'db', 'fn', 'nav', 'ui', 'error', 'lifecycle', 'log']);
const severities = new Set<string>(['debug', 'info', 'warn', 'error']);
const platforms = new Set<string>(['ios', 'android', 'web']);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface TraceConfig {
  enabled: boolean;
  default_level: TraceLevel;
  sample_rate: number;
  max_events_per_session: number;
}

export interface TraceOverride {
  level: TraceLevel;
  expires_at: string;
}

export interface IngestSession {
  session_id: string;
  install_id: string;
  platform: string;
  os_version: string | null;
  device_model: string | null;
  app_version: string;
  runtime_version: string | null;
  update_id: string | null;
  mode: 'sampled' | 'full';
}

export interface TraceRow extends Omit<IngestSession, 'mode'> {
  mode: 'sampled' | 'full';
  user_id: string | null;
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

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && uuidPattern.test(value);
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function text(value: unknown, max: number): string | null {
  return typeof value === 'string' && value !== '' ? value.slice(0, max) : null;
}

export function boundedPayload(source: unknown): Record<string, TraceJson> {
  const input = record(source);
  if (!input) return {};
  const clean = scrubObject(input);
  if (JSON.stringify(clean).length <= MAX_PAYLOAD_CHARS) return clean;
  return { truncated: true, keys: Object.keys(clean).slice(0, 20) };
}

export function parseSession(source: unknown): IngestSession | null {
  const input = record(source);
  if (!input) return null;
  const platform = text(input['platform'], 10);
  const appVersion = text(input['app_version'], 32);
  if (!isUuid(input['session_id']) || !isUuid(input['install_id']) || !platform || !platforms.has(platform) || !appVersion) {
    return null;
  }
  return {
    session_id: input['session_id'],
    install_id: input['install_id'],
    platform,
    os_version: text(input['os_version'], 32),
    device_model: text(input['device_model'], 64),
    app_version: appVersion,
    runtime_version: text(input['runtime_version'], 64),
    update_id: text(input['update_id'], 64),
    mode: input['mode'] === 'full' ? 'full' : 'sampled',
  };
}

export function toRow(session: IngestSession, source: unknown, userId: string | null): TraceRow | null {
  const input = record(source);
  if (!input) return null;
  const kind = input['kind'];
  const name = text(input['name'], 80);
  const occurred = text(input['occurred_at'], 40);
  if (typeof kind !== 'string' || !kinds.has(kind) || !name || !occurred || Number.isNaN(Date.parse(occurred))) return null;
  const level = typeof input['level'] === 'string' && severities.has(input['level']) ? (input['level'] as TraceSeverity) : 'info';
  const duration = input['duration_ms'];
  const error = record(input['error']);
  return {
    ...session,
    user_id: userId,
    occurred_at: occurred,
    trace_id: isUuid(input['trace_id']) ? input['trace_id'] : null,
    span_id: text(input['span_id'], 32),
    parent_span_id: text(input['parent_span_id'], 32),
    kind: kind as TraceKind,
    name: scrubString(name),
    level,
    duration_ms: typeof duration === 'number' && Number.isFinite(duration) ? Math.max(0, Math.round(duration)) : null,
    payload: boundedPayload(input['payload']),
    error: error ? boundedPayload(error) : null,
  };
}

export function resolveLevel(config: TraceConfig | null, override: TraceOverride | null, now: Date): TraceLevel {
  if (!config?.enabled) return 'off';
  if (override && Date.parse(override.expires_at) > now.getTime()) return override.level;
  return config.default_level;
}

export function flushMsFor(level: TraceLevel): number {
  return level === 'full' ? 15000 : 30000;
}

export function remainingQuota(limit: number, used: number, incoming: number): number {
  return Math.max(0, Math.min(incoming, limit - used));
}
