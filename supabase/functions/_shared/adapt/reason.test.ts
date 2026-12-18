import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reasonFor } from './reason.ts';
import { decideWeek } from './rules.ts';
import { weekInputs } from './fixtures.ts';

function textFor(overrides: Parameters<typeof weekInputs>[0]): string {
  const inputs = weekInputs(overrides);
  return reasonFor(decideWeek(inputs), inputs);
}

test('advance message names the completed runs and next week', () => {
  assert.equal(
    textFor({}),
    'Você completou 2 corridas com esforço tranquilo. Bora para a semana 4!',
  );
});

test('hold message keeps the same load', () => {
  assert.equal(
    textFor({ done: 3, rpeValues: [5, 7] }),
    'Semana boa! Vamos repetir com a mesma carga para consolidar.',
  );
});

test('RPE repeat counts the very hard runs', () => {
  assert.equal(textFor({ done: 3, rpeValues: [9, 9, 3] }), '2 corridas ficaram muito pesadas. Vamos repetir a semana.');
});

test('adherence repeat message', () => {
  assert.equal(textFor({ done: 1 }), 'Faltaram treinos para fechar a semana. Vamos repetir, sem pressa.');
});

test('gap regress message names days and weeks', () => {
  assert.equal(
    textFor({ daysSinceLastRun: 14 }),
    'Você ficou 14 dias sem correr. Voltamos 2 semanas para retomar com segurança.',
  );
});

test('gap regress of one week uses the singular', () => {
  assert.equal(
    textFor({ daysSinceLastRun: 7 }),
    'Você ficou 7 dias sem correr. Voltamos 1 semana para retomar com segurança.',
  );
});

test('pain regress message adds the orientation', () => {
  assert.equal(
    textFor({ painMax: 5 }),
    'Você relatou dor. Voltamos 1 semana; tire 2 a 3 dias sem correr. Se a dor continuar, procure orientação profissional.',
  );
});

test('pause message asks for a professional before resuming', () => {
  const text = textFor({ painStopped: true });
  assert.match(text, /plano foi pausado/);
  assert.match(text, /procure um profissional de saúde/);
});

test('capped advance appends the minute limit', () => {
  assert.equal(
    textFor({ nextWeekLongestSessionSeconds: 2400 }),
    'Você completou 2 corridas com esforço tranquilo. Bora para a semana 4! Avançamos com a sessão mais longa limitada a 35 min para subir com segurança.',
  );
});
