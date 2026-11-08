import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { errorCodeOf, isNetworkFailure } from './functionErrorCode.ts';

function httpError(context: unknown): { context: unknown } {
  return { context };
}

describe('errorCodeOf', () => {
  it('le o codigo do corpo quando o context e um objeto com json()', async () => {
    const context = { json: () => Promise.resolve({ error: 'level_not_supported' }) };
    assert.equal(await errorCodeOf(httpError(context)), 'level_not_supported');
  });

  it('le o codigo de uma Response real', async () => {
    const context = new Response(JSON.stringify({ error: 'profile_incomplete' }), { status: 422 });
    assert.equal(await errorCodeOf(httpError(context)), 'profile_incomplete');
  });

  it('retorna null quando o context nao tem json()', async () => {
    assert.equal(await errorCodeOf(httpError({ status: 422 })), null);
    assert.equal(await errorCodeOf(httpError(undefined)), null);
  });

  it('retorna null quando json() lanca', async () => {
    const context = {
      json: () => Promise.reject(new SyntaxError('Unexpected end of JSON input')),
    };
    assert.equal(await errorCodeOf(httpError(context)), null);
  });

  it('retorna null para erros sem context ou sem campo error', async () => {
    assert.equal(await errorCodeOf(new Error('network')), null);
    assert.equal(await errorCodeOf(null), null);
    const context = { json: () => Promise.resolve({ message: 'x' }) };
    assert.equal(await errorCodeOf(httpError(context)), null);
  });
});

describe('isNetworkFailure', () => {
  it('reconhece a falha de rede do cliente de funções', () => {
    const fetchError = new Error('Failed to send a request to the Edge Function');
    fetchError.name = 'FunctionsFetchError';
    assert.equal(isNetworkFailure(fetchError), true);
  });

  it('não confunde erro HTTP do servidor com falha de rede', () => {
    const httpFailure = new Error('Edge Function returned a non-2xx status code');
    httpFailure.name = 'FunctionsHttpError';
    assert.equal(isNetworkFailure(httpFailure), false);
    assert.equal(isNetworkFailure(undefined), false);
  });

  it('reconhece a falha de fetch do PostgREST (Network request failed e Failed to fetch)', () => {
    assert.equal(isNetworkFailure({ message: 'Network request failed' }), true);
    assert.equal(isNetworkFailure({ message: 'TypeError: Failed to fetch' }), true);
    assert.equal(isNetworkFailure(new TypeError('Network request failed')), true);
  });

  it('não trata erro de banco comum como falha de rede', () => {
    assert.equal(isNetworkFailure({ code: '23514', message: 'new row violates check constraint' }), false);
    assert.equal(isNetworkFailure({ message: 'JWT expired' }), false);
  });
});
