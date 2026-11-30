import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { skipNextProfileRootReset, takeProfileRootReset } from './profileTabReset.ts';

describe('profileTabReset', () => {
  it('resets the profile stack on focus by default', () => {
    assert.equal(takeProfileRootReset(), true);
  });

  it('skips exactly one reset after an OAuth return', () => {
    skipNextProfileRootReset();
    assert.equal(takeProfileRootReset(), false);
    assert.equal(takeProfileRootReset(), true);
  });
});
