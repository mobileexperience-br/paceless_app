import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isSensitiveKey, MAX_STRING, REDACTED, scrubObject, scrubString } from './scrub.ts';

describe('scrub', () => {
  it('remove chaves sensíveis por token, sem pegar falsos positivos', () => {
    assert.equal(isSensitiveKey('email'), true);
    assert.equal(isSensitiveKey('full_name'), true);
    assert.equal(isSensitiveKey('accessToken'), true);
    assert.equal(isSensitiveKey('device_id'), true);
    assert.equal(isSensitiveKey('lat'), true);
    assert.equal(isSensitiveKey('device_name'), false);
    assert.equal(isSensitiveKey('latency_ms'), false);
    assert.equal(isSensitiveKey('duration_ms'), false);
    assert.equal(isSensitiveKey('long_run'), false);
  });

  it('troca e-mail, JWT e CPF em strings e corta no limite', () => {
    assert.equal(scrubString('falha para joao@x.com'), `falha para ${REDACTED}`);
    assert.equal(scrubString('bearer eyJabc.eyJdef.sig-1'), `bearer ${REDACTED}`);
    assert.equal(scrubString('cpf 123.456.789-09'), `cpf ${REDACTED}`);
    assert.equal(scrubString('a'.repeat(200)).length, MAX_STRING);
  });

  it('limpa objetos aninhados, limita profundidade e números inválidos', () => {
    const result = scrubObject({
      bpm: 72,
      bad: Number.NaN,
      user: { email: 'a@b.co', plan: { week: { day: { deep: { x: 1 } } } } },
      route: [[1, 2]],
      device_name: 'HRM 600-1234',
      fn: () => 1,
    });
    assert.deepEqual(result, { bpm: 72, bad: null, user: { plan: { week: { day: {} } } }, device_name: 'HRM 600-1234' });
  });
});
