import { useCallback, useState } from 'react';
import { track } from '@/lib/analytics';
import { templateVersionLabel } from '@/lib/analyticsRules';
import { isRecord } from '@/lib/activities';
import { localToday } from '@/lib/planDates';
import { supabase } from '@/lib/supabase';

export type GenerateCode = 'ok' | 'level_not_supported' | 'profile_incomplete' | 'rate_limited' | 'failed';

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
const incompleteProfileError = 'Complete as configurações do plano para gerar seus treinos.';
const levelNotSupportedError = 'Seu plano ainda não está disponível para o seu nível.';

const failedResult: GeneratePlanResult = { error: regenerationError, code: 'failed', summary: null };

interface JsonReadable {
  json: () => Promise<unknown>;
}

function isJsonReadable(value: unknown): value is JsonReadable {
  return typeof value === 'object' && value !== null && 'json' in value && typeof value.json === 'function';
}

async function errorCodeOf(error: unknown): Promise<string | null> {
  if (typeof error !== 'object' || error === null || !('context' in error)) return null;
  const { context } = error;
  if (!isJsonReadable(context)) return null;
  const body: unknown = await context.json().catch(() => null);
  if (typeof body !== 'object' || body === null || !('error' in body)) return null;
  return typeof body.error === 'string' ? body.error : null;
}

function resultFor(code: string | null): GeneratePlanResult {
  if (code === 'level_not_supported') return { error: levelNotSupportedError, code: 'level_not_supported', summary: null };
  if (code === 'profile_incomplete') return { error: incompleteProfileError, code: 'profile_incomplete', summary: null };
  if (code === 'rate_limited') return { error: regenerationError, code: 'rate_limited', summary: null };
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

function generatedSummary(body: unknown): { weeks: number; generatorVersion: unknown } | null {
  if (!isRecord(body) || body['status'] !== 'generated') return null;
  const weeks = body['weeks'];
  return typeof weeks === 'number' ? { weeks, generatorVersion: body['generatorVersion'] } : null;
}

export function useGeneratePlan(): UseGeneratePlan {
  const [generating, setGenerating] = useState(false);

  const generate = useCallback(async (force = false): Promise<GeneratePlanResult> => {
    if (!supabase) return failedResult;
    setGenerating(true);
    try {
      const response = await supabase.functions.invoke('generate-plan', {
        body: { startDate: localToday(), force },
      });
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
      return failedResult;
    } finally {
      setGenerating(false);
    }
  }, []);

  return { generating, generate };
}
