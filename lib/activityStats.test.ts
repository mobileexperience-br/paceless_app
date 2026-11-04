import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatDuration } from './activityStats.ts';

describe('formatDuration', () => {
  it('mostra menos de 1 min para duracoes muito curtas', () => {
    assert.equal(formatDuration(0), '0 min');
    assert.equal(formatDuration(10), '<1 min');
  });

  it('arredonda o minuto do mesmo jeito em qualquer lugar: 171 s vira 3 min', () => {
    assert.equal(formatDuration(171), '3 min');
  });

  it('arredonda para baixo abaixo de meio minuto', () => {
    assert.equal(formatDuration(149), '2 min');
  });

  it('usa horas acima de 60 min', () => {
    assert.equal(formatDuration(5400), '1h 30m');
  });
});
