import { buildPlan } from './generate.ts';
import type { ActivePlan, ProfileSettings } from './rows.ts';
import type { EligibleLevel, Tier } from './types.ts';

export interface DowngradeCheck {
  active: ActivePlan | null;
  profile: ProfileSettings;
  level: EligibleLevel;
  tier: Tier;
  startDate: string;
}

export function isTierOnlyDowngrade({ active, profile, level, tier, startDate }: DowngradeCheck): boolean {
  if (!active || tier !== 'free' || active.tier !== 'full') return false;
  const fullHash = buildPlan({ ...profile, level, tier: 'full', startDate }).settings_hash;
  return active.settingsHash === fullHash;
}
