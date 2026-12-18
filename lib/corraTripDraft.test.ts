import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isoFromMasked, tripProblem } from './corraTripDraft.ts';

describe('corraTripDraft', () => {
  it('converte data mascarada', () => {
    assert.equal(isoFromMasked('05/12/2026'), '2026-12-05');
    assert.equal(isoFromMasked('31/04/2026'), null);
  });

  it('valida o intervalo', () => {
    assert.equal(tripProblem('2026-12-01', '2026-12-10', '2026-11-19'), null);
    assert.match(tripProblem('2026-12-10', '2026-12-01', '2026-11-19') ?? '', /depois/);
    assert.match(tripProblem('2026-12-01', '2027-01-15', '2026-11-19') ?? '', /30 dias/);
    assert.match(tripProblem('2026-11-01', '2026-11-10', '2026-11-19') ?? '', /hoje/);
  });
});
