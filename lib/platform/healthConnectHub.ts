import { Linking } from 'react-native';
import {
  getSdkStatus,
  openHealthConnectSettings,
  SdkAvailabilityStatus,
} from 'react-native-health-connect';
import {
  ensureInitialized,
  hasReadSessionAccess,
  requestHealthConnectPermissions,
} from '@/lib/platform/healthConnectClient';
import { HEALTH_CONNECT_STORE_URLS } from '@/lib/platform/healthConnectStoreLinks';
import type { HubAvailability } from '@/types/healthHub';


export async function getAvailability(): Promise<HubAvailability> {
  try {
    const status = await getSdkStatus();
    if (status === SdkAvailabilityStatus.SDK_UNAVAILABLE) return 'unsupported';
    if (status === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) {
      return 'needsUpdate';
    }
    await ensureInitialized();
    return 'available';
  } catch {
    return 'unsupported';
  }
}

export { requestHealthConnectPermissions as requestAccess, hasReadSessionAccess as checkAccess };
export { readHealthConnectWorkouts as readRecentWorkouts } from '@/lib/platform/healthConnectRead';
export { writeWorkoutToHealthConnect as writeWorkout } from '@/lib/platform/healthConnectWrite';

export async function openHubSettings(): Promise<void> {
  const status = await getSdkStatus().catch((): number => SdkAvailabilityStatus.SDK_UNAVAILABLE);
  if (status !== SdkAvailabilityStatus.SDK_AVAILABLE) {
    await openStoreSafely();
    return;
  }
  try {
    openHealthConnectSettings();
  } catch {
    await openStoreSafely();
  }
}

async function openStoreSafely(): Promise<void> {
  await openStoreForUpdate().catch((): undefined => undefined);
}

export async function openStoreForUpdate(): Promise<void> {
  for (const url of HEALTH_CONNECT_STORE_URLS) {
    try {
      await Linking.openURL(url);
      return;
    } catch {
      continue;
    }
  }
}
