import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { actionOf, fieldsOf, optionalText, parseEventInput, uuidField } from './input.ts';

const valid = {
  title: '  Treino   leve ',
  neighborhood: 'Pinheiros',
  meetingPoint: 'Portão 2 do parque',
  startsAt: '2026-11-20T10:00:00Z',
  durationMin: 45,
  phase: 'run_5k',
  capacity: 8,
  accessibleRoute: true,
  referenceWorkout: { title: 'Rodagem', minutes: 30, nested: { a: 1 } },
};

describe('input', () => {
  it('le a acao conhecida', () => {
    assert.equal(actionOf(fieldsOf({ action: 'join_event' })), 'join_event');
    assert.equal(actionOf(fieldsOf({ action: 'drop_table' })), null);
    assert.equal(actionOf(fieldsOf([])), null);
  });

  it('parseia evento valido e limpa espacos', () => {
    const parsed = parseEventInput(fieldsOf(valid));
    assert.equal(parsed?.title, 'Treino leve');
    assert.equal(parsed?.accessibleRoute, true);
    assert.deepEqual(parsed?.referenceWorkout, { title: 'Rodagem', minutes: 30 });
  });

  it('recusa capacidade e fase invalidas', () => {
    assert.equal(parseEventInput(fieldsOf({ ...valid, capacity: 30 })), null);
    assert.equal(parseEventInput(fieldsOf({ ...valid, phase: 'elite' })), null);
    assert.equal(parseEventInput(fieldsOf({ ...valid, startsAt: 'amanha' })), null);
  });

  it('uuid e texto opcional', () => {
    assert.equal(uuidField(fieldsOf({ id: 'x' }), 'id'), null);
    assert.equal(uuidField(fieldsOf({ id: '00000000-0000-4000-8000-000000000001' }), 'id'), '00000000-0000-4000-8000-000000000001');
    assert.equal(optionalText(fieldsOf({}), 'note', 10), null);
    assert.equal(optionalText(fieldsOf({ note: 'x'.repeat(11) }), 'note', 10), undefined);
  });
});
