import { useEffect, useState } from 'react';
import { fetchPlanWorkoutCompleted } from '@/lib/planCompletion';
import type { SummaryStatus, WorkoutSummary } from '@/lib/workoutSummary';

const QUEUED_NOTICE = 'Será enviado quando a conexão voltar. Se atingir a duração mínima do treino, será marcado no plano';
const COMPLETED_NOTICE = 'Treino do plano concluído';
const SHORT_QUEUED_NOTICE = 'Treino curto: não será marcado no plano.';
const NOT_COMPLETED_NOTICE = 'Atividade salva. O treino do plano não foi marcado como concluído.';
const MIN_PLAN_SECONDS = 180;

export function usePlanNotice(summary: WorkoutSummary | null, status: SummaryStatus): string | null {
  const workoutId = summary?.draft.user_plan_workout_id ?? null;
  const activityId = summary?.draft.id ?? null;
  const [completed, setCompleted] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    if (workoutId !== null && activityId !== null && status === 'saved') {
      void fetchPlanWorkoutCompleted(workoutId, activityId).then((value) => {
        if (active) setCompleted(value);
      });
    }
    return (): void => {
      active = false;
    };
  }, [activityId, status, workoutId]);

  if (workoutId === null || status === 'failed' || status === 'saved_unlinked') return null;
  if (status === 'queued' || status === 'quota') {
    return (summary?.durationSeconds ?? 0) < MIN_PLAN_SECONDS ? SHORT_QUEUED_NOTICE : QUEUED_NOTICE;
  }
  if (completed === null) return null;
  return completed ? COMPLETED_NOTICE : NOT_COMPLETED_NOTICE;
}
