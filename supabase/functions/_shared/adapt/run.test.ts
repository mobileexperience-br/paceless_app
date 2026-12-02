import { test } from 'node:test';
import assert from 'node:assert/strict';
import { brazilToday, runWeekly } from './run.ts';
import type { AdaptStore, AppliedVerdict } from './run.ts';

const goodWeek = {
  state: { current_week: 3, is_last_week: false, block_reason: null },
  sessions: [
    { status: 'completed', rpe: 3, completed_fraction: 1 },
    { status: 'completed', rpe: 4, completed_fraction: 1 },
    { status: 'completed', rpe: 3, completed_fraction: 1 },
  ],
  pain: { max: 0 },
  first_sessions: [],
  sessions_observed_total: 9,
  days_since_last_run: 1,
  longest_30d_seconds: 1500,
  next_week_longest_seconds: 1500,
  week_one_longest_seconds: 900,
};

function store(snapshots: Record<string, unknown>, applyStatus = 'applied'): AdaptStore & { calls: AppliedVerdict[] } {
  const calls: AppliedVerdict[] = [];
  return {
    calls,
    dueUsers: () => Promise.resolve(Object.keys(snapshots)),
    snapshot: (userId) => {
      const value = snapshots[userId];
      return value instanceof Error ? Promise.reject(value) : Promise.resolve(value);
    },
    apply: (_userId, _today, verdict) => {
      calls.push(verdict);
      return Promise.resolve(applyStatus);
    },
  };
}

test('brazilToday uses UTC-3', () => {
  assert.equal(brazilToday(new Date('2026-12-03T02:59:00Z')), '2026-12-02');
  assert.equal(brazilToday(new Date('2026-12-03T03:00:00Z')), '2026-12-03');
});

test('applies verdict with rule version and counts outcomes', async () => {
  const fake = store({
    ok: goodWeek,
    broken: null,
    boom: new Error('db down'),
    last: { ...goodWeek, state: { current_week: 8, is_last_week: true } },
  });
  const summary = await runWeekly(fake, '2026-12-02');
  assert.deepEqual(summary, { due: 4, applied: 1, skipped: 2, failed: 1 });
  assert.equal(fake.calls.length, 1);
  assert.equal(fake.calls[0]?.decision, 'advance');
  assert.equal(fake.calls[0]?.ruleVersion, 'v1.0');
});

test('duplicate apply counts as skipped', async () => {
  const summary = await runWeekly(store({ ok: goodWeek }, 'duplicate'), '2026-12-02');
  assert.deepEqual(summary, { due: 1, applied: 0, skipped: 1, failed: 0 });
});
