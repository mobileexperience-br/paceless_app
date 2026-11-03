import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { applyFix, createTrack, trackSplits, type RawFix } from './trackProcessor.ts';

const METERS_PER_DEGREE = (6371000 * Math.PI) / 180;
const ACCURACY_METERS = 5;
const SPLIT_METERS = 1000;
const STEP_METERS = 3;

function fixAt(second: number, meters: number): RawFix {
  return {
    latitude: meters / METERS_PER_DEGREE,
    longitude: 0,
    accuracy: ACCURACY_METERS,
    timestamp: second * 1000,
  };
}

function runWithStop(): RawFix[] {
  const fixes: RawFix[] = [];
  let second = 0;
  let meters = 0;
  fixes.push(fixAt(second, meters));
  for (let i = 0; i < 300; i += 1) {
    second += 1;
    meters += STEP_METERS;
    fixes.push(fixAt(second, meters));
  }
  for (let i = 0; i < 120; i += 1) {
    second += 1;
    fixes.push(fixAt(second, meters));
  }
  for (let i = 0; i < 200; i += 1) {
    second += 1;
    meters += STEP_METERS;
    fixes.push(fixAt(second, meters));
  }
  return fixes;
}

describe('trackSplits', () => {
  it('atribui o tempo parado ao km em que aconteceu, nao ao 1o km', () => {
    const track = runWithStop().reduce(
      (state, fix) => applyFix(state, fix, true),
      createTrack(SPLIT_METERS),
    );
    const splits = trackSplits(track);

    assert.equal(splits.length, 2);
    assert.deepEqual(splits[0], { index: 1, meters: SPLIT_METERS, seconds: 453 });
    assert.deepEqual(splits[1], { index: 2, meters: 500, seconds: 167 });
  });
});
