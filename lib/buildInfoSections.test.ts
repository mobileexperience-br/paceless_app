import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildSections, sectionsToText, type BuildInfoInput } from './buildInfoSections.ts';

const input: BuildInfoInput = {
  appName: 'Paceless',
  appVersion: '1.0.0',
  buildNumber: '42',
  bundleId: 'com.paceless.app',
  sessionId: null,
  executionEnvironment: 'standalone',
  runtimeVersion: 'abc123',
  channel: 'production',
  updatesEnabled: true,
  isEmbeddedLaunch: false,
  isEmergencyLaunch: false,
  emergencyLaunchReason: null,
  updateId: 'uuid-1',
  updateCreatedAt: new Date('2026-12-01T12:00:00Z'),
  launchDurationMs: 800,
  updateMessage: null,
  checkAutomatically: 'ON_LOAD',
  os: 'ios',
  osVersion: '18.1',
  deviceModel: null,
  deviceBrand: null,
  screen: '390x844 @3x',
  locale: 'pt-BR',
  timeZone: 'America/Sao_Paulo',
  supabaseUrl: 'https://abc.supabase.co',
  isHermes: true,
  isDev: false,
  userId: '0123456789abcdef0123456789abcdef',
  email: 'joao@example.com',
};

const now = new Date('2026-12-02T12:00:00Z');

function value(title: string, label: string, data = input): string | undefined {
  const section = buildSections(data, now).find((item) => item.title === title);
  return section?.rows.find((item) => item.label === label)?.value;
}

describe('buildSections', () => {
  it('identifica OTA e mostra data do update', () => {
    assert.equal(value('Versão em execução (OTA)', 'Origem do código'), 'Atualização OTA');
    assert.equal(
      value('Versão em execução (OTA)', 'Update publicado em'),
      '01/12/2026 09:00:00 (UTC-03:00) · há 1 dia',
    );
  });

  it('identifica build embutido e updates desativados', () => {
    const embedded = { ...input, isEmbeddedLaunch: true };
    assert.equal(value('Versão em execução (OTA)', 'Origem do código', embedded), 'Build nativo (embutido)');
    const disabled = { ...input, updatesEnabled: false };
    assert.equal(value('Versão em execução (OTA)', 'Origem do código', disabled), 'Atualizações desativadas');
    const dev = { ...input, isDev: true };
    assert.equal(value('Versão em execução (OTA)', 'Origem do código', dev), 'Servidor de desenvolvimento (Metro)');
  });

  it('nunca expoe dados sensiveis completos', () => {
    const text = sectionsToText(buildSections(input, now));
    assert.ok(!text.includes('joao@'));
    assert.ok(!text.includes(input.userId ?? ''));
    assert.ok(text.includes('abc.supabase.co'));
    assert.ok(!text.includes('https://'));
  });

  it('mostra nao conectado sem usuario', () => {
    assert.equal(value('Sessão', 'Usuário', { ...input, userId: null }), 'Não conectado');
  });

  it('gera texto agrupado por secao', () => {
    const text = sectionsToText(buildSections(input, now));
    assert.ok(text.startsWith('== Aplicativo ==\nNome: Paceless'));
    assert.ok(text.includes('\n\n== Dispositivo =='));
    assert.ok(text.includes('Modelo: —'));
  });
});
