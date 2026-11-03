import { clearActiveSession } from '@/lib/activeSession';
import { writeQueue } from '@/lib/activityQueueStorage';
import { clearRejections, DROPPED_NOTICE_KEY } from '@/lib/activityRejections';
import { clearPendingSamples } from '@/lib/activitySamples';
import { clearPendingEfforts } from '@/lib/perceivedEffort';
import { clearProfileCache } from '@/lib/profileCache';
import { PREFERENCES_STORAGE_KEY } from '@/lib/preferencesStorage';
import { clearHeartRateLocalData } from '@/lib/strapDevice';
import { TRACK_BUFFER_KEY } from '@/lib/trackBuffer';
import { discardTracking } from '@/lib/trackingSession';
import AsyncStorage from '@react-native-async-storage/async-storage';

export async function clearPendingActivityData(): Promise<void> {
  await writeQueue([]);
  await clearPendingEfforts();
  await clearPendingSamples();
  await clearRejections();
}

async function clearTrackingData(): Promise<void> {
  await discardTracking();
  await clearActiveSession();
  try {
    await AsyncStorage.multiRemove([TRACK_BUFFER_KEY, DROPPED_NOTICE_KEY]);
  } catch {
    return;
  }
}

export async function clearLocalUserData(): Promise<void> {
  await clearPendingActivityData();
  await clearHeartRateLocalData();
  await clearProfileCache();
  await clearPreferencesCache();
  await clearTrackingData();
}

async function clearPreferencesCache(): Promise<void> {
  try {
    await AsyncStorage.removeItem(PREFERENCES_STORAGE_KEY);
  } catch {
    return;
  }
}
