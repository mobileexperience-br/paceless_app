import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runDaysFor, settingsHash } from './hash.ts';
import type { SettingsInput } from './hash.ts';

const beginner: SettingsInput = {
  goal: 'complete_5k',
  level: 'beginner',
  trainingDays: [1, 3, 5],
  strength: 'no',
  tier: 'full',
};

test('dias escolhidos em ordem diferente ou repetidos têm o mesmo hash', () => {
  assert.equal(settingsHash({ ...beginner, trainingDays: [5, 1, 3, 3] }), settingsHash(beginner));
  assert.equal(settingsHash(beginner), 'v6|complete_5k|beginner|1,3,5|no|full');
});

test('mudar só um dia escolhido sem corrida muda o hash', () => {
  const withSpareDay = { ...beginner, trainingDays: [1, 3, 5, 7] };
  assert.deepEqual(runDaysFor(withSpareDay), runDaysFor(beginner));
  assert.notEqual(settingsHash(withSpareDay), settingsHash(beginner));
  assert.notEqual(settingsHash(beginner), settingsHash({ ...beginner, trainingDays: [1, 3, 5, 6] }));
});

test('mudanças que alteram as corridas efetivas mudam o hash', () => {
  assert.notEqual(settingsHash(beginner), settingsHash({ ...beginner, trainingDays: [2, 4, 6] }));
  assert.notEqual(settingsHash(beginner), settingsHash({ ...beginner, trainingDays: [1, 2, 4, 6] }));
});

test('runDaysFor respeita o teto de corridas por semana do nível', () => {
  assert.deepEqual(runDaysFor({ level: 'beginner', trainingDays: [1, 2, 3, 4, 5, 6, 7] }), [1, 3, 5]);
  assert.deepEqual(runDaysFor({ level: 'total_beginner', trainingDays: [2, 4] }), [2, 4]);
});
