import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { launchResumeChoice, launchResumeMessage, shouldPromptLaunchResume } from './launchResume.ts';

describe('shouldPromptLaunchResume', () => {
  it('pergunta quando a sessao ainda nao foi oferecida', () => {
    assert.equal(shouldPromptLaunchResume('a', null), true);
  });

  it('pergunta de novo para uma sessao interrompida diferente', () => {
    assert.equal(shouldPromptLaunchResume('b', 'a'), true);
  });

  it('nao pergunta de novo pela mesma sessao', () => {
    assert.equal(shouldPromptLaunchResume('a', 'a'), false);
  });
});

describe('launchResumeChoice', () => {
  it('retoma ao confirmar', () => {
    assert.equal(launchResumeChoice(true, null), 'resume');
  });

  it('descarta so com a segunda confirmacao', () => {
    assert.equal(launchResumeChoice(false, true), 'discard');
  });

  it('adia ao voltar na confirmacao de descarte', () => {
    assert.equal(launchResumeChoice(false, false), 'later');
    assert.equal(launchResumeChoice(false, null), 'later');
  });

  it('adia ao fechar com o botao voltar do Android', () => {
    assert.equal(launchResumeChoice(null, null), 'later');
  });
});

describe('launchResumeMessage', () => {
  it('mostra os minutos registrados', () => {
    assert.match(launchResumeMessage(12 * 60000 + 30000), /com 12 min registrados/);
  });

  it('trata menos de um minuto', () => {
    assert.match(launchResumeMessage(20000), /menos de 1 min/);
  });
});
