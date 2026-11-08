import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isoWeekdayOf, reminderDaysFor, type RunSlot } from './reminderDays.ts';
import { trainingDaysLabel } from './reminderCopy.ts';
import { comboGroup, comboIdForDays, trainingDayCombos } from './trainingDayCombos.ts';

const sunday = '2026-11-08';
const monday = '2026-11-09';
const wednesday = '2026-11-11';
const friday = '2026-11-13';

function run(date: string, status: RunSlot['status'] = 'scheduled'): RunSlot {
  return { date, kind: 'run', status };
}

describe('isoWeekdayOf', () => {
  it('segunda é 1 e domingo é 7', () => {
    assert.equal(isoWeekdayOf(monday), 1);
    assert.equal(isoWeekdayOf(wednesday), 3);
    assert.equal(isoWeekdayOf(sunday), 7);
  });
});

describe('reminderDaysFor', () => {
  it('usa os dias das corridas do plano, em ordem e sem repetir', () => {
    const days = reminderDaysFor([run(friday), run(monday), run(wednesday), run(monday, 'completed')]);
    assert.deepEqual(days, [1, 3, 5]);
  });

  it('ignora sessões de força, descanso e corridas canceladas', () => {
    const slots: RunSlot[] = [
      { date: monday, kind: 'strength', status: 'scheduled' },
      { date: wednesday, kind: 'rest', status: 'scheduled' },
      run(friday, 'cancelled'),
      run(sunday),
    ];
    assert.deepEqual(reminderDaysFor(slots), [7]);
  });

  it('sem sessões de corrida não agenda nenhum dia', () => {
    assert.deepEqual(reminderDaysFor([]), []);
  });

  it('segue os dias do plano, mesmo que o perfil tenha outros', () => {
    const planDays = reminderDaysFor([run(wednesday), run(sunday)]);
    assert.deepEqual(planDays, [3, 7]);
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
