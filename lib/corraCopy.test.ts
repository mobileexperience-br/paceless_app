import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { corraErrorCodes, corraErrorMessage, corraErrorMessages } from './corraCopy.ts';

describe('corraCopy', () => {
  it('todo codigo de erro tem mensagem', () => {
    for (const code of corraErrorCodes) {
      assert.ok(corraErrorMessages[code].length > 0, code);
    }
  });

  it('todo codigo devolvido pela function tem mensagem', () => {
    const source = readFileSync(new URL('../supabase/functions/corra/context.ts', import.meta.url), 'utf8');
    const block = source.slice(source.indexOf('export type ErrorCode'), source.indexOf('export class'));
    const codes = Array.from(block.matchAll(/'([a-z_]+)'/g), (match) => match[1]);
    const internal = new Set(['unauthorized', 'not_configured']);
    for (const code of codes) {
      if (code === undefined || internal.has(code)) continue;
      assert.ok((corraErrorCodes as readonly string[]).includes(code), code);
    }
  });

  it('codigo desconhecido cai na mensagem generica', () => {
    assert.equal(corraErrorMessage('xyz'), corraErrorMessages.unexpected);
    assert.equal(corraErrorMessage(null), corraErrorMessages.unexpected);
  });
});
