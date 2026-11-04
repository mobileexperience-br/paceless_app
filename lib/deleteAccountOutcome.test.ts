import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { classifyDeleteError } from './deleteAccountOutcome.ts';

function functionsError(name: string, status?: number): Error {
  const error = new Error('falha');
  error.name = name;
  if (status !== undefined) Reflect.set(error, 'context', new Response(null, { status }));
  return error;
}

describe('classifyDeleteError', () => {
  it('trata falha de rede como network', () => {
    assert.equal(classifyDeleteError(functionsError('FunctionsFetchError')), 'network');
  });

  it('considera a conta excluída só com o sinal 410', () => {
    assert.equal(classifyDeleteError(functionsError('FunctionsHttpError', 410)), 'deleted');
  });

  it('trata 401 como sessão inválida, para renovar e tentar de novo', () => {
    assert.equal(classifyDeleteError(functionsError('FunctionsHttpError', 401)), 'unauthorized');
  });

  it('trata 404 como erro de serviço, não como conta excluída', () => {
    assert.equal(classifyDeleteError(functionsError('FunctionsHttpError', 404)), 'service');
  });

  it('trata 500 e erros desconhecidos como falha', () => {
    assert.equal(classifyDeleteError(functionsError('FunctionsHttpError', 500)), 'failed');
    assert.equal(classifyDeleteError('erro'), 'failed');
  });
});
