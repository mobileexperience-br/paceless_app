import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { dayPhrase, hasLockedWeeks, joinDayNames, planStructureFacts, strengthDaysFor, weeksLabel } from './planStructureCopy.ts';

describe('fatos da estrutura da semana no plano pronto', () => {
  it('dois dias com fortalecimento: corridas, fortalecimento em dia sem corrida e trote para iniciante', () => {
    assert.deepEqual(planStructureFacts({ trainingDays: 'two_tue_fri', strength: 'yes', level: 'beginner' }), {
      runDays: [2, 5],
      strengthDay: 3,
      walkRun: true,
    });
  });

  it('o fortalecimento cai no dia escolhido sem corrida, que é o mais cedo entre as corridas', () => {
    assert.equal(
      planStructureFacts({ trainingDays: 'three_mon_wed_fri', strength: 'yes', level: 'total_beginner' }).strengthDay,
      2,
    );
    assert.equal(
      planStructureFacts({ trainingDays: 'three_tue_thu_sat', strength: 'yes', level: 'beginner' }).strengthDay,
      3,
    );
  });

  it('o fortalecimento pode cair no domingo', () => {
    assert.equal(
      planStructureFacts({ trainingDays: 'four_mon_wed_fri_sun', strength: 'yes', level: 'intermediate' }).strengthDay,
      7,
    );
  });

  it('cinco dias ou mais usa até três corridas em qualquer nível', () => {
    const facts = planStructureFacts({ trainingDays: 'five_mon_tue_thu_fri_sat', strength: 'no', level: 'advanced' });
    assert.equal(facts.runDays.length, 3);
    assert.equal(facts.walkRun, false);
  });

  it('sem fortalecimento quando a resposta é não, talvez depois ou ausente', () => {
    for (const strength of ['no', 'maybe_later', null] as const) {
      assert.equal(
        planStructureFacts({ trainingDays: 'three_tue_thu_sat', strength, level: 'beginner' }).strengthDay,
        null,
      );
    }
  });

  it('trote e caminhada só para iniciante total e iniciante', () => {
    assert.equal(planStructureFacts({ trainingDays: 'two_mon_thu', strength: null, level: 'total_beginner' }).walkRun, true);
    assert.equal(planStructureFacts({ trainingDays: 'two_mon_thu', strength: null, level: 'intermediate' }).walkRun, false);
  });

  it('sem dias escolhidos não há corridas nem fortalecimento', () => {
    assert.deepEqual(planStructureFacts({ trainingDays: null, strength: 'yes', level: 'beginner' }), {
      runDays: [],
      strengthDay: null,
      walkRun: true,
    });
  });

  it('fortalecimento nunca cai em dia de corrida', () => {
    assert.deepEqual(strengthDaysFor([2, 4, 6], [2, 4, 6]), [3]);
    assert.deepEqual(strengthDaysFor([2, 5], [2, 5]), [3]);
    assert.deepEqual(strengthDaysFor([1, 3, 5, 7], [1, 3, 5]), [7]);
    assert.deepEqual(strengthDaysFor([], []), []);
  });

  it('frases de dia e junção de nomes', () => {
    assert.equal(dayPhrase(7), 'no domingo');
    assert.equal(dayPhrase(3), 'na quarta');
    assert.equal(joinDayNames(['seg', 'qua', 'sex']), 'seg, qua e sex');
    assert.equal(joinDayNames(['ter', 'sex']), 'ter e sex');
  });

  it('semanas bloqueadas só no plano gratuito com semanas a mais', () => {
    assert.equal(weeksLabel(1), '1 semana');
    assert.equal(weeksLabel(8), '8 semanas');
    assert.equal(hasLockedWeeks({ weeks: 2, fullWeeks: 8, tier: 'free' }), true);
    assert.equal(hasLockedWeeks({ weeks: 8, fullWeeks: 8, tier: 'free' }), false);
    assert.equal(hasLockedWeeks({ weeks: 8, fullWeeks: 8, tier: 'full' }), false);
  });
});
