import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { classifySaveError, classifyThrown, isFieldRejection, isTimeoutError } from './personalSaveError.ts';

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

describe('classifySaveError para dados pessoais', () => {
  it('mapeia a trava de idade do trigger para a faixa de data de nascimento', () => {
    assert.equal(
      classifySaveError({ code: '23514', message: 'birth_date_out_of_range' }),
      'birth_date_out_of_range',
    );
  });

  it('mapeia o piso de data de nascimento pelo nome da constraint', () => {
    assert.equal(
      classifySaveError({
        code: '23514',
        message: 'new row for relation "profiles" violates check constraint "profiles_birth_date_floor_check"',
      }),
      'birth_date_out_of_range',
    );
  });

  it('mapeia altura, peso e sexo pelo nome da constraint', () => {
    assert.equal(
      classifySaveError({ code: '23514', message: 'violates check constraint "profiles_height_cm_check"' }),
      'height_out_of_range',
    );
    assert.equal(
      classifySaveError({ code: '23514', message: 'violates check constraint "profiles_weight_kg_check"' }),
      'weight_out_of_range',
    );
    assert.equal(
      classifySaveError({ code: '23514', message: 'violates check constraint "profiles_sex_check"' }),
      'sex_invalid',
    );
  });

  it('trata CPF inválido por constraint como recusa neutra', () => {
    assert.equal(
      classifySaveError({ code: '23514', message: 'violates check constraint "profiles_cpf_check"' }),
      'cpf_rejected',
    );
  });

  it('trata check desconhecida como falha genérica', () => {
    assert.equal(classifySaveError({ code: '23514', message: 'violates check constraint "outra"' }), 'failed');
  });
});

describe('isFieldRejection', () => {
  it('identifica só os erros que pertencem a um campo', () => {
    assert.equal(isFieldRejection('birth_date_out_of_range'), true);
    assert.equal(isFieldRejection('height_out_of_range'), true);
    assert.equal(isFieldRejection('weight_out_of_range'), true);
    assert.equal(isFieldRejection('sex_invalid'), false);
    assert.equal(isFieldRejection('failed'), false);
  });
});

describe('isTimeoutError', () => {
  it('reconhece só o erro de timeout do withTimeout', () => {
    assert.equal(isTimeoutError(new Error('timeout')), true);
    assert.equal(isTimeoutError(new Error('network down')), false);
    assert.equal(isTimeoutError(new TypeError('Failed to fetch')), false);
    assert.equal(isTimeoutError('timeout'), false);
  });
});
