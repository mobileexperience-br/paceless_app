import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { planStartsCopy } from './planStartCopy.ts';

describe('planStartsCopy', () => {
  it('usa "Seu plano" na primeira tentativa', () => {
    assert.equal(planStartsCopy('2026-11-09', 1, 3), 'Seu plano começa em segunda, 9 de nov');
  });

  it('usa "Repetição da semana N" quando a tentativa é maior que 1', () => {
    assert.equal(planStartsCopy('2026-11-09', 2, 3), 'Repetição da semana 3 começa em segunda, 9 de nov');
  });
});
