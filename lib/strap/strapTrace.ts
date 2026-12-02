export type TraceValue = string | number | boolean | null;
export type TraceAttrs = Readonly<Record<string, TraceValue>>;
export type StrapTraceSink = (event: string, attrs: TraceAttrs) => void;

const noop: StrapTraceSink = () => undefined;
let sink: StrapTraceSink = noop;

export function setStrapTraceSink(next: StrapTraceSink | null): void {
  sink = next ?? noop;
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
