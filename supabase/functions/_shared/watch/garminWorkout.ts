import type { PlannedStep, PlannedWorkout } from './types.ts';

const SOURCE_ID_MAX = 20;
const NAME_MAX = 255;

export interface GarminStep {
  type: 'WorkoutStep';
  stepOrder: number;
  intensity: 'WARMUP' | 'COOLDOWN' | 'ACTIVE' | 'REST';
  description: string | null;
  durationType: 'TIME' | 'DISTANCE' | 'OPEN';
  durationValue: number | null;
  durationValueType: 'METER' | null;
  targetType: 'HEART_RATE_ZONE' | 'OPEN';
  targetValue: number | null;
}

export interface GarminRepeat {
  type: 'WorkoutRepeatStep';
  stepOrder: number;
  repeatType: 'REPEAT_UNTIL_STEPS_CMPLT';
  repeatValue: number;
  steps: GarminStep[];
}

export type GarminAnyStep = GarminStep | GarminRepeat;

const intensityByKind: Record<PlannedStep['kind'], GarminStep['intensity']> = {
  warmup: 'WARMUP',
  cooldown: 'COOLDOWN',
  run: 'ACTIVE',
  walk: 'REST',
};

const descriptionByKind: Record<PlannedStep['kind'], string> = {
  warmup: 'Aquecimento',
  cooldown: 'Desaquecimento',
  run: 'Corrida',
  walk: 'Caminhada',
};

function timeStep(step: PlannedStep, order: number, zone: number | null): GarminStep {
  const open = step.durationSec <= 0;
  const targeted = step.kind === 'run' && zone !== null;
  return {
    type: 'WorkoutStep',
    stepOrder: order,
    intensity: intensityByKind[step.kind],
    description: descriptionByKind[step.kind],
    durationType: open ? 'OPEN' : 'TIME',
    durationValue: open ? null : Math.round(step.durationSec),
    durationValueType: null,
    targetType: targeted ? 'HEART_RATE_ZONE' : 'OPEN',
    targetValue: targeted ? zone : null,
  };
}

function distanceStep(meters: number, order: number, zone: number | null): GarminStep {
  return {
    type: 'WorkoutStep',
    stepOrder: order,
    intensity: 'ACTIVE',
    description: descriptionByKind.run,
    durationType: 'DISTANCE',
    durationValue: Math.round(meters),
    durationValueType: 'METER',
    targetType: zone === null ? 'OPEN' : 'HEART_RATE_ZONE',
    targetValue: zone,
  };
}

export function garminSteps(workout: PlannedWorkout): GarminAnyStep[] {
  const result: GarminAnyStep[] = [];
  let order = 1;
  const useDistance = workout.targetDistanceMeters !== null && workout.targetDistanceMeters > 0;
  for (const block of workout.blocks) {
    if (block.times <= 1) {
      for (const step of block.steps) {
        const isMain = step.kind === 'run' && step.durationSec <= 0 && useDistance;
        const built = isMain
          ? distanceStep(workout.targetDistanceMeters ?? 0, order, workout.zone)
          : timeStep(step, order, workout.zone);
        result.push(built);
        order += 1;
      }
      continue;
    }
    const repeatOrder = order;
    order += 1;
    const inner = block.steps.map((step) => {
      const built = timeStep(step, order, workout.zone);
      order += 1;
      return built;
    });
    result.push({
      type: 'WorkoutRepeatStep',
      stepOrder: repeatOrder,
      repeatType: 'REPEAT_UNTIL_STEPS_CMPLT',
      repeatValue: block.times,
      steps: inner,
    });
  }
  return result;
}

export function garminWorkoutBody(workout: PlannedWorkout): Record<string, unknown> {
  return {
    workoutName: workout.title.slice(0, NAME_MAX),
    description: null,
    sport: 'RUNNING',
    workoutProvider: 'Paceless',
    workoutSourceId: workout.id.replace(/-/g, '').slice(0, SOURCE_ID_MAX),
    segments: [{ segmentOrder: 1, sport: 'RUNNING', steps: garminSteps(workout) }],
  };
}
