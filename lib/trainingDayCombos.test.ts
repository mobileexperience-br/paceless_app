import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { trainingDaysForGroupChange } from './trainingDayCombos.ts';

describe('trainingDaysForGroupChange', () => {
  test('mantém a combinação atual quando ela serve ao grupo escolhido', () => {
    assert.equal(trainingDaysForGroupChange('three_mon_wed_fri', 'two_tue_fri', 'three'), 'three_mon_wed_fri');
  });

  test('volta à combinação original quando o grupo escolhido é o dela e a atual não serve', () => {
    assert.equal(trainingDaysForGroupChange('two_mon_thu', 'four_mon_tue_thu_sat', 'four'), 'four_mon_tue_thu_sat');
  });

  test('zera quando nenhuma combinação serve ao grupo', () => {
    assert.equal(trainingDaysForGroupChange('two_mon_thu', 'two_tue_fri', 'five_plus'), null);
  });

  test('zera sem combinação original', () => {
    assert.equal(trainingDaysForGroupChange(null, null, 'four'), null);
  });
});
