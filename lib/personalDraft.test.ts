import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildPatch, draftFromProfile, emptyDraft, hasErrors, withoutError } from './personalDraft.ts';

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

  it('separa data impossível de idade fora da faixa', () => {
    const impossible = buildPatch({ birth: '31/02/1990', sex: null, height: '', weight: '' }, today);
    assert.equal(impossible.errors.birth, 'Informe uma data válida.');
    const tooYoung = buildPatch({ birth: '05/11/2013', sex: null, height: '', weight: '' }, today);
    assert.equal(tooYoung.errors.birth, 'A idade deve estar entre 13 e 100 anos.');
    const tooOld = buildPatch({ birth: '03/11/1925', sex: null, height: '', weight: '' }, today);
    assert.equal(tooOld.errors.birth, 'A idade deve estar entre 13 e 100 anos.');
    const future = buildPatch({ birth: '05/11/2026', sex: null, height: '', weight: '' }, today);
    assert.equal(future.errors.birth, 'Informe uma data válida.');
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

describe('withoutError', () => {
  it('remove só o erro do campo informado', () => {
    assert.deepEqual(withoutError({ birth: 'x', height: 'y' }, 'birth'), { height: 'y' });
  });
});
