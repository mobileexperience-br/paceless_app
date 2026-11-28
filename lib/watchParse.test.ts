import { test } from 'node:test';
import assert from 'node:assert/strict';
import { failureFromCode, parseConnections, parseReturn } from './watchParse.ts';

test('parses valid connection rows and skips invalid ones', () => {
  const rows = [
    { provider: 'garmin', status: 'active', last_sync_at: '2026-11-01T10:00:00Z', connected_at: '2026-10-01T10:00:00Z' },
    { provider: 'polar', status: 'reconnect_required', last_sync_at: null, connected_at: '2026-10-02T10:00:00Z' },
    { provider: 'strava', status: 'active', last_sync_at: null, connected_at: '2026-10-02T10:00:00Z' },
    { provider: 'coros', status: 'weird', last_sync_at: null, connected_at: '2026-10-02T10:00:00Z' },
    { provider: 'coros', status: 'active', last_sync_at: null, connected_at: 'nope' },
    null,
  ];
  const parsed = parseConnections(rows);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0]?.lastSyncAt?.toISOString(), '2026-11-01T10:00:00.000Z');
  assert.equal(parsed[1]?.status, 'reconnect_required');
  assert.equal(parsed[1]?.lastSyncAt, null);
  assert.deepEqual(parseConnections('x'), []);
});

test('maps server error codes to failures', () => {
  assert.equal(failureFromCode('integration_not_configured'), 'not_configured');
  assert.equal(failureFromCode('permission_missing'), 'permission_missing');
  assert.equal(failureFromCode('other'), 'unknown');
  assert.equal(failureFromCode(null), 'unknown');
});

test('parses the deep link return', () => {
  assert.deepEqual(parseReturn({ provider: 'garmin', status: 'ok' }), { provider: 'garmin', ok: true, reason: null });
  assert.deepEqual(parseReturn({ provider: 'polar', status: 'error', reason: 'polar_consent' }), {
    provider: 'polar',
    ok: false,
    reason: 'polar_consent',
  });
  assert.equal(parseReturn({ provider: 'polar', status: 'error', reason: 'zzz' })?.reason, 'unknown');
  assert.equal(parseReturn({ provider: 'x', status: 'ok' }), null);
  assert.equal(parseReturn({ provider: 'garmin' }), null);
});
