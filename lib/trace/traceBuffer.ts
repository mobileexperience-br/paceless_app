export interface TraceBuffer<T> {
  push: (item: T) => void;
  take: (count: number) => T[];
  restore: (items: readonly T[]) => void;
  replace: (items: readonly T[]) => void;
  snapshot: () => T[];
  size: () => number;
  clear: () => void;
}

export function createTraceBuffer<T>(capacity: number): TraceBuffer<T> {
  let items: T[] = [];
  const trim = (): void => {
    if (items.length > capacity) items = items.slice(items.length - capacity);
  };
  return {
    push: (item): void => {
      items.push(item);
      trim();
    },
    take: (count) => items.splice(0, Math.max(0, count)),
    restore: (restored): void => {
      items = [...restored, ...items];
      trim();
    },
    replace: (next): void => {
      items = [...next];
      trim();
    },
    snapshot: () => [...items],
    size: () => items.length,
    clear: (): void => {
      items = [];
    },
  };
}
