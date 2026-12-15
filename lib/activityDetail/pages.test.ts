import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fetchAllPages } from './pages.ts';

describe('fetchAllPages', () => {
  it('pagina ate o fim numa corrida de 2h a 1Hz', async () => {
    const total = 7200;
    const ranges: [number, number][] = [];
    const rows = await fetchAllPages(async (from, to) => {
      ranges.push([from, to]);
      return Array.from({ length: Math.max(0, Math.min(to, total - 1) - from + 1) }, (_, index) => from + index);
    });
    assert.equal(rows.length, total);
    assert.equal(ranges.length, 8);
    assert.deepEqual(ranges[0], [0, 999]);
  });

  it('para na primeira pagina vazia', async () => {
    assert.deepEqual(await fetchAllPages(async () => [], 10), []);
  });
});
