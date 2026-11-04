import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { decideResume } from './resumeDecision.ts';

const MAX_IDLE = 1000;

describe('decideResume', () => {
  it('oferece a sessao do mesmo usuario dentro do limite de inatividade', () => {
    assert.deepEqual(decideResume('user-a', 'user-a', 0, 500, MAX_IDLE), { action: 'offer', ownershipUnknown: false });
  });

  it('expira a sessao do mesmo usuario parada alem do limite', () => {
    assert.deepEqual(decideResume('user-a', 'user-a', 0, 5000, MAX_IDLE), { action: 'expire' });
  });

  it('descarta quando a sessao pertence a outra conta', () => {
    assert.deepEqual(decideResume('user-a', 'user-b', 0, 500, MAX_IDLE), { action: 'discard' });
  });

  it('adia com id desconhecido e ainda oferece a sessao, sem descartar nem expirar', () => {
    assert.deepEqual(decideResume('user-a', null, 0, 5000, MAX_IDLE), { action: 'offer', ownershipUnknown: true });
  });
});
