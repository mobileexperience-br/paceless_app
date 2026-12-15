import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  elapsedSeconds,
  fastestSplitPace,
  heartRateBySplit,
  heartRateSeries,
  paceSeries,
  sampleStats,
  zoneShares,
} from './derive.ts';
import { parseActivityDetail, parseSamples, parseSplits } from './parse.ts';

const METERS_PER_DEGREE_LAT = 111195;

function straightRoute(points: number, metersPerStep: number, msPerStep: number): { latitude: number; longitude: number; timestamp: number }[] {
  return Array.from({ length: points }, (_, index) => ({
    latitude: (index * metersPerStep) / METERS_PER_DEGREE_LAT,
    longitude: 0,
    timestamp: index * msPerStep,
  }));
}

describe('fastestSplitPace', () => {
  it('retorna o menor ritmo, incluindo parcial fracionada', () => {
    const splits = [
      { index: 1, meters: 1000, seconds: 300 },
      { index: 2, meters: 1000, seconds: 280 },
      { index: 3, meters: 500, seconds: 130 },
    ];
    assert.equal(fastestSplitPace(splits), 260);
  });

  it('retorna null sem parciais', () => {
    assert.equal(fastestSplitPace([]), null);
  });
});

describe('elapsedSeconds', () => {
  it('calcula o tempo decorrido', () => {
    assert.equal(elapsedSeconds(new Date('2026-12-01T10:00:00Z'), new Date('2026-12-01T10:30:05Z')), 1805);
  });

  it('ignora fim ausente ou invertido', () => {
    const start = new Date('2026-12-01T10:00:00Z');
    assert.equal(elapsedSeconds(start, null), null);
    assert.equal(elapsedSeconds(start, new Date('2026-12-01T09:00:00Z')), null);
  });
});

describe('paceSeries', () => {
  it('gera ritmo constante em trecho reto', () => {
    const series = paceSeries(straightRoute(41, 25, 7500), 1000);
    assert.ok(series.length >= 7);
    for (const point of series) assert.ok(Math.abs(point.y - 300) < 1);
  });

  it('ignora o salto de uma pausa longa', () => {
    const route = straightRoute(21, 25, 7500).map((point, index) =>
      index >= 10 ? { ...point, timestamp: point.timestamp + 600000 } : point,
    );
    for (const point of paceSeries(route, 500)) assert.ok(Math.abs(point.y - 300) < 1);
  });

  it('retorna vazio sem rota', () => {
    assert.deepEqual(paceSeries([], 0), []);
  });
});

describe('heart rate', () => {
  const samples = [
    { tOffsetS: 0, bpm: 100 },
    { tOffsetS: 60, bpm: 140 },
    { tOffsetS: 120, bpm: 160 },
    { tOffsetS: 180, bpm: 180 },
  ];

  it('calcula zonas pela FC máxima', () => {
    const zones = zoneShares(samples, 200);
    assert.deepEqual(
      zones.map((zone) => [zone.zone, zone.share, zone.minBpm, zone.maxBpm]),
      [
        [1, 0.25, 0, 119],
        [2, 0, 120, 139],
        [3, 0.25, 140, 159],
        [4, 0.25, 160, 179],
        [5, 0.25, 180, null],
      ],
    );
  });

  it('calcula FC média por parcial', () => {
    const splits = [
      { index: 1, meters: 1000, seconds: 90 },
      { index: 2, meters: 1000, seconds: 120 },
    ];
    assert.deepEqual(heartRateBySplit(splits, samples), [120, 170]);
  });

  it('marca parcial sem amostra como null', () => {
    assert.deepEqual(heartRateBySplit([{ index: 1, meters: 1000, seconds: 30 }], [{ tOffsetS: 40, bpm: 150 }]), [null]);
  });

  it('reduz a série mantendo a média', () => {
    const many = Array.from({ length: 600 }, (_, index) => ({ tOffsetS: index, bpm: 150 }));
    const series = heartRateSeries(many);
    assert.equal(series.length, 60);
    assert.ok(series.every((point) => point.y === 150));
  });

  it('resume média e máxima', () => {
    assert.deepEqual(sampleStats(samples), { avg: 145, max: 180 });
    assert.equal(sampleStats([]), null);
  });
});

describe('parse', () => {
  it('lê atividade importada sem rota nem parciais', () => {
    const detail = parseActivityDetail({
      id: 'a1',
      type: 'run',
      started_at: '2026-12-14T09:00:00Z',
      ended_at: null,
      duration_seconds: 1800,
      distance_meters: '5000',
      avg_pace_seconds_per_km: 360,
      route: null,
      splits: null,
      avg_heart_rate: 150,
      max_heart_rate: 170,
      perceived_effort: null,
      source: 'garmin',
      source_name: 'Garmin',
      device_name: 'Garmin fenix 8',
      user_plan_workout: null,
    });
    assert.equal(detail?.title, 'Corrida');
    assert.equal(detail?.distanceMeters, 5000);
    assert.deepEqual(detail?.route, []);
    assert.deepEqual(detail?.splits, []);
    assert.equal(detail?.deviceName, 'Garmin fenix 8');
  });

  it('descarta parciais e amostras inválidas e ordena amostras', () => {
    assert.equal(parseSplits([{ index: 1, meters: 1000, seconds: 0 }, { index: 2, meters: 1000, seconds: 300 }]).length, 1);
    assert.deepEqual(parseSamples([{ t_offset_s: 5, hr_bpm: 120 }, { t_offset_s: 1, hr_bpm: 110 }, { t_offset_s: 2 }]), [
      { tOffsetS: 1, bpm: 110 },
      { tOffsetS: 5, bpm: 120 },
    ]);
  });
});
