import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { effectiveRunDays, runsKey } from './planRunDays.ts';
import type { TrainingDayComboId } from './trainingDayCombos.ts';

describe('corridas efetivas por combinação de dias', () => {
  it('combinações de 3 a 7 dias que dão as mesmas corridas compartilham a chave', () => {
    const ids: TrainingDayComboId[] = ['three_mon_wed_fri', 'four_mon_wed_fri_sun', 'seven_every_day'];
    assert.deepEqual(new Set(ids.map(runsKey)), new Set(['1,3,5']));
  });

  it('combinação com corridas diferentes tem chave diferente', () => {
    assert.notEqual(runsKey('five_mon_tue_thu_fri_sat'), runsKey('three_mon_wed_fri'));
  });

  it('mantém os dias quando cabem no teto de corridas', () => {
    assert.deepEqual(effectiveRunDays('two_tue_fri'), [2, 5]);
    assert.deepEqual(effectiveRunDays('three_tue_thu_sat'), [2, 4, 6]);
  });

  it('chave vazia quando não há combinação', () => {
    assert.equal(runsKey(null), '');
  });
});
