import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { patchForStep } from './onboardingPatch.ts';
import { trainingDayComboIds, trainingDaysFor } from './trainingDayCombos.ts';

describe('patch por passo do onboarding', () => {
  it('grava a força quando respondida', () => {
    assert.deepEqual(patchForStep('strength', { strength: 'yes' }), { strength: 'yes' });
    assert.deepEqual(patchForStep('strength', { strength: 'no' }), { strength: 'no' });
  });

  it('não grava força sem resposta', () => {
    assert.equal(patchForStep('strength', {}), null);
  });

  it('mantém o patch de objetivo, nível e dias', () => {
    assert.deepEqual(patchForStep('goal', { goal: 'race' }), { goal: 'race' });
    assert.deepEqual(patchForStep('level', { level: 'beginner' }), { level: 'beginner' });
    assert.deepEqual(patchForStep('daysPerWeek', { daysPerWeek: 'three' }), {
      days_per_week: 'three',
      training_days: [],
    });
    assert.equal(patchForStep('goal', {}), null);
  });

  it('grava os dias da combinação escolhida', () => {
    const id = trainingDayComboIds[0];
    if (id === undefined) throw new Error('sem combinações');
    assert.deepEqual(patchForStep('trainingDays', { trainingDays: id }), {
      training_days: [...trainingDaysFor(id)],
    });
  });
});
