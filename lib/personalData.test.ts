import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ageFromBirthDate,
  formatBirthDate,
  isValidCpf,
  maskBirthDate,
  maskCpf,
  parseBirthDate,
  checkHeightCm,
  checkWeightKg,
  maskWeightKg,
} from './personalData.ts';

const today = new Date(2026, 10, 4);

describe('isValidCpf', () => {
  it('aceita CPF com digitos verificadores corretos', () => {
    assert.equal(isValidCpf('52998224725'), true);
    assert.equal(isValidCpf('11144477735'), true);
  });

  it('rejeita digito verificador errado, tamanho errado e sequencia repetida', () => {
    assert.equal(isValidCpf('52998224726'), false);
    assert.equal(isValidCpf('5299822472'), false);
    assert.equal(isValidCpf('11111111111'), false);
    assert.equal(isValidCpf('529.982.247-25'), false);
    assert.equal(isValidCpf(''), false);
  });
});

describe('maskCpf', () => {
  it('aplica a mascara progressivamente', () => {
    assert.equal(maskCpf('529'), '529');
    assert.equal(maskCpf('5299'), '529.9');
    assert.equal(maskCpf('529982'), '529.982');
    assert.equal(maskCpf('5299822'), '529.982.2');
    assert.equal(maskCpf('52998224725'), '529.982.247-25');
    assert.equal(maskCpf('529982247259999'), '529.982.247-25');
  });
});

describe('ageFromBirthDate', () => {
  it('conta o aniversario so a partir do dia', () => {
    assert.equal(ageFromBirthDate('2000-11-04', today), 26);
    assert.equal(ageFromBirthDate('2000-11-05', today), 25);
    assert.equal(ageFromBirthDate('2000-12-31', today), 25);
    assert.equal(ageFromBirthDate('2000-01-01', today), 26);
  });

  it('devolve nulo para data invalida ou futura', () => {
    assert.equal(ageFromBirthDate('abc', today), null);
    assert.equal(ageFromBirthDate('2030-01-01', today), null);
  });
});

describe('birth date text', () => {
  it('mascara e formata', () => {
    assert.equal(maskBirthDate('0405'), '04/05');
    assert.equal(maskBirthDate('04051990'), '04/05/1990');
    assert.equal(formatBirthDate('1990-05-04'), '04/05/1990');
  });

  it('converte para ISO dentro de 13 a 100 anos', () => {
    assert.equal(parseBirthDate('04/05/1990', today), '1990-05-04');
    assert.equal(parseBirthDate('04/11/2013', today), '2013-11-04');
    assert.equal(parseBirthDate('05/11/2013', today), null);
    assert.equal(parseBirthDate('04/11/1926', today), '1926-11-04');
    assert.equal(parseBirthDate('03/11/1926', today), '1926-11-03');
    assert.equal(parseBirthDate('03/11/1925', today), null);
  });

  it('rejeita datas que nao existem', () => {
    assert.equal(parseBirthDate('31/02/1990', today), null);
    assert.equal(parseBirthDate('00/01/1990', today), null);
    assert.equal(parseBirthDate('04/05/90', today), null);
  });
});

describe('altura e peso', () => {
  it('aceita valores dentro dos limites', () => {
    assert.deepEqual(checkHeightCm('175'), { status: 'valid', value: 175 });
    assert.deepEqual(checkWeightKg('72,5'), { status: 'valid', value: 72.5 });
    assert.deepEqual(checkWeightKg('72.5'), { status: 'valid', value: 72.5 });
  });

  it('separa formato de faixa na altura', () => {
    assert.deepEqual(checkHeightCm('99'), { status: 'format' });
    assert.deepEqual(checkHeightCm('1700'), { status: 'format' });
    assert.deepEqual(checkHeightCm('251'), { status: 'out_of_range' });
    assert.deepEqual(checkHeightCm('099'), { status: 'out_of_range' });
  });

  it('aceita no máximo uma casa decimal no peso', () => {
    assert.deepEqual(checkWeightKg('65,50'), { status: 'format' });
    assert.deepEqual(checkWeightKg('72,55'), { status: 'format' });
    assert.deepEqual(checkWeightKg('65,5'), { status: 'valid', value: 65.5 });
  });

  it('aceita separador final como peso inteiro', () => {
    assert.deepEqual(checkWeightKg('70,'), { status: 'valid', value: 70 });
    assert.deepEqual(checkWeightKg('70.'), { status: 'valid', value: 70 });
  });

  it('recusa peso que começa com separador', () => {
    assert.deepEqual(checkWeightKg(',5'), { status: 'malformed' });
    assert.deepEqual(checkWeightKg('.5'), { status: 'malformed' });
  });

  it('recusa peso com mais de um separador como malformado', () => {
    assert.deepEqual(checkWeightKg('6,,'), { status: 'malformed' });
    assert.deepEqual(checkWeightKg('6,,5'), { status: 'malformed' });
    assert.deepEqual(checkWeightKg('65,5,'), { status: 'malformed' });
  });

  it('separa faixa de peso de formato', () => {
    assert.deepEqual(checkWeightKg('301'), { status: 'out_of_range' });
    assert.deepEqual(checkWeightKg('29'), { status: 'out_of_range' });
    assert.deepEqual(checkWeightKg('abc'), { status: 'format' });
  });
});

describe('maskWeightKg', () => {
  it('aceita no maximo uma casa decimal e tres digitos inteiros', () => {
    assert.equal(maskWeightKg('6'), '6');
    assert.equal(maskWeightKg('65'), '65');
    assert.equal(maskWeightKg('65.5'), '65,5');
    assert.equal(maskWeightKg('65,55'), '65,5');
    assert.equal(maskWeightKg('65.5.5'), '65,5');
    assert.equal(maskWeightKg('6555'), '655');
    assert.equal(maskWeightKg('abc'), '');
    assert.equal(maskWeightKg('6,,'), '6,');
    assert.equal(maskWeightKg('6,,5'), '6,5');
    assert.equal(maskWeightKg('65,5,'), '65,5');
  });
});
