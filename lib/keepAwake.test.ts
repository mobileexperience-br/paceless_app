import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createKeepAwake, type KeepAwakeApi } from './keepAwake.ts';

const activityGone = new Error('The current activity is no longer available');

function fakeApi(overrides: Partial<KeepAwakeApi> = {}): { api: KeepAwakeApi; calls: string[] } {
  const calls: string[] = [];
  const api: KeepAwakeApi = {
    activate: async (tag) => { calls.push(`activate:${tag}`); },
    deactivate: async (tag) => { calls.push(`deactivate:${tag}`); },
    ...overrides,
  };
  return { api, calls };
}

describe('createKeepAwake', () => {
  it('activates and deactivates with the tag', async () => {
    const { api, calls } = fakeApi();
    const keepAwake = createKeepAwake(api, 'workout');
    await keepAwake.activate();
    await keepAwake.deactivate();
    assert.deepEqual(calls, ['deactivate:workout', 'activate:workout', 'deactivate:workout']);
  });

  it('swallows a rejected deactivate', async () => {
    const { api } = fakeApi({ deactivate: () => Promise.reject(activityGone) });
    const keepAwake = createKeepAwake(api, 'workout');
    await keepAwake.activate();
    await assert.doesNotReject(keepAwake.deactivate());
  });

  it('swallows a rejected activate', async () => {
    const { api } = fakeApi({ activate: () => Promise.reject(activityGone) });
    await assert.doesNotReject(createKeepAwake(api, 'workout').activate());
  });

  it('swallows a synchronous throw', async () => {
    const { api } = fakeApi({ deactivate: () => { throw activityGone; } });
    const keepAwake = createKeepAwake(api, 'workout');
    await keepAwake.activate();
    await assert.doesNotReject(keepAwake.deactivate());
  });

  it('clears a stale tag before activating', async () => {
    const { api, calls } = fakeApi();
    await createKeepAwake(api, 'workout').activate();
    assert.deepEqual(calls, ['deactivate:workout', 'activate:workout']);
  });

  it('still activates when the stale clear rejects', async () => {
    const { api, calls } = fakeApi({ deactivate: () => Promise.reject(activityGone) });
    await createKeepAwake(api, 'workout').activate();
    assert.deepEqual(calls, ['activate:workout']);
  });

  it('skips deactivate when never activated', async () => {
    const { api, calls } = fakeApi();
    await createKeepAwake(api, 'workout').deactivate();
    assert.deepEqual(calls, []);
  });
});
