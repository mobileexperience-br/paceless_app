import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isoDate, periodOf, spokenDuration, spokenEventDate } from './corraFormat.ts';

describe('corraFormat', () => {
  it('periodo do dia em Sao Paulo', () => {
    assert.equal(periodOf(new Date('2026-11-20T09:00:00Z')), 'morning');
    assert.equal(periodOf(new Date('2026-11-20T18:00:00Z')), 'afternoon');
    assert.equal(periodOf(new Date('2026-11-20T22:00:00Z')), 'evening');
  });

  it('duracao e horario por extenso', () => {
    assert.equal(spokenDuration(45), '45 minutos');
    assert.equal(spokenDuration(90), '1 hora e 30 minutos');
    assert.match(spokenEventDate(new Date('2026-11-20T10:00:00Z')), /às 7 horas$/);
  });

  it('data iso local', () => {
    assert.equal(isoDate(new Date('2026-11-20T02:00:00Z')), '2026-11-19');
  });
});
