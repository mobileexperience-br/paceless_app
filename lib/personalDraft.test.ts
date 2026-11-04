import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildPatch, draftFromProfile, emptyDraft, hasErrors } from './personalDraft.ts';

const today = new Date(2026, 10, 4);

describe('buildPatch', () => {
  it('aceita tudo vazio e limpa os campos', () => {
    const { patch, errors } = buildPatch(emptyDraft, today);
    assert.equal(hasErrors(errors), false);
    assert.deepEqual(patch, { birth_date: null, sex: null, height_cm: null, weight_kg: null });
  });

  it('converte os campos preenchidos', () => {
    const { patch, errors } = buildPatch(
      { birth: '04/05/1990', sex: 'female', height: '170', weight: '65,5' },
      today,
    );
    assert.equal(hasErrors(errors), false);
    assert.deepEqual(patch, { birth_date: '1990-05-04', sex: 'female', height_cm: 170, weight_kg: 65.5 });
  });

  it('aponta cada campo invalido', () => {
    const { errors } = buildPatch({ birth: '31/02/1990', sex: null, height: '50', weight: '5' }, today);
    assert.deepEqual(Object.keys(errors).sort(), ['birth', 'height', 'weight']);
  });
});

describe('draftFromProfile', () => {
  it('formata os valores salvos', () => {
    assert.deepEqual(
      draftFromProfile({ birth_date: '1990-05-04', sex: 'male', height_cm: 180, weight_kg: 80 }),
      { birth: '04/05/1990', sex: 'male', height: '180', weight: '80,0' },
    );
  });
});
