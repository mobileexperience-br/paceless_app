import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createKeyedQueue } from './keyedQueue.ts';

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

describe('createKeyedQueue', () => {
  it('executa jobs da mesma chave na ordem de envio, mesmo com o primeiro mais lento', async () => {
    const enqueue = createKeyedQueue();
    const order: string[] = [];
    const first = enqueue('session-1', async () => {
      await wait(30);
      order.push('in_progress');
    });
    const second = enqueue('session-1', async () => {
      order.push('paused');
    });
    const third = enqueue('session-1', async () => {
      order.push('interrupted');
    });
    await Promise.all([first, second, third]);
    assert.deepEqual(order, ['in_progress', 'paused', 'interrupted']);
  });

  it('não bloqueia jobs de chaves diferentes', async () => {
    const enqueue = createKeyedQueue();
    const order: string[] = [];
    const slow = enqueue('session-1', async () => {
      await wait(30);
      order.push('slow');
    });
    const fast = enqueue('session-2', async () => {
      order.push('fast');
    });
    await Promise.all([slow, fast]);
    assert.deepEqual(order, ['fast', 'slow']);
  });

  it('continua a fila depois de um job que falhou', async () => {
    const enqueue = createKeyedQueue();
    const order: string[] = [];
    const failing = enqueue('session-1', async () => {
      throw new Error('network');
    });
    const next = enqueue('session-1', async () => {
      order.push('next');
    });
    await assert.rejects(failing);
    await next;
    assert.deepEqual(order, ['next']);
  });
});
