import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { skipNextProfileRootReset, takeProfileRootReset } from './profileTabReset.ts';

describe('profileTabReset', () => {
  it('resets the profile stack on focus by default', () => {
    assert.equal(takeProfileRootReset(1000), true);
  });

  it('skips exactly one reset right after an OAuth return', () => {
    skipNextProfileRootReset(1000);
    assert.equal(takeProfileRootReset(1200), false);
    assert.equal(takeProfileRootReset(1300), true);
  });

  it('ignores a stale skip once the window has passed', () => {
    skipNextProfileRootReset(1000);
    assert.equal(takeProfileRootReset(5000), true);
  });
});
