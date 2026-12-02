import { useCallback, useState } from 'react';
import { useProfile } from '@/hooks/useProfile';
import { useSession } from '@/hooks/useSession';
import { answersFromProfile, applyAnswer, pendingStep } from '@/lib/onboardingProgress';
import type { PersonalDraft } from '@/lib/personalDraft';
import { saveOnboardingStep } from '@/lib/onboardingSave';
import {
  onboardingFlowKeys,
  type OnboardingFlowKey,
  type PartialOnboardingAnswers,
} from '@/types/onboarding';

interface UseOnboarding {
  loading: boolean;
  stepIndex: number;
  stepCount: number;
  stepKey: OnboardingFlowKey;
  answers: PartialOnboardingAnswers;
  personalEdits: Partial<PersonalDraft>;
  setPersonalEdits: (edits: Partial<PersonalDraft>) => void;
  selected: string | null;
  isFirst: boolean;
  isLast: boolean;
  saving: boolean;
  error: string | null;
  answer: (value: string) => void;
  next: () => Promise<boolean>;
  back: () => void;
}

const lastIndex = onboardingFlowKeys.length - 1;
const saveError = 'Não foi possível salvar sua resposta. Tente novamente.';

export function useOnboarding(): UseOnboarding {
  const { user } = useSession();
  const userId = user?.id ?? null;
  const { profile, loading: profileLoading, refresh } = useProfile();
  const [initialized, setInitialized] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<PartialOnboardingAnswers>({});
  const [personalEdits, setPersonalEdits] = useState<Partial<PersonalDraft>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!initialized && !profileLoading && userId !== null) {
    const restored = answersFromProfile(profile);
    const pending = pendingStep(restored);
    const savedStrength = profile?.strength ?? undefined;
    const resumed = pending === 'strength' && savedStrength !== undefined ? { ...restored, strength: savedStrength } : restored;
    setInitialized(true);
    setAnswers(resumed);
    setStepIndex(pending === null ? lastIndex : onboardingFlowKeys.indexOf(pending));
  }

  const stepKey = onboardingFlowKeys[stepIndex] ?? 'goal';
  const selected = stepKey === 'personal' ? null : (answers[stepKey] ?? null);

  const answer = useCallback(
    (value: string): void => {
      setError(null);
      if (stepKey === 'personal') return;
      setAnswers((current) => applyAnswer(current, stepKey, value));
    },
    [stepKey],
  );

  const next = useCallback(async (): Promise<boolean> => {
    if (stepKey === 'personal' || selected === null || userId === null) return false;
    setSaving(true);
    setError(null);
    const saved = await saveOnboardingStep(userId, stepKey, answers);
    if (!saved) {
      setSaving(false);
      setError(saveError);
      return false;
    }
    await refresh();
    setSaving(false);
    setStepIndex((index) => (index === stepIndex && index < lastIndex ? index + 1 : index));
    return true;
  }, [answers, refresh, selected, stepIndex, stepKey, userId]);

  const back = useCallback((): void => {
    if (saving || stepIndex <= 0) return;
    setStepIndex(stepIndex - 1);
  }, [saving, stepIndex]);

  return {
    loading: profileLoading || !initialized,
    stepIndex,
    stepCount: onboardingFlowKeys.length,
    stepKey,
    answers,
    personalEdits,
    setPersonalEdits,
    selected,
    isFirst: stepIndex === 0,
    isLast: stepIndex === lastIndex,
    saving,
    error,
    answer,
    next,
    back,
  };
}
