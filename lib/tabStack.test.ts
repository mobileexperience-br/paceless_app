import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { canPopStack, stackKeyOf } from './tabStack.ts';

describe('tabStack', () => {
  it('lê a key da pilha aninhada', () => {
    assert.equal(stackKeyOf({ state: { key: 'stack-1', index: 0 } }), 'stack-1');
    assert.equal(stackKeyOf({}), undefined);
    assert.equal(stackKeyOf({ state: { index: 1 } }), undefined);
  });

  it('só permite voltar ao topo quando há tela empilhada', () => {
    assert.equal(canPopStack({ state: { key: 'stack-1', index: 2 } }), true);
    assert.equal(canPopStack({ state: { key: 'stack-1', index: 0 } }), false);
    assert.equal(canPopStack({ state: { index: 2 } }), false);
    assert.equal(canPopStack({}), false);
  });
});
