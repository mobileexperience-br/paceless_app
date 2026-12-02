import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { canStartSession, hasNextWeek, nextSession, planProgress, sessionState, weekDays } from './planProgress.ts';
import { hasMissedRunSessions } from './todayView.ts';
import type { ActivePlan, PlanSession, PlanWeek, UserPlanWorkoutStatus } from '@/types/training';

const today = '2026-11-02';

function session(date: string, status: UserPlanWorkoutStatus, id = date, kind = 'run'): PlanSession {
  return { id, date, status, weekNumber: 1, attempt: 1, workout: { position: 0, kind } } as unknown as PlanSession;
}

describe('estados de sessao', () => {
  it('concluida permanece concluida', () => {
    assert.equal(sessionState('completed', '2026-11-01', today), 'completed');
  });

  it('em andamento e pausada viram in_progress', () => {
    assert.equal(sessionState('in_progress', today, today), 'in_progress');
    assert.equal(sessionState('paused', today, today), 'in_progress');
  });

  it('interrompida e cancelada mantem o proprio estado', () => {
    assert.equal(sessionState('interrupted', today, today), 'interrupted');
    assert.equal(sessionState('cancelled', today, today), 'cancelled');
  });

  it('agendada vira missed, today ou pending conforme a data', () => {
    assert.equal(sessionState('scheduled', '2026-11-01', today), 'missed');
    assert.equal(sessionState('scheduled', today, today), 'today');
    assert.equal(sessionState('scheduled', '2026-11-03', today), 'pending');
  });
});

describe('dias da semana com descanso', () => {
  it('retorna 7 dias e deixa vazios os dias sem sessao', () => {
    const week = {
      weekNumber: 1,
      sessions: [session('2026-11-03', 'scheduled'), session('2026-11-05', 'scheduled')],
    } as unknown as PlanWeek;
    const days = weekDays(week, today);
    assert.equal(days.length, 7);
    assert.equal(days[0]?.date, '2026-11-02');
    assert.equal(days[6]?.date, '2026-11-08');
    assert.equal(days.filter((day) => day.sessions.length === 0).length, 5);
  });
});

describe('progresso do plano', () => {
  it('conta sessoes concluidas sobre o total', () => {
    const weeks = [
      {
        weekNumber: 1,
        sessions: [
          session('2026-11-02', 'completed', 'a'),
          session('2026-11-04', 'interrupted', 'b'),
          session('2026-11-06', 'scheduled', 'c'),
        ],
      },
    ];
    const plan = { weeks } as unknown as ActivePlan;
    assert.deepEqual(planProgress(plan), { done: 1, total: 3 });
  });

  it('fortalecimento e sessoes canceladas nao entram na contagem', () => {
    const weeks = [
      {
        weekNumber: 1,
        sessions: [
          session('2026-11-02', 'completed', 'a'),
          session('2026-11-04', 'completed', 'b', 'strength'),
          session('2026-11-06', 'cancelled', 'c'),
          session('2026-11-07', 'scheduled', 'd'),
        ],
      },
    ];
    const plan = { weeks } as unknown as ActivePlan;
    assert.deepEqual(planProgress(plan), { done: 1, total: 2 });
  });
});

describe('proxima sessao', () => {
  const planWith = (sessions: PlanSession[], nextWeek = false): ActivePlan => {
    const weeks: PlanWeek[] = [{ weekNumber: 1, sessions } as unknown as PlanWeek];
    if (nextWeek) weeks.push({ weekNumber: 2, sessions: [] } as unknown as PlanWeek);
    return {
      weeks,
      currentWeek: 1,
      currentAttempt: 1,
      fullWeeks: 2,
      tier: 'premium',
    } as unknown as ActivePlan;
  };

  it('corrida perdida (agendada e vencida) nao vira a proxima sessao', () => {
    const plan = planWith([session('2026-11-01', 'scheduled', 'missed')]);
    assert.equal(nextSession(plan, today), null);
  });

  it('semana atrasada: so restam sessoes vencidas', () => {
    const plan = planWith([session('2026-11-01', 'scheduled', 'missed')]);
    assert.equal(hasMissedRunSessions(plan, today), true);
  });

  it('corrida interrompida hoje vira a proxima sessao', () => {
    const plan = planWith([session(today, 'interrupted', 'int')]);
    assert.equal(nextSession(plan, today)?.id, 'int');
  });

  it('corrida interrompida de ontem nao vira a proxima; a de amanha vence', () => {
    const plan = planWith([
      session('2026-11-01', 'interrupted', 'yesterday'),
      session('2026-11-03', 'scheduled', 'tomorrow'),
    ]);
    assert.equal(nextSession(plan, today)?.id, 'tomorrow');
  });

  it('pula concluidas e fortalecimento perdido', () => {
    const plan = planWith([
      session('2026-11-01', 'completed', 'done'),
      session('2026-11-01', 'scheduled', 'str', 'strength'),
      session('2026-11-04', 'scheduled', 'later'),
    ]);
    assert.equal(nextSession(plan, today)?.id, 'later');
  });

  it('semana atual encerrada sem proxima sessao, com semanas seguintes', () => {
    const plan = planWith([session('2026-11-01', 'completed', 'done')], true);
    assert.equal(nextSession(plan, today), null);
    assert.equal(hasNextWeek(plan), true);
  });

  it('sem semana seguinte, o plano so termina quando nao ha sessao', () => {
    const plan = planWith([session('2026-11-01', 'completed', 'done')]);
    assert.equal(nextSession(plan, today), null);
    assert.equal(hasNextWeek(plan), false);
  });
});

describe('sessao futura', () => {
  const planWith = (sessions: PlanSession[]): ActivePlan =>
    ({
      weeks: [{ weekNumber: 1, sessions } as unknown as PlanWeek],
      currentWeek: 1,
      currentAttempt: 1,
      fullWeeks: 1,
      tier: 'premium',
    }) as unknown as ActivePlan;

  it('nao pode ser iniciada antes do dia', () => {
    const future = session('2026-11-04', 'scheduled', 'future');
    assert.equal(canStartSession(planWith([future]), future, today), false);
  });

  it('pode ser iniciada no proprio dia e depois', () => {
    const due = session(today, 'scheduled', 'due');
    const late = session('2026-11-01', 'scheduled', 'late');
    assert.equal(canStartSession(planWith([due]), due, today), true);
    assert.equal(canStartSession(planWith([late]), late, today), true);
  });

  it('proxima sessao continua apontando para a sessao futura', () => {
    const plan = planWith([session('2026-11-04', 'scheduled', 'future')]);
    assert.equal(nextSession(plan, today)?.id, 'future');
  });
});
