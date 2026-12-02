import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { StrapHolder } from './strapSnapshot.ts';
import { blockedByGiveUp, desiredTarget, gaveUpAfterAcquire } from './strapHolds.ts';

const strap = { id: 'AA:BB', name: 'HRM 600' };

test('acquiring workout after the devices screen gave up clears the give-up', () => {
  const holders = new Set<StrapHolder>();
  const gaveUp = gaveUpAfterAcquire(strap.id, 'workout', holders);
  holders.add('workout');
  assert.equal(gaveUp, null);
  assert.equal(blockedByGiveUp(desiredTarget(holders, null, strap), gaveUp, false), false);
});

test('re-acquiring a holder already held keeps the give-up', () => {
  const holders = new Set<StrapHolder>(['devices']);
  assert.equal(gaveUpAfterAcquire(strap.id, 'devices', holders), strap.id);
});

test('a given-up strap blocks reconnect only while no session is open', () => {
  assert.equal(blockedByGiveUp(strap, strap.id, false), true);
  assert.equal(blockedByGiveUp(strap, strap.id, true), false);
  assert.equal(blockedByGiveUp(null, strap.id, false), false);
});

test('preview wins over the saved strap and no holder means no target', () => {
  const preview = { id: 'CC:DD', name: 'Polar' };
  assert.equal(desiredTarget(new Set<StrapHolder>(['preview', 'workout']), preview, strap), preview);
  assert.equal(desiredTarget(new Set<StrapHolder>(['devices']), null, strap), strap);
  assert.equal(desiredTarget(new Set<StrapHolder>(), preview, strap), null);
});
