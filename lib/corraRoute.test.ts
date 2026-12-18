import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { corraRouteOf } from './corraRoute.ts';

describe('corraRouteOf', () => {
  it('aceita rotas do Corra Junto com a flag ligada', () => {
    assert.equal(corraRouteOf('/corra/events/0b1c-22/board', true), '/corra/events/0b1c-22/board');
    assert.equal(corraRouteOf('/corra', true), '/corra');
  });

  it('recusa com a flag desligada, rota externa ou malformada', () => {
    assert.equal(corraRouteOf('/corra/events/1', false), null);
    assert.equal(corraRouteOf('https://evil.test', true), null);
    assert.equal(corraRouteOf('/plan', true), null);
    assert.equal(corraRouteOf('/corra/../plan', true), null);
    assert.equal(corraRouteOf(42, true), null);
  });
});
