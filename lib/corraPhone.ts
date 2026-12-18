export function normalizePhoneInput(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  const withCountry = raw.trim().startsWith('+') || digits.length > 11 ? digits : `55${digits}`;
  return withCountry.length >= 12 && withCountry.length <= 15 ? `+${withCountry}` : null;
}
