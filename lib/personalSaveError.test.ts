import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { classifySaveError, classifyThrown } from './personalSaveError.ts';

describe('classifySaveError', () => {
  it('trata CPF repetido como recusa neutra, sem confirmar que existe', () => {
    assert.equal(classifySaveError({ code: '23505', message: 'duplicate key' }), 'cpf_rejected');
  });

  it('reconhece CPF travado', () => {
    assert.equal(classifySaveError({ code: 'P0001', message: 'cpf_locked' }), 'cpf_locked');
  });

  it('reconhece a recusa opaca do RPC de CPF', () => {
    assert.equal(classifySaveError({ code: 'P0001', message: 'cpf_rejected' }), 'cpf_rejected');
  });

  it('reconhece falha de rede sem código de banco', () => {
    assert.equal(classifySaveError({ message: 'TypeError: Network request failed' }), 'offline');
  });

  it('trata o resto como falha', () => {
    assert.equal(classifySaveError({ code: '42501', message: 'permission denied' }), 'failed');
    assert.equal(classifySaveError({}), 'failed');
  });
});

describe('classifyThrown', () => {
  it('trata TypeError e timeout como offline', () => {
    assert.equal(classifyThrown(new TypeError('Network request failed')), 'offline');
    assert.equal(classifyThrown(new Error('timeout')), 'offline');
  });

  it('trata outros erros como falha', () => {
    assert.equal(classifyThrown(new Error('boom')), 'failed');
    assert.equal(classifyThrown('x'), 'failed');
  });
});
