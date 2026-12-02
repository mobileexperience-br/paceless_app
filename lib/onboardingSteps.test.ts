import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  flowStepTitle,
  onboardingSteps,
  optionsForStep,
  personalStepTitle,
  stepSubtitle,
  strengthDescriptions,
  trainingDaysSubtitle,
} from './onboardingSteps.ts';
import { onboardingStepKeys } from '@/types/onboarding';

describe('passos do onboarding', () => {
  it('segue a ordem de onboardingStepKeys, com fortalecimento antes do preparo', () => {
    assert.deepEqual(
      onboardingSteps.map((step) => step.key),
      ['goal', 'daysPerWeek', 'trainingDays', 'strength', 'level'],
    );
    assert.deepEqual(onboardingSteps.map((step) => step.key), [...onboardingStepKeys]);
  });

  it('passo de fortalecimento tem as três opções com descrição', () => {
    const strength = onboardingSteps.find((step) => step.key === 'strength');
    assert.equal(strength?.title, 'Quer incluir fortalecimento?');
    assert.deepEqual(
      strength?.options.map((option) => option.id),
      ['yes', 'maybe_later', 'no'],
    );
    for (const option of strength?.options ?? []) {
      assert.ok(option.description && option.description.length > 0);
    }
    assert.equal(strengthDescriptions.no, 'O plano fica só com corrida e caminhada');
  });

  it('copy de dias fala em correr', () => {
    const days = onboardingSteps.find((step) => step.key === 'daysPerWeek');
    assert.equal(days?.title, 'Quantos dias por semana você pode correr?');
    assert.match(days?.subtitle ?? '', /dias de corrida/);
    assert.equal(days?.subtitle.includes('mesmos dias'), false);
    assert.equal(strengthDescriptions.yes, 'Uma sessão curta por semana, num dia sem corrida');
  });

  it('subtítulo de dias muda com a quantidade de dias, sem citar iniciante', () => {
    const trainingDays = onboardingSteps.find((step) => step.key === 'trainingDays');
    assert.ok(trainingDays);
    assert.equal(stepSubtitle(trainingDays, { daysPerWeek: 'two' }), 'Escolha os dias em que você vai correr.');
    assert.equal(stepSubtitle(trainingDays, { daysPerWeek: 'three' }), 'Escolha os dias em que você vai correr.');
    assert.equal(
      trainingDaysSubtitle('four'),
      'Escolha seus dias livres. Vamos usar 3 para correr; os outros ficam para descanso ou fortalecimento.',
    );
    assert.equal(trainingDaysSubtitle('five_plus'), trainingDaysSubtitle('four'));
    assert.doesNotMatch(trainingDaysSubtitle('four'), /iniciante|começando/);
  });

  it('opções de 4+ dias mostram os dias de corrida efetivos, opções de 2 e 3 não', () => {
    const trainingDays = onboardingSteps.find((step) => step.key === 'trainingDays');
    assert.ok(trainingDays);
    const fourDay = optionsForStep(trainingDays, { daysPerWeek: 'four' });
    assert.equal(fourDay.find((option) => option.id === 'four_mon_wed_fri_sun')?.description, 'Corrida: seg, qua e sex');
    for (const option of optionsForStep(trainingDays, { daysPerWeek: 'two' })) {
      assert.equal(option.description, undefined);
    }
  });

  it('nenhuma copy do onboarding diz Opcional', () => {
    for (const step of onboardingSteps) {
      assert.equal(step.subtitle.includes('Opcional'), false);
      for (const option of step.options) {
        assert.equal((option.description ?? '').includes('Opcional'), false);
      }
    }
  });

  it('título do passo pessoal vem da lista de passos', () => {
    assert.equal(flowStepTitle('personal'), personalStepTitle);
    assert.equal(flowStepTitle('strength'), 'Quer incluir fortalecimento?');
  });
});
