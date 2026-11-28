import { base64Url } from './http.ts';

const PREFIX = 'v1.';
const IV_BYTES = 12;

function fromBase64Url(value: string): Uint8Array {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=');
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
}

async function importKey(rawKey: string): Promise<CryptoKey> {
  const bytes = fromBase64Url(rawKey);
  if (bytes.length !== 32) throw new Error('WATCH_TOKEN_KEY must be 32 bytes');
  return crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export async function encryptToken(rawKey: string, plain: string): Promise<string> {
  const key = await importKey(rawKey);
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plain)));
  const joined = new Uint8Array(IV_BYTES + cipher.length);
  joined.set(iv);
  joined.set(cipher, IV_BYTES);
  return `${PREFIX}${base64Url(joined)}`;
}

export async function decryptToken(rawKey: string, stored: string): Promise<string> {
  if (!stored.startsWith(PREFIX)) throw new Error('token not encrypted');
  const key = await importKey(rawKey);
  const joined = fromBase64Url(stored.slice(PREFIX.length));
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: joined.slice(0, IV_BYTES) }, key, joined.slice(IV_BYTES));
  return new TextDecoder().decode(plain);
}
