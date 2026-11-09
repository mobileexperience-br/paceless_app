import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { applyFix, createTrack, currentPace, finishTrack, isFreshFix, storablePace, trackSplits, type RawFix, type TrackState } from './trackProcessor.ts';

const METERS_PER_DEGREE = (6371000 * Math.PI) / 180;
const ACCURACY_METERS = 5;
const SPLIT_METERS = 1000;
const STEP_METERS = 3;

function fixAt(second: number, meters: number): RawFix {
  return {
    latitude: meters / METERS_PER_DEGREE,
    longitude: 0,
    accuracy: ACCURACY_METERS,
    timestamp: second * 1000,
  };
}

function runWithStop(): RawFix[] {
  const fixes: RawFix[] = [];
  let second = 0;
  let meters = 0;
  fixes.push(fixAt(second, meters));
  for (let i = 0; i < 300; i += 1) {
    second += 1;
    meters += STEP_METERS;
    fixes.push(fixAt(second, meters));
  }
  for (let i = 0; i < 120; i += 1) {
    second += 1;
    fixes.push(fixAt(second, meters));
  }
  for (let i = 0; i < 200; i += 1) {
    second += 1;
    meters += STEP_METERS;
    fixes.push(fixAt(second, meters));
  }
  return fixes;
}

describe('trackSplits', () => {
  it('atribui o tempo parado ao km em que aconteceu, nao ao 1o km', () => {
    const track = runWithStop().reduce(
      (state, fix) => applyFix(state, fix, true),
      createTrack(SPLIT_METERS),
    );
    const splits = trackSplits(track);

    assert.equal(splits.length, 2);
    assert.deepEqual(splits[0], { index: 1, meters: SPLIT_METERS, seconds: 454 });
    assert.deepEqual(splits[1], { index: 2, meters: 500, seconds: 166 });
  });
});

describe('fixes antigos antes do inicio', () => {
  const ACTIVATED_MS = 1_000_000_000;

  it('descarta fix de cerca de 500 s antes do inicio', () => {
    const cached = fixAt(0, 0);
    assert.equal(isFreshFix({ ...cached, timestamp: ACTIVATED_MS - 500_000 }, ACTIVATED_MS), false);
  });

  it('mantem fix recente, inclusive uma folga de alguns segundos antes', () => {
    assert.equal(isFreshFix({ ...fixAt(0, 0), timestamp: ACTIVATED_MS - 5_000 }, ACTIVATED_MS), true);
    assert.equal(isFreshFix({ ...fixAt(0, 0), timestamp: ACTIVATED_MS }, ACTIVATED_MS), true);
  });

  it('sem o fix antigo, o primeiro trecho nao gera salto de distancia', () => {
    const stale = { ...fixAt(0, 0), timestamp: ACTIVATED_MS - 500_000 };
    const fresh = [fixAt(0, 0), fixAt(1, 3), fixAt(2, 6)].map((fix) => ({
      ...fix,
      timestamp: fix.timestamp + ACTIVATED_MS,
    }));
    const kept = [stale, ...fresh].filter((fix) => isFreshFix(fix, ACTIVATED_MS));
    const track = kept.reduce((state, fix) => applyFix(state, fix, true), createTrack(SPLIT_METERS));
    assert.equal(track.route.length, 2);
    assert.ok(track.distanceMeters < 10);
    assert.ok(track.elapsedMs < 3000);
  });
});

function stillFixes(seconds: number, wobbleMeters: number): RawFix[] {
  return Array.from({ length: seconds + 1 }, (_, second) =>
    fixAt(second, second % 2 === 0 ? 0 : wobbleMeters),
  );
}

describe('GPS parado', () => {
  it('ruído de posição dentro da precisão não soma distância nem rota', () => {
    const track = stillFixes(100, 1.5).reduce(
      (state, fix) => applyFix(state, fix, true),
      createTrack(SPLIT_METERS),
    );
    assert.equal(track.distanceMeters, 0);
    assert.equal(track.route.length, 1);
    assert.ok(track.elapsedMs >= 99_000);
  });

  it('ignora fix com precisão acima de 20 m', () => {
    const noisy: RawFix = { ...fixAt(1, 30), accuracy: 35 };
    const track = [fixAt(0, 0), noisy].reduce((state, fix) => applyFix(state, fix, true), createTrack(SPLIT_METERS));
    assert.equal(track.distanceMeters, 0);
  });
});

describe('movimento contínuo', () => {
  it('corrida a 3 m/s soma a distância real com fixes de 1 Hz', () => {
    const fixes = Array.from({ length: 61 }, (_, second) => fixAt(second, second * STEP_METERS));
    const track = fixes.reduce((state, fix) => applyFix(state, fix, true), createTrack(SPLIT_METERS));
    assert.ok(Math.abs(track.distanceMeters - 180) <= STEP_METERS * 2, String(track.distanceMeters));
    assert.ok(Math.abs(track.movingMs / 1000 - 60) <= 2, String(track.movingMs));
  });
});

describe('storablePace', () => {
  it('mantém ritmos até 3600 s/km e zera os acima', () => {
    assert.equal(storablePace(300), 300);
    assert.equal(storablePace(3600), 3600);
    assert.equal(storablePace(3601), null);
    assert.equal(storablePace(null), null);
  });
});

function walkWith(seconds: number, metersPerSecond: number, accuracy: number): TrackState {
  let state = createTrack(SPLIT_METERS);
  for (let second = 0; second <= seconds; second += 1) {
    const fix: RawFix = {
      latitude: (second * metersPerSecond) / METERS_PER_DEGREE,
      longitude: 0,
      accuracy,
      timestamp: second * 1000,
    };
    state = applyFix(state, fix, true);
  }
  return state;
}

describe('ritmo atual em caminhada lenta', () => {
  it('caminhada a 1,5 m/s com precisão 20 m segue com ritmo entre amostras espaçadas', () => {
    const state = walkWith(120, 1.5, 20);
    const latest = state.samples[state.samples.length - 1];
    assert.ok(latest);
    assert.notEqual(currentPace(state, latest.timestamp + 19000), null);
    assert.equal(currentPace(state, latest.timestamp + 41000), null);
  });
});

describe('resíduo final', () => {
  it('ao finalizar, não soma resíduo abaixo do limiar de segmento', () => {
    const state = walkWith(101, 3, 5);
    const finished = finishTrack(state);
    assert.equal(finished.distanceMeters, state.distanceMeters);
    assert.equal(finished.route.length, state.route.length);
  });

  it('não altera o estado quando não há resíduo', () => {
    const state = createTrack(SPLIT_METERS);
    assert.equal(finishTrack(state), state);
  });
});

describe('resíduo após retomada sem novo fix', () => {
  it('soma o resíduo ao finalizar mesmo quando a precisão do último fix não foi restaurada', () => {
    const fixes: RawFix[] = [fixAt(0, 0), fixAt(1, 3), { ...fixAt(2, 7), accuracy: 20 }];
    const tracked = fixes.reduce((state, fix) => applyFix(state, fix, true), createTrack(SPLIT_METERS));
    const resumed: TrackState = { ...tracked, lastAccuracy: null };
    const finished = finishTrack(resumed);
    assert.ok(Math.abs(finished.distanceMeters - 7) < 0.1);
    assert.equal(finished.route.length, tracked.route.length + 1);
  });
});

describe('resíduo final com GPS parado', () => {
  it('deriva de 15 m com precisão 20 m não soma distância ao finalizar', () => {
    const drift = Array.from({ length: 61 }, (_, second) => ({
      ...fixAt(second, second * 0.25),
      accuracy: 20,
    }));
    const state = drift.reduce((current, fix) => applyFix(current, fix, true), createTrack(SPLIT_METERS));
    const finished = finishTrack(state);
    assert.equal(finished.distanceMeters, 0);
    assert.equal(finished.route.length, 1);
  });
});

describe('ritmo atual com fixes espaçados', () => {
  it('pontos aceitos a cada 35-40 s com 20 m dão ritmo não nulo', () => {
    const fixes = Array.from({ length: 8 }, (_, index) => ({
      ...fixAt(index * 37, index * 20),
      accuracy: 20,
    }));
    const state = fixes.reduce((current, fix) => applyFix(current, fix, true), createTrack(SPLIT_METERS));
    const latest = state.samples[state.samples.length - 1];
    assert.ok(latest);
    assert.notEqual(currentPace(state, latest.timestamp + 1000), null);
  });
});
