import AsyncStorage from '@react-native-async-storage/async-storage';

const REJECTED_PREFIX = 'paceless:healthRejectedExternalIds:';
const MAX_REJECTED = 500;

let cache: { userId: string; keys: Set<string> } | null = null;

function storageKeyOf(userId: string): string {
  return `${REJECTED_PREFIX}${userId}`;
}

function keyOf(source: string, externalId: string): string {
  return `${source}:${externalId}`;
}

function parseKeys(raw: string | null): string[] {
  if (raw === null) return [];
  const parsed: unknown = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
}

export async function loadRejectedKeys(userId: string): Promise<Set<string>> {
  if (cache?.userId === userId) return cache.keys;
  let keys: Set<string>;
  try {
    keys = new Set(parseKeys(await AsyncStorage.getItem(storageKeyOf(userId))));
  } catch {
    keys = new Set();
  }
  cache = { userId, keys };
  return keys;
}

export function isRejected(keys: Set<string>, source: string, externalId: string): boolean {
  return keys.has(keyOf(source, externalId));
}

function keepNewest(keys: Set<string>): void {
  const excess = keys.size - MAX_REJECTED;
  if (excess <= 0) return;
  [...keys].slice(0, excess).forEach((key) => {
    keys.delete(key);
  });
}

export async function rememberRejected(userId: string, source: string, externalId: string): Promise<void> {
  const keys = await loadRejectedKeys(userId);
  keys.add(keyOf(source, externalId));
  keepNewest(keys);
  try {
    await AsyncStorage.setItem(storageKeyOf(userId), JSON.stringify([...keys]));
  } catch {
    return;
  }
}

export async function forgetRejectedKeys(): Promise<void> {
  cache = null;
  try {
    const stored = await AsyncStorage.getAllKeys();
    const own = stored.filter((key) => key.startsWith(REJECTED_PREFIX));
    if (own.length > 0) await AsyncStorage.multiRemove(own);
  } catch {
    return;
  }
}
