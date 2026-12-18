import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseGarminDetails, stripDetailSuffix, thinEvenly } from './garminDetails.ts';

const START = 1793527200;

function run(seconds: number, extra: (t: number) => Record<string, unknown>): Record<string, unknown>[] {
  return Array.from({ length: seconds + 1 }, (_, t) => ({ startTimeInSeconds: START + t, ...extra(t) }));
}

function detail(samples: Record<string, unknown>[], overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    userId: 'g-user',
    summaryId: '987-detail',
    activityId: 987,
    summary: {
      activityType: 'RUNNING',
      startTimeInSeconds: START,
      durationInSeconds: 1560,
      distanceInMeters: 5200,
      deviceName: 'Garmin fenix 8',
    },
    samples,
    laps: [{ startTimeInSeconds: START }],
    ...overrides,
  };
}

const outdoor = run(1560, (t) => ({
  latitudeInDegree: -23.5 + t * 0.00003,
  longitudeInDegree: -46.6,
  heartRate: 140 + (t % 20),
  speedMetersPerSecond: 3.33,
  elevationInMeters: 760,
  totalDistanceInMeters: (t * 5200) / 1560,
  stepsPerMinute: 170,
}));

test('push maps route, samples, splits and the summary', () => {
  const parsed = parseGarminDetails(detail(outdoor));
  assert.equal(parsed?.externalId, '987');
  assert.equal(parsed?.activity?.type, 'run');
  assert.equal(parsed?.activity?.sourceName, 'Garmin fenix 8');
  assert.equal(parsed?.route.length, 1561);
  assert.equal(parsed?.route[1]?.timestamp, (START + 1) * 1000);
  assert.equal(parsed?.samples.length, 1561);
  assert.deepEqual(parsed?.samples[0], {
    t_offset_s: 0,
    hr_bpm: 140,
    speed_mps: 3.33,
    elevation_m: 760,
    distance_m: 0,
    cadence_spm: 170,
    power_w: null,
    temperature_c: null,
  });
  assert.equal(parsed?.splits.length, 6);
  assert.deepEqual(parsed?.splits[0], { index: 1, meters: 1000, seconds: 300 });
  assert.deepEqual(parsed?.splits[5], { index: 6, meters: 200, seconds: 60 });
});

test('summaryId suffix is stripped when activityId is missing', () => {
  assert.equal(stripDetailSuffix('987-detail'), '987');
  assert.equal(stripDetailSuffix('987'), '987');
  assert.equal(stripDetailSuffix('-detail'), null);
  const parsed = parseGarminDetails(detail(outdoor, { activityId: undefined }));
  assert.equal(parsed?.externalId, '987');
  assert.equal(parsed?.activity?.externalId, '987');
});

test('treadmill without gps keeps samples and integrates speed for splits', () => {
  const treadmill = run(600, () => ({ heartRate: 150, speedMetersPerSecond: 2.5 }));
  const parsed = parseGarminDetails(detail(treadmill, { summary: { activityType: 'TREADMILL_RUNNING', startTimeInSeconds: START } }));
  assert.equal(parsed?.route.length, 0);
  assert.equal(parsed?.samples.length, 601);
  assert.deepEqual(parsed?.splits, [{ index: 1, meters: 1000, seconds: 400 }, { index: 2, meters: 500, seconds: 200 }]);
});

test('missing heart rate leaves hr_bpm null', () => {
  const noHr = run(10, (t) => ({ speedMetersPerSecond: 3, totalDistanceInMeters: t * 3 }));
  const parsed = parseGarminDetails(detail(noHr));
  assert.ok(parsed?.samples.every((sample) => sample.hr_bpm === null));
  assert.equal(parsed?.samples.length, 11);
});

test('out of range values become null and empty rows are dropped', () => {
  const parsed = parseGarminDetails(
    detail([
      { startTimeInSeconds: START, heartRate: 300, speedMetersPerSecond: 50, elevationInMeters: 9999, stepsPerMinute: 400 },
      { startTimeInSeconds: START + 1, heartRate: 20, latitudeInDegree: 0, longitudeInDegree: 0 },
      { startTimeInSeconds: START + 2, heartRate: 150, latitudeInDegree: 95, longitudeInDegree: 10 },
      { startTimeInSeconds: START - 5, heartRate: 150 },
    ]),
  );
  assert.deepEqual(parsed?.samples, [
    { t_offset_s: 2, hr_bpm: 150, speed_mps: null, elevation_m: null, distance_m: null, cadence_spm: null, power_w: null, temperature_c: null },
  ]);
  assert.equal(parsed?.route.length, 0);
});

test('routes above the limit are thinned keeping first and last points', () => {
  const items = Array.from({ length: 50000 }, (_, index) => index);
  const thinned = thinEvenly(items, 20000);
  assert.equal(thinned.length, 20000);
  assert.equal(thinned[0], 0);
  assert.equal(thinned.at(-1), 49999);
  const long = run(25000, (t) => ({ latitudeInDegree: -23.5 + t * 0.00001, longitudeInDegree: -46.6 }));
  assert.equal(parseGarminDetails(detail(long))?.route.length, 8000);
});

test('detail without id is ignored', () => {
  assert.equal(parseGarminDetails({ userId: 'g-user', samples: [] }), null);
});

test('power, temperature and laps are parsed from the detail payload', () => {
  const withPower = run(600, (t) => ({ speedMetersPerSecond: 3, powerInWatts: 250.4, airTemperatureCelcius: 21.5, totalDistanceInMeters: t * 3 }));
  const parsed = parseGarminDetails(
    detail(withPower, {
      laps: [{ startTimeInSeconds: START + 300 }, { startTimeInSeconds: START }, { startTimeInSeconds: START - 10 }, {}],
    }),
  );
  assert.equal(parsed?.samples[0]?.power_w, 250);
  assert.equal(parsed?.samples[0]?.temperature_c, 21.5);
  assert.deepEqual(parsed?.laps, [
    { index: 1, start_offset_s: 0 },
    { index: 2, start_offset_s: 300 },
  ]);
});

test('power or temperature alone keeps a sample and out of range values are dropped', () => {
  const parsed = parseGarminDetails(
    detail([
      { startTimeInSeconds: START, powerInWatts: 5000, airTemperatureCelcius: 18 },
      { startTimeInSeconds: START + 1, powerInWatts: -3 },
    ]),
  );
  assert.equal(parsed?.samples.length, 1);
  assert.equal(parsed?.samples[0]?.power_w, null);
  assert.equal(parsed?.samples[0]?.temperature_c, 18);
});

test('summary metrics come from the activity summary', () => {
  const parsed = parseGarminDetails(
    detail(outdoor, {
      summary: {
        activityType: 'RUNNING',
        startTimeInSeconds: START,
        durationInSeconds: 1560,
        distanceInMeters: 5200,
        activeKilocalories: 412,
        steps: 4420,
        averageRunCadenceInStepsPerMinute: 168.5,
        maxRunCadenceInStepsPerMinute: 182,
        maxSpeedInMetersPerSecond: 4.12,
        totalElevationGainInMeters: 45.3,
        totalElevationLossInMeters: 44.1,
      },
    }),
  );
  assert.deepEqual(parsed?.activity?.metrics, {
    caloriesKcal: 412,
    steps: 4420,
    avgCadenceSpm: 168.5,
    maxCadenceSpm: 182,
    maxSpeedMps: 4.12,
    elevationGainM: 45.3,
    elevationLossM: 44.1,
  });
});
