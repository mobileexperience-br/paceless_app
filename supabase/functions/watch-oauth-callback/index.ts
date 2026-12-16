import { adminClient } from '../_shared/watch/clients.ts';
import { saveConnection } from '../_shared/watch/connections.ts';
import { json } from '../_shared/watch/config.ts';
import { initialGarminBackfill } from '../_shared/watch/garminBackfill.ts';
import { getProvider, isProviderId } from '../_shared/watch/registry.ts';
import { ProviderError, type WatchProviderId } from '../_shared/watch/types.ts';

interface StateRow {
  state: string;
  user_id: string;
  provider: WatchProviderId;
  code_verifier: string | null;
  expires_at: string;
}

function backToApp(provider: string, status: 'ok' | 'error', reason?: string): Response {
  const params = new URLSearchParams({ provider, status });
  if (reason) params.set('reason', reason);
  const link = `paceless://watches?${params.toString()}`;
  const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Paceless</title><p><a href="${link}">Voltar ao Paceless</a></p>`;
  return new Response(html, { status: 302, headers: { Location: link, 'Content-Type': 'text/html; charset=utf-8' } });
}

const INITIAL_BACKFILL_DAYS = 30;

function runInBackground(task: Promise<void>): void {
  const guarded = task.catch((error: unknown) => console.warn(`initial backfill failed ${String(error)}`));
  const runtime = (globalThis as { EdgeRuntime?: { waitUntil(promise: Promise<unknown>): void } }).EdgeRuntime;
  runtime?.waitUntil(guarded);
}

function reasonFrom(error: unknown): string {
  if (error instanceof ProviderError && error.code === 'polar_consent') return 'polar_consent';
  return 'unknown';
}

async function handle(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const providerId = params.get('provider');
  if (!isProviderId(providerId)) return json(400, { error: 'invalid_provider' });
  const provider = getProvider(providerId);
  if (!provider.isConfigured()) return backToApp(providerId, 'error', 'not_configured');
  if (params.get('error')) return backToApp(providerId, 'error', 'denied');
  const code = params.get('code');
  const state = params.get('state');
  if (!code || !state) return backToApp(providerId, 'error', 'unknown');
  const admin = adminClient();
  if (!admin) return backToApp(providerId, 'error', 'unknown');

  const { data } = await admin
    .from('watch_oauth_states')
    .delete()
    .eq('state', state)
    .eq('provider', providerId)
    .select('state,user_id,provider,code_verifier,expires_at')
    .maybeSingle<StateRow>();
  if (!data || new Date(data.expires_at).getTime() < Date.now()) return backToApp(providerId, 'error', 'expired_state');

  try {
    const tokens = await provider.exchangeCode(code, data.code_verifier);
    const externalUserId = await provider.fetchUserId(tokens);
    const saved = await saveConnection(admin, data.user_id, providerId, externalUserId, tokens);
    if (saved && providerId === 'garmin') {
      runInBackground(initialGarminBackfill(tokens.accessToken, Math.floor(Date.now() / 1000), INITIAL_BACKFILL_DAYS));
    }
    return backToApp(providerId, saved ? 'ok' : 'error', saved ? undefined : 'unknown');
  } catch (error) {
    return backToApp(providerId, 'error', reasonFrom(error));
  }
}

Deno.serve(async (request: Request): Promise<Response> => {
  try {
    return await handle(request);
  } catch {
    return json(500, { error: 'unexpected_error' });
  }
});
