import { corosProvider } from './coros.ts';
import { garminProvider } from './garmin.ts';
import { polarProvider } from './polar.ts';
import type { WatchProvider, WatchProviderId } from './types.ts';

const providers: Record<WatchProviderId, WatchProvider> = {
  garmin: garminProvider,
  polar: polarProvider,
  coros: corosProvider,
};

export function isProviderId(value: unknown): value is WatchProviderId {
  return value === 'garmin' || value === 'polar' || value === 'coros';
}

export function getProvider(id: WatchProviderId): WatchProvider {
  return providers[id];
}
