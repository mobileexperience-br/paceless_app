import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { kmSegments, minettiCost } from './kmSegments.ts';
import { averageTemperature, cardiacDrift, powerStats } from './physiology.ts';
import { lapSummaries } from './laps.ts';
import { sample, steady } from './metricsFixtures.ts';

describe('kmSegments', () => {
  it('splits hr, cadence and flat gap per kilometer', () => {
    const rows = steady(500, 4, (t) => ({ hrBpm: t < 250 ? 140 : 160, cadenceSpm: 170, elevationM: 700 }));
    const segments = kmSegments(rows);
    assert.equal(segments?.length, 2);
    assert.equal(segments?.[0]?.avgHeartRate, 140);
    assert.equal(segments?.[1]?.avgHeartRate, 160);
    assert.equal(segments?.[0]?.avgCadence, 170);
    assert.equal(segments?.[0]?.gapSecondsPerKm, 250);
  });

  it('makes uphill gap faster than actual pace', () => {
    const rows = steady(250, 4, (t) => ({ elevationM: 700 + t * 4 * 0.05 }));
    const gap = kmSegments(rows)?.[0]?.gapSecondsPerKm ?? 0;
    assert.ok(gap < 250 && gap > 150);
    assert.ok(minettiCost(-0.1) < minettiCost(0));
  });

  it('leaves gap null without elevation and returns null without movement', () => {
    assert.equal(kmSegments(steady(300, 4))?.[0]?.gapSecondsPerKm, null);
    assert.equal(kmSegments(steady(30, 0)), null);
  });
});

describe('cardiacDrift', () => {
  it('measures speed to heart rate decoupling', () => {
    const rows = steady(1200, 3, (t) => ({ hrBpm: t <= 600 ? 150 : 165 }));
    assert.ok(Math.abs((cardiacDrift(rows) ?? 0) - 9.1) < 0.2);
  });

  it('is null for short runs or without heart rate', () => {
    assert.equal(cardiacDrift(steady(300, 3, () => ({ hrBpm: 150 }))), null);
    assert.equal(cardiacDrift(steady(1200, 3)), null);
  });
});

describe('power and temperature', () => {
  it('computes avg, max and normalized power', () => {
    const rows = steady(120, 3, (t) => ({ powerW: t < 60 ? 200 : 300, temperatureC: t < 60 ? 20 : 22 }));
    const stats = powerStats(rows);
    assert.equal(stats?.max, 300);
    assert.equal(stats?.avg, 250);
    assert.ok((stats?.normalized ?? 0) >= 250);
    assert.equal(averageTemperature(rows), 21);
  });

  it('is null without data', () => {
    assert.equal(powerStats(steady(60, 3)), null);
    assert.equal(averageTemperature(steady(60, 3)), null);
    assert.equal(powerStats([sample(0, { powerW: 250 })])?.normalized, null);
  });
});

describe('lapSummaries', () => {
  it('derives distance, duration and hr per lap', () => {
    const rows = steady(600, 4, (t) => ({ hrBpm: t < 300 ? 140 : 160 }));
    const laps = lapSummaries([{ index: 1, startOffsetS: 0 }, { index: 2, startOffsetS: 300 }], rows);
    assert.deepEqual(laps, [
      { index: 1, startOffsetS: 0, durationS: 300, meters: 1200, paceSecondsPerKm: 250, avgHeartRate: 140 },
      { index: 2, startOffsetS: 300, durationS: 300, meters: 1200, paceSecondsPerKm: 250, avgHeartRate: 160 },
    ]);
  });

  it('is null with a single lap', () => {
    assert.equal(lapSummaries([{ index: 1, startOffsetS: 0 }], steady(60, 3)), null);
  });
});
