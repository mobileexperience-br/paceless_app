import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { reminderDaysNote } from './reminderCopy.ts';

describe('reminderDaysNote', () => {
  test('avisa para frequência de quatro dias', () => {
    assert.equal(reminderDaysNote('four'), 'Avisamos nos dias de corrida do seu plano');
  });

  test('avisa para frequência de cinco dias ou mais', () => {
    assert.equal(reminderDaysNote('five_plus'), 'Avisamos nos dias de corrida do seu plano');
  });

  test('não mostra o aviso para duas ou três vezes por semana', () => {
    assert.equal(reminderDaysNote('two'), null);
    assert.equal(reminderDaysNote('three'), null);
  });

  test('não mostra o aviso sem frequência definida', () => {
    assert.equal(reminderDaysNote(null), null);
  });
});
