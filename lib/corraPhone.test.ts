import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { normalizePhoneInput } from './corraPhone.ts';

describe('corraPhone', () => {
  it('adiciona o DDI do Brasil', () => {
    assert.equal(normalizePhoneInput('(11) 98765-4321'), '+5511987654321');
  });

  it('mantem DDI informado e recusa numero curto', () => {
    assert.equal(normalizePhoneInput('+55 21 99999-0000'), '+5521999990000');
    assert.equal(normalizePhoneInput('9999'), null);
  });
});
