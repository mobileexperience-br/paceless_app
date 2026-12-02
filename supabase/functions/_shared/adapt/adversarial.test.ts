import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reasonFor } from './reason.ts';
import { decideWeek, minimumDone } from './rules.ts';
import { weekInputs } from './fixtures.ts';

function verdictFor(overrides: Parameters<typeof weekInputs>[0]) {
  const inputs = weekInputs(overrides);
  return { verdict: decideWeek(inputs), inputs };
}

test('week one with pain repeats and explains repeat, not regress', () => {
  const { verdict, inputs } = verdictFor({ weekNumber: 1, painMax: 5, done: 2 });
  assert.equal(verdict.decision, 'repeat');
  assert.match(reasonFor(verdict, inputs), /repetir a semana 1/);
  assert.doesNotMatch(reasonFor(verdict, inputs), /Voltamos 1 semana/);
});

test('mild pain holds with an observation text, not praise', () => {
  const { verdict, inputs } = verdictFor({ painMax: 2 });
  assert.equal(verdict.ruleId, 'hold_pain_mild');
  const text = reasonFor(verdict, inputs);
  assert.match(text, /observar/);
  assert.match(text, /profissional de saúde/);
  assert.doesNotMatch(text, /Semana boa/);
});

test('single very hard run uses the singular', () => {
  const { verdict, inputs } = verdictFor({ done: 2, rpeValues: [9, 3] });
  assert.equal(verdict.ruleId, 'repeat_rpe');
  assert.equal(reasonFor(verdict, inputs), '1 corrida ficou muito pesada. Vamos repetir a semana.');
});

test('cap at 60 minutes is 110 percent of the longest session', () => {
  const { verdict } = verdictFor({ longest30dSeconds: 3600, nextWeekLongestSessionSeconds: 3961 });
  assert.deepEqual([verdict.capped, verdict.capSeconds], [true, 3960]);
});

test('cap at 90 minutes is 110 percent of the longest session', () => {
  const { verdict } = verdictFor({ longest30dSeconds: 5400, nextWeekLongestSessionSeconds: 5940 });
  assert.equal(verdict.capped, false);
  const over = verdictFor({ longest30dSeconds: 5400, nextWeekLongestSessionSeconds: 5941 });
  assert.equal(over.verdict.capSeconds, 5940);
});

test('everything skipped for fatigue is a no-run regress', () => {
  const { verdict } = verdictFor({ done: 0, skipReasons: ['fatigue'], weekNumber: 3 });
  assert.deepEqual([verdict.decision, verdict.ruleId, verdict.steps], ['regress', 'regress_no_run', 1]);
});

test('everything skipped for motivation is a no-run regress', () => {
  const { verdict } = verdictFor({ done: 0, skipReasons: ['motivation'], weekNumber: 3 });
  assert.deepEqual([verdict.decision, verdict.ruleId], ['regress', 'regress_no_run']);
});

test('planned zero still requires the two-run minimum', () => {
  assert.equal(minimumDone(0), 2);
  const { verdict } = verdictFor({ planned: 0, done: 1 });
  assert.equal(verdict.decision, 'repeat');
});

test('pain pause wins over a 28 day gap', () => {
  const { verdict } = verdictFor({ painStopped: true, daysSinceLastRun: 30, weekNumber: 5 });
  assert.deepEqual([verdict.decision, verdict.ruleId], ['pause', 'pause_pain_stop']);
});

test('cold start with pain on the first session repeats', () => {
  const { verdict } = verdictFor({
    weekNumber: 1,
    daysSinceLastRun: null,
    firstSession: { rpe: 3, painLevel: 4, completedFraction: 1 },
    done: 3,
  });
  assert.deepEqual([verdict.decision, verdict.ruleId], ['repeat', 'cold_start_repeat']);
});
