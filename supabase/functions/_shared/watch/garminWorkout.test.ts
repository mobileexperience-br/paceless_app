import { test } from 'node:test';
import assert from 'node:assert/strict';
import { garminSteps, garminWorkoutBody } from './garminWorkout.ts';
import { toBlocks, toPlannedWorkout } from './plannedWorkout.ts';
import type { PlannedWorkout } from './types.ts';

const intervals: PlannedWorkout = {
  id: '11111111-2222-3333-4444-555555555555',
  title: 'Intervalado 1',
  scheduledDate: '2026-11-10',
  zone: 2,
  targetDurationMinutes: 30,
  targetDistanceMeters: null,
  blocks: toBlocks([
    { kind: 'warmup', durationSec: 300 },
    { kind: 'repeat', times: 8, steps: [{ kind: 'run', durationSec: 60 }, { kind: 'walk', durationSec: 120 }] },
    { kind: 'cooldown', durationSec: 300 },
  ]),
};

test('builds warmup, repeat and cooldown in order', () => {
  const steps = garminSteps(intervals);
  assert.equal(steps.length, 3);
  assert.equal(steps[0]?.type, 'WorkoutStep');
  const repeat = steps[1];
  assert.equal(repeat?.type, 'WorkoutRepeatStep');
  if (repeat?.type === 'WorkoutRepeatStep') {
    assert.equal(repeat.repeatValue, 8);
    assert.equal(repeat.steps.length, 2);
    assert.equal(repeat.steps[0]?.targetType, 'HEART_RATE_ZONE');
    assert.equal(repeat.steps[1]?.intensity, 'REST');
  }
  assert.equal(steps[2]?.stepOrder, 5);
});

test('body carries provider and short source id', () => {
  const body = garminWorkoutBody(intervals);
  assert.equal(body['sport'], 'RUNNING');
  assert.equal(body['workoutProvider'], 'Paceless');
  assert.equal((body['workoutSourceId'] as string).length, 20);
});

test('open run step uses the distance target', () => {
  const goal: PlannedWorkout = {
    ...intervals,
    targetDistanceMeters: 5000,
    blocks: [{ times: 1, steps: [{ kind: 'run', durationSec: 0 }] }],
  };
  const [step] = garminSteps(goal);
  assert.equal(step?.type === 'WorkoutStep' && step.durationType, 'DISTANCE');
  assert.equal(step?.type === 'WorkoutStep' && step.durationValue, 5000);
});

const row = (overrides: Record<string, unknown> = {}) => ({
  id: 'w1',
  scheduled_date: '2026-11-10',
  status: 'planned',
  plan_workouts: { title: 'Corrida', kind: 'run', zone: null, target_duration_minutes: 25, target_distance_meters: null, steps: [] },
  ...overrides,
});

test('rejects workouts that cannot be sent', () => {
  assert.deepEqual(toPlannedWorkout(null, '2026-11-08'), { rejection: 'not_found' });
  assert.deepEqual(toPlannedWorkout(row({ status: 'done' }), '2026-11-08'), { rejection: 'not_planned' });
  assert.deepEqual(toPlannedWorkout(row({ scheduled_date: '2026-11-01' }), '2026-11-08'), { rejection: 'in_the_past' });
  const strength = row({ plan_workouts: { ...row().plan_workouts, kind: 'strength' } });
  assert.deepEqual(toPlannedWorkout(strength, '2026-11-08'), { rejection: 'not_run' });
});

test('falls back to a single timed run when there are no steps', () => {
  const result = toPlannedWorkout(row(), '2026-11-08');
  assert.ok('workout' in result);
  assert.equal(result.workout.blocks[0]?.steps[0]?.durationSec, 1500);
});
