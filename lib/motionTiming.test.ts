import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { staggerDelay } from './motionTiming.ts';

describe('staggerDelay', () => {
  it('escala pelo índice', () => {
    assert.equal(staggerDelay(3, 40), 120);
  });

  it('limita a 8 itens', () => {
    assert.equal(staggerDelay(20, 40), 320);
    assert.equal(staggerDelay(-1, 40), 0);
  });
});
