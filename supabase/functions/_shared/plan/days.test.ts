import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan } from './generate.ts';
import { pickRunDays, strengthDays } from './days.ts';
import type { GeneratedWorkout } from './types.ts';

const fourDayCombos: number[][] = [
  [1, 3, 5, 7],
  [2, 3, 5, 6],
  [1, 2, 4, 6],
];

const fivePlusCombos: number[][] = [
  [1, 2, 4, 5, 6],
  [2, 3, 5, 6, 7],
  [1, 2, 3, 4, 5, 6],
  [1, 2, 3, 4, 5, 6, 7],
];

const multiDayCombos = [...fourDayCombos, ...fivePlusCombos];

const unavoidableAdjacency = [2, 3, 5, 6];

function hasAdjacentDays(days: readonly number[]): boolean {
  return days.some((day) => days.includes((day % 7) + 1));
}

function longRunFollowsRun(days: readonly number[]): boolean {
  const longDay = days.at(-1) ?? 0;
  return days.includes(longDay - 1);
}

function isUnavoidable(days: number[]): boolean {
  return days.join(',') === unavoidableAdjacency.join(',');
}

function runDaysOf(workouts: GeneratedWorkout[]): number[] {
  return workouts.filter((workout) => workout.kind === 'run').map((workout) => workout.day_of_week);
}

test('pickRunDays evita dias seguidos, contando a volta de domingo para segunda', () => {
  assert.deepEqual(pickRunDays([1, 2, 4, 6], 3), [1, 4, 6]);
  assert.deepEqual(pickRunDays([1, 2, 4, 5, 6], 3), [1, 4, 6]);
  assert.deepEqual(pickRunDays([1, 2, 3, 4, 5, 6, 7], 3), [1, 3, 5]);
  assert.deepEqual(pickRunDays([2, 3, 5, 6, 7], 3), [2, 5, 7]);
});

test('pickRunDays devolve os próprios dias quando cabem no limite', () => {
  assert.deepEqual(pickRunDays([5, 2], 3), [2, 5]);
  assert.deepEqual(pickRunDays([], 3), []);
});

test('pickRunDays nunca escolhe dias seguidos para 4 a 7 dias, salvo quando não há como evitar', () => {
  for (const days of multiDayCombos) {
    const runs = pickRunDays(days, 3);
    assert.equal(runs.length, 3);
    assert.ok(runs.every((day) => days.includes(day)));
    assert.equal(longRunFollowsRun(runs), false, `longão em ${runs.join(',')}`);
    if (!isUnavoidable(days)) assert.equal(hasAdjacentDays(runs), false, `dias ${days.join(',')}`);
  }
  assert.equal(hasAdjacentDays(pickRunDays(unavoidableAdjacency, 3)), true);
});

test('buildPlan com 4 a 7 dias gera até 3 corridas nos dias escolhidos, sem longão colado', () => {
  for (const days of multiDayCombos) {
    const plan = buildPlan({
      goal: 'complete_5k',
      level: 'beginner',
      trainingDays: days,
      strength: 'no',
      tier: 'full',
      startDate: '2026-11-02',
    });
    for (const week of plan.weeks) {
      const runs = runDaysOf(week.workouts);
      assert.equal(runs.length, 3);
      assert.ok(runs.every((day) => days.includes(day)));
      assert.equal(longRunFollowsRun(runs), false, `longão em ${runs.join(',')}`);
      if (!isUnavoidable(days)) assert.equal(hasAdjacentDays(runs), false, `dias ${days.join(',')}`);
    }
  }
});

test('todos os dias da semana geram corridas em 1, 3 e 5 e a primeira data é a segunda seguinte', () => {
  const plan = buildPlan({
    goal: 'complete_5k',
    level: 'beginner',
    trainingDays: [1, 2, 3, 4, 5, 6, 7],
    strength: 'no',
    tier: 'full',
    startDate: '2026-11-07',
  });
  for (const week of plan.weeks) {
    assert.deepEqual(runDaysOf(week.workouts), [1, 3, 5]);
  }
  assert.equal(plan.weeks[0]?.workouts[0]?.scheduled_date, '2026-11-09');
  for (const workout of plan.weeks.flatMap((week) => week.workouts)) {
    assert.ok(workout.scheduled_date >= '2026-11-07');
  }
});

test('strengthDays escolhe o dia pela pontuação, com empate indo para o dia mais cedo', () => {
  assert.deepEqual(strengthDays([1, 3, 5], [1, 3, 5]), [2]);
  assert.deepEqual(strengthDays([2, 5], [2, 5]), [3]);
  assert.deepEqual(strengthDays([6, 7], [6, 7]), [2]);
  assert.deepEqual(strengthDays([2, 4, 6], [2, 4, 6]), [3]);
});

test('strengthDays prefere um dia escolhido sem corrida ao invés de descanso', () => {
  assert.deepEqual(strengthDays([1, 3, 5, 7], [1, 3, 5]), [7]);
  assert.deepEqual(strengthDays([2, 3, 5, 6], [2, 3, 5]), [6]);
});

test('strengthDays usa os dias escolhidos sobrando entre as corridas do iniciante', () => {
  const runs = pickRunDays([1, 2, 4, 5, 6], 3);
  assert.deepEqual(runs, [1, 4, 6]);
  assert.deepEqual(strengthDays([1, 2, 4, 5, 6], runs), [2]);
});

test('strengthDays devolve vazio quando não há corrida', () => {
  assert.deepEqual(strengthDays([1, 2, 3], []), []);
});

test('strengthDays nunca cai em dia de corrida e sempre devolve um dia para todo conjunto de dias', () => {
  for (let mask = 1; mask < 128; mask += 1) {
    const days = [1, 2, 3, 4, 5, 6, 7].filter((day) => mask & (1 << (day - 1)));
    const runs = pickRunDays(days, Math.min(days.length, 3));
    const strength = strengthDays(days, runs);
    assert.equal(strength.length, 1, `dias ${days.join(',')}`);
    assert.equal(runs.includes(strength[0] ?? -1), false, `dias ${days.join(',')}`);
    const spare = days.filter((day) => !runs.includes(day));
    if (spare.length > 0) assert.ok(spare.includes(strength[0] ?? -1), `dias ${days.join(',')}`);
  }
});
