import { test } from 'node:test';
import assert from 'node:assert/strict';
import { brandGuides, visibleBrandGuides } from './brandGuides.ts';

test('hides Garmin when the direct Garmin card is available', () => {
  const ids = visibleBrandGuides(true).map((guide) => guide.id);
  assert.ok(!ids.includes('garmin'));
  assert.ok(ids.includes('samsung'));
  assert.equal(ids.length, brandGuides.length - 1);
});

test('keeps Garmin as fallback when the direct card is hidden', () => {
  assert.deepEqual(visibleBrandGuides(false), brandGuides);
});
