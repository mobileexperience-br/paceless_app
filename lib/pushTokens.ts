import AsyncStorage from '@react-native-async-storage/async-storage';
import { getExpoPushToken, pushPlatform } from '@/lib/platform/pushToken';
import { supabase } from '@/lib/supabase';
import { withTimeout } from '@/lib/timeout';

const PENDING_REMOVAL_KEY = 'paceless:pendingPushTokenRemoval';
const PUSH_TOKEN_TIMEOUT_MS = 3000;
const DELETE_TIMEOUT_MS = 3000;

interface PendingRemoval {
  token: string;
  userId: string;
}

let registeredToken: string | null = null;

function parsePendingRemoval(raw: string | null): PendingRemoval | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (
      typeof value === 'object' &&
      value !== null &&
      'token' in value &&
      'userId' in value &&
      typeof value.token === 'string' &&
      typeof value.userId === 'string'
    ) {
      return { token: value.token, userId: value.userId };
    }
    return null;
  } catch {
    return null;
  }
}

async function readPendingRemoval(): Promise<PendingRemoval | null> {
  try {
    return parsePendingRemoval(await AsyncStorage.getItem(PENDING_REMOVAL_KEY));
  } catch {
    return null;
  }
}

async function writePendingRemoval(pending: PendingRemoval): Promise<void> {
  try {
    await AsyncStorage.setItem(PENDING_REMOVAL_KEY, JSON.stringify(pending));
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

async function currentUserId(): Promise<string | null> {
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user.id ?? null;
  } catch {
    return null;
  }
}

async function deleteStoredToken(token: string): Promise<boolean> {
  if (!supabase) return false;
  try {
    const result = await withTimeout(
      supabase.from('push_tokens').delete().eq('expo_token', token).select('id'),
      DELETE_TIMEOUT_MS,
    );
    return result.error === null && result.data.length > 0;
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
  if (pending.userId !== (await currentUserId())) return;
  if (await deleteStoredToken(pending.token)) await clearPendingRemoval();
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
  const userId = await currentUserId();
  if (userId === null) return;
  await writePendingRemoval({ token, userId });
  if (await deleteStoredToken(token)) await clearPendingRemoval();
}
