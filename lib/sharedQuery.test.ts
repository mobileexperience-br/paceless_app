import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createSharedQuery } from './sharedQuery.ts';

function setup(staleMs = 1000): { calls: string[]; clock: { t: number }; query: ReturnType<typeof createSharedQuery<string>> } {
  const calls: string[] = [];
  const clock = { t: 0 };
  const query = createSharedQuery<string>(
    (key) => {
      calls.push(key);
      return Promise.resolve(`${key}:${String(calls.length)}`);
    },
    staleMs,
    () => clock.t,
  );
  return { calls, clock, query };
}

describe('sharedQuery', () => {
  it('compartilha a mesma requisição em andamento', async () => {
    const { calls, query } = setup();
    const [a, b] = await Promise.all([query.fetch('u'), query.fetch('u')]);
    assert.equal(a, b);
    assert.equal(calls.length, 1);
  });

  it('usa o cache enquanto fresco e refaz depois de expirar', async () => {
    const { calls, clock, query } = setup();
    await query.fetch('u');
    clock.t = 999;
    assert.equal(query.isFresh('u'), true);
    assert.equal(await query.fetch('u'), 'u:1');
    clock.t = 1000;
    assert.equal(query.isFresh('u'), false);
    assert.equal(await query.fetch('u'), 'u:2');
    assert.equal(calls.length, 2);
  });

  it('force ignora o cache', async () => {
    const { calls, query } = setup();
    await query.fetch('u');
    await query.fetch('u', true);
    assert.equal(calls.length, 2);
  });

  it('chave diferente não usa o cache', async () => {
    const { query } = setup();
    await query.fetch('a');
    assert.equal(query.peek('b'), undefined);
    assert.equal(await query.fetch('b'), 'b:2');
  });

  it('invalidate descarta o cache e a requisição antiga entrega o dado novo', async () => {
    const { calls, query } = setup();
    const old = query.fetch('u');
    query.invalidate();
    const fresh = query.fetch('u');
    assert.equal(await old, 'u:2');
    assert.equal(await fresh, 'u:2');
    assert.equal(query.peek('u'), 'u:2');
    assert.equal(calls.length, 2);
  });

  it('avisa os assinantes ao receber dados', async () => {
    const { query } = setup();
    const seen: string[] = [];
    const stop = query.subscribe((_key, data) => {
      seen.push(data);
    });
    await query.fetch('u');
    stop();
    await query.fetch('u', true);
    assert.deepEqual(seen, ['u:1']);
  });

  it('invalidate durante a requisição refaz a busca e avisa os assinantes', async () => {
    const { calls, query } = setup();
    const seen: string[] = [];
    query.subscribe((_key, data) => {
      seen.push(data);
    });
    const pendingFetch = query.fetch('u');
    query.invalidate();
    assert.equal(await pendingFetch, 'u:2');
    assert.deepEqual(seen, ['u:2']);
    assert.equal(query.peek('u'), 'u:2');
    assert.equal(calls.length, 2);
  });

  it('erro não fica em cache', async () => {
    let fail = true;
    const query = createSharedQuery<string>(() => (fail ? Promise.reject(new Error('x')) : Promise.resolve('ok')), 1000);
    await assert.rejects(query.fetch('u'));
    fail = false;
    assert.equal(await query.fetch('u'), 'ok');
  });
});
