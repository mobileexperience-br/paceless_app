import type { SavedStrap } from '@/types/heartRate';
import { initialMachine, type StrapMachine } from './strapMachine.ts';
import type { StrapViewModel } from './strapView.ts';

export type StrapHolder = 'devices' | 'workout' | 'preview';

export interface StrapSnapshot {
  strap: SavedStrap | null;
  loaded: boolean;
  machine: StrapMachine;
  bpm: number | null;
  readingDeviceId: string | null;
  view: StrapViewModel;
  error: string | null;
}

export const initialSnapshot: StrapSnapshot = {
  strap: null,
  loaded: false,
  machine: initialMachine,
  bpm: null,
  readingDeviceId: null,
  view: { view: 'none', bpm: null, dimmed: false },
  error: null,
};

export function sameView(a: StrapViewModel, b: StrapViewModel): boolean {
  return a.view === b.view && a.bpm === b.bpm && a.dimmed === b.dimmed;
}
