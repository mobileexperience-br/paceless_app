import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildShareText } from './corraShareText.ts';

describe('corraShareText', () => {
  it('inclui titulo, local e companhia', () => {
    const text = buildShareText({ title: 'Treino leve', startsAt: new Date('2026-11-20T10:00:00Z'), place: 'Parque', withName: 'Bia' });
    assert.match(text, /Treino leve/);
    assert.match(text, /Onde: Parque/);
    assert.match(text, /Com: Bia/);
  });

  it('sem companhia nao cita nome', () => {
    const text = buildShareText({ title: 'Evento', startsAt: new Date('2026-11-20T10:00:00Z'), place: 'Praça', withName: null });
    assert.doesNotMatch(text, /Com:/);
  });
});
