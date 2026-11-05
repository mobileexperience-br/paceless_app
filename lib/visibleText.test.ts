import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { visibleLength } from './visibleText.ts';

describe('visibleLength', () => {
  it('ignora espaços, controles e caracteres invisíveis', () => {
    assert.equal(visibleLength('​‌‍⁠﻿⠀ 　'), 0);
    assert.equal(visibleLength('\u0007\u0008 \t\n'), 0);
  });

  it('conta letras normalmente', () => {
    assert.equal(visibleLength('​Ana Maria'), 8);
  });
});
