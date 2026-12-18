import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildNotificationContent, shouldPublish, type WorkoutNotificationInput } from './workoutNotificationContent.ts';

const base: WorkoutNotificationInput = {
  type: 'run',
  paused: false,
  accumulatedMs: 60000,
  startedAt: 1000000,
  distanceMeters: 2410,
  currentPaceSecondsPerKm: 312,
  averagePaceSecondsPerKm: 320,
  bpm: null,
  strapLost: false,
  signal: 'good',
  unit: 'km',
};

describe('buildNotificationContent', () => {
  it('mostra distancia, ritmo e cronometro ao correr', () => {
    const content = buildNotificationContent(base);
    assert.equal(content.header, 'Corrida livre');
    assert.equal(content.title, '2,41 km · 5:12 /km');
    assert.equal(content.text, 'Ritmo médio 5:20 /km');
    assert.equal(content.chronometerBaseMs, 940000);
    assert.deepEqual(content.actions.map((a) => a.key), ['pause', 'finish']);
  });

  it('inclui bpm quando ha cinta', () => {
    assert.equal(buildNotificationContent({ ...base, bpm: 148 }).text, 'Ritmo médio 5:20 /km · 148 bpm');
  });

  it('avisa GPS fraco', () => {
    assert.equal(buildNotificationContent({ ...base, signal: 'weak' }).text, 'GPS fraco · buscando sinal');
  });

  it('avisa quando a cinta desconecta', () => {
    assert.equal(buildNotificationContent({ ...base, bpm: null, strapLost: true }).text, 'Ritmo médio 5:20 /km · Cinta desconectada');
  });

  it('mostra estado pausado sem cronometro', () => {
    const content = buildNotificationContent({ ...base, paused: true, startedAt: null, accumulatedMs: 754000 });
    assert.equal(content.title, 'Pausado · 00:12:34');
    assert.equal(content.text, 'Treino pausado');
    assert.equal(content.chronometerBaseMs, null);
    assert.deepEqual(content.actions.map((a) => a.key), ['resume', 'finish']);
  });

  it('usa milhas quando configurado', () => {
    assert.match(buildNotificationContent({ ...base, unit: 'mi' }).title, /mi · .* \/mi$/);
  });
});

describe('shouldPublish', () => {
  const first = buildNotificationContent(base);
  const published = { content: first, atMs: 0, distanceMeters: 2410 };

  it('publica a primeira vez', () => {
    assert.equal(shouldPublish(null, first, 0, 0), true);
  });

  it('nao republica conteudo igual', () => {
    assert.equal(shouldPublish(published, first, 20000, 2410), false);
  });

  it('reafirma o conteudo a cada 30 s', () => {
    assert.equal(shouldPublish(published, first, 30000, 2410), true);
  });

  it('segura mudancas pequenas antes de 15 s', () => {
    const next = buildNotificationContent({ ...base, distanceMeters: 2450 });
    assert.equal(shouldPublish(published, next, 5000, 2450), false);
    assert.equal(shouldPublish(published, next, 15000, 2450), true);
  });

  it('publica antes de 15 s ao andar 100 m', () => {
    const next = buildNotificationContent({ ...base, distanceMeters: 2510 });
    assert.equal(shouldPublish(published, next, 1000, 2510), true);
  });

  it('publica na hora ao pausar', () => {
    const next = buildNotificationContent({ ...base, paused: true });
    assert.equal(shouldPublish(published, next, 1, 2410), true);
  });
});
