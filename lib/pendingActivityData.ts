import { clearActiveSession } from '@/lib/activeSession';
import { currentUserId, flushPendingActivities } from '@/lib/activityQueue';
import { readQueue, writeQueue } from '@/lib/activityQueueStorage';
import { DROPPED_NOTICE_KEY, forgetRejections } from '@/lib/activityRejections';
import { clearPendingSamplesFor } from '@/lib/activitySamples';
import { clearPendingEffortsFor, flushPendingEfforts } from '@/lib/perceivedEffort';
import { resetActiveProfileUser } from '@/lib/profileGuard';
import { clearProfileCache } from '@/lib/profileCache';
import { PREFERENCES_STORAGE_KEY } from '@/lib/preferencesStorage';
import { clearHeartRateLocalData } from '@/lib/strapDevice';
import { strapStore } from '@/lib/strap/strapStore';
import { TRACK_BUFFER_KEY } from '@/lib/trackBuffer';
import { discardTracking } from '@/lib/trackingSession';
import AsyncStorage from '@react-native-async-storage/async-storage';

export async function clearPendingActivityData(userId: string): Promise<void> {
  const queue = await readQueue();
  if (queue !== null) {
    const ownIds = queue.filter((draft) => draft.user_id === userId).map((draft) => draft.id);
    await writeQueue(queue.filter((draft) => draft.user_id !== userId));
    await forgetRejections(ownIds);
  }
  await clearPendingEffortsFor(userId);
  await clearPendingSamplesFor(userId);
}

export async function clearTrackingData(): Promise<void> {
  await discardTracking();
  await clearActiveSession();
  try {
    await AsyncStorage.multiRemove([TRACK_BUFFER_KEY, DROPPED_NOTICE_KEY]);
  } catch {
    return;
  }
}

export async function clearSessionCaches(): Promise<void> {
  resetActiveProfileUser();
  strapStore.reset();
  await clearHeartRateLocalData();
  await clearProfileCache();
  await clearPreferencesCache();
}

export async function clearLocalUserData(userId: string): Promise<void> {
  await clearPendingActivityData(userId);
  await clearSessionCaches();
  await clearTrackingData();
}

export async function unsyncedCountAfterFlush(): Promise<number> {
  const userId = await currentUserId();
  if (userId === null) return 0;
  await flushPendingActivities().catch(() => undefined);
  await flushPendingEfforts(userId).catch(() => undefined);
  const queue = await readQueue();
  return queue?.filter((draft) => draft.user_id === userId).length ?? 0;
}

export function signOutMessage(pending: number): string {
  const base = 'Você precisará entrar novamente para acessar seus dados.';
  if (pending === 0) return base;
  const noun = pending === 1 ? 'treino não enviado' : 'treinos não enviados';
  return `Você tem ${String(pending)} ${noun}. Eles continuam salvos neste aparelho e serão enviados se você entrar nesta conta de novo. ${base}`;
}

async function clearPreferencesCache(): Promise<void> {
  try {
    await AsyncStorage.removeItem(PREFERENCES_STORAGE_KEY);
  } catch {
    return;
  }
}
