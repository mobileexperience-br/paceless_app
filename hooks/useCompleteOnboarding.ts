import { useCallback, useState } from 'react';
import { useActivePlan } from '@/hooks/useActivePlan';
import { useGeneratePlan, type PlanSummary } from '@/hooks/useGeneratePlan';
import { useProfile } from '@/hooks/useProfile';
import { useSession } from '@/hooks/useSession';
import { track } from '@/lib/analytics';
import { answersFromProfile, pendingRequiredStep } from '@/lib/onboardingProgress';
import { isPersonalComplete } from '@/lib/personalCompletion';
import { offerReminderPermission, planReminderDays, syncReminders } from '@/lib/notificationSettings';
import { registerPushToken } from '@/lib/pushTokens';
import { parseProfileRow } from '@/lib/profileRow';
import { supabase } from '@/lib/supabase';
import { withTimeout } from '@/lib/timeout';
import { personalStepKey, type OnboardingFlowKey } from '@/types/onboarding';
import type { ProfileRow } from '@/types/database';

export type CompletionStatus = 'idle' | 'generating' | 'ready' | 'unavailable' | 'incomplete' | 'failed';

interface UseCompleteOnboarding {
  status: CompletionStatus;
  error: string | null;
  summary: PlanSummary | null;
  missingStep: OnboardingFlowKey;
  run: () => Promise<void>;
}

const completionError = 'Não foi possível concluir. Tente novamente.';
const freshProfileColumns =
  'id,created_at,updated_at,goal,level,days_per_week,training_days,strength,birth_date,sex,height_cm,weight_kg';

async function readFreshProfile(userId: string): Promise<ProfileRow | null> {
  if (!supabase) return null;
  try {
    const result = await withTimeout(supabase.from('profiles').select(freshProfileColumns).eq('id', userId).maybeSingle());
    return result.error ? null : parseProfileRow(result.data);
  } catch {
    return null;
  }
}

function missingRequiredStep(profile: ProfileRow): OnboardingFlowKey | null {
  const pending = pendingRequiredStep(answersFromProfile(profile));
  if (pending !== null) return pending;
  return isPersonalComplete(profile) ? null : personalStepKey;
}

export function useCompleteOnboarding(): UseCompleteOnboarding {
  const { user } = useSession();
  const userId = user?.id ?? null;
  const { refresh, applyLocal } = useProfile();
  const { reload } = useActivePlan();
  const { generate } = useGeneratePlan();
  const [status, setStatus] = useState<CompletionStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<PlanSummary | null>(null);
  const [missingStep, setMissingStep] = useState<OnboardingFlowKey>('goal');

  const markCompleted = useCallback(async (): Promise<string | null> => {
    if (!supabase || userId === null) return null;
    const completedAt = new Date().toISOString();
    try {
      const result = await withTimeout(
        supabase.from('profiles').update({ onboarding_completed_at: completedAt }).eq('id', userId).select('id'),
      );
      const rows: unknown = result.data;
      return !result.error && Array.isArray(rows) && rows.length > 0 ? completedAt : null;
    } catch {
      return null;
    }
  }, [userId]);

  const remindIfReady = useCallback(
    async (): Promise<void> => {
      if (userId === null) return;
      const days = await planReminderDays();
      if (days === null) return;
      const permission = await offerReminderPermission(userId, days).catch(() => null);
      if (permission === 'granted') void registerPushToken(userId);
      await syncReminders(userId, days).catch(() => undefined);
    },
    [userId],
  );

  const run = useCallback(async (): Promise<void> => {
    setStatus('generating');
    setError(null);
    const fresh = userId === null ? null : await readFreshProfile(userId);
    if (fresh === null) {
      setStatus('failed');
      setError(completionError);
      return;
    }
    const missing = missingRequiredStep(fresh);
    if (missing !== null) {
      setMissingStep(missing);
      setStatus('incomplete');
      return;
    }
    const result = await generate();
    setSummary(result.summary);
    if (result.code === 'profile_incomplete') {
      setStatus('incomplete');
      return;
    }
    const target: CompletionStatus | null =
      result.code === 'ok' ? 'ready' : result.code === 'level_not_supported' ? 'unavailable' : null;
    if (target === null) {
      setStatus('failed');
      setError(result.error);
      return;
    }
    const completedAt = await markCompleted();
    if (completedAt === null) {
      setStatus('failed');
      setError(completionError);
      return;
    }
    applyLocal({ onboarding_completed_at: completedAt });
    await refresh();
    if (fresh.goal && fresh.level && fresh.days_per_week) {
      track('onboarding_completed', { goal: fresh.goal, level: fresh.level, days_count: fresh.training_days.length });
    }
    if (target === 'ready') {
      await reload();
      await remindIfReady();
    }
    setStatus(target);
  }, [applyLocal, generate, markCompleted, refresh, reload, remindIfReady, userId]);

  return { status, error, summary, missingStep, run };
}
