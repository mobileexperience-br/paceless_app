import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isFeatureAllowed, isWithinLimit, limitFor, weekStartInSaoPaulo } from './limits.ts';

describe('weekStartInSaoPaulo', () => {
  it('segunda 00:00 em Sao Paulo para uma quarta', () => {
    assert.equal(weekStartInSaoPaulo(new Date('2026-11-18T15:00:00Z')).toISOString(), '2026-11-16T03:00:00.000Z');
  });

  it('domingo a noite em Sao Paulo ainda e a semana anterior', () => {
    assert.equal(weekStartInSaoPaulo(new Date('2026-11-23T02:30:00Z')).toISOString(), '2026-11-16T03:00:00.000Z');
  });

  it('segunda logo depois da meia-noite comeca nova semana', () => {
    assert.equal(weekStartInSaoPaulo(new Date('2026-11-23T03:00:00Z')).toISOString(), '2026-11-23T03:00:00.000Z');
  });
});

describe('limites', () => {
  it('free manda 1 convite por semana e premium e ilimitado', () => {
    assert.equal(limitFor('invites_per_week', 'free'), 1);
    assert.equal(limitFor('invites_per_week', 'premium'), null);
    assert.equal(isWithinLimit(0, 1), true);
    assert.equal(isWithinLimit(1, 1), false);
    assert.equal(isWithinLimit(500, null), true);
  });

  it('valor da tabela substitui o padrao', () => {
    const overrides = new Map<string, number | null>([['invites_per_week:free', 3]]);
    assert.equal(limitFor('invites_per_week', 'free', overrides), 3);
  });

  it('modo viagem so no premium', () => {
    assert.equal(isFeatureAllowed('travel_mode', 'free'), false);
    assert.equal(isFeatureAllowed('travel_mode', 'premium'), true);
  });
});
