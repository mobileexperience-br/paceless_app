export type RevenueCatCleanup = 'deleted' | 'missing_key' | 'failed';

type Fetcher = (input: string, init: RequestInit) => Promise<Response>;

const REVENUECAT_TIMEOUT_MS = 10000;

export async function deleteRevenueCatSubscriber(
  userId: string,
  secretKey: string | undefined,
  fetcher: Fetcher = fetch,
): Promise<RevenueCatCleanup> {
  if (!secretKey) return 'missing_key';
  try {
    const response = await fetcher(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${secretKey}` },
      signal: AbortSignal.timeout(REVENUECAT_TIMEOUT_MS),
    });
    return response.ok || response.status === 404 ? 'deleted' : 'failed';
  } catch {
    return 'failed';
  }
}
