import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { averageY, formatClock, highZoneSummary, rollingMedian, sameDuration, ticks } from './insights.ts';

describe('sameDuration', () => {
  it('considera iguais tempos a até 5 s', () => {
    assert.equal(sameDuration(1692, 1696), true);
    assert.equal(sameDuration(1692, 1700), false);
  });
});

describe('highZoneSummary', () => {
  it('soma Z4 e Z5', () => {
    const zones = [1, 2, 3, 4, 5].map((zone) => ({ zone: zone as 1, share: [0.05, 0.05, 0.1, 0.5, 0.3][zone - 1] ?? 0, minBpm: 0, maxBpm: null }));
    assert.equal(highZoneSummary(zones), '80% do tempo em zonas altas (Z4–Z5)');
  });

  it('retorna null sem zonas', () => {
    assert.equal(highZoneSummary([]), null);
  });
});

describe('rollingMedian', () => {
  it('remove picos isolados', () => {
    const points = [300, 300, 600, 300, 300].map((y, x) => ({ x, y }));
    assert.deepEqual(rollingMedian(points, 3).map((point) => point.y), [300, 300, 300, 300, 300]);
  });

  it('usa média dos centrais em janela par na borda', () => {
    const points = [100, 200, 300].map((y, x) => ({ x, y }));
    assert.equal(rollingMedian(points, 3)[0]?.y, 150);
  });
});

describe('averageY', () => {
  it('calcula a média', () => {
    assert.equal(averageY([{ x: 0, y: 2 }, { x: 1, y: 4 }]), 3);
    assert.equal(averageY([]), null);
  });
});

describe('ticks', () => {
  it('distribui valores iguais', () => {
    assert.deepEqual(ticks(0, 10, 3), [0, 5, 10]);
    assert.deepEqual(ticks(4, 8, 1), [4]);
  });
});

describe('formatClock', () => {
  it('formata minutos e horas', () => {
    assert.equal(formatClock(930), '15:30');
    assert.equal(formatClock(3725), '1:02:05');
  });
});
