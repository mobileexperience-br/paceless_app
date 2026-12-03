import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { guardLocked, nextResumeBanner } from './workoutLock.ts';

describe('guardLocked', () => {
  it('runs the action when unlocked', () => {
    const calls: string[] = [];
    guardLocked(false, () => calls.push('action'), () => calls.push('locked'))();
    assert.deepEqual(calls, ['action']);
  });

  it('runs the locked feedback instead of the action when locked', () => {
    const calls: string[] = [];
    guardLocked(true, () => calls.push('action'), () => calls.push('locked'))();
    assert.deepEqual(calls, ['locked']);
  });
});

describe('nextResumeBanner', () => {
  it('stays visible while paused after a resume', () => {
    assert.equal(nextResumeBanner(true, false), true);
  });

  it('hides once the workout runs', () => {
    assert.equal(nextResumeBanner(true, true), false);
  });

  it('never shows again after it was hidden', () => {
    assert.equal(nextResumeBanner(false, false), false);
  });
});
