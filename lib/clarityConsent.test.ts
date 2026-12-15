import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  decide,
  defaultConsent,
  MAX_PROMPTS,
  parseConsent,
  REPROMPT_DELAY_MS,
  setFromSettings,
  shouldPrompt,
  type ClarityConsentState,
} from './clarityConsent.ts';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 5, 15);

function declined(decidedAt: number | null, promptCount: number): ClarityConsentState {
  return { status: 'declined', decidedAt, promptCount };
}

describe('parseConsent', () => {
  it('lixo, null e status invalido voltam ao padrao', () => {
    assert.deepEqual(parseConsent(null), defaultConsent);
    assert.deepEqual(parseConsent('granted'), defaultConsent);
    assert.deepEqual(parseConsent({ status: 'yes', decidedAt: 1, promptCount: 1 }), defaultConsent);
    assert.deepEqual(parseConsent({ status: 'granted', decidedAt: 1, promptCount: -1 }), defaultConsent);
  });

  it('objeto valido e preservado', () => {
    assert.deepEqual(parseConsent({ status: 'declined', decidedAt: 5, promptCount: 2 }), declined(5, 2));
  });

  it('decidedAt invalido vira null', () => {
    assert.deepEqual(parseConsent({ status: 'declined', decidedAt: 'ontem', promptCount: 1 }), declined(null, 1));
  });
});

describe('shouldPrompt', () => {
  it('unknown pergunta', () => {
    assert.equal(shouldPrompt(defaultConsent, NOW), true);
  });

  it('granted nunca pergunta', () => {
    assert.equal(shouldPrompt({ status: 'granted', decidedAt: NOW, promptCount: 1 }, NOW + 365 * DAY), false);
  });

  it('recusou ha 6 dias nao pergunta de novo', () => {
    assert.equal(shouldPrompt(declined(NOW - 6 * DAY, 1), NOW), false);
  });

  it('recusou ha 7 dias pergunta de novo', () => {
    assert.equal(shouldPrompt(declined(NOW - REPROMPT_DELAY_MS, 1), NOW), true);
  });

  it('atingiu o teto de pedidos nao pergunta mais', () => {
    assert.equal(shouldPrompt(declined(NOW - 30 * DAY, MAX_PROMPTS), NOW), false);
  });

  it('recusa sem data nao pergunta', () => {
    assert.equal(shouldPrompt(declined(null, 1), NOW), false);
  });
});

describe('decide', () => {
  it('aceitar concede, registra data e conta o pedido', () => {
    assert.deepEqual(decide(defaultConsent, true, NOW), { status: 'granted', decidedAt: NOW, promptCount: 1 });
  });

  it('recusar marca declined e conta o pedido', () => {
    assert.deepEqual(decide(declined(null, 1), false, NOW), { status: 'declined', decidedAt: NOW, promptCount: 2 });
  });
});

describe('setFromSettings', () => {
  it('desligar no Perfil nunca mais pergunta sozinho', () => {
    const next = setFromSettings({ status: 'granted', decidedAt: NOW, promptCount: 1 }, false, NOW + DAY);
    assert.deepEqual(next, { status: 'declined', decidedAt: NOW + DAY, promptCount: MAX_PROMPTS });
    assert.equal(shouldPrompt(next, NOW + 30 * DAY), false);
  });

  it('ligar no Perfil concede sem gastar pedidos', () => {
    assert.deepEqual(setFromSettings(declined(NOW, 2), true, NOW + DAY), {
      status: 'granted',
      decidedAt: NOW + DAY,
      promptCount: 2,
    });
  });
});
