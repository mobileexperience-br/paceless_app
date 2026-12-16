import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { backfillWindows, initialGarminBackfill, requestBackfill, splitRange, windowsAround } from './garminBackfill.ts';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

function mockFetch(statuses: number[]): string[] {
  const urls: string[] = [];
  let call = 0;
  globalThis.fetch = (async (input: string | URL | Request) => {
    urls.push(String(input));
    const status = statuses[Math.min(call, statuses.length - 1)] ?? 202;
    call += 1;
    return new Response(null, { status });
  }) as typeof fetch;
  return urls;
}

test('windows group activities inside the same 24h span', () => {
  const windows = windowsAround([100000, 1000, 50000, 200000]);
  assert.deepEqual(windows, [
    { start: 400, end: 86800 },
    { start: 99400, end: 185800 },
    { start: 199400, end: 285800 },
  ]);
  assert.ok(windows.every((window) => window.end - window.start <= 86400));
});

test('splitRange covers the range in bounded windows', () => {
  assert.deepEqual(splitRange(0, 200000, 86400), [
    { start: 0, end: 86400 },
    { start: 86400, end: 172800 },
    { start: 172800, end: 200000 },
  ]);
});

test('request builds the backfill url with bearer token', async () => {
  let auth = '';
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    auth = new Headers(init?.headers).get('Authorization') ?? '';
    assert.equal(
      String(input),
      'https://apis.garmin.com/wellness-api/rest/backfill/activityDetails?summaryStartTimeInSeconds=10&summaryEndTimeInSeconds=20',
    );
    return new Response(null, { status: 202 });
  }) as typeof fetch;
  assert.equal(await requestBackfill('tok', 'activityDetails', { start: 10, end: 20 }), 'accepted');
  assert.equal(auth, 'Bearer tok');
});

test('status codes map to outcomes', async () => {
  const cases: [number, string][] = [[409, 'duplicate'], [403, 'not_allowed'], [400, 'bad_request'], [401, 'unauthorized'], [500, 'failed']];
  for (const [status, expected] of cases) {
    mockFetch([status]);
    assert.equal(await requestBackfill('tok', 'activities', { start: 0, end: 1 }), expected);
  }
});

test('network errors become failed', async () => {
  globalThis.fetch = (async () => {
    throw new Error('offline');
  }) as typeof fetch;
  assert.equal(await requestBackfill('tok', 'activities', { start: 0, end: 1 }), 'failed');
});

test('backfill stops after a plan refusal', async () => {
  const urls = mockFetch([409, 403, 202]);
  const outcomes = await backfillWindows('tok', 'activityDetails', splitRange(0, 86400 * 3, 86400));
  assert.deepEqual(outcomes, ['duplicate', 'not_allowed']);
  assert.equal(urls.length, 2);
});

test('initial backfill asks for activities once and details per day', async () => {
  const urls = mockFetch([202]);
  await initialGarminBackfill('tok', 86400 * 40, 30);
  assert.equal(urls.filter((url) => url.includes('/backfill/activities?')).length, 1);
  assert.equal(urls.filter((url) => url.includes('/backfill/activityDetails?')).length, 30);
});
