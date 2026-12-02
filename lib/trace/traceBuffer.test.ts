import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createTraceBuffer } from './traceBuffer.ts';

describe('createTraceBuffer', () => {
  it('descarta os mais antigos acima da capacidade', () => {
    const buffer = createTraceBuffer<number>(3);
    [1, 2, 3, 4, 5].forEach((item) => {
      buffer.push(item);
    });
    assert.deepEqual(buffer.snapshot(), [3, 4, 5]);
  });

  it('take retira lote em ordem e restore devolve na frente', () => {
    const buffer = createTraceBuffer<number>(10);
    [1, 2, 3, 4].forEach((item) => {
      buffer.push(item);
    });
    const batch = buffer.take(2);
    assert.deepEqual(batch, [1, 2]);
    buffer.push(5);
    buffer.restore(batch);
    assert.deepEqual(buffer.snapshot(), [1, 2, 3, 4, 5]);
    buffer.clear();
    assert.equal(buffer.size(), 0);
  });
});
