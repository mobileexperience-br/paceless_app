import type { StrapMachine } from './strapMachine.ts';

export type StrapView =
  | 'none'
  | 'paired'
  | 'connecting'
  | 'connected'
  | 'stale'
  | 'reconnecting'
  | 'bluetoothOff'
  | 'unauthorized';

export interface StrapViewModel {
  view: StrapView;
  bpm: number | null;
  dimmed: boolean;
}

export const LINK_GRACE_MS = 10000;
export const BPM_VISIBLE_MS = 15000;

function visibleBpm(machine: StrapMachine, bpm: number | null, now: number): number | null {
  if (bpm === null || machine.lastReadingAt === null) return null;
  return now - machine.lastReadingAt < BPM_VISIBLE_MS ? bpm : null;
}

export function viewOf(
  hasStrap: boolean,
  machine: StrapMachine,
  bpm: number | null,
  now: number,
): StrapViewModel {
  const shown = visibleBpm(machine, bpm, now);
  switch (machine.state) {
    case 'idle':
    case 'lost':
      return { view: hasStrap ? 'paired' : 'none', bpm: null, dimmed: false };
    case 'bluetoothOff':
    case 'unauthorized':
      return { view: machine.state, bpm: null, dimmed: false };
    case 'searching':
    case 'connecting':
      return { view: 'connecting', bpm: null, dimmed: false };
    case 'connected':
      return { view: 'connected', bpm: shown, dimmed: false };
    case 'stale':
      return { view: 'stale', bpm: shown, dimmed: true };
    case 'reconnecting': {
      const inGrace = machine.linkDownAt !== null && now - machine.linkDownAt < LINK_GRACE_MS;
      return inGrace ? { view: 'connected', bpm: shown, dimmed: true } : { view: 'reconnecting', bpm: null, dimmed: false };
    }
  }
}

export function canReconnectManually(view: StrapView): boolean {
  return view === 'paired';
}
