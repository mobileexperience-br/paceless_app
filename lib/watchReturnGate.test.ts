import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWatchReturnGate, sessionResultCarriesReturn, watchReturnKey } from './watchReturnGate.ts';
import type { WatchReturn } from '@/types/watch';

const ok: WatchReturn = { provider: 'garmin', ok: true, reason: null };
const denied: WatchReturn = { provider: 'garmin', ok: false, reason: 'denied' };

test('accepts the first return and ignores the same return arriving again', () => {
  const gate = createWatchReturnGate();
  assert.equal(gate.accept(ok), true);
  assert.equal(gate.accept({ ...ok }), false);
});

test('accepts a different return after the first one', () => {
  const gate = createWatchReturnGate();
  assert.equal(gate.accept(ok), true);
  assert.equal(gate.accept(denied), true);
});

test('accepts the same return again after reset for a new connect attempt', () => {
  const gate = createWatchReturnGate();
  gate.accept(ok);
  gate.reset();
  assert.equal(gate.accept(ok), true);
});

test('return key distinguishes provider, status and reason', () => {
  assert.notEqual(watchReturnKey(ok), watchReturnKey(denied));
  assert.notEqual(watchReturnKey(ok), watchReturnKey({ ...ok, provider: 'polar' }));
});

test('android auth session result is ignored because the deep link already delivers it', () => {
  assert.equal(sessionResultCarriesReturn('android', 'success'), false);
});

test('ios and web auth session success carries the return', () => {
  assert.equal(sessionResultCarriesReturn('ios', 'success'), true);
  assert.equal(sessionResultCarriesReturn('web', 'success'), true);
});

test('dismissed or cancelled auth session carries no return', () => {
  assert.equal(sessionResultCarriesReturn('ios', 'dismiss'), false);
  assert.equal(sessionResultCarriesReturn('ios', 'cancel'), false);
});
