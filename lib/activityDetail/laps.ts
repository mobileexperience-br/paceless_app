import { mean, metersAtTime, trackOf } from './track.ts';
import type { ActivityLap } from './parse.ts';
import type { ActivitySample } from './samples.ts';

export interface LapSummary {
  index: number;
  startOffsetS: number;
  durationS: number;
  meters: number;
  paceSecondsPerKm: number | null;
  avgHeartRate: number | null;
}

export function lapSummaries(laps: readonly ActivityLap[], samples: readonly ActivitySample[]): LapSummary[] | null {
  const track = trackOf(samples);
  const end = track.at(-1)?.t;
  if (laps.length < 2 || end === undefined) return null;
  const summaries: LapSummary[] = [];
  laps.forEach((lap, position) => {
    const stop = laps[position + 1]?.startOffsetS ?? end;
    const durationS = stop - lap.startOffsetS;
    if (durationS <= 0) return;
    const meters = (metersAtTime(track, stop) ?? 0) - (metersAtTime(track, lap.startOffsetS) ?? 0);
    const hr = mean(track.flatMap((point) => (point.hr !== null && point.t >= lap.startOffsetS && point.t < stop ? [point.hr] : [])));
    summaries.push({
      index: summaries.length + 1,
      startOffsetS: lap.startOffsetS,
      durationS,
      meters: Math.round(meters),
      paceSecondsPerKm: meters > 0 ? Math.round(durationS / (meters / 1000)) : null,
      avgHeartRate: hr === null ? null : Math.round(hr),
    });
  });
  return summaries.length >= 2 ? summaries : null;
}
