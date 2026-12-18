import { isMovingSegment, trackOf, type TrackPoint } from './track.ts';
import type { ActivitySample } from './samples.ts';

const MIN_STOP_S = 5;

export interface Stop {
  startOffsetS: number;
  durationS: number;
}

export interface Movement {
  totalSeconds: number;
  movingSeconds: number;
  stoppedSeconds: number;
  stops: Stop[];
}

function stopsOf(track: readonly TrackPoint[]): Stop[] {
  const stops: Stop[] = [];
  let start: number | null = null;
  let end = 0;
  const close = (): void => {
    if (start !== null && end - start > MIN_STOP_S) stops.push({ startOffsetS: start, durationS: end - start });
    start = null;
  };
  for (let index = 1; index < track.length; index += 1) {
    const previous = track[index - 1];
    const current = track[index];
    if (!previous || !current) continue;
    if (isMovingSegment(previous, current)) {
      close();
      continue;
    }
    start ??= previous.t;
    end = current.t;
  }
  close();
  return stops;
}

export function movement(samples: readonly ActivitySample[]): Movement | null {
  const track = trackOf(samples);
  const first = track[0];
  const last = track.at(-1);
  if (track.length < 2 || !first || !last || last.t <= first.t) return null;
  const stops = stopsOf(track);
  const totalSeconds = last.t - first.t;
  const stoppedSeconds = stops.reduce((sum, stop) => sum + stop.durationS, 0);
  return { totalSeconds, movingSeconds: totalSeconds - stoppedSeconds, stoppedSeconds, stops };
}
