import { cachedStrap, fetchSavedStrap, removeStrap, saveStrap } from '@/lib/strapDevice';
import type { SavedStrap } from '@/types/heartRate';
import { strapStore } from './strapStore';
import { hashDeviceId, traceStrap } from './strapTrace.ts';

const SAVE_ERROR = 'Não foi possível salvar a cinta. Tente novamente.';
const REMOVE_ERROR = 'Não foi possível remover a cinta. Tente novamente.';

let loading: Promise<void> | null = null;

strapStore.setDeviceIdListener((strap) => {
  void saveStrap(strap).catch(() => undefined);
});

export function loadStrap(): Promise<void> {
  loading ??= (async (): Promise<void> => {
    const cached = await cachedStrap();
    if (cached !== null || !strapStore.getSnapshot().loaded) strapStore.setStrap(cached);
    try {
      strapStore.setStrap(await fetchSavedStrap());
    } catch {
      return;
    } finally {
      loading = null;
    }
  })();
  return loading;
}

export async function saveSelectedStrap(strap: SavedStrap): Promise<boolean> {
  strapStore.setError(null);
  try {
    await saveStrap(strap);
    strapStore.promotePreview(strap);
    return true;
  } catch {
    strapStore.setError(SAVE_ERROR);
    return false;
  }
}

export async function forgetStrap(): Promise<boolean> {
  strapStore.setError(null);
  const current = strapStore.getSnapshot().strap;
  try {
    await removeStrap();
    if (current !== null) traceStrap('strap.forgotten', { name: current.name, id_hash: hashDeviceId(current.id) });
    strapStore.setStrap(null);
    return true;
  } catch {
    strapStore.setError(REMOVE_ERROR);
    return false;
  }
}
