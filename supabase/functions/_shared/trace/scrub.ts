export type TraceJson = string | number | boolean | null | TraceJson[] | { [key: string]: TraceJson };

export const REDACTED = '<redacted>';
export const MAX_STRING = 64;
export const MAX_DEPTH = 4;
export const MAX_ARRAY = 50;

const sensitiveTokens = new Set([
  'email', 'name', 'phone', 'token', 'password', 'secret', 'authorization', 'apikey', 'jwt', 'cpf',
  'lat', 'lng', 'lon', 'latitude', 'longitude', 'route', 'routes', 'polyline', 'coordinates', 'coords',
  'avatar', 'birth', 'birthdate', 'weight', 'height', 'address',
]);

const allowedKeys = new Set(['device_name']);
const blockedKeys = new Set(['device_id', 'ip', 'mac']);

const jwtPattern = /eyJ[\w-]+\.[\w-]+\.[\w-]+/g;
const emailPattern = /[^\s@"'<>]+@[^\s@"'<>]+\.[A-Za-z]{2,}/g;
const cpfPattern = /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g;

export function keyTokens(key: string): string[] {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token !== '');
}

export function isSensitiveKey(key: string): boolean {
  if (allowedKeys.has(key)) return false;
  if (blockedKeys.has(key.toLowerCase())) return true;
  return keyTokens(key).some((token) => sensitiveTokens.has(token));
}

export function scrubString(value: string): string {
  return value.replace(jwtPattern, REDACTED).replace(emailPattern, REDACTED).replace(cpfPattern, REDACTED).slice(0, MAX_STRING);
}

export function scrubValue(value: unknown, depth = 0): TraceJson | undefined {
  if (value === null) return null;
  if (typeof value === 'string') return scrubString(value);
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'boolean') return value;
  if (depth >= MAX_DEPTH) return undefined;
  if (Array.isArray(value)) {
    return value.slice(0, MAX_ARRAY).map((item: unknown) => scrubValue(item, depth + 1) ?? null);
  }
  if (typeof value === 'object') return scrubObject(value as Record<string, unknown>, depth + 1);
  return undefined;
}

export function scrubObject(source: Record<string, unknown>, depth = 0): Record<string, TraceJson> {
  const result: Record<string, TraceJson> = {};
  for (const [key, raw] of Object.entries(source)) {
    if (isSensitiveKey(key)) continue;
    const value = scrubValue(raw, depth);
    if (value !== undefined) result[key.slice(0, MAX_STRING)] = value;
  }
  return result;
}
