import AsyncStorage from '@react-native-async-storage/async-storage';
import { getExpoPushToken, pushPlatform } from '@/lib/platform/pushToken';
import { supabase } from '@/lib/supabase';
import { withTimeout } from '@/lib/timeout';

const PENDING_REMOVAL_KEY = 'paceless:pendingPushTokenRemoval';
const PUSH_TOKEN_TIMEOUT_MS = 3000;
const DELETE_TIMEOUT_MS = 3000;

let registeredToken: string | null = null;

async function readPendingRemoval(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(PENDING_REMOVAL_KEY);
  } catch {
    return null;
  }
}

async function writePendingRemoval(token: string): Promise<void> {
  try {
    await AsyncStorage.setItem(PENDING_REMOVAL_KEY, token);
  } catch {
    return;
  }
}

async function clearPendingRemoval(): Promise<void> {
  try {
    await AsyncStorage.removeItem(PENDING_REMOVAL_KEY);
  } catch {
    return;
  }
}

async function deleteStoredToken(token: string): Promise<boolean> {
  if (!supabase) return false;
  try {
    const result = await withTimeout(
      supabase.from('push_tokens').delete().eq('expo_token', token),
      DELETE_TIMEOUT_MS,
    );
    return result.error === null;
  } catch {
    return false;
  }
}

async function currentPushToken(): Promise<string | null> {
  try {
    return await withTimeout(getExpoPushToken(), PUSH_TOKEN_TIMEOUT_MS);
  } catch {
    return null;
  }
}

export async function flushPendingPushTokenRemoval(): Promise<void> {
  const pending = await readPendingRemoval();
  if (pending === null) return;
  if (await deleteStoredToken(pending)) await clearPendingRemoval();
}

export async function registerPushToken(userId: string): Promise<void> {
  if (!supabase || !userId) return;
  try {
    await flushPendingPushTokenRemoval();
    const token = await getExpoPushToken();
    const platform = pushPlatform();
    if (token === null || platform === null) return;
    const result = await supabase.rpc('register_push_token', {
      p_token: token,
      p_platform: platform,
      p_device_id: null,
    });
    if (result.error) return;
    registeredToken = token;
  } catch {
    return;
  }
}

export async function unregisterPushToken(): Promise<void> {
  const token = registeredToken ?? (await currentPushToken());
  registeredToken = null;
  if (token === null) return;
  await writePendingRemoval(token);
  if (await deleteStoredToken(token)) await clearPendingRemoval();
}
