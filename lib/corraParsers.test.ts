import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseCity, parseEventDetail, parseEventSummary, parseInvite, parseList, parsePerson, parsePersonProfile } from './corraParsers.ts';

const eventRow = {
  id: 'e1',
  creator_id: 'u1',
  city_id: 3550308,
  title: 'Treino leve',
  neighborhood: 'Pinheiros',
  starts_at: '2026-11-20T10:00:00Z',
  duration_min: 45,
  phase: 'run_5k',
  accessible_route: true,
  capacity: 8,
  is_official: false,
  is_featured: false,
  creator_first_name: 'Ana',
  participant_count: 3,
  joined: false,
};

describe('corraParsers', () => {
  it('parseia evento da view publica', () => {
    const parsed = parseEventSummary(eventRow);
    assert.equal(parsed?.title, 'Treino leve');
    assert.equal(parsed?.startsAt.toISOString(), '2026-11-20T10:00:00.000Z');
    assert.equal(parsed?.accessibleRoute, true);
  });

  it('descarta evento com fase invalida', () => {
    assert.equal(parseEventSummary({ ...eventRow, phase: 'elite' }), null);
  });

  it('detalhe sem meeting_point para quem nao participa', () => {
    const parsed = parseEventDetail({ ...eventRow, meeting_point: null, creator_attendance_rate: '0.75' });
    assert.equal(parsed?.meetingPoint, null);
    assert.equal(parsed?.creatorAttendanceRate, 0.75);
  });

  it('lista ignora linhas invalidas', () => {
    assert.equal(parseList([eventRow, null, { id: 1 }], parseEventSummary).length, 1);
    assert.deepEqual(parseList('x', parseEventSummary), []);
  });

  it('pessoa, perfil, cidade e convite', () => {
    assert.equal(parsePerson({ user_id: 'u2', first_name: 'Bia', phase: 'walk_run' })?.firstName, 'Bia');
    assert.deepEqual(parsePersonProfile({ user_id: 'u2', phase: 'walk_run', badges: ['corra_first_event', 3] })?.badges, ['corra_first_event']);
    assert.deepEqual(parseCity({ id: 1, name: 'Rio', uf: 'RJ' }), { id: 1, name: 'Rio', uf: 'RJ' });
    const invite = parseInvite({
      id: 'i1', sender_id: 'a', recipient_id: 'b', starts_at: '2026-11-20T10:00:00Z',
      meeting_point: 'Praça', city_id: 1, status: 'accepted', sender_confirmed_at: null,
    });
    assert.equal(invite?.status, 'accepted');
    assert.equal(invite?.senderConfirmedAt, null);
    assert.equal(parseInvite({ id: 'i1', status: 'weird' }), null);
  });
});
