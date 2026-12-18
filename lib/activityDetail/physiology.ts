import { isMovingSegment, mean, trackOf } from './track.ts';
import type { ActivitySample } from './samples.ts';

const MIN_DRIFT_SECONDS = 600;
const MIN_DRIFT_SAMPLES = 60;
const NORMALIZED_WINDOW_S = 30;

export interface PowerStats {
  avg: number;
  max: number;
  normalized: number | null;
}

export function cardiacDrift(samples: readonly ActivitySample[]): number | null {
  const track = trackOf(samples);
  const moving: { t: number; speed: number; hr: number }[] = [];
  for (let index = 1; index < track.length; index += 1) {
    const previous = track[index - 1];
    const current = track[index];
    if (!previous || current?.hr == null || current.speed === null) continue;
    if (isMovingSegment(previous, current)) moving.push({ t: current.t, speed: current.speed, hr: current.hr });
  }
  const first = moving[0];
  const last = moving.at(-1);
  if (!first || !last || moving.length < MIN_DRIFT_SAMPLES || last.t - first.t < MIN_DRIFT_SECONDS) return null;
  const middle = Math.floor(moving.length / 2);
  const ratio = (part: typeof moving): number | null => {
    const speed = mean(part.map((item) => item.speed));
    const hr = mean(part.map((item) => item.hr));
    return speed === null || hr === null || hr <= 0 ? null : speed / hr;
  };
  const firstHalf = ratio(moving.slice(0, middle));
  const secondHalf = ratio(moving.slice(middle));
  if (firstHalf === null || secondHalf === null || firstHalf <= 0) return null;
  return Math.round(((firstHalf - secondHalf) / firstHalf) * 1000) / 10;
}

function normalizedPower(points: readonly { t: number; watts: number }[]): number | null {
  const first = points[0];
  const last = points.at(-1);
  if (!first || !last || last.t - first.t < NORMALIZED_WINDOW_S) return null;
  const rolling: number[] = [];
  let left = 0;
  let sum = 0;
  for (let right = 0; right < points.length; right += 1) {
    const current = points[right];
    if (!current) continue;
    sum += current.watts;
    while ((points[left]?.t ?? current.t) <= current.t - NORMALIZED_WINDOW_S) {
      sum -= points[left]?.watts ?? 0;
      left += 1;
    }
    if (current.t - first.t >= NORMALIZED_WINDOW_S - 1) rolling.push(sum / (right - left + 1));
  }
  const fourth = mean(rolling.map((value) => value ** 4));
  return fourth === null ? null : Math.round(fourth ** 0.25);
}

export function powerStats(samples: readonly ActivitySample[]): PowerStats | null {
  const points = samples.flatMap((sample) => (sample.powerW === null ? [] : [{ t: sample.tOffsetS, watts: sample.powerW }]));
  const avg = mean(points.map((point) => point.watts));
  if (avg === null) return null;
  return {
    avg: Math.round(avg),
    max: Math.max(...points.map((point) => point.watts)),
    normalized: normalizedPower(points),
  };
}

export function averageTemperature(samples: readonly ActivitySample[]): number | null {
  const avg = mean(samples.flatMap((sample) => (sample.temperatureC === null ? [] : [sample.temperatureC])));
  return avg === null ? null : Math.round(avg * 10) / 10;
}
