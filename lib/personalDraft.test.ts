import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildPatch, changedFields, draftFromProfile, emptyDraft, hasErrors, withoutError } from './personalDraft.ts';

const today = new Date(2026, 10, 4);
const blank = emptyDraft;

describe('buildPatch', () => {
  it('aceita tudo vazio sem gravar nada', () => {
    const { patch, errors } = buildPatch(emptyDraft, blank, today);
    assert.equal(hasErrors(errors), false);
    assert.deepEqual(patch, {});
  });

  it('converte os campos preenchidos', () => {
    const { patch, errors } = buildPatch(
      { birth: '04/05/1990', sex: 'female', height: '170', weight: '65,5' },
      blank,
      today,
    );
    assert.equal(hasErrors(errors), false);
    assert.deepEqual(patch, { birth_date: '1990-05-04', sex: 'female', height_cm: 170, weight_kg: 65.5 });
  });

  it('separa data impossível de idade fora da faixa', () => {
    const impossible = buildPatch({ birth: '31/02/1990', sex: null, height: '', weight: '' }, blank, today);
    assert.equal(impossible.errors.birth, 'Informe uma data válida.');
    const tooYoung = buildPatch({ birth: '05/11/2013', sex: null, height: '', weight: '' }, blank, today);
    assert.equal(tooYoung.errors.birth, 'A idade deve estar entre 13 e 100 anos.');
    const tooOld = buildPatch({ birth: '03/11/1925', sex: null, height: '', weight: '' }, blank, today);
    assert.equal(tooOld.errors.birth, 'A idade deve estar entre 13 e 100 anos.');
    const future = buildPatch({ birth: '05/11/2026', sex: null, height: '', weight: '' }, blank, today);
    assert.equal(future.errors.birth, 'Informe uma data válida.');
  });

  it('envia só os campos alterados em relação ao perfil', () => {
    const saved = { birth: '04/05/1990', sex: 'male' as const, height: '180', weight: '80,0' };
    const { patch, errors } = buildPatch({ ...saved, sex: 'female' }, saved, today);
    assert.equal(hasErrors(errors), false);
    assert.deepEqual(patch, { sex: 'female' });
  });

  it('não grava nulo em campo que o usuário não tocou', () => {
    const saved = { birth: '04/05/1990', sex: 'male' as const, height: '180', weight: '80,0' };
    const { patch } = buildPatch(saved, saved, today);
    assert.deepEqual(patch, {});
  });

  it('limpar um campo salvo grava nulo', () => {
    const saved = { birth: '', sex: null, height: '180', weight: '' };
    const { patch } = buildPatch({ ...saved, height: '' }, { ...saved, height: '180' }, today);
    assert.deepEqual(patch, { height_cm: null });
  });

  it('mensagem de formato e de faixa para altura e peso', () => {
    const { errors } = buildPatch({ birth: '', sex: null, height: '99', weight: '65,55' }, blank, today);
    assert.match(errors.height ?? '', /três dígitos/);
    assert.match(errors.weight ?? '', /uma casa decimal/);
    const leading = buildPatch({ birth: '', sex: null, height: '', weight: ',5' }, blank, today);
    assert.equal(leading.errors.weight, 'Informe o peso em kg, ex.: 65,5');
    const range = buildPatch({ birth: '', sex: null, height: '251', weight: '301' }, blank, today);
    assert.match(range.errors.height ?? '', /entre 100 e 250/);
    assert.match(range.errors.weight ?? '', /entre 30 e 300/);
  });

  it('aponta cada campo invalido', () => {
    const { errors } = buildPatch({ birth: '31/02/1990', sex: null, height: '50', weight: '5' }, blank, today);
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

describe('changedFields', () => {
  it('lista só o que difere da linha de base', () => {
    const baseline = { birth: '04/05/1990', sex: null, height: '180', weight: '' };
    assert.deepEqual(changedFields({ ...baseline, sex: 'male' }, baseline), { sex: 'male' });
    assert.deepEqual(changedFields(baseline, baseline), {});
  });
});

describe('withoutError', () => {
  it('remove só o erro do campo informado', () => {
    assert.deepEqual(withoutError({ birth: 'x', height: 'y' }, 'birth'), { height: 'y' });
  });
});
