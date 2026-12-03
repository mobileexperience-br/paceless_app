import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { pairingRowSubtitle, strapStatusLine } from './strapCopy.ts';

describe('strapStatusLine', () => {
  it('mostra o estado conectado estável com bpm', () => {
    assert.equal(strapStatusLine('HRM 600', { view: 'connected', bpm: 72, dimmed: false }), 'HRM 600 · Conectada · 72 bpm');
    assert.equal(strapStatusLine('HRM 600', { view: 'connected', bpm: 72, dimmed: true }), 'HRM 600 · Conectada · 72 bpm');
  });

  it('cobre pareada, sem cinta e reconectando', () => {
    assert.equal(strapStatusLine('HRM 600', { view: 'paired', bpm: null, dimmed: false }), 'HRM 600 · Pareada');
    assert.equal(strapStatusLine(null, { view: 'none', bpm: null, dimmed: false }), 'Nenhuma cinta pareada');
    assert.equal(strapStatusLine('HRM 600', { view: 'reconnecting', bpm: null, dimmed: false }), 'HRM 600 · Reconectando...');
  });
});

describe('pairingRowSubtitle', () => {
  it('só mostra Conectando antes da primeira leitura', () => {
    assert.equal(pairingRowSubtitle({ view: 'connecting', bpm: null, dimmed: false }, false), 'Conectando...');
    assert.equal(pairingRowSubtitle({ view: 'connected', bpm: 74, dimmed: true }, true), '74 bpm');
    assert.equal(pairingRowSubtitle({ view: 'reconnecting', bpm: null, dimmed: false }, true), 'Reconectando...');
    assert.equal(pairingRowSubtitle({ view: 'paired', bpm: null, dimmed: false }, true), 'Sem conexão. Toque para tentar de novo.');
  });
});
