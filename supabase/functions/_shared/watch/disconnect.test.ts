import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';

interface Row {
  id: string;
  user_id: string;
  provider: string;
  access_token: string;
}

interface Deletion {
  table: string;
  filters: Record<string, string>;
}

interface FakeAdmin {
  admin: SupabaseClient;
  deletions: Deletion[];
}

type Disconnect = typeof import('./disconnect.ts');

let disconnect: Disconnect;

before(async () => {
  (globalThis as unknown as { Deno: unknown }).Deno = { env: { get: (): undefined => undefined } };
  disconnect = await import('./disconnect.ts');
});

function fakeAdmin(rows: Row[]): FakeAdmin {
  const deletions: Deletion[] = [];
  const admin = {
    from(table: string): unknown {
      const filters: Record<string, string> = {};
      let deleting = false;
      const matches = (row: Row): boolean =>
        Object.entries(filters).every(([column, value]) => String(row[column as keyof Row]) === value);
      const builder = {
        select: (): unknown => builder,
        delete: (): unknown => {
          deleting = true;
          return builder;
        },
        eq: (column: string, value: string): unknown => {
          filters[column] = value;
          return builder;
        },
        maybeSingle: async (): Promise<{ data: Row | null; error: null }> => ({
          data: rows.find(matches) ?? null,
          error: null,
        }),
        then: (resolve: (value: { error: null }) => unknown, reject: (reason: unknown) => unknown): Promise<unknown> => {
          if (deleting) deletions.push({ table, filters: { ...filters } });
          return Promise.resolve({ error: null }).then(resolve, reject);
        },
      };
      return builder;
    },
  } as unknown as SupabaseClient;
  return { admin, deletions };
}

const undecryptableRow: Row = {
  id: 'row-1',
  user_id: 'user-1',
  provider: 'garmin',
  access_token: 'not-encrypted',
};

test('deletes the connection row when its token cannot be decrypted', async () => {
  const { admin, deletions } = fakeAdmin([undecryptableRow]);
  const ok = await disconnect.disconnectProvider(admin, 'user-1', 'garmin', false);
  assert.equal(ok, true);
  assert.deepEqual(deletions, [{ table: 'watch_connections', filters: { id: 'row-1' } }]);
});

test('skips connection delete when the user has no row', async () => {
  const { admin, deletions } = fakeAdmin([]);
  const ok = await disconnect.disconnectProvider(admin, 'user-1', 'garmin', false);
  assert.equal(ok, true);
  assert.deepEqual(deletions, []);
});

test('also deletes imported activities when requested', async () => {
  const { admin, deletions } = fakeAdmin([undecryptableRow]);
  const ok = await disconnect.disconnectProvider(admin, 'user-1', 'garmin', true);
  assert.equal(ok, true);
  assert.deepEqual(deletions.map((item) => item.table), ['watch_connections', 'activities']);
});
