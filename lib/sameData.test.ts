import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { FOCUS_FRESH_MS, isFresh, keepIfSame, sameData } from './sameData.ts';

describe('sameData', () => {
  it('compara por conteúdo, incluindo datas', () => {
    assert.equal(sameData({ a: 1, d: new Date(0) }, { a: 1, d: new Date(0) }), true);
    assert.equal(sameData({ a: 1 }, { a: 2 }), false);
    assert.equal(sameData(null, null), true);
    assert.equal(sameData(null, { a: 1 }), false);
  });

  it('mantém a referência anterior quando o conteúdo é igual', () => {
    const previous = { list: [1, 2] };
    assert.equal(keepIfSame(previous, { list: [1, 2] }), previous);
    const changed = { list: [1, 3] };
    assert.equal(keepIfSame(previous, changed), changed);
  });

  it('considera fresco só dentro da janela', () => {
    assert.equal(isFresh(0, 1000), false);
    assert.equal(isFresh(1000, 1000 + FOCUS_FRESH_MS - 1), true);
    assert.equal(isFresh(1000, 1000 + FOCUS_FRESH_MS), false);
  });
});
