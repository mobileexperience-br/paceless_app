import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weekInputsFromSnapshot } from './snapshot.ts';
import { decideWeek } from './rules.ts';

function snapshot(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    state: { current_week: 3, is_last_week: false, block_reason: null },
    sessions: [
      { status: 'completed', target_seconds: 1200, duration_seconds: 1200, perceived_effort: 'easy', rpe: null },
      { status: 'completed', target_seconds: 1200, duration_seconds: 1260, perceived_effort: null, rpe: 4 },
      { status: 'scheduled', target_seconds: 1200, skip_reason: 'weather' },
    ],
    pain: { max: 0, altered_gait: false, next_day: false, stopped: false },
    first_sessions: [],
    sessions_observed_total: 8,
    days_since_last_run: 2,
    longest_30d_seconds: '1260',
    next_week_longest_seconds: 1440,
    week_one_longest_seconds: 900,
    ...overrides,
  };
}

test('rejects malformed snapshots', () => {
  assert.equal(weekInputsFromSnapshot(null), null);
  assert.equal(weekInputsFromSnapshot({ sessions: [] }), null);
  assert.equal(weekInputsFromSnapshot([]), null);
});

test('maps sessions, effort levels and fractions', () => {
  const inputs = weekInputsFromSnapshot(snapshot());
  assert.ok(inputs);
  assert.equal(inputs.done, 2);
  assert.equal(inputs.planned, 3);
  assert.deepEqual(inputs.rpeValues, [3, 4]);
  assert.deepEqual(inputs.completedFractions, [1, 1]);
  assert.deepEqual(inputs.skipReasons, ['weather']);
  assert.equal(inputs.longest30dSeconds, 1260);
  assert.equal(inputs.onboardingSessionSeconds, 900);
  assert.equal(decideWeek(inputs).decision, 'advance');
});

test('explicit fraction wins over duration and is clamped', () => {
  const inputs = weekInputsFromSnapshot(snapshot({
    sessions: [
      { status: 'completed', target_seconds: 1200, duration_seconds: 1200, completed_fraction: '0.5' },
      { status: 'completed', target_seconds: 0, duration_seconds: 600, completed_fraction: 3 },
      { status: 'completed', target_seconds: 1200, duration_seconds: 600 },
    ],
  }));
  assert.ok(inputs);
  assert.deepEqual(inputs.completedFractions, [0.5, 1, 0.5]);
  assert.equal(decideWeek(inputs).decision, 'hold');
});

test('pain flags drive pause and regress', () => {
  const stopped = weekInputsFromSnapshot(snapshot({ pain: { max: 6, stopped: true } }));
  assert.ok(stopped);
  assert.equal(decideWeek(stopped).decision, 'pause');
  const nextDay = weekInputsFromSnapshot(snapshot({ pain: { max: 2, next_day: true } }));
  assert.ok(nextDay);
  assert.equal(decideWeek(nextDay).ruleId, 'regress_pain');
});

test('ignores unknown skip reasons and effort labels', () => {
  const inputs = weekInputsFromSnapshot(snapshot({
    sessions: [{ status: 'completed', perceived_effort: 'insane', skip_reason: 'aliens' }],
  }));
  assert.ok(inputs);
  assert.deepEqual(inputs.rpeValues, []);
  assert.deepEqual(inputs.skipReasons, []);
  assert.deepEqual(inputs.completedFractions, []);
});

test('locked plan and missing history', () => {
  const inputs = weekInputsFromSnapshot(snapshot({
    state: { current_week: 2, block_reason: 'locked' },
    longest_30d_seconds: null,
    days_since_last_run: null,
  }));
  assert.ok(inputs);
  assert.equal(inputs.isPlanLocked, true);
  assert.equal(inputs.longest30dSeconds, null);
  assert.equal(inputs.daysSinceLastRun, null);
  assert.equal(decideWeek(inputs).applicable, false);
});

test('first sessions feed cold start', () => {
  const easy = { rpe: 3, target_seconds: 600, duration_seconds: 600, pain_level: 0 };
  const twoEasy = weekInputsFromSnapshot(snapshot({ first_sessions: [easy, easy] }));
  assert.ok(twoEasy);
  assert.equal(twoEasy.firstTwoCompletedEasy, true);
  const oneHard = weekInputsFromSnapshot(snapshot({
    state: { current_week: 1 },
    first_sessions: [{ ...easy, rpe: 9 }, easy],
  }));
  assert.ok(oneHard);
  assert.equal(oneHard.firstTwoCompletedEasy, false);
  assert.equal(oneHard.firstSession?.rpe, 9);
  assert.equal(decideWeek(oneHard).ruleId, 'cold_start_repeat');
});
