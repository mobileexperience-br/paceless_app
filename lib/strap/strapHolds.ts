import type { SavedStrap } from '@/types/heartRate';
import type { StrapHolder } from './strapSnapshot.ts';

export const PROMOTE_GRACE_MS = 5000;

export function desiredTarget(
  holders: ReadonlySet<StrapHolder>,
  previewTarget: SavedStrap | null,
  strap: SavedStrap | null,
): SavedStrap | null {
  if (holders.has('preview') && previewTarget !== null) return previewTarget;
  if ((holders.has('workout') || holders.has('devices')) && strap !== null) return strap;
  return null;
}

export function gaveUpAfterAcquire(
  gaveUpId: string | null,
  holder: StrapHolder,
  holders: ReadonlySet<StrapHolder>,
): string | null {
  return holders.has(holder) ? gaveUpId : null;
}

export function blockedByGiveUp(target: SavedStrap | null, gaveUpId: string | null, sessionOpen: boolean): boolean {
  return target !== null && target.id === gaveUpId && !sessionOpen;
}
