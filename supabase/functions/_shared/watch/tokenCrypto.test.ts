import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decryptToken, encryptToken } from './tokenCrypto.ts';
import { base64Url } from './http.ts';

const key = base64Url(new Uint8Array(32).fill(7));
const otherKey = base64Url(new Uint8Array(32).fill(9));

test('round trips a token and never stores it in clear', async () => {
  const stored = await encryptToken(key, 'secret-access-token');
  assert.ok(stored.startsWith('v1.'));
  assert.ok(!stored.includes('secret-access-token'));
  assert.equal(await decryptToken(key, stored), 'secret-access-token');
});

test('uses a fresh iv each time', async () => {
  assert.notEqual(await encryptToken(key, 'same'), await encryptToken(key, 'same'));
});

test('rejects a wrong key, a plain value and a short key', async () => {
  const stored = await encryptToken(key, 'value');
  await assert.rejects(decryptToken(otherKey, stored));
  await assert.rejects(decryptToken(key, 'plain-token'));
  await assert.rejects(encryptToken('c2hvcnQ', 'value'));
});
