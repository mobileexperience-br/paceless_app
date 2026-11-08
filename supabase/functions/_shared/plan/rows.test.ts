import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frequencyMatches, parseProfile } from './rows.ts';

const complete = { goal: 'complete_5k', level: 'beginner', strength: 'no' };

test('frequencyMatches aceita a contagem exata para dois, três e quatro dias', () => {
  assert.equal(frequencyMatches('two', 2), true);
  assert.equal(frequencyMatches('two', 3), false);
  assert.equal(frequencyMatches('three', 3), true);
  assert.equal(frequencyMatches('three', 2), false);
  assert.equal(frequencyMatches('four', 4), true);
  assert.equal(frequencyMatches('four', 5), false);
});

test('frequencyMatches aceita cinco ou mais dias a partir de cinco', () => {
  assert.equal(frequencyMatches('five_plus', 4), false);
  assert.equal(frequencyMatches('five_plus', 5), true);
  assert.equal(frequencyMatches('five_plus', 7), true);
});

test('frequencyMatches não bloqueia quando a frequência não foi definida', () => {
  assert.equal(frequencyMatches(null, 1), true);
  assert.equal(frequencyMatches(undefined, 6), true);
});

test('parseProfile recusa perfil cuja contagem de dias não bate com days_per_week', () => {
  const mismatched = { ...complete, days_per_week: 'three', training_days: [1, 3] };
  assert.equal(parseProfile(mismatched), null);
});

test('parseProfile aceita perfil com contagem de dias compatível', () => {
  const matching = { ...complete, days_per_week: 'three', training_days: [1, 3, 5] };
  assert.deepEqual(parseProfile(matching), {
    goal: 'complete_5k',
    level: 'beginner',
    trainingDays: [1, 3, 5],
    strength: 'no',
  });
});
