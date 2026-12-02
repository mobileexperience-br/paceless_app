import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  answersFromProfile,
  applyAnswer,
  isEligibleLevel,
  pendingRequiredStep,
  pendingStep,
} from './onboardingProgress.ts';
import { trainingDayComboIds } from '@/lib/trainingDayCombos';
import { onboardingStepKeys, type OnboardingAnswers } from '@/types/onboarding';
import type { ProfileRow } from '@/types/database';

const completeAnswers: OnboardingAnswers = {
  goal: 'complete_5k',
  level: 'beginner',
  daysPerWeek: 'three',
  trainingDays: trainingDayComboIds[0] as OnboardingAnswers['trainingDays'],
  strength: 'no',
};

const profileRow = {
  id: 'user-1',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  goal: 'race',
  level: 'beginner',
  days_per_week: 'two',
  training_days: [2, 5],
  strength: 'yes',
} as unknown as ProfileRow;

describe('elegibilidade do onboarding', () => {
  it('aceita os niveis iniciantes', () => {
    assert.equal(isEligibleLevel('total_beginner'), true);
    assert.equal(isEligibleLevel('beginner'), true);
  });

  it('recusa intermediario e avancado (DP-01)', () => {
    assert.equal(isEligibleLevel('intermediate'), false);
    assert.equal(isEligibleLevel('advanced'), false);
  });

  it('pede a primeira etapa sem respostas e nenhuma com tudo respondido', () => {
    assert.equal(pendingStep({}), onboardingStepKeys[0]);
    assert.equal(pendingStep(completeAnswers), null);
  });
});

describe('ordem e aplicação das respostas', () => {
  it('fortalecimento entre os dias e o preparo', () => {
    const order = onboardingStepKeys;
    assert.ok(order.indexOf('trainingDays') < order.indexOf('strength'));
    assert.ok(order.indexOf('strength') < order.indexOf('level'));
  });

  it('pendingStep devolve strength após trainingDays e antes de level', () => {
    const answers = { goal: 'race', daysPerWeek: 'two', trainingDays: 'two_tue_fri' } as const;
    assert.equal(pendingStep(answers), 'strength');
    assert.equal(pendingStep({ ...answers, strength: 'yes' }), 'level');
  });

  it('aceita as três opções de fortalecimento e ignora valor inválido', () => {
    assert.deepEqual(applyAnswer({}, 'strength', 'yes'), { strength: 'yes' });
    assert.deepEqual(applyAnswer({}, 'strength', 'maybe_later'), { strength: 'maybe_later' });
    assert.deepEqual(applyAnswer({}, 'strength', 'no'), { strength: 'no' });
    assert.deepEqual(applyAnswer({}, 'strength', 'always'), {});
  });
});

describe('respostas restauradas do perfil', () => {
  it('não restaura strength mesmo com o valor salvo na linha', () => {
    const answers = answersFromProfile(profileRow);
    assert.equal(answers.strength, undefined);
    assert.equal(answers.goal, 'race');
  });

  it('pendingRequiredStep ignora strength', () => {
    assert.equal(pendingRequiredStep({ goal: 'race', daysPerWeek: 'two', trainingDays: 'two_tue_fri', level: 'beginner' }), null);
    assert.equal(pendingRequiredStep({ goal: 'race', daysPerWeek: 'two', trainingDays: 'two_tue_fri' }), 'level');
    assert.equal(pendingRequiredStep({}), 'goal');
  });
});
