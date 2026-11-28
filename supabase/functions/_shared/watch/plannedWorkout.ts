import type { PlannedStep, PlannedWorkout, PlannedWorkoutBlock } from './types.ts';

export interface WorkoutStepInput {
  kind: string;
  durationSec?: number;
  times?: number;
  steps?: WorkoutStepInput[];
}

export interface WorkoutSourceRow {
  id: string;
  scheduled_date: string;
  status: string;
  plan_workouts: {
    title: string;
    kind: string;
    zone: number | null;
    target_duration_minutes: number | null;
    target_distance_meters: number | null;
    steps: WorkoutStepInput[] | null;
  } | null;
}

const RUN_KINDS = new Set(['warmup', 'cooldown', 'run', 'walk']);

function toStep(input: WorkoutStepInput): PlannedStep | null {
  if (!RUN_KINDS.has(input.kind)) return null;
  const duration = typeof input.durationSec === 'number' && input.durationSec > 0 ? input.durationSec : 0;
  return { kind: input.kind as PlannedStep['kind'], durationSec: duration };
}

export function toBlocks(inputs: WorkoutStepInput[]): PlannedWorkoutBlock[] {
  const blocks: PlannedWorkoutBlock[] = [];
  let loose: PlannedStep[] = [];
  const flush = (): void => {
    if (loose.length > 0) blocks.push({ times: 1, steps: loose });
    loose = [];
  };
  for (const input of inputs) {
    if (input.kind === 'repeat') {
      flush();
      const inner = (input.steps ?? []).map(toStep).filter((step): step is PlannedStep => step !== null);
      const times = typeof input.times === 'number' && input.times > 1 ? Math.floor(input.times) : 1;
      if (inner.length > 0) blocks.push({ times, steps: inner });
      continue;
    }
    const step = toStep(input);
    if (step) loose.push(step);
  }
  flush();
  return blocks;
}

function fallbackBlocks(minutes: number | null): PlannedWorkoutBlock[] {
  const total = minutes !== null && minutes > 0 ? minutes * 60 : 0;
  return [{ times: 1, steps: [{ kind: 'run', durationSec: total }] }];
}

export type WorkoutRejection = 'not_found' | 'not_run' | 'not_planned' | 'in_the_past';

export function toPlannedWorkout(
  row: WorkoutSourceRow | null,
  today: string,
): { workout: PlannedWorkout } | { rejection: WorkoutRejection } {
  if (row === null || row.plan_workouts === null) return { rejection: 'not_found' };
  const source = row.plan_workouts;
  if (source.kind !== 'run') return { rejection: 'not_run' };
  if (row.status !== 'planned') return { rejection: 'not_planned' };
  if (row.scheduled_date < today) return { rejection: 'in_the_past' };
  const blocks = toBlocks(source.steps ?? []);
  return {
    workout: {
      id: row.id,
      title: source.title,
      scheduledDate: row.scheduled_date,
      zone: source.zone,
      targetDurationMinutes: source.target_duration_minutes,
      targetDistanceMeters: source.target_distance_meters,
      blocks: blocks.length > 0 ? blocks : fallbackBlocks(source.target_duration_minutes),
    },
  };
}
