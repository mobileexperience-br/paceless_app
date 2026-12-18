import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { containsBlockedTerm, normalizeForFilter } from './wordFilter.ts';

describe('wordFilter', () => {
  it('normaliza acentos e maiusculas', () => {
    assert.equal(normalizeForFilter('Ótimo TREINO'), 'otimo treino');
  });

  it('pega termo com acento, maiuscula e leet', () => {
    assert.equal(containsBlockedTerm('CARALHO'), true);
    assert.equal(containsBlockedTerm('c4r4lh0'), true);
  });

  it('pega termo com separadores', () => {
    assert.equal(containsBlockedTerm('a-r-r-o-m-b-a-d-o'), true);
    assert.equal(containsBlockedTerm('vou te   matar'), true);
  });

  it('nao barra palavra comum que contem termo curto', () => {
    assert.equal(containsBlockedTerm('Computador e reputacao'), false);
    assert.equal(containsBlockedTerm('Encontro no portão do parque'), false);
  });

  it('barra pedido de contato fora do app', () => {
    assert.equal(containsBlockedTerm('me chama no zap'), true);
  });
});
