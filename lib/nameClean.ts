const edgeCharacters =
  '[\\s\\p{Cc}\\u00AD\\u034F\\u061C\\u115F\\u1160\\u17B4\\u17B5\\u180B-\\u180F\\u200B-\\u200F\\u202A-\\u202E\\u2060-\\u206F\\u2800\\u3000\\u3164\\uFE00-\\uFE0F\\uFEFF\\uFFF9-\\uFFFC\\u0300-\\u036F\\u1AB0-\\u1AFF\\u1DC0-\\u1DFF\\u20D0-\\u20FF\\uFE20-\\uFE2F\\u{E0000}-\\u{E007F}]';
const edgePattern = new RegExp(`^${edgeCharacters}+|${edgeCharacters}+$`, 'gu');
const lineSeparators = new RegExp('[\\u2028\\u2029]', 'gu');

export function normalizeName(value: string): string {
  return value.replace(lineSeparators, ' ').replace(edgePattern, '');
}
