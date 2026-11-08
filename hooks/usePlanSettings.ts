import { useCallback, useRef, useState } from 'react';
import { useActivePlan } from '@/hooks/useActivePlan';
import { useGeneratePlan } from '@/hooks/useGeneratePlan';
import { useProfile } from '@/hooks/useProfile';
import { useSession } from '@/hooks/useSession';
import { draftFromProfile, draftsDiffer, emptyPlanDraft, isPlanDraftComplete, isPlanDraftEligible, type PlanDraft } from '@/lib/planDraft';
import { localToday } from '@/lib/planDates';
import { firstSessionDate } from '@/lib/planCalendar';
import { planStartsOn } from '@/lib/planProgress';
import { settingsFromDraft, settingsFromProfile, writePlanSettings } from '@/lib/planSettingsSave';
import { comboGroup, trainingDaysFor, type TrainingDayComboId } from '@/lib/trainingDayCombos';
import { offerReminderPermission, syncReminders } from '@/lib/notificationSettings';
import { registerPushToken } from '@/lib/pushTokens';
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

export type SaveOutcome = 'saved' | 'regeneration_failed' | 'downgrade_pending' | 'failed';

const saveError = 'Não foi possível salvar as configurações. Tente novamente.';
const revertError = 'Não foi possível salvar as configurações. Elas podem não ter sido revertidas: confira antes de tentar de novo.';

async function applyReminderSettings(userId: string, reminderDays: readonly number[]): Promise<void> {
  const permission = await offerReminderPermission(userId, reminderDays);
  if (permission === 'granted') void registerPushToken(userId);
  await syncReminders(userId, reminderDays).catch(() => undefined);
}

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
  const pendingReminderDays = useRef<readonly number[] | null>(null);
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
      const keep = current.trainingDays !== null && comboGroup(current.trainingDays) === value;
      return { ...current, daysPerWeek: value, trainingDays: keep ? current.trainingDays : null };
    });
  }, []);

  const rollback = useCallback(async (): Promise<boolean> => {
    const previous = previousProfile.current;
    if (!userId || previous === null) return false;
    const restored = draftFromProfile(previous);
    if (!(await writePlanSettings(userId, settingsFromProfile(previous)))) {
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
      pendingReminderDays.current = null;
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
    const reminderDays = pendingReminderDays.current;
    pendingReminderDays.current = null;
    if (reminderDays !== null && userId) await applyReminderSettings(userId, reminderDays);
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
      pendingReminderDays.current = trainingDaysFor(days);
      return regenerate(false);
    }
    setSaving(true);
    setError(null);
    previousProfile.current = profile;
    try {
      if (!(await writePlanSettings(userId, settingsFromDraft(draft, days)))) {
        setError(saveError);
        return 'failed';
      }
      setInitial(draft);
      await refresh();
      pendingReminderDays.current = trainingDaysFor(days);
      return await regenerate(false);
    } finally {
      setSaving(false);
    }
  }, [draft, complete, dirty, userId, profile, refresh, regenerate]);

  const confirmDowngrade = useCallback((): Promise<SaveOutcome> => regenerate(true), [regenerate]);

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
