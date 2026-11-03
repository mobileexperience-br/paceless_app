import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resumeOwnership } from './resumeOwnership.ts';

describe('resumeOwnership', () => {
  it('mantem a sessao quando o usuario atual e o mesmo', () => {
    assert.equal(resumeOwnership('user-a', 'user-a'), 'keep');
  });

  it('descarta quando o usuario atual e outra conta', () => {
    assert.equal(resumeOwnership('user-a', 'user-b'), 'discard');
  });

  it('adia a decisao quando o id do usuario nao pode ser lido', () => {
    assert.equal(resumeOwnership('user-a', null), 'defer');
  });
});
