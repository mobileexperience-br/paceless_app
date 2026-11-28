import { test } from 'node:test';
import assert from 'node:assert/strict';
import { todayIn } from './userToday.ts';

const lateNightUtc = new Date('2026-11-29T02:30:00Z');

test('uses the user timezone to pick the day', () => {
  assert.equal(todayIn('America/Sao_Paulo', lateNightUtc), '2026-11-28');
  assert.equal(todayIn('Europe/Lisbon', lateNightUtc), '2026-11-29');
});

test('falls back to Sao Paulo for missing or invalid timezones', () => {
  assert.equal(todayIn(null, lateNightUtc), '2026-11-28');
  assert.equal(todayIn('Not/AZone', lateNightUtc), '2026-11-28');
});
