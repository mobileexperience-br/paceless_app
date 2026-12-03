export interface SharedQuery<T> {
  peek: (key: string) => T | undefined;
  isFresh: (key: string) => boolean;
  fetch: (key: string, force?: boolean) => Promise<T>;
  invalidate: () => void;
  subscribe: (listener: (key: string, data: T) => void) => () => void;
}

interface Entry<T> {
  key: string;
  data: T;
  fetchedAt: number;
}

interface Pending<T> {
  key: string;
  generation: number;
  promise: Promise<T>;
}

export function createSharedQuery<T>(
  fetcher: (key: string) => Promise<T>,
  staleMs: number,
  now: () => number = Date.now,
): SharedQuery<T> {
  let entry: Entry<T> | null = null;
  let pending: Pending<T> | null = null;
  let generation = 0;
  const listeners = new Set<(key: string, data: T) => void>();

  const matching = (key: string): Entry<T> | null => (entry !== null && entry.key === key ? entry : null);

  const isFresh = (key: string): boolean => {
    const current = matching(key);
    return current !== null && now() - current.fetchedAt < staleMs;
  };

  const current = (key: string): Promise<T> => {
    if (pending !== null && pending.key === key && pending.generation === generation) return pending.promise;
    return start(key);
  };

  const start = (key: string): Promise<T> => {
    const startedIn = generation;
    const promise = fetcher(key).then((data) => {
      if (startedIn !== generation) return current(key);
      entry = { key, data, fetchedAt: now() };
      listeners.forEach((listener) => {
        listener(key, data);
      });
      return data;
    });
    const tracked: Pending<T> = { key, generation: startedIn, promise };
    pending = tracked;
    const release = (): void => {
      if (pending === tracked) pending = null;
    };
    promise.then(release, release);
    return promise;
  };

  return {
    peek: (key) => matching(key)?.data,
    isFresh,
    fetch: (key, force = false): Promise<T> => {
      const cached = matching(key);
      if (!force && cached !== null && isFresh(key)) return Promise.resolve(cached.data);
      return current(key);
    },
    invalidate: (): void => {
      generation += 1;
      entry = null;
    },
    subscribe: (listener): (() => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
