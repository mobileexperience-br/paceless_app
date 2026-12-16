import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';

const secrets: Record<string, string> = {
  GARMIN_WEBHOOK_TOKEN: 'garmin-token',
  POLAR_WEBHOOK_SECRET: 'polar-secret',
  COROS_CLIENT_ID: 'coros-id',
  COROS_CLIENT_SECRET: 'coros-secret',
};

type Providers = {
  garmin: typeof import('./garmin.ts');
  polar: typeof import('./polar.ts');
  coros: typeof import('./coros.ts');
};

let loaded: Providers;

before(async () => {
  (globalThis as unknown as { Deno: unknown }).Deno = { env: { get: (name: string) => secrets[name] } };
  loaded = {
    garmin: await import('./garmin.ts'),
    polar: await import('./polar.ts'),
    coros: await import('./coros.ts'),
  };
});

const garminBody = JSON.stringify({
  activities: [
    {
      userId: 'g-user',
      activityId: 987,
      activityType: 'RUNNING',
      startTimeInSeconds: 1793527200,
      durationInSeconds: 1800,
      distanceInMeters: 5000,
      averageHeartRateInBeatsPerMinute: 150,
      maxHeartRateInBeatsPerMinute: 172,
      deviceName: 'Forerunner 255',
    },
    { userId: 'g-user', activityId: 988, activityType: 'CYCLING', startTimeInSeconds: 1793527200 },
  ],
  deregistrations: [{ userId: 'gone' }],
});

test('garmin accepts the token and maps activities', async () => {
  const request = new Request('https://x.test/watch-webhook?provider=garmin&token=garmin-token', { method: 'POST' });
  const result = await loaded.garmin.garminProvider.parseWebhook(request, garminBody);
  assert.ok(result.ok);
  assert.equal(result.events.length, 3);
  assert.equal(result.events[0]?.activity?.externalId, '987');
  assert.equal(result.events[0]?.activity?.type, 'run');
  assert.equal(result.events[0]?.activity?.maxHeartRate, 172);
  assert.equal(result.events[1]?.activity, null);
  assert.equal(result.events[2]?.deregistered, true);
});

test('garmin rejects a wrong or missing token', async () => {
  for (const url of ['https://x.test/w?provider=garmin&token=nope', 'https://x.test/w?provider=garmin']) {
    const result = await loaded.garmin.garminProvider.parseWebhook(new Request(url, { method: 'POST' }), garminBody);
    assert.deepEqual(result, { ok: false, status: 401 });
  }
});

test('garmin rejects invalid json', async () => {
  const request = new Request('https://x.test/w?provider=garmin&token=garmin-token', { method: 'POST' });
  assert.deepEqual(await loaded.garmin.garminProvider.parseWebhook(request, 'not json'), { ok: false, status: 400 });
});

const polarBody = JSON.stringify({
  event: 'EXERCISE',
  user_id: 4321,
  entity_id: 'abc',
  url: 'https://www.polaraccesslink.com/v3/exercises/abc',
});

function polarRequest(signature: string): Request {
  return new Request('https://x.test/w?provider=polar', { method: 'POST', headers: { 'Polar-Webhook-Signature': signature } });
}

test('polar validates the HMAC signature', async () => {
  const signature = createHmac('sha256', 'polar-secret').update(polarBody).digest('hex');
  const ok = await loaded.polar.polarProvider.parseWebhook(polarRequest(signature), polarBody);
  assert.ok(ok.ok);
  assert.equal(ok.events[0]?.externalUserId, '4321');
  assert.equal(ok.events[0]?.activityUrl, 'https://www.polaraccesslink.com/v3/exercises/abc');
  const bad = await loaded.polar.polarProvider.parseWebhook(polarRequest('00'), polarBody);
  assert.deepEqual(bad, { ok: false, status: 401 });
});

test('polar ping is accepted without events', async () => {
  const body = JSON.stringify({ event: 'PING', timestamp: '2026-11-01T10:00:00Z' });
  const signature = createHmac('sha256', 'polar-secret').update(body).digest('hex');
  const result = await loaded.polar.polarProvider.parseWebhook(polarRequest(signature), body);
  assert.ok(result.ok);
  assert.equal(result.events.length, 0);
});

test('polar exercise maps duration, offset and heart rate', () => {
  const activity = loaded.polar.parsePolarExercise({
    id: 'abc',
    sport: 'RUNNING',
    start_time: '2026-11-01T07:00:00',
    start_time_utc_offset: -180,
    duration: 'PT1H2M3.5S',
    distance: 10000,
    device: 'Polar Vantage',
    heart_rate: { average: 148, maximum: 171 },
  });
  assert.equal(activity?.startedAt.toISOString(), '2026-11-01T10:00:00.000Z');
  assert.equal(activity?.durationSeconds, 3723.5);
  assert.equal(activity?.avgHeartRate, 148);
  assert.equal(loaded.polar.parsePolarExercise({ id: 'x', sport: 'SWIMMING', start_time: '2026-11-01T07:00:00' }), null);
});

test('coros checks client and secret headers and replies ok', async () => {
  const body = JSON.stringify({
    sportDataList: [{ openId: 'c1', labelId: 'L1', mode: 8, startTime: 1793527200, endTime: 1793529000, duration: 1800, distance: 5000 }],
  });
  const good = new Request('https://x.test/w?provider=coros', { method: 'POST', headers: { client: 'coros-id', secret: 'coros-secret' } });
  const result = await loaded.coros.corosProvider.parseWebhook(good, body);
  assert.ok(result.ok);
  assert.equal(result.events[0]?.activity?.type, 'run');
  assert.deepEqual(await result.reply?.json(), { message: 'ok', result: '0000' });
  const bad = new Request('https://x.test/w?provider=coros', { method: 'POST', headers: { client: 'coros-id', secret: 'x' } });
  assert.deepEqual(await loaded.coros.corosProvider.parseWebhook(bad, body), { ok: false, status: 401 });
});

test('garmin ping carries the callback url instead of the summary', async () => {
  const callbackURL = 'https://apis.garmin.com/wellness-api/rest/activities?uploadStartTimeInSeconds=1&uploadEndTimeInSeconds=2';
  const request = new Request('https://x.test/w?provider=garmin&token=garmin-token', { method: 'POST' });
  const result = await loaded.garmin.garminProvider.parseWebhook(request, JSON.stringify({ activities: [{ userId: 'g-user', callbackURL }] }));
  assert.ok(result.ok);
  assert.equal(result.events[0]?.activity, null);
  assert.equal(result.events[0]?.activityUrl, callbackURL);
});

test('garmin maps summary and details sent in the same payload', async () => {
  const body = JSON.stringify({
    activities: [{ userId: 'g-user', activityId: 987, activityType: 'RUNNING', startTimeInSeconds: 1793527200, durationInSeconds: 60 }],
    activityDetails: [
      {
        userId: 'g-user',
        summaryId: '987-detail',
        summary: { activityType: 'RUNNING', startTimeInSeconds: 1793527200, durationInSeconds: 60 },
        samples: [{ startTimeInSeconds: 1793527200, heartRate: 150, latitudeInDegree: -23.5, longitudeInDegree: -46.6 }],
      },
      { userId: 'g-user', callbackURL: 'https://apis.garmin.com/wellness-api/rest/activityDetails?token=x' },
    ],
  });
  const request = new Request('https://x.test/w?provider=garmin&token=garmin-token', { method: 'POST' });
  const result = await loaded.garmin.garminProvider.parseWebhook(request, body);
  assert.ok(result.ok);
  assert.equal(result.events.length, 3);
  assert.equal(result.events[0]?.activity?.externalId, '987');
  assert.equal(result.events[0]?.details, null);
  assert.equal(result.events[1]?.details?.externalId, '987');
  assert.equal(result.events[1]?.details?.route.length, 1);
  assert.equal(result.events[1]?.details?.samples[0]?.hr_bpm, 150);
  assert.equal(result.events[2]?.details, null);
  assert.equal(result.events[2]?.detailsUrl, 'https://apis.garmin.com/wellness-api/rest/activityDetails?token=x');
});
