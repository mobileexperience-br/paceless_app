const blockedTerms: readonly string[] = [
  'puta', 'puto', 'caralho', 'buceta', 'porra', 'viado', 'arrombado', 'vagabunda', 'vagabundo',
  'piranha', 'cuzao', 'foder', 'fodase', 'macaco', 'estupro', 'estuprar', 'nudes',
  'gostosa', 'gostoso', 'te mato', 'vou te matar', 'pix', 'whatsapp', 'zap',
];

const leetMap: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's' };

export function normalizeForFilter(text: string): string {
  const folded = text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const mapped = Array.from(folded, (char) => leetMap[char] ?? char).join('');
  return mapped.replace(/[^a-z\s]/g, '').replace(/(.)\1{2,}/g, '$1').replace(/\s+/g, ' ').trim();
}

function compact(text: string): string {
  return text.replace(/\s/g, '');
}

export function containsBlockedTerm(text: string): boolean {
  const normalized = normalizeForFilter(text);
  const words = new Set(normalized.split(' '));
  const joined = compact(normalized);
  return blockedTerms.some((term) => {
    if (term.includes(' ')) return normalized.includes(term);
    if (words.has(term)) return true;
    return term.length >= 6 && joined.includes(term);
  });
}
