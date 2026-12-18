import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isStorableActivity, toActivityRow } from './activityRow.ts';
import type { NormalizedActivity } from './types.ts';

const base: NormalizedActivity = {
  externalId: '123',
  type: 'run',
  startedAt: new Date('2026-11-01T10:00:00Z'),
  durationSeconds: 1800,
  distanceMeters: 5000,
  avgHeartRate: 150,
  maxHeartRate: 175,
  sourceName: 'Forerunner 255',
};

test('maps a normalized activity to a row', () => {
  const row = toActivityRow(base, 'garmin', 'user-1');
  assert.equal(row.source, 'garmin');
  assert.equal(row.external_id, '123');
  assert.equal(row.ended_at, '2026-11-01T10:30:00.000Z');
  assert.equal(row.avg_pace_seconds_per_km, 360);
  assert.equal(row.route, null);
  assert.equal(row.user_plan_workout_id, null);
});

test('drops heart rate outside 20 to 250', () => {
  const row = toActivityRow({ ...base, avgHeartRate: 10, maxHeartRate: 300 }, 'polar', 'user-1');
  assert.equal(row.avg_heart_rate, null);
  assert.equal(row.max_heart_rate, null);
});

test('drops pace outside the storable range', () => {
  const row = toActivityRow({ ...base, distanceMeters: 100, durationSeconds: 3000 }, 'coros', 'user-1');
  assert.equal(row.avg_pace_seconds_per_km, null);
});

test('rejects implausible activities', () => {
  const now = new Date('2026-11-02T00:00:00Z');
  assert.equal(isStorableActivity(base, now), true);
  assert.equal(isStorableActivity({ ...base, durationSeconds: 90000 }, now), false);
  assert.equal(isStorableActivity({ ...base, distanceMeters: 2000000 }, now), false);
  assert.equal(isStorableActivity({ ...base, distanceMeters: 50000 }, now), false);
  assert.equal(isStorableActivity({ ...base, startedAt: new Date('1999-01-01') }, now), false);
  assert.equal(isStorableActivity({ ...base, avgHeartRate: 180, maxHeartRate: 150 }, now), false);
  assert.equal(isStorableActivity({ ...base, externalId: '' }, now), false);
});

test('maps summary metrics and drops out of range values', () => {
  const metrics = {
    caloriesKcal: 412.6,
    steps: 4420,
    avgCadenceSpm: 168.5,
    maxCadenceSpm: 400,
    maxSpeedMps: 4.12,
    elevationGainM: 45.3,
    elevationLossM: null,
  };
  const row = toActivityRow({ ...base, metrics }, 'garmin', 'user-1');
  assert.equal(row.calories_kcal, 413);
  assert.equal(row.steps, 4420);
  assert.equal(row.avg_cadence_spm, 168.5);
  assert.equal(row.max_cadence_spm, null);
  assert.equal(row.max_speed_mps, 4.12);
  assert.equal(row.elevation_gain_m, 45.3);
  assert.equal(row.elevation_loss_m, null);
});

test('providers without metrics store null metric columns', () => {
  const row = toActivityRow(base, 'polar', 'user-1');
  assert.equal(row.calories_kcal, null);
  assert.equal(row.steps, null);
});
