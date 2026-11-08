import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import { deleteConnection, findByUser } from './connections.ts';
import { getProvider } from './registry.ts';
import type { WatchProviderId } from './types.ts';

export async function disconnectProvider(
  admin: SupabaseClient,
  userId: string,
  provider: WatchProviderId,
  deleteImported: boolean,
): Promise<boolean> {
  const connection = await findByUser(admin, userId, provider);
  if (connection !== null) {
    const handler = getProvider(provider);
    if (handler.isConfigured()) await handler.revoke(connection).catch(() => undefined);
    await deleteConnection(admin, connection);
  }
  if (!deleteImported) return true;
  const { error } = await admin.from('activities').delete().eq('user_id', userId).eq('source', provider);
  return error === null;
}

export async function disconnectAll(admin: SupabaseClient, userId: string): Promise<void> {
  for (const provider of ['garmin', 'polar', 'coros'] as const) {
    await disconnectProvider(admin, userId, provider, false);
  }
}
