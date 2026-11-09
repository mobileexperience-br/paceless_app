import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, daysBetween, firstSessionDate, mondayOf, relativeDayLabel, weekdayName } from './planCalendar.ts';
import { localToday } from './planDates.ts';

describe('planCalendar', () => {
  it('soma dias atravessando mes e ano', () => {
    assert.equal(addDays('2026-12-30', 3), '2027-01-02');
    assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  });

  it('encontra a segunda-feira da semana', () => {
    assert.equal(mondayOf('2026-11-08'), '2026-11-02');
    assert.equal(mondayOf('2026-11-02'), '2026-11-02');
  });

  it('conta dias entre datas', () => {
    assert.equal(daysBetween('2026-11-02', '2026-11-09'), 7);
  });

  it('nomeia o dia da semana em PT-BR', () => {
    assert.equal(weekdayName('2026-11-02'), 'Segunda');
    assert.equal(weekdayName('2026-11-08'), 'Domingo');
  });

  it('vira o dia no fuso do produto (America/Sao_Paulo)', () => {
    assert.equal(localToday(new Date('2026-11-03T02:59:00Z')), '2026-11-02');
    assert.equal(localToday(new Date('2026-11-03T03:00:00Z')), '2026-11-03');
  });

  it('primeiro treino cai na semana atual se ainda não passou', () => {
    assert.equal(firstSessionDate('2026-11-02', [3, 5]), '2026-11-04');
  });

  it('primeiro treino vai para a semana seguinte quando o dia já passou', () => {
    assert.equal(firstSessionDate('2026-11-05', [2, 4, 6]), '2026-11-10');
  });

  it('sem dias de treino não há primeiro treino', () => {
    assert.equal(firstSessionDate('2026-11-02', []), null);
  });
});

describe('relativeDayLabel', () => {
  it('rotula hoje, amanha e os demais dias pelo nome da semana', () => {
    assert.equal(relativeDayLabel('2026-11-09', '2026-11-09'), 'Hoje');
    assert.equal(relativeDayLabel('2026-11-10', '2026-11-09'), 'Amanhã');
    assert.equal(relativeDayLabel('2026-11-12', '2026-11-09'), weekdayName('2026-11-12'));
  });
});
