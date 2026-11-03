export type KeyedQueue = (key: string, job: () => Promise<void>) => Promise<void>;

export function createKeyedQueue(): KeyedQueue {
  const tails = new Map<string, Promise<void>>();
  return (key, job): Promise<void> => {
    const run = (tails.get(key) ?? Promise.resolve()).then(job);
    const tail = run.catch((): void => undefined);
    tails.set(key, tail);
    void tail.then((): void => {
      if (tails.get(key) === tail) tails.delete(key);
    });
    return run;
  };
}
