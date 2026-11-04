import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { classifySaveError } from './personalSaveError.ts';

describe('classifySaveError', () => {
  it('reconhece CPF repetido e CPF travado', () => {
    assert.equal(classifySaveError({ code: '23505', message: 'duplicate key' }), 'cpf_taken');
    assert.equal(classifySaveError({ code: 'P0001', message: 'cpf_locked' }), 'cpf_locked');
  });

  it('trata o resto como falha', () => {
    assert.equal(classifySaveError({ code: '42501', message: 'permission denied' }), 'failed');
    assert.equal(classifySaveError({}), 'failed');
  });
});
