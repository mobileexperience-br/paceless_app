import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { revealScrollDelta } from './keyboardReveal.ts';

const margins = { top: 24, bottom: 16 };

describe('revealScrollDelta', () => {
  it('não mexe quando campo e botões já estão visíveis', () => {
    const delta = revealScrollDelta(
      {
        viewport: { y: 100, height: 800 },
        field: { y: 300, height: 60 },
        actions: { y: 500, height: 48 },
        keyboardTop: 900,
      },
      margins,
    );
    assert.equal(delta, 0);
  });

  it('sobe o conteúdo quando o campo está sob a barra de status', () => {
    const delta = revealScrollDelta(
      {
        viewport: { y: 100, height: 800 },
        field: { y: 90, height: 60 },
        actions: { y: 500, height: 48 },
        keyboardTop: 900,
      },
      margins,
    );
    assert.equal(delta, 90 - (100 + 24));
  });

  it('desce o conteúdo para o botão Salvar ficar acima do teclado', () => {
    const delta = revealScrollDelta(
      {
        viewport: { y: 100, height: 800 },
        field: { y: 300, height: 60 },
        actions: { y: 700, height: 48 },
        keyboardTop: 600,
      },
      margins,
    );
    assert.equal(delta, 748 - (600 - 16));
  });

  it('prioriza os botões quando não cabem campo e botões, sem levar o topo do campo para fora da área visível', () => {
    const delta = revealScrollDelta(
      {
        viewport: { y: 100, height: 800 },
        field: { y: 400, height: 60 },
        actions: { y: 1200, height: 48 },
        keyboardTop: 600,
      },
      margins,
    );
    assert.equal(delta, Math.min(1248 - 584, 400 - 100));
  });
});
