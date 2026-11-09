import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { settlesPlanSession } from './planSettlement.ts';

describe('settlesPlanSession', () => {
  test('liquida a sessao quando a atividade foi salva ou ficou na fila', () => {
    assert.equal(settlesPlanSession('saved'), true);
    assert.equal(settlesPlanSession('saved_unlinked'), true);
    assert.equal(settlesPlanSession('queued'), true);
  });

  test('nao liquida quando a cota foi excedida ou o salvamento falhou', () => {
    assert.equal(settlesPlanSession('quota'), false);
    assert.equal(settlesPlanSession('failed'), false);
  });
});
