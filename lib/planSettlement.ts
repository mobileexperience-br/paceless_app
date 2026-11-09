import type { SaveResult } from '@/hooks/useSaveActivity';

const settlingResults: readonly SaveResult[] = ['saved', 'saved_unlinked', 'queued'];

export function settlesPlanSession(result: SaveResult): boolean {
  return settlingResults.includes(result);
}
