import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { boundedPayload, flushMsFor, parseSession, remainingQuota, resolveLevel, toRow } from './ingest.ts';

const session = {
  session_id: '11111111-1111-4111-8111-111111111111',
  install_id: '22222222-2222-4222-8222-222222222222',
  platform: 'android',
  app_version: '1.0.0',
};

describe('ingest', () => {
  it('valida a sessão e define o modo', () => {
    assert.equal(parseSession({ ...session, platform: 'tv' }), null);
    assert.equal(parseSession({ ...session, session_id: 'x' }), null);
    assert.equal(parseSession(session)?.mode, 'sampled');
    assert.equal(parseSession({ ...session, mode: 'full' })?.mode, 'full');
  });

  it('monta a linha ignorando user_id do client e limpando o payload', () => {
    const parsed = parseSession(session);
    assert.ok(parsed);
    const row = toRow(parsed, { kind: 'ble', name: 'ble.reading', occurred_at: '2026-12-02T10:00:00Z', user_id: 'evil', payload: { bpm: 70, email: 'a@b.co' }, duration_ms: 12.6 }, null);
    assert.equal(row?.user_id, null);
    assert.deepEqual(row?.payload, { bpm: 70 });
    assert.equal(row?.duration_ms, 13);
    assert.equal(row?.level, 'info');
    assert.equal(toRow(parsed, { kind: 'hack', name: 'x', occurred_at: '2026-12-02T10:00:00Z' }, null), null);
    assert.equal(toRow(parsed, { kind: 'ui', name: 'x', occurred_at: 'ontem' }, null), null);
  });

  it('corta payload grande', () => {
    const big = Object.fromEntries(Array.from({ length: 200 }, (_, index) => [`k${String(index)}`, 'v'.repeat(60)]));
    const result = boundedPayload(big);
    assert.equal(result['truncated'], true);
  });

  it('resolve o nível com kill switch e override vencido', () => {
    const now = new Date('2026-12-02T12:00:00Z');
    const config = { enabled: true, default_level: 'full' as const, sample_rate: 1, max_events_per_session: 5000 };
    assert.equal(resolveLevel(null, null, now), 'off');
    assert.equal(resolveLevel({ ...config, enabled: false }, { level: 'full', expires_at: '2027-01-01T00:00:00Z' }, now), 'off');
    assert.equal(resolveLevel(config, { level: 'full', expires_at: '2027-01-01T00:00:00Z' }, now), 'full');
    assert.equal(resolveLevel(config, { level: 'full', expires_at: '2026-12-01T00:00:00Z' }, now), 'full');
    assert.equal(resolveLevel(config, { level: 'sampled', expires_at: '2027-01-01T00:00:00Z' }, now), 'sampled');
    assert.equal(resolveLevel(config, { level: 'off', expires_at: '2027-01-01T00:00:00Z' }, now), 'off');
    assert.equal(resolveLevel({ ...config, default_level: 'sampled' }, null, now), 'sampled');
    assert.equal(flushMsFor('full'), 15000);
  });

  it('calcula a cota restante', () => {
    assert.equal(remainingQuota(100, 90, 50), 10);
    assert.equal(remainingQuota(100, 120, 50), 0);
    assert.equal(remainingQuota(100, 0, 50), 50);
  });
});
