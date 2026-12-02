export type TraceValue = string | number | boolean | null;
export type TraceAttrs = Readonly<Record<string, TraceValue>>;
export type StrapTraceSink = (event: string, attrs: TraceAttrs) => void;

const noop: StrapTraceSink = () => undefined;
let sink: StrapTraceSink = noop;

export type StrapTraceMode = 'basic' | 'full';

const RAW_HEAD_COUNT = 30;
const RAW_EVERY = 10;
let mode: StrapTraceMode = 'basic';
let rawCount = 0;

export function setStrapTraceSink(next: StrapTraceSink | null, nextMode: StrapTraceMode = 'basic'): void {
  sink = next ?? noop;
  mode = next === null ? 'basic' : nextMode;
  rawCount = 0;
}

export function shouldTraceRaw(index: number): boolean {
  return index < RAW_HEAD_COUNT || index % RAW_EVERY === 0;
}

export function traceRawPacket(base64: string): void {
  if (mode !== 'full') return;
  const index = rawCount;
  rawCount += 1;
  if (shouldTraceRaw(index)) traceStrap('ble.reading.raw', { index, payload_b64: base64 });
}

export function traceStrap(event: string, attrs: TraceAttrs = {}): void {
  try {
    sink(event, attrs);
  } catch {
    return;
  }
}

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
const HASH_SALT = 'paceless-strap:';

export function hashDeviceId(id: string): string {
  let hash = FNV_OFFSET;
  const input = `${HASH_SALT}${id.toLowerCase()}`;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, FNV_PRIME) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}
