import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { reminderDaysFor, type ReminderContext } from './reminderDays.ts';
import { trainingDaysLabel } from './reminderCopy.ts';
import { comboGroup, comboIdForDays, trainingDayCombos, type Weekday } from './trainingDayCombos.ts';

function hasAdjacentDays(days: readonly Weekday[]): boolean {
  return days.some((day) => days.includes((day % 7) + 1));
}

function activeBeginner(trainingDays: readonly number[]): ReminderContext {
  return { level: 'beginner', trainingDays, hasActivePlan: true };
}

describe('reminderDaysFor', () => {
  it('mantém até 3 dias e nunca agenda dias seguidos quando há como evitar', () => {
    for (const combo of trainingDayCombos) {
      const days = reminderDaysFor(activeBeginner(combo.days));
      assert.ok(days.length <= 3, combo.id);
      assert.ok(days.every((day) => combo.days.includes(day)), combo.id);
      if (combo.id !== 'four_tue_wed_fri_sat') assert.equal(hasAdjacentDays(days), false, combo.id);
    }
  });

  it('combos de dois e três dias ficam iguais aos dias escolhidos', () => {
    for (const combo of trainingDayCombos.filter((item) => item.days.length <= 3)) {
      assert.deepEqual(reminderDaysFor(activeBeginner(combo.days)), [...combo.days], combo.id);
    }
  });

  it('todos os dias viram três lembretes, não o rótulo de sete dias', () => {
    const days = reminderDaysFor(activeBeginner([1, 2, 3, 4, 5, 6, 7]));
    assert.deepEqual(days, [1, 3, 5]);
    assert.notEqual(trainingDaysLabel(days), 'Todos os dias');
  });
});

describe('reminderDaysFor sem plano ativo ou fora do nível atendido', () => {
  it('não agenda sem plano ativo', () => {
    assert.deepEqual(reminderDaysFor({ level: 'beginner', trainingDays: [1, 3, 5], hasActivePlan: false }), []);
  });

  it('não agenda para intermediário nem avançado, que não têm plano', () => {
    for (const level of ['intermediate', 'advanced'] as const) {
      assert.deepEqual(reminderDaysFor({ level, trainingDays: [1, 3, 5], hasActivePlan: true }), []);
    }
  });

  it('não agenda sem nível definido', () => {
    assert.deepEqual(reminderDaysFor({ level: null, trainingDays: [1, 3, 5], hasActivePlan: true }), []);
  });

  it('iniciante total usa o mesmo teto de três corridas', () => {
    const days = reminderDaysFor({ level: 'total_beginner', trainingDays: [1, 2, 3, 4, 5, 6, 7], hasActivePlan: true });
    assert.deepEqual(days, [1, 3, 5]);
  });
});

describe('rótulo dos dias agendados', () => {
  it('usa o nome do combo quando existe e lista os dias com "e" quando não existe', () => {
    assert.equal(trainingDaysLabel([2, 4, 6]), 'Terça, quinta e sábado');
    assert.equal(trainingDaysLabel([1, 4, 6]), 'Segunda, quinta e sábado');
    assert.equal(trainingDaysLabel([1, 4]), 'Segunda e quinta');
    assert.equal(trainingDaysLabel([]), 'Nenhum dia definido');
  });
});

describe('combos de dias', () => {
  it('ida e volta entre id, grupo e dias', () => {
    for (const combo of trainingDayCombos) {
      assert.equal(comboIdForDays(combo.days), combo.id);
      assert.equal(comboGroup(combo.id), combo.group);
    }
  });
});
