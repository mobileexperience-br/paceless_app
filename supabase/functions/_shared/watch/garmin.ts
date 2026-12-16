import { callbackUrl, providerConfigured, secret } from './config.ts';
import { parseGarminActivity } from './garminActivity.ts';
import { parseGarminDetails } from './garminDetails.ts';
import { garminWorkoutBody } from './garminWorkout.ts';
import { expiresAtFrom, fetchJson, formBody, isRecord, text } from './http.ts';
import { timingSafeEqual } from '../timingSafeEqual.ts';
import { webhookUrlParams } from './webhookUrl.ts';
import {
  ProviderError,
  type ActivityDetails,
  type Connection,
  type ExportResult,
  type NormalizedActivity,
  type PlannedWorkout,
  type TokenSet,
  type WatchProvider,
  type WebhookEvent,
  type WebhookResult,
} from './types.ts';

export { garminActivityType, parseGarminActivity } from './garminActivity.ts';

const AUTHORIZE_URL = 'https://connect.garmin.com/oauth2Confirm';
const TOKEN_URL = 'https://connectapi.garmin.com/di-oauth2-service/oauth/token';
const API_BASE = 'https://apis.garmin.com';
const EMPTY_EVENT: WebhookEvent = {
  externalUserId: '',
  activity: null,
  activityUrl: null,
  details: null,
  detailsUrl: null,
  deregistered: false,
};

export function parseGarminPayload(payload: unknown): WebhookEvent[] {
  if (!isRecord(payload)) return [];
  const events: WebhookEvent[] = [];
  const activities = payload['activities'];
  if (Array.isArray(activities)) {
    for (const item of activities as unknown[]) {
      if (!isRecord(item)) continue;
      const userId = text(item['userId']);
      if (userId === null) continue;
      const callback = text(item['callbackURL']);
      const activity = callback === null ? parseGarminActivity(item) : null;
      events.push({ ...EMPTY_EVENT, externalUserId: userId, activity, activityUrl: callback });
    }
  }
  const details = payload['activityDetails'];
  if (Array.isArray(details)) {
    for (const item of details as unknown[]) {
      if (!isRecord(item)) continue;
      const userId = text(item['userId']);
      if (userId === null) continue;
      const callback = text(item['callbackURL']);
      const parsed = callback === null ? parseGarminDetails(item) : null;
      events.push({ ...EMPTY_EVENT, externalUserId: userId, details: parsed, detailsUrl: callback });
    }
  }
  const deregistrations = payload['deregistrations'];
  if (Array.isArray(deregistrations)) {
    for (const item of deregistrations as unknown[]) {
      const userId = isRecord(item) ? text(item['userId']) : null;
      if (userId !== null) events.push({ ...EMPTY_EVENT, externalUserId: userId, deregistered: true });
    }
  }
  return events;
}

async function requestToken(values: Record<string, string>): Promise<TokenSet> {
  const { status, body } = await fetchJson(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: formBody({ ...values, client_id: secret('GARMIN_CLIENT_ID'), client_secret: secret('GARMIN_CLIENT_SECRET') }),
  });
  if (!isRecord(body) || status >= 400) {
    const invalid = isRecord(body) && body['error'] === 'invalid_grant';
    throw new ProviderError(invalid ? 'reconnect_required' : 'upstream', `garmin token ${String(status)}`);
  }
  const accessToken = text(body['access_token']);
  if (accessToken === null) throw new ProviderError('upstream', 'garmin token missing');
  return {
    accessToken,
    refreshToken: text(body['refresh_token']),
    expiresAt: expiresAtFrom(body['expires_in']),
    externalUserId: null,
  };
}

async function authorizedFetch(connection: Connection, path: string, init: RequestInit): Promise<{ status: number; body: unknown }> {
  const result = await fetchJson(`${API_BASE}${path}`, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${connection.accessToken}`, 'Content-Type': 'application/json' },
  });
  if (result.status === 401) throw new ProviderError('reconnect_required', 'garmin 401');
  if (result.status === 412) throw new ProviderError('permission_missing', 'garmin 412');
  if (result.status >= 400) throw new ProviderError('upstream', `garmin ${String(result.status)}`);
  return result;
}

async function sendWorkout(
  connection: Connection,
  workout: PlannedWorkout,
  previousWorkoutId: string | null,
): Promise<ExportResult> {
  if (previousWorkoutId !== null) {
    await authorizedFetch(connection, `/training-api/workout/v2/${previousWorkoutId}`, { method: 'DELETE' }).catch(() => null);
  }
  const created = await authorizedFetch(connection, '/workoutportal/workout/v2', {
    method: 'POST',
    body: JSON.stringify(garminWorkoutBody(workout)),
  });
  const workoutId = isRecord(created.body) ? text(created.body['workoutId']) : null;
  if (workoutId === null) throw new ProviderError('upstream', 'garmin workout id missing');
  const scheduled = await authorizedFetch(connection, '/training-api/schedule/', {
    method: 'POST',
    body: JSON.stringify({ workoutId: Number(workoutId), date: workout.scheduledDate }),
  });
  const scheduleId = isRecord(scheduled.body) ? text(scheduled.body['workoutScheduleId']) : text(scheduled.body);
  return { externalWorkoutId: workoutId, externalScheduleId: scheduleId };
}

async function fetchPingedActivities(connection: Connection, url: string): Promise<NormalizedActivity[]> {
  if (!url.startsWith(`${API_BASE}/`)) return [];
  const { body } = await authorizedFetch(connection, url.slice(API_BASE.length), { method: 'GET' });
  const items = Array.isArray(body) ? (body as unknown[]) : [];
  return items.filter(isRecord).flatMap((item) => parseGarminActivity(item) ?? []);
}

async function fetchPingedDetails(connection: Connection, url: string): Promise<ActivityDetails[]> {
  if (!url.startsWith(`${API_BASE}/`)) return [];
  const { body } = await authorizedFetch(connection, url.slice(API_BASE.length), { method: 'GET' });
  const items = Array.isArray(body) ? (body as unknown[]) : [];
  return items.filter(isRecord).flatMap((item) => parseGarminDetails(item) ?? []);
}

export const garminProvider: WatchProvider = {
  id: 'garmin',
  usesPkce: true,
  isConfigured: () => providerConfigured('garmin'),
  authorizeUrl(state, codeChallenge) {
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: secret('GARMIN_CLIENT_ID'),
      redirect_uri: callbackUrl('garmin'),
      state,
      code_challenge: codeChallenge ?? '',
      code_challenge_method: 'S256',
    });
    return `${AUTHORIZE_URL}?${params.toString()}`;
  },
  exchangeCode: (code, verifier) =>
    requestToken({
      grant_type: 'authorization_code',
      code,
      code_verifier: verifier ?? '',
      redirect_uri: callbackUrl('garmin'),
    }),
  async refresh(connection) {
    if (connection.refreshToken === null) return null;
    return requestToken({ grant_type: 'refresh_token', refresh_token: connection.refreshToken });
  },
  async fetchUserId(tokens) {
    const connection = { accessToken: tokens.accessToken } as Connection;
    const { body } = await authorizedFetch(connection, '/wellness-api/rest/user/id', { method: 'GET' });
    const userId = isRecord(body) ? text(body['userId']) : null;
    if (userId === null) throw new ProviderError('upstream', 'garmin user id missing');
    return userId;
  },
  async parseWebhook(req, body): Promise<WebhookResult> {
    const token = webhookUrlParams(req.url).token ?? '';
    if (!timingSafeEqual(token, secret('GARMIN_WEBHOOK_TOKEN'))) return { ok: false, status: 401 };
    let payload: unknown = null;
    try {
      payload = JSON.parse(body);
    } catch {
      return { ok: false, status: 400 };
    }
    return { ok: true, events: parseGarminPayload(payload), reply: null };
  },
  fetchActivity: fetchPingedActivities,
  fetchDetails: fetchPingedDetails,
  async revoke(connection) {
    await authorizedFetch(connection, '/wellness-api/rest/user/registration', { method: 'DELETE' });
  },
  sendWorkout,
};
