import { test } from 'node:test';
import assert from 'node:assert/strict';
import { capSecondsFor } from './cap.ts';
import { decideWeek } from './rules.ts';
import { weekInputs } from './fixtures.ts';

test('cap is the longest 30-day session plus a five minute floor', () => {
  assert.equal(capSecondsFor(weekInputs({ longest30dSeconds: 1800 })), 2100);
});

test('cap keeps the five minute floor for short histories', () => {
  assert.equal(capSecondsFor(weekInputs({ longest30dSeconds: 60 })), 360);
});

test('cap falls back to the onboarding session without history', () => {
  const inputs = weekInputs({ longest30dSeconds: null, onboardingSessionSeconds: 1200 });
  assert.equal(capSecondsFor(inputs), 1200);
});

test('next week session at the cap is not capped', () => {
  const verdict = decideWeek(weekInputs({ nextWeekLongestSessionSeconds: 2100 }));
  assert.deepEqual([verdict.decision, verdict.capped, verdict.capSeconds], ['advance', false, null]);
});

test('next week session above the cap is capped at the limit', () => {
  const verdict = decideWeek(weekInputs({ nextWeekLongestSessionSeconds: 2101 }));
  assert.deepEqual([verdict.decision, verdict.capped, verdict.capSeconds], ['advance', true, 2100]);
});

test('without history a session above the onboarding length is capped', () => {
  const verdict = decideWeek(
    weekInputs({ longest30dSeconds: null, onboardingSessionSeconds: 1200, nextWeekLongestSessionSeconds: 1500 }),
  );
  assert.deepEqual([verdict.capped, verdict.capSeconds], [true, 1200]);
});

test('continuous block is never capped', () => {
  const verdict = decideWeek(weekInputs({ isContinuousBlock: true, nextWeekLongestSessionSeconds: 9999 }));
  assert.equal(verdict.capped, false);
});

test('non-advance decisions are never capped', () => {
  const verdict = decideWeek(weekInputs({ daysSinceLastRun: 7, nextWeekLongestSessionSeconds: 9999 }));
  assert.deepEqual([verdict.decision, verdict.capped], ['regress', false]);
});

test('locked advance is not capped because it is not applied', () => {
  const verdict = decideWeek(weekInputs({ isPlanLocked: true, nextWeekLongestSessionSeconds: 9999 }));
  assert.deepEqual([verdict.applicable, verdict.capped], [false, false]);
});

test('cap grows 110 percent for long histories', () => {
  assert.equal(capSecondsFor(weekInputs({ longest30dSeconds: 3600 })), 3960);
  assert.equal(capSecondsFor(weekInputs({ longest30dSeconds: 5400 })), 5940);
});
