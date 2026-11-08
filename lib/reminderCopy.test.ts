import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { reminderDaysNote } from './reminderCopy.ts';

describe('reminderDaysNote', () => {
  test('avisa quando o plano tem mais dias de treino que dias de lembrete', () => {
    assert.equal(reminderDaysNote([1, 2, 4, 6], [1, 4, 6]), 'Avisamos nos dias de corrida do seu plano');
  });

  test('não mostra o aviso quando os dias batem', () => {
    assert.equal(reminderDaysNote([2, 5], [2, 5]), null);
  });

  test('não mostra o aviso sem dias de treino', () => {
    assert.equal(reminderDaysNote([], []), null);
  });
});
