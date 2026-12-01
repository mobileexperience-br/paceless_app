import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import { secret } from './config.ts';
import { getProvider } from './registry.ts';
import { decryptToken, encryptToken } from './tokenCrypto.ts';
import { ProviderError, type Connection, type TokenSet, type WatchProviderId } from './types.ts';

const REFRESH_MARGIN_MS = 600000;

interface ConnectionRow {
  id: string;
  user_id: string;
  provider: WatchProviderId;
  external_user_id: string;
  access_token: string;
  refresh_token: string | null;
  access_expires_at: string | null;
  status: 'active' | 'reconnect_required';
}

const COLUMNS = 'id,user_id,provider,external_user_id,access_token,refresh_token,access_expires_at,status';

function tokenKey(): string {
  return secret('WATCH_TOKEN_KEY');
}

async function sealed(value: string | null): Promise<string | null> {
  return value === null ? null : encryptToken(tokenKey(), value);
}

async function toConnection(row: ConnectionRow): Promise<Connection> {
  return {
    id: row.id,
    userId: row.user_id,
    provider: row.provider,
    externalUserId: row.external_user_id,
    accessToken: await decryptToken(tokenKey(), row.access_token),
    refreshToken: row.refresh_token === null ? null : await decryptToken(tokenKey(), row.refresh_token),
    accessExpiresAt: row.access_expires_at,
    status: row.status,
  };
}

export async function findByUser(
  admin: SupabaseClient,
  userId: string,
  provider: WatchProviderId,
): Promise<Connection | null> {
  const { data } = await admin
    .from('watch_connections')
    .select(COLUMNS)
    .eq('user_id', userId)
    .eq('provider', provider)
    .maybeSingle<ConnectionRow>();
  return data ? await toConnection(data) : null;
}

export async function findByExternal(
  admin: SupabaseClient,
  provider: WatchProviderId,
  externalUserId: string,
): Promise<Connection | null> {
  const { data, error } = await admin
    .from('watch_connections')
    .select(COLUMNS)
    .eq('provider', provider)
    .eq('external_user_id', externalUserId)
    .maybeSingle<ConnectionRow>();
  if (error !== null) throw new Error(`connection lookup failed: ${error.message}`);
  return data ? await toConnection(data) : null;
}

export async function saveConnection(
  admin: SupabaseClient,
  userId: string,
  provider: WatchProviderId,
  externalUserId: string,
  tokens: TokenSet,
): Promise<boolean> {
  await admin.from('watch_connections').delete().eq('provider', provider).eq('external_user_id', externalUserId).neq('user_id', userId);
  const { error } = await admin.from('watch_connections').upsert(
    {
      user_id: userId,
      provider,
      external_user_id: externalUserId,
      access_token: await encryptToken(tokenKey(), tokens.accessToken),
      refresh_token: await sealed(tokens.refreshToken),
      access_expires_at: tokens.expiresAt,
      status: 'active',
      connected_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,provider' },
  );
  return error === null;
}

export async function findRowId(
  admin: SupabaseClient,
  userId: string,
  provider: WatchProviderId,
): Promise<string | null> {
  const { data, error } = await admin
    .from('watch_connections')
    .select('id')
    .eq('user_id', userId)
    .eq('provider', provider)
    .maybeSingle<{ id: string }>();
  if (error !== null) throw new Error(`connection lookup failed: ${error.message}`);
  return data ? data.id : null;
}

export async function deleteConnectionById(admin: SupabaseClient, id: string): Promise<void> {
  const { error } = await admin.from('watch_connections').delete().eq('id', id);
  if (error !== null) throw new Error(`connection delete failed: ${error.message}`);
}

export async function deleteConnection(admin: SupabaseClient, connection: Connection): Promise<void> {
  await deleteConnectionById(admin, connection.id);
}

export async function markReconnect(admin: SupabaseClient, connection: Connection): Promise<void> {
  await admin.from('watch_connections').update({ status: 'reconnect_required' }).eq('id', connection.id);
}

export async function touchLastSync(admin: SupabaseClient, connection: Connection): Promise<void> {
  await admin.from('watch_connections').update({ last_sync_at: new Date().toISOString() }).eq('id', connection.id);
}

function needsRefresh(connection: Connection): boolean {
  if (connection.accessExpiresAt === null) return false;
  return new Date(connection.accessExpiresAt).getTime() - Date.now() < REFRESH_MARGIN_MS;
}

async function reload(admin: SupabaseClient, connection: Connection): Promise<Connection | null> {
  const { data } = await admin.from('watch_connections').select(COLUMNS).eq('id', connection.id).maybeSingle<ConnectionRow>();
  return data ? await toConnection(data) : null;
}

function refreshedElsewhere(current: Connection | null, connection: Connection): current is Connection {
  return current !== null && current.status === 'active' && current.accessExpiresAt !== connection.accessExpiresAt;
}

async function refreshTokens(admin: SupabaseClient, connection: Connection): Promise<Connection> {
  const tokens = await getProvider(connection.provider).refresh(connection);
  if (tokens === null) return connection;
  const next: Connection = {
    ...connection,
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken ?? connection.refreshToken,
    accessExpiresAt: tokens.expiresAt,
  };
  const { data } = await admin
    .from('watch_connections')
    .update({
      access_token: await encryptToken(tokenKey(), next.accessToken),
      refresh_token: await sealed(next.refreshToken),
      access_expires_at: next.accessExpiresAt,
    })
    .eq('id', connection.id)
    .eq('access_expires_at', connection.accessExpiresAt)
    .select('id');
  if (Array.isArray(data) && data.length > 0) return next;
  const current = await reload(admin, connection);
  return refreshedElsewhere(current, connection) ? current : next;
}

export async function usableConnection(admin: SupabaseClient, connection: Connection): Promise<Connection> {
  if (connection.status === 'reconnect_required') throw new ProviderError('reconnect_required', 'reconnect');
  if (!needsRefresh(connection)) return connection;
  try {
    return await refreshTokens(admin, connection);
  } catch (error) {
    if (!(error instanceof ProviderError) || error.code !== 'reconnect_required') throw error;
    const current = await reload(admin, connection);
    if (refreshedElsewhere(current, connection)) return current;
    await markReconnect(admin, connection);
    throw error;
  }
}
