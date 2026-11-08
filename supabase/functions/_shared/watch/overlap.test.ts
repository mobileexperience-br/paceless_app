import { test } from 'node:test';
import assert from 'node:assert/strict';
import { overlaps, overlapsAny } from './overlap.ts';

const at = (start: string, end: string) => ({ start: new Date(start), end: new Date(end) });

test('overlap of at least half of the shorter span counts', () => {
  const a = at('2026-11-01T10:00:00Z', '2026-11-01T11:00:00Z');
  assert.equal(overlaps(a, at('2026-11-01T10:05:00Z', '2026-11-01T10:55:00Z')), true);
  assert.equal(overlaps(a, at('2026-11-01T10:40:00Z', '2026-11-01T12:00:00Z')), false);
  assert.equal(overlaps(a, at('2026-11-01T11:00:00Z', '2026-11-01T12:00:00Z')), false);
});

test('overlapsAny checks every span', () => {
  const target = at('2026-11-01T10:00:00Z', '2026-11-01T10:30:00Z');
  const others = [at('2026-10-30T10:00:00Z', '2026-10-30T11:00:00Z'), at('2026-11-01T10:02:00Z', '2026-11-01T10:31:00Z')];
  assert.equal(overlapsAny(target, others), true);
  assert.equal(overlapsAny(target, others.slice(0, 1)), false);
  assert.equal(overlapsAny(target, []), false);
});
