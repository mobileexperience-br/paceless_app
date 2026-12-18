import type { ActivitySample } from './samples.ts';

export function sample(tOffsetS: number, fields: Partial<ActivitySample> = {}): ActivitySample {
  return {
    tOffsetS,
    hrBpm: null,
    speedMps: null,
    elevationM: null,
    distanceM: null,
    cadenceSpm: null,
    powerW: null,
    temperatureC: null,
    ...fields,
  };
}

export function steady(seconds: number, speed: number, extra: (t: number) => Partial<ActivitySample> = () => ({})): ActivitySample[] {
  return Array.from({ length: seconds + 1 }, (_, t) => sample(t, { speedMps: speed, distanceM: t * speed, ...extra(t) }));
}
