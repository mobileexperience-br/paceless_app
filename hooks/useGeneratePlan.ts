import { useCallback, useState } from 'react';
import { clearPlanCaches } from '@/hooks/usePlanWeekStatus';
import { track } from '@/lib/analytics';
import { templateVersionLabel } from '@/lib/analyticsRules';
import { isRecord } from '@/lib/activities';
import { errorCodeOf, isNetworkFailure } from '@/lib/functionErrorCode';
import { localToday } from '@/lib/planDates';
import { fetchActivePlan } from '@/lib/planQueries';
import { supabase } from '@/lib/supabase';
import { withTimeout } from '@/lib/timeout';
import type { ActivePlan } from '@/types/training';

const GENERATE_TIMEOUT_MS = 25000;

export type GenerateCode =
  | 'ok'
  | 'level_not_supported'
  | 'profile_incomplete'
  | 'rate_limited'
  | 'downgrade_requires_confirmation'
  | 'failed';

export interface PlanSummary {
  weeks: number;
  fullWeeks: number;
  tier: 'free' | 'full';
}

export interface GeneratePlanResult {
  error: string | null;
  code: GenerateCode;
  summary: PlanSummary | null;
}

export interface UseGeneratePlan {
  generating: boolean;
  generate: (force?: boolean) => Promise<GeneratePlanResult>;
}

const regenerationError = 'Não foi possível atualizar seu plano. Tente novamente.';
const connectionError = 'Sem conexão. Verifique a internet e tente novamente.';
const incompleteProfileError = 'Complete as configurações do plano para gerar seus treinos.';
const rateLimitedError = 'Você mudou o plano há pouco. A configuração foi salva; aguarde alguns minutos e tente de novo.';
const levelNotSupportedError = 'Seu plano ainda não está disponível para o seu nível.';
const downgradeConfirmError = 'Confirme a redução do plano para continuar.';

const failedResult: GeneratePlanResult = { error: regenerationError, code: 'failed', summary: null };
const connectionResult: GeneratePlanResult = { error: connectionError, code: 'failed', summary: null };

function resultFor(code: string | null): GeneratePlanResult {
  if (code === 'level_not_supported') return { error: levelNotSupportedError, code: 'level_not_supported', summary: null };
  if (code === 'profile_incomplete') return { error: incompleteProfileError, code: 'profile_incomplete', summary: null };
  if (code === 'rate_limited') return { error: rateLimitedError, code: 'rate_limited', summary: null };
  if (code === 'downgrade_requires_confirmation') {
    return { error: downgradeConfirmError, code: 'downgrade_requires_confirmation', summary: null };
  }
  return failedResult;
}

function planSummaryOf(body: unknown): PlanSummary | null {
  if (!isRecord(body)) return null;
  const weeks = body['weeks'];
  const fullWeeks = body['fullWeeks'];
  const tier = body['tier'];
  if (typeof weeks !== 'number' || typeof fullWeeks !== 'number') return null;
  if (tier !== 'free' && tier !== 'full') return null;
  return { weeks, fullWeeks, tier };
}

function summaryOfPlan(plan: ActivePlan): PlanSummary {
  return { weeks: plan.weeks.length, fullWeeks: plan.fullWeeks, tier: plan.tier };
}

type PreviousPlan = { known: false } | { known: true; userPlanId: string | null };

async function previousPlanSnapshot(): Promise<PreviousPlan> {
  try {
    const plan = await withTimeout(fetchActivePlan());
    return { known: true, userPlanId: plan?.userPlanId ?? null };
  } catch {
    return { known: false };
  }
}

async function replacedPlanAfterTimeout(previous: PreviousPlan): Promise<GeneratePlanResult | null> {
  if (!previous.known) return null;
  try {
    const plan = await withTimeout(fetchActivePlan());
    if (plan === null || plan.userPlanId === previous.userPlanId) return null;
    return { error: null, code: 'ok', summary: summaryOfPlan(plan) };
  } catch {
    return null;
  }
}

function generatedSummary(body: unknown): { weeks: number; generatorVersion: unknown } | null {
  if (!isRecord(body) || body['status'] !== 'generated') return null;
  const weeks = body['weeks'];
  return typeof weeks === 'number' ? { weeks, generatorVersion: body['generatorVersion'] } : null;
}

export function useGeneratePlan(): UseGeneratePlan {
  const [generating, setGenerating] = useState(false);

  const generate = useCallback(async (force = false): Promise<GeneratePlanResult> => {
    setGenerating(true);
    try {
      const previous = await previousPlanSnapshot();
      return await invokeGenerate(force, previous);
    } finally {
      clearPlanCaches();
      setGenerating(false);
    }
  }, []);

  return { generating, generate };
}

async function invokeGenerate(force: boolean, previous: PreviousPlan): Promise<GeneratePlanResult> {
  if (!supabase) return failedResult;
  try {
    const response = await withTimeout(
      supabase.functions.invoke('generate-plan', {
        body: { startDate: localToday(), force },
      }),
      GENERATE_TIMEOUT_MS,
    );
    if (response.error && isNetworkFailure(response.error)) {
      return (await replacedPlanAfterTimeout(previous)) ?? connectionResult;
    }
    if (!response.error) {
      const body: unknown = response.data;
      const summary = generatedSummary(body);
      if (summary) {
        track('plan_created', { template_version: templateVersionLabel(summary.generatorVersion), duration_weeks: summary.weeks });
      }
      return { error: null, code: 'ok', summary: planSummaryOf(body) };
    }
    return resultFor(await errorCodeOf(response.error));
  } catch {
    return (await replacedPlanAfterTimeout(previous)) ?? connectionResult;
  }
}
