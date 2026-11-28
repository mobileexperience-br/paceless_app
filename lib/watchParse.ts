import { isRecord } from '@/lib/activities';
import type {
  WatchConnection,
  WatchFailure,
  WatchProvider,
  WatchReturn,
  WatchReturnReason,
} from '@/types/watch';

export function isWatchProvider(value: unknown): value is WatchProvider {
  return value === 'garmin' || value === 'polar' || value === 'coros';
}

function parseDate(value: unknown): Date | null {
  if (typeof value !== 'string') return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function parseConnections(rows: unknown): WatchConnection[] {
  if (!Array.isArray(rows)) return [];
  const items: unknown[] = rows;
  const connections: WatchConnection[] = [];
  for (const row of items) {
    if (!isRecord(row)) continue;
    const provider = row['provider'];
    const status = row['status'];
    const connectedAt = parseDate(row['connected_at']);
    if (!isWatchProvider(provider) || connectedAt === null) continue;
    if (status !== 'active' && status !== 'reconnect_required') continue;
    connections.push({ provider, status, connectedAt, lastSyncAt: parseDate(row['last_sync_at']) });
  }
  return connections;
}

const failuresByCode: Record<string, WatchFailure> = {
  integration_not_configured: 'not_configured',
  permission_missing: 'permission_missing',
  reconnect_required: 'reconnect_required',
  not_connected: 'not_connected',
  export_not_supported: 'not_supported',
};

export function failureFromCode(code: string | null): WatchFailure {
  if (code === null) return 'unknown';
  return failuresByCode[code] ?? 'unknown';
}

const returnReasons: readonly WatchReturnReason[] = [
  'denied',
  'expired_state',
  'polar_consent',
  'not_configured',
  'unknown',
];

function reasonFrom(value: string | undefined): WatchReturnReason {
  return returnReasons.find((reason) => reason === value) ?? 'unknown';
}

export function parseReturn(params: Record<string, string | string[] | undefined>): WatchReturn | null {
  const provider = params['provider'];
  const status = params['status'];
  const reason = params['reason'];
  if (!isWatchProvider(provider)) return null;
  if (status === 'ok') return { provider, ok: true, reason: null };
  if (status !== 'error') return null;
  return { provider, ok: false, reason: reasonFrom(typeof reason === 'string' ? reason : undefined) };
}
