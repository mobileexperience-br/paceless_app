export type LinkState =
  | 'idle'
  | 'bluetoothOff'
  | 'unauthorized'
  | 'searching'
  | 'connecting'
  | 'connected'
  | 'stale'
  | 'reconnecting'
  | 'lost';

export interface StrapMachine {
  state: LinkState;
  lastReadingAt: number | null;
  linkDownAt: number | null;
  everConnected: boolean;
}

export type StrapEvent =
  | { type: 'start' }
  | { type: 'connecting' }
  | { type: 'linkUp' }
  | { type: 'reading'; at: number }
  | { type: 'contactLost' }
  | { type: 'linkDown'; at: number }
  | { type: 'bluetoothOff' }
  | { type: 'unauthorized' }
  | { type: 'tick'; now: number; inWorkout: boolean }
  | { type: 'stop' };

export const STALE_AFTER_MS = 5000;
export const GIVE_UP_AFTER_MS = 60000;

export const initialMachine: StrapMachine = {
  state: 'idle',
  lastReadingAt: null,
  linkDownAt: null,
  everConnected: false,
};

function moveTo(machine: StrapMachine, state: LinkState): StrapMachine {
  return machine.state === state ? machine : { ...machine, state };
}

function onTick(machine: StrapMachine, now: number, inWorkout: boolean): StrapMachine {
  const { state, lastReadingAt, linkDownAt } = machine;
  if (state === 'connected' && lastReadingAt !== null && now - lastReadingAt >= STALE_AFTER_MS) {
    return moveTo(machine, 'stale');
  }
  if (state === 'reconnecting' && !inWorkout && linkDownAt !== null && now - linkDownAt >= GIVE_UP_AFTER_MS) {
    return moveTo(machine, 'lost');
  }
  return machine;
}

function onLinkDown(machine: StrapMachine, at: number): StrapMachine {
  if (machine.state === 'reconnecting') return machine;
  if (!machine.everConnected) return moveTo(machine, 'connecting');
  return { ...machine, state: 'reconnecting', linkDownAt: at };
}

export function reduceStrap(machine: StrapMachine, event: StrapEvent): StrapMachine {
  switch (event.type) {
    case 'start':
      return { ...initialMachine, state: 'searching', everConnected: machine.everConnected, lastReadingAt: machine.lastReadingAt };
    case 'connecting':
      return machine.state === 'reconnecting' ? machine : moveTo(machine, 'connecting');
    case 'linkUp':
      return machine.state === 'searching' || machine.state === 'lost' ? moveTo(machine, 'connecting') : machine;
    case 'reading':
      return { ...machine, state: 'connected', lastReadingAt: event.at, linkDownAt: null, everConnected: true };
    case 'contactLost':
      return machine.state === 'connected' ? moveTo(machine, 'stale') : machine;
    case 'linkDown':
      return onLinkDown(machine, event.at);
    case 'bluetoothOff':
      return moveTo(machine, 'bluetoothOff');
    case 'unauthorized':
      return moveTo(machine, 'unauthorized');
    case 'tick':
      return onTick(machine, event.now, event.inWorkout);
    case 'stop':
      return { ...initialMachine, lastReadingAt: machine.lastReadingAt };
  }
}
