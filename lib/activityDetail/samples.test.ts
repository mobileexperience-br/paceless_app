import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cadenceSeries,
  cadenceStats,
  elevationSeries,
  elevationStats,
  heartRateSamples,
  parseActivitySamples,
  samplePaceSeries,
  type ActivitySample,
} from './samples.ts';

function sample(tOffsetS: number, fields: Partial<ActivitySample> = {}): ActivitySample {
  return { tOffsetS, hrBpm: null, speedMps: null, elevationM: null, distanceM: null, cadenceSpm: null, powerW: null, temperatureC: null, ...fields };
}

function steadyRun(seconds: number, speed: number): ActivitySample[] {
  return Array.from({ length: seconds + 1 }, (_, t) => sample(t, { speedMps: speed, distanceM: t * speed }));
}

describe('parseActivitySamples', () => {
  it('lê colunas, ordena e descarta linhas sem tempo', () => {
    const rows = [
      { t_offset_s: 2, hr_bpm: 150, speed_mps: '3.2', elevation_m: 1100.5, distance_m: 6, cadence_spm: 86, power_w: 240, temperature_c: -2.5 },
      { t_offset_s: 1, hr_bpm: 0, speed_mps: null, elevation_m: null, distance_m: null, cadence_spm: null },
      { hr_bpm: 140 },
    ];
    const parsed = parseActivitySamples(rows);
    assert.equal(parsed.length, 2);
    assert.deepEqual(parsed[0], sample(1));
    assert.deepEqual(parsed[1], { tOffsetS: 2, hrBpm: 150, speedMps: 3.2, elevationM: 1100.5, distanceM: 6, cadenceSpm: 86, powerW: 240, temperatureC: -2.5 });
    assert.deepEqual(parseActivitySamples(null), []);
  });

  it('extrai amostras de FC', () => {
    assert.deepEqual(heartRateSamples([sample(1, { hrBpm: 120 }), sample(2)]), [{ tOffsetS: 1, bpm: 120 }]);
  });
});

describe('samplePaceSeries', () => {
  it('ritmo constante vira linha plana sobre a distância', () => {
    const points = samplePaceSeries(steadyRun(1200, 4), 4800);
    assert.ok(points.length > 10);
    for (const point of points) assert.ok(Math.abs(point.y - 250) < 1);
    assert.ok((points.at(-1)?.x ?? 0) <= 4800);
  });

  it('ignora paradas e lacunas', () => {
    const run = steadyRun(600, 4);
    const stopped = Array.from({ length: 300 }, (_, i) => sample(601 + i, { speedMps: 0, distanceM: 2400 }));
    const after = steadyRun(600, 4).map((item) => ({ ...item, tOffsetS: item.tOffsetS + 1000, distanceM: 2400 + (item.distanceM ?? 0) }));
    const points = samplePaceSeries([...run, ...stopped, ...after], 4800);
    for (const point of points) assert.ok(Math.abs(point.y - 250) < 1);
  });

  it('usa a velocidade quando não há distância', () => {
    const samples = Array.from({ length: 601 }, (_, t) => sample(t, { speedMps: 5 }));
    const points = samplePaceSeries(samples, 3000);
    assert.ok(points.length > 0);
    for (const point of points) assert.ok(Math.abs(point.y - 200) < 1);
  });

  it('vazio sem velocidade', () => {
    assert.deepEqual(samplePaceSeries([sample(0, { hrBpm: 100 })], 1000), []);
  });
});

describe('elevationStats', () => {
  it('ignora ruído abaixo do limiar', () => {
    const noisy = [100, 101, 100, 102, 100, 101].map((elevationM, t) => sample(t, { elevationM }));
    assert.deepEqual(elevationStats(noisy), { ascent: 0, descent: 0, max: 102, min: 100 });
  });

  it('soma subidas e descidas reais', () => {
    const hill = [100, 104, 108, 112, 110, 106, 100].map((elevationM, t) => sample(t, { elevationM }));
    assert.deepEqual(elevationStats(hill), { ascent: 12, descent: 12, max: 112, min: 100 });
  });

  it('null sem elevação', () => {
    assert.equal(elevationStats([sample(0)]), null);
  });

  it('série usa a distância no eixo X', () => {
    const samples = steadyRun(10, 2).map((item, t) => ({ ...item, elevationM: 100 + t }));
    const points = elevationSeries(samples);
    assert.equal(points.at(-1)?.x, 20);
    assert.ok(points.length <= 60);
  });
});

describe('cadence', () => {
  const samples = [
    sample(0, { cadenceSpm: 85, speedMps: 3 }),
    sample(1, { cadenceSpm: 89, speedMps: 3 }),
    sample(2, { cadenceSpm: 10, speedMps: 0 }),
  ];

  it('dobra cadência por perna e ignora paradas', () => {
    assert.deepEqual(cadenceStats(samples, true), { avg: 174, max: 178 });
    assert.deepEqual(cadenceStats(samples, false), { avg: 87, max: 89 });
  });

  it('série e null sem dados', () => {
    assert.equal(cadenceSeries(samples, false).length, 2);
    assert.equal(cadenceStats([sample(0)], true), null);
  });
});
