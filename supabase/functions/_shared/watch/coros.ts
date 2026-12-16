import { callbackUrl, providerConfigured, secret } from './config.ts';
import { expiresAtFrom, fetchJson, isRecord, num, text } from './http.ts';
import { timingSafeEqual } from '../timingSafeEqual.ts';
import {
  ProviderError,
  type NormalizedActivity,
  type TokenSet,
  type WatchProvider,
  type WebhookEvent,
  type WebhookResult,
} from './types.ts';

const RUN_MODES = new Set([8, 15, 20]);
const WALK_MODES = new Set([31]);

export function corosActivityType(mode: unknown): 'run' | 'walk' | null {
  const value = num(mode);
  if (value === null) return null;
  if (RUN_MODES.has(value)) return 'run';
  if (WALK_MODES.has(value)) return 'walk';
  return null;
}

export function parseCorosActivity(item: Record<string, unknown>): NormalizedActivity | null {
  const type = corosActivityType(item['mode']);
  const externalId = text(item['labelId']);
  const start = num(item['startTime']);
  if (type === null || externalId === null || start === null) return null;
  const end = num(item['endTime']);
  const duration = num(item['duration']) ?? (end !== null ? end - start : 0);
  return {
    externalId,
    type,
    startedAt: new Date(start * 1000),
    durationSeconds: duration,
    distanceMeters: num(item['distance']) ?? 0,
    avgHeartRate: null,
    maxHeartRate: null,
    sourceName: null,
  };
}

export function parseCorosPayload(payload: unknown): WebhookEvent[] {
  if (!isRecord(payload)) return [];
  const list = payload['sportDataList'];
  if (!Array.isArray(list)) return [];
  const events: WebhookEvent[] = [];
  for (const item of list as unknown[]) {
    if (!isRecord(item)) continue;
    const userId = text(item['openId']);
    if (userId === null) continue;
    events.push({ externalUserId: userId, activity: parseCorosActivity(item), activityUrl: null, details: null, detailsUrl: null, deregistered: false });
  }
  return events;
}

function apiBase(): string {
  return secret('COROS_API_BASE').replace(/\/+$/, '');
}

function tokensFrom(body: unknown): TokenSet {
  const nested = isRecord(body) && isRecord(body['data']) ? body['data'] : body;
  const data = isRecord(nested) ? nested : {};
  const accessToken = text(data['access_token']);
  if (accessToken === null) throw new ProviderError('upstream', 'coros token missing');
  return {
    accessToken,
    refreshToken: text(data['refresh_token']),
    expiresAt: expiresAtFrom(data['expires_in']),
    externalUserId: text(data['openId']),
  };
}

export const corosProvider: WatchProvider = {
  id: 'coros',
  usesPkce: false,
  isConfigured: () => providerConfigured('coros'),
  authorizeUrl(state) {
    const params = new URLSearchParams({
      client_id: secret('COROS_CLIENT_ID'),
      redirect_uri: callbackUrl('coros'),
      response_type: 'code',
      state,
    });
    return `${apiBase()}/oauth2/authorize?${params.toString()}`;
  },
  async exchangeCode(code): Promise<TokenSet> {
    const { status, body } = await fetchJson(`${apiBase()}/oauth2/accesstoken`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: secret('COROS_CLIENT_ID'),
        client_secret: secret('COROS_CLIENT_SECRET'),
        code,
        grant_type: 'authorization_code',
        redirect_uri: callbackUrl('coros'),
      }),
    });
    if (status >= 400) throw new ProviderError('upstream', `coros token ${String(status)}`);
    return tokensFrom(body);
  },
  async refresh(connection) {
    if (connection.refreshToken === null) return null;
    const { status, body } = await fetchJson(`${apiBase()}/oauth2/refresh-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: secret('COROS_CLIENT_ID'),
        client_secret: secret('COROS_CLIENT_SECRET'),
        refresh_token: connection.refreshToken,
        grant_type: 'refresh_token',
      }),
    });
    if (status >= 400) throw new ProviderError('reconnect_required', `coros refresh ${String(status)}`);
    return tokensFrom(body);
  },
  fetchUserId(tokens) {
    if (tokens.externalUserId === null) return Promise.reject(new ProviderError('upstream', 'coros openId missing'));
    return Promise.resolve(tokens.externalUserId);
  },
  async parseWebhook(req, body): Promise<WebhookResult> {
    const client = req.headers.get('client') ?? '';
    const clientSecret = req.headers.get('secret') ?? '';
    const valid =
      timingSafeEqual(client, secret('COROS_CLIENT_ID')) && timingSafeEqual(clientSecret, secret('COROS_CLIENT_SECRET'));
    if (!valid) return { ok: false, status: 401 };
    let payload: unknown = null;
    try {
      payload = JSON.parse(body);
    } catch {
      return { ok: false, status: 400 };
    }
    const reply = new Response(JSON.stringify({ message: 'ok', result: '0000' }), {
      headers: { 'Content-Type': 'application/json' },
    });
    return { ok: true, events: parseCorosPayload(payload), reply };
  },
  fetchActivity: () => Promise.resolve([]),
  async revoke(connection) {
    await fetchJson(`${apiBase()}/oauth2/deauthorize?token=${encodeURIComponent(connection.accessToken)}`, {
      method: 'POST',
    });
  },
  sendWorkout: null,
};
