import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { decideSampledFull, MAX_BACKOFF_MS, nextDelay, parseLevel, shouldKeep } from './traceRules.ts';

describe('traceRules', () => {
  it('filtra por nível', () => {
    assert.equal(shouldKeep('off', true, 'error', 'error'), false);
    assert.equal(shouldKeep('full', false, 'db', 'debug'), true);
    assert.equal(shouldKeep('sampled', false, 'db', 'info'), false);
    assert.equal(shouldKeep('sampled', false, 'db', 'warn'), true);
    assert.equal(shouldKeep('sampled', false, 'lifecycle', 'info'), true);
    assert.equal(shouldKeep('sampled', true, 'ble', 'info'), true);
  });

  it('backoff exponencial com teto', () => {
    assert.equal(nextDelay(15000, 0), 15000);
    assert.equal(nextDelay(15000, 2), 60000);
    assert.equal(nextDelay(15000, 50), MAX_BACKOFF_MS);
  });

  it('amostragem e parse de nível', () => {
    assert.equal(decideSampledFull(0.1, 0.05), true);
    assert.equal(decideSampledFull(0.1, 0.5), false);
    assert.equal(decideSampledFull(0, 0), false);
    assert.equal(parseLevel('full'), 'full');
    assert.equal(parseLevel('max'), null);
  });
});
