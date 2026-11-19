import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { draftProblem, maskDate, maskTime, startsAtFrom } from './corraEventDraft.ts';

const now = new Date('2026-11-18T12:00:00Z');
const base = { title: 'Treino leve', date: '20/11/2026', time: '07:00', neighborhood: 'Centro', meetingPoint: 'Praça', durationMin: 45, capacity: 8 };

describe('corraEventDraft', () => {
  it('mascaras', () => {
    assert.equal(maskTime('0730'), '07:30');
    assert.equal(maskDate('20112026'), '20/11/2026');
  });

  it('data e hora em Sao Paulo', () => {
    assert.equal(startsAtFrom('20/11/2026', '07:00')?.toISOString(), '2026-11-20T10:00:00.000Z');
    assert.equal(startsAtFrom('31/02/2026', '07:00'), null);
    assert.equal(startsAtFrom('20/11/2026', '25:00'), null);
  });

  it('valida a janela do evento', () => {
    assert.equal(draftProblem(base, now), null);
    assert.match(draftProblem({ ...base, date: '18/11/2026', time: '10:00' }, now) ?? '', /2 horas/);
    assert.match(draftProblem({ ...base, capacity: 2 }, now) ?? '', /Capacidade/);
  });
});
