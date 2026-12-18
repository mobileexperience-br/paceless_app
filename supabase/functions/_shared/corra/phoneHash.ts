export function normalizeE164(phone: string): string | null {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 0) return null;
  const withCountry = phone.trim().startsWith('+') || digits.length > 11 ? digits : `55${digits.replace(/^0+/, '')}`;
  if (withCountry.length < 10 || withCountry.length > 15) return null;
  return `+${withCountry}`;
}

export async function hashPhone(phone: string, pepper: string): Promise<string | null> {
  const normalized = normalizeE164(phone);
  if (normalized === null) return null;
  const bytes = new TextEncoder().encode(`${pepper}:${normalized}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
