import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildChartGeometry } from './chartGeometry.ts';

describe('buildChartGeometry', () => {
  const points = [
    { x: 0, y: 0 },
    { x: 3, y: 4 },
  ];

  it('soma o comprimento dos segmentos', () => {
    assert.equal(buildChartGeometry(points, 3, 4, false).length, 5);
  });

  it('posiciona a média no meio', () => {
    assert.equal(buildChartGeometry(points, 3, 4, false).averageOffset, 2);
  });

  it('inverte o eixo Y', () => {
    assert.equal(buildChartGeometry(points, 3, 4, true).line, 'M0.0,0.0 L3.0,4.0');
    assert.equal(buildChartGeometry(points, 3, 4, false).line, 'M0.0,4.0 L3.0,0.0');
  });
});
