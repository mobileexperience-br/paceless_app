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
