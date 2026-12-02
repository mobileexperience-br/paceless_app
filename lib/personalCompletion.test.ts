import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isPersonalComplete, missingPersonalFields, nextEmptyField } from './personalCompletion.ts';
import { emptyDraft, type PersonalDraft } from './personalDraft.ts';

const fullDraft: PersonalDraft = { birth: '10/05/1990', sex: 'female', height: '165', weight: '60,5' };

const fullData = { birth_date: '1990-05-10', sex: 'female', height_cm: 165, weight_kg: 60.5 } as const;

describe('campos pessoais pendentes', () => {
  it('lista os quatro campos na ordem quando o rascunho está vazio', () => {
    assert.deepEqual(missingPersonalFields(emptyDraft), ['birth', 'sex', 'height', 'weight']);
    assert.equal(nextEmptyField(emptyDraft), 'birth');
  });

  it('considera espaços como vazio', () => {
    const draft = { ...fullDraft, birth: '   ', height: ' ', weight: '' };
    assert.deepEqual(missingPersonalFields(draft), ['birth', 'height', 'weight']);
  });

  it('aponta o sexo quando só a data foi preenchida', () => {
    const draft = { ...emptyDraft, birth: '10/05/1990' };
    assert.equal(nextEmptyField(draft), 'sex');
  });

  it('não tem campo pendente quando tudo está preenchido', () => {
    assert.deepEqual(missingPersonalFields(fullDraft), []);
    assert.equal(nextEmptyField(fullDraft), null);
  });
});

describe('dados pessoais completos no perfil', () => {
  it('recusa quando não há perfil', () => {
    assert.equal(isPersonalComplete(null), false);
  });

  it('recusa quando qualquer campo é nulo', () => {
    assert.equal(isPersonalComplete({ ...fullData, birth_date: null }), false);
    assert.equal(isPersonalComplete({ ...fullData, sex: null }), false);
    assert.equal(isPersonalComplete({ ...fullData, height_cm: null }), false);
    assert.equal(isPersonalComplete({ ...fullData, weight_kg: null }), false);
  });

  it('aceita quando os quatro campos estão preenchidos', () => {
    assert.equal(isPersonalComplete(fullData), true);
  });
});
