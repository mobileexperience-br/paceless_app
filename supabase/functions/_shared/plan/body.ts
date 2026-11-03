export const INVALID_BODY = Symbol('invalid_body');

export async function readBody(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.trim() === '') return null;
  try {
    return JSON.parse(text);
  } catch {
    return INVALID_BODY;
  }
}

export function isValidBody(body: unknown): boolean {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return false;
  const fields = new Map<string, unknown>(Object.entries(body));
  if (fields.has('force') && typeof fields.get('force') !== 'boolean') return false;
  if (fields.has('startDate') && typeof fields.get('startDate') !== 'string') return false;
  return true;
}
