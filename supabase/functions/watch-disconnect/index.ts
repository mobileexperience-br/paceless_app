import { adminClient, authenticatedUserId } from '../_shared/watch/clients.ts';
import { corsHeaders, json } from '../_shared/watch/config.ts';
import { disconnectProvider } from '../_shared/watch/disconnect.ts';
import { isProviderId } from '../_shared/watch/registry.ts';

async function handle(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' });
  const userId = await authenticatedUserId(request);
  if (userId === null) return json(401, { error: 'unauthorized' });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!isProviderId(body?.['provider'])) return json(400, { error: 'invalid_provider' });
  const admin = adminClient();
  if (!admin) return json(500, { error: 'function_not_configured' });
  const done = await disconnectProvider(admin, userId, body['provider'], body['deleteImported'] === true);
  return done ? json(200, { success: true }) : json(500, { error: 'disconnect_failed' });
}

Deno.serve(async (request: Request): Promise<Response> => {
  try {
    return await handle(request);
  } catch {
    return json(500, { error: 'unexpected_error' });
  }
});
