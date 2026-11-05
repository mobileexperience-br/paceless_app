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

  it('aceita separador de linha interno, que vira espaço', () => {
    assert.equal(validateName('Ana\u2028Silva'), null);
  });

  it('recusa bidi, ZWSP e tag char em qualquer posição', () => {
    for (const value of ['A\u200BB', 'Ana\u202EB', 'Ana\u2066Silva', 'Ana\u{E0041}Silva']) {
      assert.notEqual(validateName(value), null, JSON.stringify(value));
    }
  });

  it('exige letra, então nome só com dígitos ou pontuação é recusado', () => {
    assert.notEqual(validateName('...'), null);
    assert.notEqual(validateName('12345'), null);
    assert.equal(validateName('Ação'), null);
    assert.equal(validateName('Ana 2'), null);
  });

  it('recusa sobrescritos e frações que o servidor também recusa', () => {
    assert.notEqual(validateName('²²'), null);
    assert.notEqual(validateName('½'), null);
    assert.equal(validateName('Ana2'), null);
  });

  it('recusa invisíveis extras no meio do nome e mantém ZWNJ e ZWJ', () => {
    for (const value of ['A⁠B', 'A﻿B', 'A؜B', 'A᠎B', 'AB', 'A\u{F0000}B']) {
      assert.notEqual(validateName(value), null, JSON.stringify(value));
    }
    assert.equal(validateName('A‌B'), null);
    assert.equal(validateName('A‍B'), null);
  });
});
