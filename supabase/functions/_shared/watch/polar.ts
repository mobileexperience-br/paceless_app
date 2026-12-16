import { callbackUrl, providerConfigured, secret } from './config.ts';
import { fetchJson, formBody, hmacSha256Hex, isRecord, num, text } from './http.ts';
import { timingSafeEqual } from '../timingSafeEqual.ts';
import {
  ProviderError,
  type NormalizedActivity,
  type TokenSet,
  type WatchProvider,
  type WebhookEvent,
  type WebhookResult,
} from './types.ts';

const AUTHORIZE_URL = 'https://flow.polar.com/oauth2/authorization';
const TOKEN_URL = 'https://polarremote.com/v2/oauth2/token';
const API_BASE = 'https://www.polaraccesslink.com';

export function parseIsoDuration(value: unknown): number {
  if (typeof value !== 'string') return 0;
  const match = /^PT(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?$/.exec(value);
  if (!match) return 0;
  const [, hours, minutes, seconds] = match;
  return Number(hours ?? 0) * 3600 + Number(minutes ?? 0) * 60 + Number(seconds ?? 0);
}

export function polarActivityType(value: unknown): 'run' | 'walk' | null {
  const sport = typeof value === 'string' ? value.toUpperCase() : '';
  if (sport === 'RUNNING' || sport === 'TRAIL_RUNNING' || sport === 'TREADMILL_RUNNING') return 'run';
  if (sport === 'WALKING') return 'walk';
  return null;
}

function startInstant(item: Record<string, unknown>): Date | null {
  const start = text(item['start_time']) ?? text(item['start-time']);
  if (start === null) return null;
  const offset = num(item['start_time_utc_offset']) ?? num(item['start-time-utc-offset']) ?? 0;
  const local = /(Z|[+-]\d{2}:\d{2})$/.test(start) ? start : `${start}Z`;
  const date = new Date(local);
  if (Number.isNaN(date.getTime())) return null;
  return /(Z|[+-]\d{2}:\d{2})$/.test(start) ? date : new Date(date.getTime() - offset * 60000);
}

export function parsePolarExercise(item: unknown): NormalizedActivity | null {
  if (!isRecord(item)) return null;
  const type = polarActivityType(item['sport']);
  const externalId = text(item['id']);
  const startedAt = startInstant(item);
  if (type === null || externalId === null || startedAt === null) return null;
  const heart = item['heart_rate'] ?? item['heart-rate'];
  return {
    externalId,
    type,
    startedAt,
    durationSeconds: parseIsoDuration(item['duration']),
    distanceMeters: num(item['distance']) ?? 0,
    avgHeartRate: isRecord(heart) ? num(heart['average']) : null,
    maxHeartRate: isRecord(heart) ? num(heart['maximum']) : null,
    sourceName: text(item['device']),
  };
}

async function verifySignature(req: Request, body: string): Promise<boolean> {
  const received = req.headers.get('Polar-Webhook-Signature') ?? '';
  const expected = await hmacSha256Hex(secret('POLAR_WEBHOOK_SECRET'), body);
  return timingSafeEqual(received.toLowerCase(), expected);
}

function basicAuth(): string {
  return `Basic ${btoa(`${secret('POLAR_CLIENT_ID')}:${secret('POLAR_CLIENT_SECRET')}`)}`;
}

export function parsePolarEvent(payload: unknown): WebhookEvent | null {
  if (!isRecord(payload) || payload['event'] !== 'EXERCISE') return null;
  const userId = text(payload['user_id']);
  const url = text(payload['url']);
  if (userId === null || url === null) return null;
  return { externalUserId: userId, activity: null, activityUrl: url, details: null, detailsUrl: null, deregistered: false };
}

export const polarProvider: WatchProvider = {
  id: 'polar',
  usesPkce: false,
  isConfigured: () => providerConfigured('polar'),
  authorizeUrl(state) {
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: secret('POLAR_CLIENT_ID'),
      redirect_uri: callbackUrl('polar'),
      state,
    });
    return `${AUTHORIZE_URL}?${params.toString()}`;
  },
  async exchangeCode(code): Promise<TokenSet> {
    const { status, body } = await fetchJson(TOKEN_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json;charset=UTF-8',
        Authorization: basicAuth(),
      },
      body: formBody({ grant_type: 'authorization_code', code, redirect_uri: callbackUrl('polar') }),
    });
    const accessToken = isRecord(body) ? text(body['access_token']) : null;
    if (status >= 400 || accessToken === null) throw new ProviderError('upstream', `polar token ${String(status)}`);
    return {
      accessToken,
      refreshToken: null,
      expiresAt: null,
      externalUserId: isRecord(body) ? text(body['x_user_id']) : null,
    };
  },
  refresh: () => Promise.resolve(null),
  async fetchUserId(tokens) {
    const memberId = tokens.externalUserId ?? '';
    const { status, body } = await fetchJson(`${API_BASE}/v3/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${tokens.accessToken}`,
      },
      body: JSON.stringify({ 'member-id': memberId }),
    });
    if (status === 403) throw new ProviderError('polar_consent', 'polar consent');
    if (status === 409) return memberId;
    if (status >= 400) throw new ProviderError('upstream', `polar register ${String(status)}`);
    const userId = isRecord(body) ? text(body['polar-user-id']) : null;
    return userId ?? memberId;
  },
  async parseWebhook(req, body): Promise<WebhookResult> {
    if (!(await verifySignature(req, body))) return { ok: false, status: 401 };
    let payload: unknown = null;
    try {
      payload = JSON.parse(body);
    } catch {
      return { ok: false, status: 400 };
    }
    const event = parsePolarEvent(payload);
    return { ok: true, events: event ? [event] : [], reply: null };
  },
  async fetchActivity(connection, url) {
    if (!url.startsWith(`${API_BASE}/`)) return [];
    const { status, body } = await fetchJson(url, {
      method: 'GET',
      headers: { Accept: 'application/json', Authorization: `Bearer ${connection.accessToken}` },
    });
    if (status === 401) throw new ProviderError('reconnect_required', 'polar 401');
    if (status >= 400) throw new ProviderError('upstream', `polar exercise ${String(status)}`);
    const exercise = parsePolarExercise(body);
    return exercise === null ? [] : [exercise];
  },
  async revoke(connection) {
    await fetchJson(`${API_BASE}/v3/users/${connection.externalUserId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${connection.accessToken}` },
    });
  },
  sendWorkout: null,
};
