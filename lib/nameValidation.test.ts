import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateName } from '@/hooks/validateAuth';

describe('validateName', () => {
  it('recusa nome feito só de caracteres invisíveis ou controles', () => {
    const invisible = ['​​​', '‌‍', '⁠﻿', '⠀⠀', '\u0007\u0008', ' 　 '];
    for (const value of invisible) {
      assert.notEqual(validateName(value), null, JSON.stringify(value));
    }
  });

  it('aceita nome com caractere visível, mesmo com invisíveis nas bordas', () => {
    assert.equal(validateName('Ana'), null);
    assert.equal(validateName('​Ana​'), null);
  });

  it('recusa caractere de controle no meio do nome', () => {
    assert.notEqual(validateName('Ana\nSilva'), null);
    assert.notEqual(validateName('Ana\u0007Silva'), null);
  });

  it('mantém o mínimo de dois caracteres visíveis', () => {
    assert.notEqual(validateName('​A'), null);
  });
});
