import type { StrapStatus } from '@/types/heartRate';
import type { StrapEvent } from './strapMachine.ts';

export function statusEvent(status: StrapStatus, now: number): StrapEvent {
  if (status === 'connecting') return { type: 'connecting' };
  if (status === 'connected') return { type: 'linkUp' };
  if (status === 'reconnecting') return { type: 'linkDown', at: now };
  if (status === 'bluetoothOff' || status === 'unauthorized') return { type: status };
  return { type: 'stop' };
}
