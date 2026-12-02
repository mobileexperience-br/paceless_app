import { bodyShape, describeUrl, rowsFromRange, type FetchInfo } from './fetchInfo';
import { isTraceFull, isTracing, traceEvent } from './trace';
import type { TracePayload } from './traceTypes';

const INGEST_MARK = '/functions/v1/trace-ingest';

type BaseFetch = (input: RequestInfo, init?: RequestInit) => Promise<Response>;
type FetchFn = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

function requestUrl(input: RequestInfo): string {
  return typeof input === 'string' ? input : input.url;
}

async function responseDetails(response: Response, info: FetchInfo): Promise<TracePayload> {
  const rows = rowsFromRange(response.headers.get('content-range'));
  const details: TracePayload = { rows, bytes: Number(response.headers.get('content-length') ?? 0) || null };
  if (info.kind === 'auth' || (response.ok && !isTraceFull())) return details;
  const body: unknown = await response.clone().json().catch(() => null);
  const shape = bodyShape(body);
  details['rows'] = rows ?? shape.rows;
  details['keys'] = shape.keys;
  if (!response.ok && typeof body === 'object' && body !== null) {
    const source = body as Record<string, unknown>;
    details['code'] = source['code'] ?? source['error'] ?? null;
    details['message'] = source['message'] ?? null;
  } else if (Array.isArray(body)) {
    details['sample'] = body.slice(0, 2);
  }
  return details;
}

export function createTracedFetch(base: BaseFetch): FetchFn {
  return async (target: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const input = target instanceof URL ? target.href : target;
    const url = requestUrl(input);
    if (!isTracing() || url.includes(INGEST_MARK)) return base(input, init);
    const info = describeUrl(url);
    const method = (init?.method ?? 'GET').toUpperCase();
    const startedAt = Date.now();
    const traceKind = info?.kind === 'fn' ? 'fn' : 'db';
    const name = `${info?.kind ?? 'other'}.${method.toLowerCase()}`;
    const request: TracePayload = { method, path: info?.path ?? null, query: info?.query ?? null };
    try {
      const response = await base(input, init);
      const details = info ? await responseDetails(response, info) : {};
      traceEvent(traceKind, name, { ...request, ...details, status: response.status }, response.ok ? 'info' : 'warn', {
        durationMs: Date.now() - startedAt,
      });
      return response;
    } catch (error) {
      traceEvent(traceKind, name, request, 'error', {
        durationMs: Date.now() - startedAt,
        error: { type: error instanceof Error ? error.name : 'unknown', message: error instanceof Error ? error.message : '' },
      });
      throw error;
    }
  };
}
