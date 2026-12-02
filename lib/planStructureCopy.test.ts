import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { planStructureLines, strengthDaysFor } from './planStructureCopy.ts';

const settingsLine = 'Você pode mudar dias e fortalecimento em Configurações do plano.';

describe('estrutura da semana no plano pronto', () => {
  it('dois dias com fortalecimento: corridas, força no primeiro dia e ajuda do iniciante', () => {
    const lines = planStructureLines({ trainingDays: 'two_tue_fri', strength: 'yes', level: 'beginner' });
    assert.deepEqual(lines, [
      '2 treinos de corrida por semana (ter e sex).',
      'Fortalecimento curto junto do treino de terça.',
      'Cada corrida alterna trotes e caminhadas — é assim que se começa.',
      settingsLine,
    ]);
  });

  it('três dias com fortalecimento: só o primeiro dia de corrida recebe força', () => {
    const lines = planStructureLines({ trainingDays: 'three_mon_wed_fri', strength: 'yes', level: 'total_beginner' });
    assert.equal(lines[0], '3 treinos de corrida por semana (seg, qua e sex).');
    assert.equal(lines[1], 'Fortalecimento curto junto do treino de segunda.');
    assert.equal(lines.length, 4);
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

  it('fortalecimento nunca cai no dia do longão', () => {
    assert.deepEqual(strengthDaysFor([2, 4, 6]), [2]);
    assert.deepEqual(strengthDaysFor([2, 5]), [2]);
  });
});
