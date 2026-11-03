import AsyncStorage from '@react-native-async-storage/async-storage';
import { parseProfileRow } from '@/lib/profileRow';
import type { ProfileRow } from '@/types/database';

const KEY_PREFIX = 'paceless:profile-cache:';

function keyFor(userId: string): string {
  return `${KEY_PREFIX}${userId}`;
}

export async function storeProfileCache(userId: string, row: ProfileRow): Promise<void> {
  try {
    await AsyncStorage.setItem(keyFor(userId), JSON.stringify(row));
  } catch {
    return;
  }
}

export async function readProfileCache(userId: string): Promise<ProfileRow | null> {
  try {
    const stored = await AsyncStorage.getItem(keyFor(userId));
    if (stored === null) return null;
    const parsed: unknown = JSON.parse(stored);
    return parseProfileRow(parsed);
  } catch {
    return null;
  }
}
