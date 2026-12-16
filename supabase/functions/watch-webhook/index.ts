import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import { adminClient } from '../_shared/watch/clients.ts';
import { deleteConnection, findByExternal, markReconnect, touchLastSync, usableConnection } from '../_shared/watch/connections.ts';
import { json, notConfigured } from '../_shared/watch/config.ts';
import { storeActivity } from '../_shared/watch/ingest.ts';
import { storeDetails } from '../_shared/watch/ingestDetails.ts';
import { getProvider, isProviderId } from '../_shared/watch/registry.ts';
import { ProviderError, type ActivityDetails, type Connection, type NormalizedActivity, type WatchProvider, type WebhookEvent } from '../_shared/watch/types.ts';
import { webhookUrlParams } from '../_shared/watch/webhookUrl.ts';

async function fetchPinged<T>(
  admin: SupabaseClient,
  connection: Connection,
  fetcher: (ready: Connection) => Promise<T[]>,
): Promise<T[]> {
  try {
    return await fetcher(await usableConnection(admin, connection));
  } catch (error) {
    if (!(error instanceof ProviderError)) throw error;
    if (error.code === 'reconnect_required') {
      await markReconnect(admin, connection);
      return [];
    }
    if (error.code === 'permission_missing') return [];
    throw error;
  }
}

function resolveActivities(
  admin: SupabaseClient,
  provider: WatchProvider,
  event: WebhookEvent,
  connection: Connection,
): Promise<NormalizedActivity[]> {
  if (event.activity !== null) return Promise.resolve([event.activity]);
  const url = event.activityUrl;
  if (url === null) return Promise.resolve([]);
  return fetchPinged(admin, connection, (ready) => provider.fetchActivity(ready, url));
}

function resolveDetails(
  admin: SupabaseClient,
  provider: WatchProvider,
  event: WebhookEvent,
  connection: Connection,
): Promise<ActivityDetails[]> {
  if (event.details !== null) return Promise.resolve([event.details]);
  const url = event.detailsUrl;
  const fetchDetails = provider.fetchDetails;
  if (url === null || fetchDetails === undefined) return Promise.resolve([]);
  return fetchPinged(admin, connection, (ready) => fetchDetails(ready, url));
}

async function processEvent(admin: SupabaseClient, provider: WatchProvider, event: WebhookEvent): Promise<void> {
  const connection = await findByExternal(admin, provider.id, event.externalUserId);
  if (connection === null) return;
  if (event.deregistered) {
    await deleteConnection(admin, connection);
    return;
  }
  const activities = await resolveActivities(admin, provider, event, connection);
  let stored = false;
  for (const activity of activities) {
    if (await storeActivity(admin, connection, activity)) stored = true;
  }
  for (const details of await resolveDetails(admin, provider, event, connection)) {
    if (await storeDetails(admin, connection, details)) stored = true;
  }
  if (stored) await touchLastSync(admin, connection);
}

async function handle(request: Request): Promise<Response> {
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' });
  const providerId = webhookUrlParams(request.url).provider;
  if (!isProviderId(providerId)) return json(400, { error: 'invalid_provider' });
  const provider = getProvider(providerId);
  if (!provider.isConfigured()) return notConfigured();
  const admin = adminClient();
  if (!admin) return json(500, { error: 'function_not_configured' });

  const result = await provider.parseWebhook(request, await request.text());
  if (!result.ok) return json(result.status, { error: 'rejected' });
  let failed = 0;
  for (const event of result.events) {
    try {
      await processEvent(admin, provider, event);
    } catch (error) {
      failed += 1;
      console.error('watch-webhook event failed', provider.id, error instanceof Error ? error.message : 'unknown');
    }
  }
  if (failed > 0) return json(500, { error: 'processing_failed', failed });
  return result.reply ?? json(200, { ok: true });
}

Deno.serve(async (request: Request): Promise<Response> => {
  try {
    return await handle(request);
  } catch (error) {
    console.error('watch-webhook unexpected', error instanceof Error ? error.message : 'unknown');
    return json(500, { error: 'unexpected_error' });
  }
});
