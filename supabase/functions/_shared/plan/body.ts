export const INVALID_BODY = Symbol('invalid_body');
export const TOO_LARGE_BODY = Symbol('too_large_body');

const MAX_BODY_BYTES = 8192;

export function declaredBodyTooLarge(request: Request): boolean {
  const declared = Number(request.headers.get('content-length') ?? '0');
  return Number.isFinite(declared) && declared > MAX_BODY_BYTES;
}

export function cancelOversizedBody(request: Request): boolean {
  if (!declaredBodyTooLarge(request)) return false;
  void request.body?.cancel();
  return true;
}

export async function readBody(request: Request): Promise<unknown> {
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) return TOO_LARGE_BODY;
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
