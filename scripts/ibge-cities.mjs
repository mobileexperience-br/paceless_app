import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const source = 'https://servicodados.ibge.gov.br/api/v1/localidades/municipios';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const target = path.join(root, 'supabase', 'seed', 'ibge_cities.sql');

function searchName(name) {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

function quote(text) {
  return `'${text.replace(/'/g, "''")}'`;
}

function ufOf(city) {
  return city?.microrregiao?.mesorregiao?.UF?.sigla ?? city?.['regiao-imediata']?.['regiao-intermediaria']?.UF?.sigla ?? null;
}

const response = await fetch(source);
if (!response.ok) throw new Error(`IBGE respondeu ${response.status}`);
const cities = await response.json();
const rows = cities
  .map((city) => ({ id: Number(city.id), name: String(city.nome), uf: ufOf(city) }))
  .filter((city) => Number.isInteger(city.id) && String(city.id).length === 7 && typeof city.uf === 'string')
  .sort((a, b) => a.id - b.id)
  .map((city) => `(${city.id}, ${quote(city.name)}, ${quote(city.uf)}, ${quote(searchName(city.name))})`);

const sql = [
  'insert into public.ibge_cities (id, name, uf, search_name) values',
  `${rows.join(',\n')}`,
  'on conflict (id) do update set name = excluded.name, uf = excluded.uf, search_name = excluded.search_name;',
  '',
].join('\n');
writeFileSync(target, sql);
console.log(`${rows.length} cidades gravadas em ${target}`);
