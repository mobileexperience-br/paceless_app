import type { ActivitySource, CloudSource, HealthProvider } from '@/types/healthHub';

export const providerLabels: Record<HealthProvider, string> = {
  healthkit: 'Apple Saúde',
  health_connect: 'Health Connect',
};

export const cloudLabels: Record<CloudSource, string> = {
  garmin: 'Garmin',
  polar: 'Polar',
  coros: 'COROS',
};

export const brandByPackage: Record<string, string> = {
  'com.garmin.android.apps.connectmobile': 'Garmin',
  'com.sec.android.app.shealth': 'Samsung Health',
  'fi.polar.polarflow': 'Polar',
  'com.coros.coros': 'COROS',
};

export function sourceLabel(source: ActivitySource, sourceName: string | null): string | null {
  if (source === 'paceless') return null;
  if (source === 'garmin' || source === 'polar' || source === 'coros') return sourceName ?? cloudLabels[source];
  return sourceName ?? providerLabels[source];
}
