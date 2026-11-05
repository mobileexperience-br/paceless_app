import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  bumpProfileRevision,
  currentProfileRevision,
  isActiveProfileUser,
  isCurrentProfile,
  resetActiveProfileUser,
  setActiveProfileUser,
} from './profileGuard.ts';

describe('profileGuard', () => {
  it('aceita a resposta só quando o usuário e a versão continuam os mesmos', () => {
    setActiveProfileUser('user-a');
    const since = currentProfileRevision();
    assert.equal(isCurrentProfile('user-a', since), true);
    bumpProfileRevision();
    assert.equal(isCurrentProfile('user-a', since), false);
  });

  it('descarta respostas de outro usuário', () => {
    setActiveProfileUser('user-a');
    const since = currentProfileRevision();
    setActiveProfileUser('user-b');
    assert.equal(isCurrentProfile('user-a', since), false);
    assert.equal(isActiveProfileUser('user-a'), false);
  });

  it('o reset após logout impede a gravação do cache do usuário anterior', () => {
    setActiveProfileUser('user-a');
    const since = currentProfileRevision();
    resetActiveProfileUser();
    assert.equal(isActiveProfileUser('user-a'), false);
    assert.equal(isCurrentProfile('user-a', since), false);
  });
});
