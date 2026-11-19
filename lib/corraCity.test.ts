import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cityLabel, isSearchable, normalizeCitySearch } from './corraCity.ts';

describe('corraCity', () => {
  it('remove acento e caixa', () => {
    assert.equal(normalizeCitySearch('  São   PAULO '), 'sao paulo');
    assert.equal(normalizeCitySearch('Itaú de Minas'), 'itau de minas');
  });

  it('remove curingas do ilike', () => {
    assert.equal(normalizeCitySearch('50%_rio\\'), '50rio');
  });

  it('exige ao menos 2 letras', () => {
    assert.equal(isSearchable('a'), false);
    assert.equal(isSearchable('Ré'), true);
  });

  it('rotulo com UF', () => {
    assert.equal(cityLabel({ name: 'Campinas', uf: 'SP' }), 'Campinas - SP');
  });
});
