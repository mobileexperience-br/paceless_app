import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decideWeek } from './rules.ts';
import { weekInputs } from './fixtures.ts';

test('advances when the week is clean', () => {
  const verdict = decideWeek(weekInputs());
  assert.equal(verdict.decision, 'advance');
  assert.equal(verdict.ruleId, 'advance');
  assert.equal(verdict.applicable, true);
});

test('pause wins over pain regress and high RPE', () => {
  const verdict = decideWeek(weekInputs({ painStopped: true, painMax: 6, rpeValues: [9, 9] }));
  assert.deepEqual([verdict.decision, verdict.ruleId], ['pause', 'pause_pain_stop']);
});

test('pain at 4 regresses one week', () => {
  const verdict = decideWeek(weekInputs({ painMax: 4 }));
  assert.deepEqual([verdict.decision, verdict.steps, verdict.ruleId], ['regress', 1, 'regress_pain']);
});

test('pain at 3 holds and pain at 0 does not hold', () => {
  assert.equal(decideWeek(weekInputs({ painMax: 3 })).decision, 'hold');
  assert.equal(decideWeek(weekInputs({ painMax: 0 })).decision, 'advance');
});

test('altered gait, next-day pain or a pain skip regress for pain', () => {
  assert.equal(decideWeek(weekInputs({ painAlteredGait: true })).ruleId, 'regress_pain');
  assert.equal(decideWeek(weekInputs({ painNextDay: true })).ruleId, 'regress_pain');
  assert.equal(decideWeek(weekInputs({ skipReasons: ['pain'] })).ruleId, 'regress_pain');
});

test('mild pain holds before the gap rules apply', () => {
  const verdict = decideWeek(weekInputs({ painMax: 3, daysSinceLastRun: 30 }));
  assert.deepEqual([verdict.decision, verdict.ruleId], ['hold', 'hold_pain_mild']);
});

test('gap of 6 days advances, 7 days regresses one week', () => {
  assert.equal(decideWeek(weekInputs({ daysSinceLastRun: 6 })).decision, 'advance');
  const seven = decideWeek(weekInputs({ daysSinceLastRun: 7 }));
  assert.deepEqual([seven.decision, seven.steps, seven.ruleId], ['regress', 1, 'regress_gap_7']);
});

test('gap of 13 days regresses one, 14 and 27 days regress two', () => {
  assert.equal(decideWeek(weekInputs({ daysSinceLastRun: 13 })).steps, 1);
  const fourteen = decideWeek(weekInputs({ daysSinceLastRun: 14 }));
  assert.deepEqual([fourteen.steps, fourteen.ruleId], [2, 'regress_gap_14']);
  assert.equal(decideWeek(weekInputs({ daysSinceLastRun: 27 })).steps, 2);
});

test('gap of 28 days regresses to week 1', () => {
  const verdict = decideWeek(weekInputs({ daysSinceLastRun: 28, weekNumber: 4 }));
  assert.deepEqual([verdict.decision, verdict.steps, verdict.ruleId], ['regress', 3, 'regress_gap_28']);
});

test('low confidence limits regress to one step', () => {
  const verdict = decideWeek(weekInputs({ daysSinceLastRun: 20, sessionsObservedTotal: 2 }));
  assert.deepEqual([verdict.steps, verdict.ruleId], [1, 'regress_gap_14']);
  const longGap = decideWeek(weekInputs({ daysSinceLastRun: 28, weekNumber: 5, sessionsObservedTotal: 2 }));
  assert.equal(longGap.steps, 1);
});

test('pain regress is not limited by low confidence', () => {
  const verdict = decideWeek(weekInputs({ painMax: 5, sessionsObservedTotal: 0 }));
  assert.equal(verdict.steps, 1);
});

test('zero runs without time or weather skip regresses one week', () => {
  const verdict = decideWeek(weekInputs({ done: 0, daysSinceLastRun: null }));
  assert.deepEqual([verdict.decision, verdict.ruleId], ['regress', 'regress_no_run']);
});

test('zero runs explained by time or weather repeats', () => {
  assert.equal(decideWeek(weekInputs({ done: 0, skipReasons: ['time'] })).ruleId, 'repeat_under_minimum');
  assert.equal(decideWeek(weekInputs({ done: 0, skipReasons: ['weather'] })).decision, 'repeat');
});

test('two very hard runs repeat the week', () => {
  const verdict = decideWeek(weekInputs({ done: 3, rpeValues: [9, 9, 3] }));
  assert.deepEqual([verdict.decision, verdict.ruleId], ['repeat', 'repeat_rpe']);
});

test('one very hard run repeats only when done is at most 2', () => {
  assert.equal(decideWeek(weekInputs({ done: 2, rpeValues: [9, 3] })).ruleId, 'repeat_rpe');
  assert.equal(decideWeek(weekInputs({ done: 3, rpeValues: [9, 3, 3] })).decision, 'advance');
});

test('done below the minimum repeats', () => {
  assert.equal(decideWeek(weekInputs({ done: 1 })).ruleId, 'repeat_under_minimum');
  assert.equal(decideWeek(weekInputs({ done: 2, planned: 3 })).decision, 'advance');
  assert.equal(decideWeek(weekInputs({ done: 3, planned: 6 })).ruleId, 'repeat_under_minimum');
  assert.equal(decideWeek(weekInputs({ done: 4, planned: 6 })).decision, 'advance');
});

test('average RPE above 5 holds, exactly 5 advances', () => {
  assert.equal(decideWeek(weekInputs({ done: 3, rpeValues: [5, 7] })).ruleId, 'hold_consolidate');
  assert.equal(decideWeek(weekInputs({ done: 3, rpeValues: [3, 7] })).decision, 'advance');
});

test('completion average below 0.8 holds, 0.8 advances', () => {
  assert.equal(decideWeek(weekInputs({ completedFractions: [0.79, 0.79] })).ruleId, 'hold_consolidate');
  assert.equal(decideWeek(weekInputs({ completedFractions: [0.8, 0.8] })).decision, 'advance');
});

test('missing RPE uses only completion for the hold rule', () => {
  assert.equal(decideWeek(weekInputs({ completedFractions: [0.5, 0.5] })).decision, 'hold');
  assert.equal(decideWeek(weekInputs({ completedFractions: [] })).decision, 'advance');
});

test('week 1 never regresses below week 1', () => {
  const verdict = decideWeek(weekInputs({ weekNumber: 1, daysSinceLastRun: 10 }));
  assert.deepEqual([verdict.decision, verdict.steps], ['repeat', 0]);
});

test('week 1 first very hard session forces at most repeat', () => {
  const verdict = decideWeek(
    weekInputs({ weekNumber: 1, firstSession: { rpe: 9, painLevel: 0, completedFraction: 1 } }),
  );
  assert.deepEqual([verdict.decision, verdict.ruleId], ['repeat', 'cold_start_repeat']);
});

test('week 1 advance needs the first two sessions easy', () => {
  const clean = { rpe: 3, painLevel: 0, completedFraction: 1 };
  const notEasy = decideWeek(
    weekInputs({ weekNumber: 1, firstSession: clean, firstTwoCompletedEasy: false }),
  );
  assert.deepEqual([notEasy.decision, notEasy.ruleId], ['hold', 'cold_start_hold']);
  const easy = decideWeek(weekInputs({ weekNumber: 1, firstSession: clean, firstTwoCompletedEasy: true }));
  assert.equal(easy.decision, 'advance');
});

test('advance in a locked or last week is recorded but not applied', () => {
  const locked = decideWeek(weekInputs({ isPlanLocked: true }));
  assert.deepEqual([locked.decision, locked.applicable], ['advance', false]);
  const last = decideWeek(weekInputs({ isLastWeek: true }));
  assert.equal(last.applicable, false);
  assert.equal(decideWeek(weekInputs({ isLastWeek: true, daysSinceLastRun: 7 })).applicable, true);
});
