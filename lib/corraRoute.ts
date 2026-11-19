const corraRoutePattern = /^\/corra(\/[A-Za-z0-9_-]+)*$/;

export function corraRouteOf(value: unknown, enabled: boolean): string | null {
  if (!enabled || typeof value !== 'string') return null;
  return corraRoutePattern.test(value) ? value : null;
}
