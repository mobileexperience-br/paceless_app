import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { bodyShape, describeUrl, rowsFromRange } from './fetchInfo.ts';

describe('fetchInfo', () => {
  it('remove valores de filtros e mantém select', () => {
    const info = describeUrl('https://x.supabase.co/rest/v1/profiles?select=id,name&id=eq.abc&email=a@b.co&status=in.(a,b)');
    assert.equal(info?.kind, 'db');
    assert.equal(info?.path, '/rest/v1/profiles');
    assert.equal(info?.query, 'select=id,name&id=eq.<redacted>&email=<redacted>&status=in.<redacted>');
  });

  it('esconde detalhes de auth e uuids no caminho', () => {
    assert.deepEqual(describeUrl('https://x.supabase.co/auth/v1/token?grant_type=refresh_token'), { kind: 'auth', path: '/auth/v1/token', query: '' });
    assert.equal(describeUrl('https://x.supabase.co/functions/v1/foo/11111111-1111-4111-8111-111111111111')?.path, '/functions/v1/foo/<redacted>');
    assert.equal(describeUrl('nada'), null);
  });

  it('conta linhas', () => {
    assert.equal(rowsFromRange('0-9/100'), 10);
    assert.equal(rowsFromRange('0-0/*'), 1);
    assert.equal(rowsFromRange('*/0'), 0);
    assert.equal(rowsFromRange(null), null);
    assert.deepEqual(bodyShape([{ a: 1, b: 'x', c: null }, {}]), { rows: 2, keys: ['a', 'b', 'c'], types: { a: 'number', b: 'string', c: 'null' } });
  });
});
