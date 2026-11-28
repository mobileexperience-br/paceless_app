export type WebhookUrlParams = { provider: string | null; token: string | null };

export function webhookUrlParams(rawUrl: string): WebhookUrlParams {
  const url = new URL(rawUrl);
  const segments = url.pathname.split('/').filter(Boolean);
  const start = segments.indexOf('watch-webhook');
  const rest = start === -1 ? [] : segments.slice(start + 1);
  return {
    provider: rest[0] ?? url.searchParams.get('provider'),
    token: rest[1] ?? url.searchParams.get('token'),
  };
}
