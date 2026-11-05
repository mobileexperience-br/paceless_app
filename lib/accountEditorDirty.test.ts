import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isOpenDirty, noDirty, withDirty } from './accountEditorDirty.ts';

describe('accountEditorDirty', () => {
  it('considera sujo só o editor aberto', () => {
    const map = withDirty(noDirty, 'name', true);
    assert.equal(isOpenDirty(map, 'name'), true);
    assert.equal(isOpenDirty(map, 'personal'), false);
    assert.equal(isOpenDirty(map, null), false);
  });

  it('limpa o sujo de um editor sem afetar os outros', () => {
    const map = withDirty(withDirty(noDirty, 'cpf', true), 'personal', true);
    const cleared = withDirty(map, 'cpf', false);
    assert.equal(cleared.cpf, false);
    assert.equal(cleared.personal, true);
  });

  it('mantém a mesma referência quando o valor não muda', () => {
    assert.equal(withDirty(noDirty, 'name', false), noDirty);
  });
});
