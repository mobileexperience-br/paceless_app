import { REDACTED } from '../../supabase/functions/_shared/trace/scrub.ts';

export type FetchKind = 'db' | 'fn' | 'auth' | 'storage' | 'other';

export interface FetchInfo {
  kind: FetchKind;
  path: string;
  query: string;
}

const keptParams = new Set(['select', 'order', 'limit', 'offset', 'on_conflict', 'columns']);
const operator = /^(not\.)?(eq|neq|gt|gte|lt|lte|like|ilike|match|imatch|is|in|cs|cd|ov|sl|sr|nxl|nxr|adj|fts|plfts|phfts|wfts)\./;

function kindFor(path: string): FetchKind {
  if (path.startsWith('/rest/v1/')) return 'db';
  if (path.startsWith('/functions/v1/')) return 'fn';
  if (path.startsWith('/auth/v1/')) return 'auth';
  if (path.startsWith('/storage/v1/')) return 'storage';
  return 'other';
}

export function redactParam(key: string, value: string): string {
  if (keptParams.has(key)) return value.slice(0, 120);
  const match = operator.exec(value);
  return match ? `${match[0]}${REDACTED}` : REDACTED;
}

export function describeUrl(raw: string): FetchInfo | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  const path = url.pathname.replace(/\/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, `/${REDACTED}`);
  const kind = kindFor(path);
  if (kind === 'auth' || kind === 'storage') return { kind, path: path.split('/').slice(0, 4).join('/'), query: '' };
  const parts: string[] = [];
  url.searchParams.forEach((value, key) => {
    parts.push(`${key}=${redactParam(key, value)}`);
  });
  return { kind, path, query: parts.join('&').slice(0, 300) };
}

export function rowsFromRange(contentRange: string | null): number | null {
  if (!contentRange) return null;
  const match = /^(\d+)-(\d+)\/|^\*\/(\d+)$/.exec(contentRange.trim());
  if (!match) return null;
  if (match[3] !== undefined) return 0;
  return Number(match[2]) - Number(match[1]) + 1;
}

export interface BodyShape {
  rows: number | null;
  keys: string[];
  types: Record<string, string>;
}

function valueType(value: unknown): string {
  if (value === null) return 'null';
  return Array.isArray(value) ? 'array' : typeof value;
}

function shapeOf(source: unknown): Pick<BodyShape, 'keys' | 'types'> {
  if (typeof source !== 'object' || source === null || Array.isArray(source)) return { keys: [], types: {} };
  const entries = Object.entries(source as Record<string, unknown>).slice(0, 20);
  return {
    keys: entries.map(([key]) => key),
    types: Object.fromEntries(entries.map(([key, value]) => [key, valueType(value)])),
  };
}

export function bodyShape(body: unknown): BodyShape {
  if (Array.isArray(body)) return { rows: body.length, ...shapeOf(body[0]) };
  return { rows: null, ...shapeOf(body) };
}
