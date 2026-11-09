import { useCallback, useRef, useState } from 'react';
import { useActivePlan } from '@/hooks/useActivePlan';
import { useGeneratePlan } from '@/hooks/useGeneratePlan';
import { useProfile } from '@/hooks/useProfile';
import { useSession } from '@/hooks/useSession';
import { draftFromProfile, draftsDiffer, draftsRegenerate, emptyPlanDraft, isPlanDraftComplete, isPlanDraftEligible, type PlanDraft } from '@/lib/planDraft';
import { localToday } from '@/lib/planDates';
import { firstSessionDate } from '@/lib/planCalendar';
import { planStartsOn } from '@/lib/planProgress';
import { runPlanSave, type SaveOutcome } from '@/lib/planSaveFlow';
import { settingsFromDraft, settingsFromProfile, writePlanSettings } from '@/lib/planSettingsSave';
import { OFFLINE_MESSAGE } from '@/lib/offlineMessage';
import { trainingDaysFor, trainingDaysForGroupChange, type TrainingDayComboId } from '@/lib/trainingDayCombos';
import { applyReminderSettings } from '@/lib/notificationSettings';
import { supabase } from '@/lib/supabase';
import type { ProfileRow } from '@/types/database';
import type { OnboardingAnswers } from '@/types/onboarding';

export interface UsePlanSettings {
  loading: boolean;
  draft: PlanDraft;
  dirty: boolean;
  complete: boolean;
  saving: boolean;
  regenerating: boolean;
  needsRegeneration: boolean;
  missingPlan: boolean;
  restartsPlan: boolean;
  regeneratesPlan: boolean;
  nextStart: string | null;
  error: string | null;
  setGoal: (value: OnboardingAnswers['goal']) => void;
  setLevel: (value: OnboardingAnswers['level']) => void;
  setDaysPerWeek: (value: OnboardingAnswers['daysPerWeek']) => void;
  setTrainingDays: (value: TrainingDayComboId) => void;
  setStrength: (value: OnboardingAnswers['strength']) => void;
  save: () => Promise<SaveOutcome>;
  confirmDowngrade: () => Promise<SaveOutcome>;
}

const saveError = 'Não foi possível salvar as configurações. Tente novamente.';
const revertError = 'Não foi possível salvar as configurações. Elas podem não ter sido revertidas: confira antes de tentar de novo.';

export function usePlanSettings(): UsePlanSettings {
  const { user } = useSession();
  const userId = user?.id ?? null;
  const { profile, loading: profileLoading, refresh } = useProfile();
  const { generate, generating: regenerating } = useGeneratePlan();
  const { plan, loading: planLoading, reload } = useActivePlan();
  const [source, setSource] = useState<{ profile: ProfileRow | null } | null>(null);
  const [initial, setInitial] = useState<PlanDraft | null>(null);
  const [draft, setDraft] = useState<PlanDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [needsRegeneration, setNeedsRegeneration] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const previousProfile = useRef<ProfileRow | null>(null);
  const pendingReminders = useRef(false);
  const missingPlan = !planLoading && plan === null;
  const today = localToday();
  const restartsPlan = plan !== null && planStartsOn(plan, today) === null;
  const nextStart = draft?.trainingDays ? firstSessionDate(today, trainingDaysFor(draft.trainingDays)) : null;

  if (!profileLoading && source?.profile !== profile) {
    const next = draftFromProfile(profile);
    setSource({ profile });
    setInitial(next);
    if (draft === null || !draftsDiffer(draft, initial)) setDraft(next);
  }

  const dirty = draft !== null && draftsDiffer(draft, initial);
  const complete = draft !== null && isPlanDraftComplete(draft) && isPlanDraftEligible(draft);
  const patch = useCallback((changes: Partial<PlanDraft>): void => {
    setError(null);
    setDraft((current) => (current ? { ...current, ...changes } : current));
  }, []);

  const setGoal = useCallback((value: OnboardingAnswers['goal']) => { patch({ goal: value }); }, [patch]);
  const setLevel = useCallback((value: OnboardingAnswers['level']) => { patch({ level: value }); }, [patch]);
  const setStrength = useCallback((value: OnboardingAnswers['strength']) => { patch({ strength: value }); }, [patch]);
  const setTrainingDays = useCallback((value: TrainingDayComboId) => { patch({ trainingDays: value }); }, [patch]);

  const setDaysPerWeek = useCallback((value: OnboardingAnswers['daysPerWeek']): void => {
    setError(null);
    setDraft((current) => {
      if (!current) return current;
      const trainingDays = trainingDaysForGroupChange(current.trainingDays, initial?.trainingDays ?? null, value);
      return { ...current, daysPerWeek: value, trainingDays };
    });
  }, [initial]);

  const rollback = useCallback(async (): Promise<boolean> => {
    const previous = previousProfile.current;
    if (!userId || previous === null) return false;
    const restored = draftFromProfile(previous);
    if ((await writePlanSettings(userId, settingsFromProfile(previous))) !== 'saved') {
      setInitial(restored);
      return false;
    }
    setDraft(restored);
    setInitial(restored);
    await refresh();
    return true;
  }, [userId, refresh]);

  const runRegeneration = useCallback(async (force: boolean): Promise<SaveOutcome> => {
    setError(null);
    const regeneration = await generate(force);
    if (regeneration.code === 'downgrade_requires_confirmation') {
      setNeedsRegeneration(true);
      setError(regeneration.error);
      return 'downgrade_pending';
    }
    if (regeneration.code === 'level_not_supported') {
      pendingReminders.current = false;
      const reverted = await rollback();
      setNeedsRegeneration(false);
      setError(reverted ? regeneration.error : revertError);
      return 'failed';
    }
    if (regeneration.error) {
      setNeedsRegeneration(true);
      setError(regeneration.error);
      return 'regeneration_failed';
    }
    setNeedsRegeneration(false);
    const shouldApplyReminders = pendingReminders.current;
    pendingReminders.current = false;
    if (shouldApplyReminders && userId) await applyReminderSettings(userId);
    await reload();
    return 'saved';
  }, [generate, reload, rollback, userId]);

  const regenerate = useCallback(async (force: boolean): Promise<SaveOutcome> => {
    setSaving(true);
    try {
      return await runRegeneration(force);
    } finally {
      setSaving(false);
    }
  }, [runRegeneration]);

  const save = useCallback(async (): Promise<SaveOutcome> => {
    const days = draft?.trainingDays ?? null;
    if (!draft || days === null || !complete) return 'failed';
    if (!supabase || !userId) {
      setError('Serviço não configurado.');
      return 'failed';
    }
    if (!dirty) {
      previousProfile.current = null;
      pendingReminders.current = true;
      return regenerate(false);
    }
    setSaving(true);
    setError(null);
    previousProfile.current = profile;
    try {
      return await runPlanSave({
        persist: async (): Promise<boolean> => {
          const write = await writePlanSettings(userId, settingsFromDraft(draft, days));
          if (write !== 'saved') {
            setError(write === 'offline' ? OFFLINE_MESSAGE : saveError);
            return false;
          }
          setInitial(draft);
          pendingReminders.current = true;
          return true;
        },
        regenerate: () => regenerate(false),
        refresh,
      });
    } finally {
      setSaving(false);
    }
  }, [draft, complete, dirty, userId, profile, refresh, regenerate]);

  const confirmDowngrade = useCallback((): Promise<SaveOutcome> => runPlanSave({ regenerate: () => regenerate(true), refresh }), [regenerate, refresh]);

  return {
    loading: profileLoading || draft === null,
    draft: draft ?? emptyPlanDraft,
    dirty,
    complete,
    saving,
    regenerating,
    needsRegeneration,
    missingPlan,
    restartsPlan,
    regeneratesPlan: needsRegeneration || (dirty && draftsRegenerate(initial, draft)),
    nextStart,
    error,
    setGoal,
    setLevel,
    setDaysPerWeek,
    setTrainingDays,
    setStrength,
    save,
    confirmDowngrade,
  };
}
