import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deleteRevenueCatSubscriber } from './revenueCat.ts';

function respondingWith(status: number): (input: string, init: RequestInit) => Promise<Response> {
  return () => Promise.resolve(new Response(null, { status }));
}

test('reports missing key without calling RevenueCat', async () => {
  let called = false;
  const result = await deleteRevenueCatSubscriber('user-1', undefined, () => {
    called = true;
    return Promise.resolve(new Response(null, { status: 200 }));
  });
  assert.equal(result, 'missing_key');
  assert.equal(called, false);
});

test('treats an empty key as missing', async () => {
  assert.equal(await deleteRevenueCatSubscriber('user-1', '', respondingWith(200)), 'missing_key');
});

test('deleted when RevenueCat answers ok', async () => {
  assert.equal(await deleteRevenueCatSubscriber('user-1', 'key', respondingWith(200)), 'deleted');
});

test('deleted when the subscriber does not exist', async () => {
  assert.equal(await deleteRevenueCatSubscriber('user-1', 'key', respondingWith(404)), 'deleted');
});

test('failed when RevenueCat answers an error', async () => {
  assert.equal(await deleteRevenueCatSubscriber('user-1', 'key', respondingWith(500)), 'failed');
});

test('failed when the request throws', async () => {
  const result = await deleteRevenueCatSubscriber('user-1', 'key', () => Promise.reject(new Error('offline')));
  assert.equal(result, 'failed');
});

test('sends a DELETE with the encoded user id and bearer key', async () => {
  let url = '';
  let init: RequestInit = {};
  await deleteRevenueCatSubscriber('a/b', 'key', (input, options) => {
    url = input;
    init = options;
    return Promise.resolve(new Response(null, { status: 200 }));
  });
  assert.equal(url, 'https://api.revenuecat.com/v1/subscribers/a%2Fb');
  assert.equal(init.method, 'DELETE');
  assert.deepEqual(init.headers, { Authorization: 'Bearer key' });
});
