import {
  hasNextWeek,
  isPlanLocked,
  isRunSession,
  isSessionCurrent,
  nextSession,
  sessionTargetLabel,
  stateOn,
  todaySessions,
} from '@/lib/planProgress';
import { formatDayCaption, formatLongDate, relativeDayLabel, weekdayName } from '@/lib/planCalendar';
import { paywallEnabled } from '@/lib/featureFlags';
import { planStartsCopy } from '@/lib/planStartCopy';
import type { ActivePlan, PlanSession } from '@/types/training';

export const loadingView: TodayView = {
  title: 'Carregando seu treino',
  detail: 'Aguarde um instante.',
  route: '/plan',
  icon: 'calendar',
};

function startsOnView(startsOn: string, attempt: number, weekNumber: number): TodayView {
  return {
    title: planStartsCopy(startsOn, attempt, weekNumber),
    detail: 'Toque para ver as semanas do plano.',
    route: '/plan',
    icon: 'calendar',
  };
}

function weekStartsOnView(week: number, date: string): TodayView {
  return {
    title: `A semana ${String(week)} começa em ${formatLongDate(date).toLowerCase()}`,
    detail: 'Toque para ver as semanas do plano.',
    route: '/plan',
    icon: 'calendar',
  };
}

const lockedView: TodayView = paywallEnabled
  ? {
      title: 'Continue no Premium',
      detail: 'Assine para liberar as próximas semanas do plano.',
      route: '/plan-paywall',
      icon: 'calendar',
    }
  : {
      title: 'Semanas liberadas concluídas',
      detail: 'Toque para ver as semanas do plano.',
      route: '/plan',
      icon: 'calendar',
    };

function delayedWeekViewOf(canAdvance: boolean): TodayView {
  return {
    title: 'Semana encerrada',
    detail: canAdvance ? 'Repita a semana ou avance para a próxima.' : 'Repita a semana para continuar.',
    route: '/plan',
    icon: 'calendar',
  };
}

const unavailableView: TodayView = {
  title: 'Nenhum treino agendado',
  detail: 'Veja em Configurações do plano como mudar seu nível.',
  route: '/plan',
  icon: 'moon',
};

const advanceView: TodayView = {
  title: 'Semana concluída, avance',
  detail: 'Avance para a próxima semana do plano.',
  route: '/plan',
  icon: 'calendar',
};

export type TodayIcon = 'calendar' | 'moon' | 'footprints' | 'dumbbell';

export interface TodayView {
  title: string;
  detail: string;
  route: string;
  icon: TodayIcon;
}

export function hasMissedRunSessions(plan: ActivePlan, today: string): boolean {
  return plan.weeks
    .flatMap((week) => week.sessions)
    .some((session) => isRunSession(session) && isSessionCurrent(plan, session) && (stateOn(session, today) === 'missed' || (stateOn(session, today) === 'interrupted' && session.date < today)));
}

function sessionDetail(session: PlanSession): string {
  const target = sessionTargetLabel(session.workout);
  return target ? `${session.workout.title} • ${target}` : session.workout.title;
}

function sessionIcon(session: PlanSession): TodayIcon {
  return session.workout.kind === 'strength' ? 'dumbbell' : 'footprints';
}

export function todayViewOf(
  plan: ActivePlan | null,
  today: string,
  startsOn: string | null,
  levelUnavailable: boolean,
  canAdvance: boolean,
  attempt: number,
): TodayView {
  if (plan === null) {
    if (levelUnavailable) return unavailableView;
    return {
      title: 'Nenhum treino agendado',
      detail: 'Configure seu plano para começar.',
      route: '/plan/settings',
      icon: 'moon',
    };
  }
  if (startsOn !== null) return startsOnView(startsOn, attempt, plan.currentWeek);
  if (plan.currentWeekStartedOn > today) return weekStartsOnView(plan.currentWeek, plan.currentWeekStartedOn);
  const todayRuns = todaySessions(plan, today).filter(
    (session) => isRunSession(session) && session.weekNumber === plan.currentWeek,
  );
  const pending = todayRuns.find((session) => stateOn(session, today) !== 'completed');
  if (pending) {
    return {
      title: pending.workout.title,
      detail: [relativeDayLabel(pending.date, today), sessionTargetLabel(pending.workout) ?? 'Toque para iniciar'].join(' • '),
      route: `/plan/session/${pending.id}`,
      icon: sessionIcon(pending),
    };
  }
  const finished = todayRuns.at(0);
  if (finished) {
    const strength = todaySessions(plan, today).find(
      (session) => !isRunSession(session) && session.weekNumber === plan.currentWeek && stateOn(session, today) === 'today',
    );
    return {
      title: 'Treino de hoje concluído',
      detail: strength ? `Musculação hoje: ${strength.workout.title}` : sessionDetail(finished),
      route: `/plan/session/${finished.id}`,
      icon: 'calendar',
    };
  }
  const next = nextSession(plan, today);
  if (next) {
    const restingToday = todaySessions(plan, today).length === 0;
    return {
      title: restingToday ? 'Hoje é dia de descanso' : 'Sem corrida hoje',
      detail: `Próximo: ${next.workout.title}, ${weekdayName(next.date)} ${formatDayCaption(next.date)}`,
      route: `/plan/session/${next.id}`,
      icon: 'moon',
    };
  }
  if (hasMissedRunSessions(plan, today)) return delayedWeekViewOf(canAdvance);
  if (hasNextWeek(plan)) return advanceView;
  if (isPlanLocked(plan)) return lockedView;
  return {
    title: 'Plano concluído',
    detail: 'Gere um novo plano nas configurações.',
    route: '/plan/settings',
    icon: 'calendar',
  };
}
