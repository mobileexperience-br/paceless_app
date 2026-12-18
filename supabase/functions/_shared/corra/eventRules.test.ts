import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { eventWindow, hasRoom, inviteWindow, isCheckinDue, isReminderDue, isValidCapacity, isWithinWindow } from './eventRules.ts';
import { isWithinLimit } from './limits.ts';

const now = new Date('2026-11-18T12:00:00Z');
const at = (hours: number): Date => new Date(now.getTime() + hours * 3_600_000);

describe('eventRules', () => {
  it('janela de +2h a +30 dias para evento', () => {
    assert.equal(isWithinWindow(at(1.9), now, eventWindow), false);
    assert.equal(isWithinWindow(at(2), now, eventWindow), true);
    assert.equal(isWithinWindow(at(30 * 24), now, eventWindow), true);
    assert.equal(isWithinWindow(at(30 * 24 + 1), now, eventWindow), false);
  });

  it('janela de +14 dias para convite', () => {
    assert.equal(isWithinWindow(at(15 * 24), now, inviteWindow), false);
  });

  it('capacidade entre 3 e 20', () => {
    assert.equal(isValidCapacity(2), false);
    assert.equal(isValidCapacity(3), true);
    assert.equal(isValidCapacity(20), true);
    assert.equal(isValidCapacity(21), false);
    assert.equal(isValidCapacity(4.5), false);
    assert.equal(hasRoom(7, 8), true);
    assert.equal(hasRoom(8, 8), false);
  });

  it('limite de eventos futuros', () => {
    assert.equal(isWithinLimit(1, 2), true);
    assert.equal(isWithinLimit(2, 2), false);
  });

  it('lembrete 2h antes e check-in 1h depois do fim', () => {
    assert.equal(isReminderDue(at(1.5), now), true);
    assert.equal(isReminderDue(at(3), now), false);
    assert.equal(isCheckinDue(at(-2), 60, now), true);
    assert.equal(isCheckinDue(at(-1.5), 60, now), false);
  });
});
