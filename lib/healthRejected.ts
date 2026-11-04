import AsyncStorage from '@react-native-async-storage/async-storage';

const REJECTED_KEY = 'paceless:healthRejectedExternalIds';

let cache: Set<string> | null = null;

function keyOf(source: string, externalId: string): string {
  return `${source}:${externalId}`;
}

function parseKeys(raw: string | null): string[] {
  if (raw === null) return [];
  const parsed: unknown = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
}

export async function loadRejectedKeys(): Promise<Set<string>> {
  if (cache !== null) return cache;
  try {
    cache = new Set(parseKeys(await AsyncStorage.getItem(REJECTED_KEY)));
  } catch {
    cache = new Set();
  }
  return cache;
}

export function isRejected(keys: Set<string>, source: string, externalId: string): boolean {
  return keys.has(keyOf(source, externalId));
}

export async function rememberRejected(source: string, externalId: string): Promise<void> {
  const keys = await loadRejectedKeys();
  keys.add(keyOf(source, externalId));
  try {
    await AsyncStorage.setItem(REJECTED_KEY, JSON.stringify([...keys]));
  } catch {
    return;
  }
}
