import type { WatchProviderId } from './types.ts';

const requiredSecrets: Record<WatchProviderId, string[]> = {
  garmin: ['GARMIN_CLIENT_ID', 'GARMIN_CLIENT_SECRET', 'GARMIN_WEBHOOK_TOKEN'],
  polar: ['POLAR_CLIENT_ID', 'POLAR_CLIENT_SECRET', 'POLAR_WEBHOOK_SECRET'],
  coros: ['COROS_CLIENT_ID', 'COROS_CLIENT_SECRET', 'COROS_API_BASE'],
};

export function secret(name: string): string {
  return Deno.env.get(name) ?? '';
}

export function callbackUrl(provider: WatchProviderId): string {
  const base = secret('WATCH_CALLBACK_URL');
  return `${base}${base.includes('?') ? '&' : '?'}provider=${provider}`;
}

export function providerConfigured(provider: WatchProviderId): boolean {
  return secret('WATCH_CALLBACK_URL') !== '' && secret('WATCH_TOKEN_KEY') !== '' && requiredSecrets[provider].every((name) => secret(name) !== '');
}

export const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

export function notConfigured(): Response {
  return json(503, { error: 'integration_not_configured', message: 'integração não configurada' });
}
