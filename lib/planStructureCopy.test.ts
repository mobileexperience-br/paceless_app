import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { planStructureLines, strengthDaysFor } from './planStructureCopy.ts';

const settingsLine = 'Você pode mudar dias e fortalecimento em Configurações do plano.';
const beginnerLine = 'Cada corrida alterna trotes e caminhadas — é assim que se começa.';

describe('estrutura da semana no plano pronto', () => {
  it('dois dias com fortalecimento: corridas, fortalecimento em dia sem corrida e ajuda do iniciante', () => {
    const lines = planStructureLines({ trainingDays: 'two_tue_fri', strength: 'yes', level: 'beginner' });
    assert.deepEqual(lines, [
      '2 treinos de corrida por semana (ter e sex).',
      'Fortalecimento curto na quarta, um dia sem corrida.',
      beginnerLine,
      settingsLine,
    ]);
  });

  it('o fortalecimento cai no dia escolhido sem corrida, que é o mais cedo entre as corridas', () => {
    assert.equal(
      planStructureLines({ trainingDays: 'three_mon_wed_fri', strength: 'yes', level: 'total_beginner' })[1],
      'Fortalecimento curto na terça, um dia sem corrida.',
    );
    assert.equal(
      planStructureLines({ trainingDays: 'three_tue_thu_sat', strength: 'yes', level: 'beginner' })[1],
      'Fortalecimento curto na quarta, um dia sem corrida.',
    );
  });

  it('o dia de fortalecimento usa "no" para sábado e domingo', () => {
    assert.equal(
      planStructureLines({ trainingDays: 'four_mon_wed_fri_sun', strength: 'yes', level: 'intermediate' })[1],
      'Fortalecimento curto no domingo, um dia sem corrida.',
    );
  });

  it('cinco dias ou mais para iniciante usa até três corridas', () => {
    const lines = planStructureLines({ trainingDays: 'five_mon_tue_thu_fri_sat', strength: 'no', level: 'beginner' });
    assert.match(lines[0] ?? '', /^3 treinos de corrida por semana/);
  });

  it('sem fortalecimento quando a resposta é não ou talvez depois', () => {
    for (const strength of ['no', 'maybe_later', null] as const) {
      const lines = planStructureLines({ trainingDays: 'three_tue_thu_sat', strength, level: 'beginner' });
      assert.equal(lines.some((line) => line.startsWith('Fortalecimento')), false);
    }
  });

  it('sem dias escolhidos não há linhas', () => {
    assert.deepEqual(planStructureLines({ trainingDays: null, strength: 'yes', level: 'beginner' }), []);
  });

  it('fortalecimento nunca cai em dia de corrida', () => {
    assert.deepEqual(strengthDaysFor([2, 4, 6], [2, 4, 6]), [3]);
    assert.deepEqual(strengthDaysFor([2, 5], [2, 5]), [3]);
    assert.deepEqual(strengthDaysFor([1, 3, 5, 7], [1, 3, 5]), [7]);
    assert.deepEqual(strengthDaysFor([], []), []);
  });

  it('nenhuma linha do plano pronto usa o nome antigo do fortalecimento', () => {
    for (const trainingDays of ['two_tue_fri', 'four_mon_wed_fri_sun', 'seven_every_day'] as const) {
      for (const line of planStructureLines({ trainingDays, strength: 'yes', level: 'beginner' })) {
        assert.doesNotMatch(line, /usculaç/i);
      }
    }
  });
});
