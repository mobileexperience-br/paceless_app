import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isReminderActive, toReminderPermission } from './reminderPermission.ts';

describe('toReminderPermission', () => {
  it('mapeia permissao concedida', () => {
    assert.equal(toReminderPermission('granted', true), 'granted');
  });

  it('nunca perguntado (Android 13 le denied com canAskAgain verdadeiro) fica undetermined', () => {
    assert.equal(toReminderPermission('denied', true), 'undetermined');
  });

  it('negado sem poder pedir de novo (bloqueio definitivo) vira denied', () => {
    assert.equal(toReminderPermission('denied', false), 'denied');
  });

  it('status undetermined continua undetermined', () => {
    assert.equal(toReminderPermission('undetermined', true), 'undetermined');
  });
});

describe('isReminderActive', () => {
  it('fica ligado somente com lembrete salvo e permissao concedida', () => {
    assert.equal(isReminderActive(true, 'granted'), true);
  });

  it('fica desligado quando a permissao nao foi concedida, mesmo com lembrete salvo', () => {
    assert.equal(isReminderActive(true, 'undetermined'), false);
    assert.equal(isReminderActive(true, 'denied'), false);
  });

  it('fica desligado quando o lembrete nao esta salvo', () => {
    assert.equal(isReminderActive(false, 'granted'), false);
  });
});
