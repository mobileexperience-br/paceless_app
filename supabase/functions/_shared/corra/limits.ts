export type CorraTier = 'free' | 'premium';

export type LimitKey =
  | 'invites_per_week'
  | 'future_events_created'
  | 'events_created_per_week'
  | 'future_events_joined'
  | 'messages_per_10_min'
  | 'people_searches_per_hour'
  | 'travel_mode'
  | 'advanced_filters';

export const defaultLimits: Record<LimitKey, Record<CorraTier, number | null>> = {
  invites_per_week: { free: 1, premium: null },
  future_events_created: { free: 2, premium: 2 },
  events_created_per_week: { free: 3, premium: 3 },
  future_events_joined: { free: 5, premium: 5 },
  messages_per_10_min: { free: 20, premium: 20 },
  people_searches_per_hour: { free: 30, premium: 30 },
  travel_mode: { free: 0, premium: 1 },
  advanced_filters: { free: 0, premium: 1 },
};

const saoPauloOffsetHours = 3;
const dayMs = 86_400_000;

export function weekStartInSaoPaulo(now: Date): Date {
  const local = new Date(now.getTime() - saoPauloOffsetHours * 3_600_000);
  const isoDay = local.getUTCDay() === 0 ? 7 : local.getUTCDay();
  const mondayLocal = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - (isoDay - 1) * dayMs;
  return new Date(mondayLocal + saoPauloOffsetHours * 3_600_000);
}

export function limitFor(key: LimitKey, tier: CorraTier, overrides?: Map<string, number | null>): number | null {
  const override = overrides?.get(`${key}:${tier}`);
  return override === undefined ? defaultLimits[key][tier] : override;
}

export function isWithinLimit(used: number, limit: number | null): boolean {
  return limit === null || used < limit;
}

export function isFeatureAllowed(key: LimitKey, tier: CorraTier, overrides?: Map<string, number | null>): boolean {
  const value = limitFor(key, tier, overrides);
  return value === null || value > 0;
}
