const QUOTA_RETRY_MS = 60 * 60 * 1000;

let quotaRetryAt = 0;

export function markActivityQuotaExceeded(): void {
  quotaRetryAt = Date.now() + QUOTA_RETRY_MS;
}

export function activityQuotaBlocked(): boolean {
  return Date.now() < quotaRetryAt;
}
