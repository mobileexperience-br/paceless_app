import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import { adminClient } from '../_shared/watch/clients.ts';
import { deleteConnection, findByExternal, markReconnect, touchLastSync, usableConnection } from '../_shared/watch/connections.ts';
import { json, notConfigured } from '../_shared/watch/config.ts';
import { storeActivity } from '../_shared/watch/ingest.ts';
import { getProvider, isProviderId } from '../_shared/watch/registry.ts';
import { ProviderError, type NormalizedActivity, type WatchProvider, type WebhookEvent } from '../_shared/watch/types.ts';

async function resolveActivity(
  admin: SupabaseClient,
  provider: WatchProvider,
  event: WebhookEvent,
  connection: Awaited<ReturnType<typeof findByExternal>>,
): Promise<NormalizedActivity | null> {
  if (event.activity !== null || event.activityUrl === null || connection === null) return event.activity;
  try {
    const ready = await usableConnection(admin, connection);
    return await provider.fetchActivity(ready, event.activityUrl);
  } catch (error) {
    if (error instanceof ProviderError && error.code === 'reconnect_required') await markReconnect(admin, connection);
    return null;
  }
}

async function processEvent(admin: SupabaseClient, provider: WatchProvider, event: WebhookEvent): Promise<void> {
  const connection = await findByExternal(admin, provider.id, event.externalUserId);
  if (connection === null) return;
  if (event.deregistered) {
    await deleteConnection(admin, connection);
    return;
  }
  const activity = await resolveActivity(admin, provider, event, connection);
  if (activity === null) return;
  const stored = await storeActivity(admin, connection, activity);
  if (stored) await touchLastSync(admin, connection);
}

async function handle(request: Request): Promise<Response> {
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' });
  const providerId = new URL(request.url).searchParams.get('provider');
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
