import { authenticatedUserId, adminClient } from '../_shared/watch/clients.ts';
import { corsHeaders, json, notConfigured } from '../_shared/watch/config.ts';
import { randomToken, sha256Base64Url } from '../_shared/watch/http.ts';
import { getProvider, isProviderId } from '../_shared/watch/registry.ts';

async function handle(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' });
  const userId = await authenticatedUserId(request);
  if (userId === null) return json(401, { error: 'unauthorized' });
  const body: unknown = await request.json().catch(() => null);
  const providerId = typeof body === 'object' && body !== null ? (body as Record<string, unknown>)['provider'] : null;
  if (!isProviderId(providerId)) return json(400, { error: 'invalid_provider' });
  const provider = getProvider(providerId);
  if (!provider.isConfigured()) return notConfigured();
  const admin = adminClient();
  if (!admin) return json(500, { error: 'function_not_configured' });

  const state = randomToken(32);
  const verifier = provider.usesPkce ? randomToken(48) : null;
  const challenge = verifier === null ? null : await sha256Base64Url(verifier);
  await admin.from('watch_oauth_states').delete().lt('expires_at', new Date().toISOString());
  const { error } = await admin
    .from('watch_oauth_states')
    .insert({ state, user_id: userId, provider: providerId, code_verifier: verifier });
  if (error) return json(500, { error: 'state_failed' });
  return json(200, { url: provider.authorizeUrl(state, challenge) });
}

Deno.serve(async (request: Request): Promise<Response> => {
  try {
    return await handle(request);
  } catch {
    return json(500, { error: 'unexpected_error' });
  }
});
