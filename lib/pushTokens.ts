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

function parsePendingRemoval(value: unknown): PendingRemoval | null {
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
}

function parsePendingRemovals(raw: string | null): PendingRemoval[] {
  if (raw === null) return [];
  try {
    const value: unknown = JSON.parse(raw);
    const items: unknown[] = Array.isArray(value) ? value : [value];
    return items.flatMap((item: unknown): PendingRemoval[] => {
      const removal = parsePendingRemoval(item);
      return removal === null ? [] : [removal];
    });
  } catch {
    return [];
  }
}

function sameRemoval(a: PendingRemoval, b: PendingRemoval): boolean {
  return a.token === b.token && a.userId === b.userId;
}

async function readPendingRemovals(): Promise<PendingRemoval[]> {
  try {
    return parsePendingRemovals(await AsyncStorage.getItem(PENDING_REMOVAL_KEY));
  } catch {
    return [];
  }
}

async function writePendingRemovals(pending: PendingRemoval[]): Promise<void> {
  try {
    if (pending.length === 0) {
      await AsyncStorage.removeItem(PENDING_REMOVAL_KEY);
      return;
    }
    await AsyncStorage.setItem(PENDING_REMOVAL_KEY, JSON.stringify(pending));
  } catch {
    return;
  }
}

async function addPendingRemoval(removal: PendingRemoval): Promise<void> {
  const current = await readPendingRemovals();
  await writePendingRemovals([...current.filter((item) => !sameRemoval(item, removal)), removal]);
}

async function settlePendingRemovals(settled: PendingRemoval[]): Promise<void> {
  const current = await readPendingRemovals();
  await writePendingRemovals(current.filter((item) => !settled.some((done) => sameRemoval(done, item))));
}

async function currentUserId(): Promise<string | null> {
  if (!supabase) return null;
  try {
    const { data } = await withTimeout(supabase.auth.getSession());
    return data.session?.user.id ?? null;
  } catch {
    return null;
  }
}

async function deleteStoredToken(token: string): Promise<boolean> {
  if (!supabase) return false;
  try {
    const result = await withTimeout(supabase.from('push_tokens').delete().eq('expo_token', token), DELETE_TIMEOUT_MS);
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
  const pending = await readPendingRemovals();
  if (pending.length === 0) return;
  const userId = await currentUserId();
  const settled: PendingRemoval[] = [];
  for (const removal of pending) {
    if (removal.userId === userId && (await deleteStoredToken(removal.token))) settled.push(removal);
  }
  await settlePendingRemovals(settled);
}

export async function registerPushToken(userId: string): Promise<void> {
  if (!supabase || !userId) return;
  try {
    await flushPendingPushTokenRemoval();
    const token = await withTimeout(getExpoPushToken(), PUSH_TOKEN_TIMEOUT_MS);
    const platform = pushPlatform();
    if (token === null || platform === null) return;
    const result = await withTimeout(
      supabase.rpc('register_push_token', {
        p_token: token,
        p_platform: platform,
        p_device_id: null,
      }),
    );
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
  const removal = { token, userId };
  await addPendingRemoval(removal);
  if (await deleteStoredToken(token)) await settlePendingRemovals([removal]);
}
