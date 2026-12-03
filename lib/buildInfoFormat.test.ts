import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDateTime,
  formatDuration,
  formatRelative,
  hostOf,
  maskEmail,
  orDash,
  truncateId,
} from './buildInfoFormat.ts';

describe('buildInfoFormat', () => {
  it('usa traco para valores ausentes e Sim/Nao para booleanos', () => {
    assert.equal(orDash(null), '—');
    assert.equal(orDash(''), '—');
    assert.equal(orDash(true), 'Sim');
    assert.equal(orDash(false), 'Não');
    assert.equal(orDash(0), '0');
  });

  it('formata data e hora local com fuso', () => {
    const date = new Date('2026-12-02T15:04:05Z');
    assert.equal(formatDateTime(date), '02/12/2026 12:04:05 (UTC-03:00)');
    assert.equal(formatDateTime(null), '—');
    assert.equal(formatDateTime(new Date('x')), '—');
  });

  it('formata tempo relativo', () => {
    const now = new Date('2026-12-02T12:00:00Z');
    assert.equal(formatRelative(new Date('2026-12-02T11:59:30Z'), now), 'agora há pouco');
    assert.equal(formatRelative(new Date('2026-12-02T11:59:00Z'), now), 'há 1 minuto');
    assert.equal(formatRelative(new Date('2026-12-02T09:00:00Z'), now), 'há 3 horas');
    assert.equal(formatRelative(new Date('2026-11-29T12:00:00Z'), now), 'há 3 dias');
    assert.equal(formatRelative(new Date('2026-12-02T14:00:00Z'), now), 'em 2 horas');
  });

  it('formata duracao', () => {
    assert.equal(formatDuration(350.4), '350 ms');
    assert.equal(formatDuration(1520), '1,52 s');
    assert.equal(formatDuration(null), '—');
  });

  it('protege dados pessoais', () => {
    assert.equal(truncateId('0123456789abcdef0123456789abcdef'), '01234567…cdef');
    assert.equal(truncateId('short'), 'short');
    assert.equal(maskEmail('joao@example.com'), 'jo***@example.com');
    assert.equal(maskEmail('a@b.com'), 'a***@b.com');
    assert.equal(maskEmail('invalid'), '—');
  });

  it('extrai apenas o host da url', () => {
    assert.equal(hostOf('https://abc.supabase.co/rest/v1?x=1'), 'abc.supabase.co');
    assert.equal(hostOf('http://localhost:54321'), 'localhost');
    assert.equal(hostOf(undefined), '—');
  });
});
