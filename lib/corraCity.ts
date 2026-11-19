const minimumTermLength = 2;

export function normalizeCitySearch(term: string): string {
  return term
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[%_\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isSearchable(term: string): boolean {
  return normalizeCitySearch(term).length >= minimumTermLength;
}

export function cityLabel(city: { name: string; uf: string }): string {
  return `${city.name} - ${city.uf}`;
}
