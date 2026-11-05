import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeName } from './nameClean.ts';

describe('normalizeName', () => {
  it('apara bordas com invisíveis da mesma classe do servidor', () => {
    assert.equal(normalizeName('ㅤAnaㅤ'), 'Ana');
    assert.equal(normalizeName('\u{E0041}Ana\u{E0041}'), 'Ana');
    assert.equal(normalizeName('­Ana᠎'), 'Ana');
    assert.equal(normalizeName('￼Ana‮'), 'Ana');
    assert.equal(normalizeName('⁦Ana⁩'), 'Ana');
    assert.equal(normalizeName(' \t\u0007Ana\n'), 'Ana');
  });

  it('troca separador de linha interno por espaço', () => {
    assert.equal(normalizeName('Ana\u2028Silva'), 'Ana Silva');
    assert.equal(normalizeName('Ana\u2029Silva'), 'Ana Silva');
    assert.equal(normalizeName('\u2028Ana\u2028'), 'Ana');
  });

  it('mantém invisíveis internos para a validação recusar', () => {
    assert.equal(normalizeName('A​B'), 'A​B');
  });
});
