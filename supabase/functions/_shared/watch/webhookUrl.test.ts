import { test } from 'node:test';
import assert from 'node:assert/strict';
import { webhookUrlParams } from './webhookUrl.ts';

test('reads provider and token from the path', () => {
  assert.deepEqual(webhookUrlParams('https://x.supabase.co/functions/v1/watch-webhook/garmin/abc'), { provider: 'garmin', token: 'abc' });
});

test('reads path params when the runtime strips the functions prefix', () => {
  assert.deepEqual(webhookUrlParams('http://localhost/watch-webhook/garmin/abc'), { provider: 'garmin', token: 'abc' });
});

test('falls back to the query string', () => {
  assert.deepEqual(webhookUrlParams('https://x.supabase.co/functions/v1/watch-webhook?provider=polar&token=t'), { provider: 'polar', token: 't' });
});

test('returns nulls when nothing is present', () => {
  assert.deepEqual(webhookUrlParams('https://x.supabase.co/functions/v1/watch-webhook'), { provider: null, token: null });
});
