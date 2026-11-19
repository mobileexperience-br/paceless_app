import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CorraError, type Ctx } from './context.ts';
import { limitOf, requireWithinLimit } from './guards.ts';

interface FakeDb {
  limits: Map<string, number | null>;
  premium: boolean;
}

function fakeCtx(db: FakeDb): Ctx {
  const filters: string[] = [];
  const query = {
    select: () => query,
    eq: (_column: string, value: string) => {
      filters.push(value);
      return query;
    },
    maybeSingle: () => {
      const key = filters.splice(0).join(':');
      const found = db.limits.has(key);
      return Promise.resolve({ data: found ? { value: db.limits.get(key) ?? null } : null, error: null });
    },
  };
  const admin = {
    from: () => query,
    rpc: () => Promise.resolve({ data: db.premium, error: null }),
  };
  return { admin, userId: 'user-1', now: new Date(), config: {} } as unknown as Ctx;
}

async function rejectsWith(promise: Promise<void>, status: number, code: string): Promise<void> {
  await assert.rejects(promise, (caught: unknown) => caught instanceof CorraError && caught.status === status && caught.code === code);
}

describe('limitOf', () => {
  it('usa o valor da tabela quando existe', async () => {
    const ctx = fakeCtx({ limits: new Map([['invites_per_week:free', 3]]), premium: false });
    assert.equal(await limitOf(ctx, 'invites_per_week', 'free'), 3);
  });

  it('cai no padrao quando a linha nao existe', async () => {
    const ctx = fakeCtx({ limits: new Map(), premium: false });
    assert.equal(await limitOf(ctx, 'future_events_created', 'free'), 2);
  });

  it('null na tabela significa ilimitado', async () => {
    const ctx = fakeCtx({ limits: new Map([['invites_per_week:premium', null]]), premium: true });
    assert.equal(await limitOf(ctx, 'invites_per_week', 'premium'), null);
  });
});

describe('requireWithinLimit', () => {
  it('um abaixo do limite passa', async () => {
    const ctx = fakeCtx({ limits: new Map([['future_events_joined:free', 5]]), premium: false });
    await requireWithinLimit(ctx, 'future_events_joined', 4);
  });

  it('no limite devolve 429 limit_reached', async () => {
    const ctx = fakeCtx({ limits: new Map([['future_events_created:free', 2]]), premium: false });
    await rejectsWith(requireWithinLimit(ctx, 'future_events_created', 2), 429, 'limit_reached');
  });

  it('free no convite semanal usa o padrao quando falta a linha', async () => {
    const ctx = fakeCtx({ limits: new Map(), premium: false });
    await rejectsWith(requireWithinLimit(ctx, 'invites_per_week', 1), 429, 'limit_reached');
  });

  it('premium com null nao tem limite', async () => {
    const ctx = fakeCtx({ limits: new Map([['invites_per_week:premium', null]]), premium: true });
    await requireWithinLimit(ctx, 'invites_per_week', 500);
  });

  it('override da tabela vale no lugar do padrao', async () => {
    const ctx = fakeCtx({ limits: new Map([['events_created_per_week:free', 5]]), premium: false });
    await requireWithinLimit(ctx, 'events_created_per_week', 4);
    await rejectsWith(requireWithinLimit(ctx, 'events_created_per_week', 5), 429, 'limit_reached');
  });

  it('mensagens estouradas viram rate_limited', async () => {
    const ctx = fakeCtx({ limits: new Map([['messages_per_10_min:free', 20]]), premium: false });
    await rejectsWith(requireWithinLimit(ctx, 'messages_per_10_min', 20, 'free'), 429, 'rate_limited');
  });
});
