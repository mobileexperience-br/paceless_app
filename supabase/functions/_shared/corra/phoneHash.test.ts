import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { hashPhone, normalizeE164 } from './phoneHash.ts';

describe('phoneHash', () => {
  it('normaliza para E.164 antes do hash', () => {
    assert.equal(normalizeE164('(11) 98765-4321'), '+5511987654321');
    assert.equal(normalizeE164('+55 11 98765-4321'), '+5511987654321');
    assert.equal(normalizeE164('5511987654321'), '+5511987654321');
    assert.equal(normalizeE164('123'), null);
  });

  it('formatos diferentes do mesmo numero geram o mesmo hash', async () => {
    const a = await hashPhone('(11) 98765-4321', 'p');
    const b = await hashPhone('+5511987654321', 'p');
    assert.equal(a, b);
    assert.match(a ?? '', /^[0-9a-f]{64}$/);
  });
});
