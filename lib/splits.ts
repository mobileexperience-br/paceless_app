import type { DistanceUnit } from '@/types/preferences';

export { advanceSplits, withPartialSplit, type Split } from '../supabase/functions/_shared/splits.ts';

const METERS_PER_KM = 1000;
const METERS_PER_MILE = 1609.344;

export function splitMetersFor(unit: DistanceUnit): number {
  return unit === 'mi' ? METERS_PER_MILE : METERS_PER_KM;
}
