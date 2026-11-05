import AsyncStorage from '@react-native-async-storage/async-storage';
import { parseProfileRow, withoutSensitiveFields } from '@/lib/profileRow';
import type { ProfileRow } from '@/types/database';

const KEY_PREFIX = 'paceless:profile-cache:';

function keyFor(userId: string): string {
  return `${KEY_PREFIX}${userId}`;
}

export async function storeProfileCache(userId: string, row: ProfileRow): Promise<void> {
  try {
    await AsyncStorage.setItem(keyFor(userId), JSON.stringify(withoutSensitiveFields(row)));
  } catch {
    return;
  }
}

export async function readProfileCache(userId: string): Promise<ProfileRow | null> {
  try {
    const stored = await AsyncStorage.getItem(keyFor(userId));
    if (stored === null) return null;
    const parsed: unknown = JSON.parse(stored);
    const row = parseProfileRow(parsed);
    return row === null ? null : withoutSensitiveFields(row);
  } catch {
    return null;
  }
}

export async function clearProfileCache(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const cacheKeys = keys.filter((key) => key.startsWith(KEY_PREFIX));
    if (cacheKeys.length > 0) await AsyncStorage.multiRemove(cacheKeys);
  } catch {
    return;
  }
}
