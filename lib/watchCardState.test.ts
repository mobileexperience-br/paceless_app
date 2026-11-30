import { test } from 'node:test';
import assert from 'node:assert/strict';
import { garminCardState, type WatchCardInput } from './watchCardState.ts';
import { importedCountLabel, liveWatchProviders, relativeSyncLabel } from './watchCopy.ts';

const now = new Date(2026, 10, 30, 15, 0);

function input(overrides: Partial<WatchCardInput>): WatchCardInput {
  return {
    description: 'desc',
    connection: null,
    busy: false,
    notConfigured: false,
    loading: false,
    confirming: false,
    loadError: false,
    count: null,
    now,
    ...overrides,
  };
}

const active = { provider: 'garmin' as const, status: 'active' as const, lastSyncAt: null, connectedAt: now };

test('formats relative sync labels', () => {
  assert.equal(relativeSyncLabel(new Date(2026, 10, 30, 14, 30), now), 'agora há pouco');
  assert.equal(relativeSyncLabel(new Date(2026, 10, 30, 10, 0), now), 'há 5 h');
  assert.equal(relativeSyncLabel(new Date(2026, 10, 29, 8, 0), now), 'ontem');
  assert.equal(relativeSyncLabel(new Date(2026, 10, 3, 8, 0), now), 'em 03/11');
});

test('pluralizes imported count', () => {
  assert.equal(importedCountLabel(1), '1 treino importado');
  assert.equal(importedCountLabel(4), '4 treinos importados');
});

test('only garmin is live', () => {
  assert.deepEqual(liveWatchProviders.map((item) => item.id), ['garmin']);
});

test('disconnected, connecting and not configured', () => {
  assert.equal(garminCardState(input({})).subtitle, 'desc');
  assert.equal(garminCardState(input({})).primary, 'connect');
  const connecting = garminCardState(input({ busy: true }));
  assert.equal(connecting.subtitle, 'Abrindo o Garmin Connect...');
  assert.equal(connecting.primaryDisabled, true);
  const off = garminCardState(input({ notConfigured: true }));
  assert.equal(off.subtitle, 'Integração indisponível no momento. Tente mais tarde.');
  assert.equal(off.primaryDisabled, true);
});

test('loading and confirming disable actions', () => {
  assert.equal(garminCardState(input({ loading: true })).subtitle, 'Carregando...');
  assert.equal(garminCardState(input({ confirming: true })).subtitle, 'Confirmando conexão...');
});

test('connected awaiting first activity', () => {
  const state = garminCardState(input({ connection: active, count: 0 }));
  assert.equal(state.subtitle, 'Conectado. Aguardando a primeira atividade.');
  assert.ok(state.hint);
  assert.equal(state.primary, null);
  assert.equal(state.canDisconnect, true);
  assert.equal(state.connected, true);
});

test('connected with sync and count', () => {
  const connection = { ...active, lastSyncAt: new Date(2026, 10, 30, 12, 0) };
  assert.equal(
    garminCardState(input({ connection, count: 3 })).subtitle,
    'Conectado. Última sincronização há 3 h · 3 treinos importados',
  );
  assert.equal(garminCardState(input({ connection, count: null })).subtitle, 'Conectado. Última sincronização há 3 h');
});

test('reconnect required', () => {
  const state = garminCardState(input({ connection: { ...active, status: 'reconnect_required' } }));
  assert.equal(state.subtitle, 'A conexão expirou. Conecte de novo para voltar a importar.');
  assert.equal(state.primary, 'reconnect');
  assert.equal(state.danger, true);
  assert.equal(state.canDisconnect, true);
});

test('load error never offers connect', () => {
  const state = garminCardState(input({ loadError: true }));
  assert.equal(state.subtitle, 'desc');
  assert.equal(state.primaryDisabled, true);
});
