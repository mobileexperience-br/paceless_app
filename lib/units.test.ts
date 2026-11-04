import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatDistanceStat } from './units.ts';

describe('formatDistanceStat', () => {
  it('usa virgula decimal em milhas e em quilometros', () => {
    assert.equal(formatDistanceStat(1609, 'mi'), '1,00');
    assert.equal(formatDistanceStat(2500, 'mi'), '1,55');
    assert.equal(formatDistanceStat(2500, 'km'), '2,50');
  });

  it('mostra traco quando nao ha distancia', () => {
    assert.equal(formatDistanceStat(null, 'mi'), '—');
  });
});
