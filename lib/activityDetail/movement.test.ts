import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { movement } from './movement.ts';
import { bestEffort, bestEfforts, fastestKilometer, fastestSplit } from './efforts.ts';
import { trackOf } from './track.ts';
import { sample, steady } from './metricsFixtures.ts';

describe('movement', () => {
  it('returns null without enough samples', () => {
    assert.equal(movement([]), null);
    assert.equal(movement([sample(0, { speedMps: 3 })]), null);
  });

  it('detects a stop longer than five seconds and ignores short dips', () => {
    const rows = Array.from({ length: 101 }, (_, t) => {
      const stopped = (t > 40 && t <= 60) || t === 80 || t === 81;
      return sample(t, { speedMps: stopped ? 0 : 3 });
    });
    const result = movement(rows);
    assert.deepEqual(result?.stops, [{ startOffsetS: 40, durationS: 20 }]);
    assert.equal(result?.totalSeconds, 100);
    assert.equal(result?.movingSeconds, 80);
  });

  it('counts a recording gap as a stop', () => {
    const rows = [...steady(10, 3), ...steady(10, 3).map((row) => ({ ...row, tOffsetS: row.tOffsetS + 70, distanceM: 30 + (row.distanceM ?? 0) }))];
    assert.deepEqual(movement(rows)?.stops, [{ startOffsetS: 10, durationS: 60 }]);
  });
});

describe('efforts', () => {
  it('finds the fastest window with interpolation', () => {
    const rows = [...steady(600, 2.5), ...steady(400, 5).slice(1).map((row) => ({ ...row, tOffsetS: row.tOffsetS + 600, distanceM: 1500 + (row.distanceM ?? 0) }))];
    const effort = bestEffort(trackOf(rows), 1000);
    assert.equal(effort?.seconds, 200);
    assert.equal(effort?.startOffsetS, 600);
    assert.deepEqual(fastestKilometer(rows), effort);
  });

  it('lists only distances the run covers', () => {
    const efforts = bestEfforts(steady(1500, 4));
    assert.deepEqual(efforts?.map((effort) => effort.meters), [400, 1000, 5000]);
    assert.equal(efforts?.[1]?.seconds, 250);
    assert.equal(bestEfforts(steady(50, 3)), null);
  });

  it('ignores windows faster than a runner can go', () => {
    const rows = steady(1500, 4).map((row) => (row.tOffsetS === 100 ? { ...row, distanceM: (row.distanceM ?? 0) + 600 } : row));
    assert.ok((bestEffort(trackOf(rows), 400)?.seconds ?? 0) >= 400 / 12);
  });

  it('picks the fastest full split', () => {
    const splits = [
      { index: 1, meters: 1000, seconds: 320 },
      { index: 2, meters: 1000, seconds: 300 },
      { index: 3, meters: 400, seconds: 100 },
    ];
    assert.deepEqual(fastestSplit(splits), splits[1]);
    assert.equal(fastestSplit([splits[2]!]), null);
  });
});
