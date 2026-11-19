import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isCorraPhase, phaseFor, phaseLabel } from './corraPhase.ts';

describe('corraPhase', () => {
  it('iniciante total comeca em caminhada e corrida', () => {
    assert.equal(phaseFor('total_beginner', 1), 'walk_run');
    assert.equal(phaseFor('total_beginner', null), 'walk_run');
    assert.equal(phaseFor('total_beginner', 5), 'run_5k');
  });

  it('demais niveis', () => {
    assert.equal(phaseFor('beginner', 2), 'run_5k');
    assert.equal(phaseFor('intermediate', 2), 'run_10k');
    assert.equal(phaseFor('advanced', 2), 'maintain');
    assert.equal(phaseFor(null, null), 'run_5k');
  });

  it('rotulos e validacao', () => {
    assert.equal(phaseLabel('walk_run', null), 'Caminhada e corrida');
    assert.equal(phaseLabel('run_5k', 3), 'Rumo aos 5 km · semana 3');
    assert.equal(isCorraPhase('run_10k'), true);
    assert.equal(isCorraPhase('pace_4'), false);
  });
});
