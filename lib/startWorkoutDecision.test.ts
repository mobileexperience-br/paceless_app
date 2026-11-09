import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { decideStart, discardsSaved } from './startWorkoutDecision.ts';

const TODAY = '2026-11-09';

describe('decideStart com falha na consulta do plano', () => {
  it('não descarta o treino salvo quando a sessão do plano não pode ser verificada', () => {
    const decision = decideStart('session-1', { ok: false }, TODAY);
    assert.deepEqual(decision, { kind: 'unreachable' });
    assert.equal(discardsSaved(decision), false);
  });

  it('não descarta o treino salvo no play central offline antes da confirmação', () => {
    const decision = decideStart(undefined, { ok: false }, TODAY);
    assert.deepEqual(decision, { kind: 'offline' });
    assert.equal(discardsSaved(decision), false);
  });
});

describe('decideStart com consulta válida', () => {
  it('não descarta quando a sessão informada não está disponível', () => {
    const decision = decideStart('session-1', { ok: true, plan: null }, TODAY);
    assert.deepEqual(decision, { kind: 'unavailable' });
    assert.equal(discardsSaved(decision), false);
  });

  it('libera o descarte para corrida livre quando não há sessão de hoje', () => {
    const decision = decideStart(undefined, { ok: true, plan: null }, TODAY);
    assert.deepEqual(decision, { kind: 'free' });
    assert.equal(discardsSaved(decision), true);
  });
});
