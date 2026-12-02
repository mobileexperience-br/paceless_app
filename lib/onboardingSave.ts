import { patchForStep } from '@/lib/onboardingPatch';
import { supabase } from '@/lib/supabase';
import { withTimeout } from '@/lib/timeout';
import type { OnboardingStepKey, PartialOnboardingAnswers } from '@/types/onboarding';

export async function saveOnboardingStep(
  userId: string,
  key: OnboardingStepKey,
  answers: PartialOnboardingAnswers,
): Promise<boolean> {
  const patch = patchForStep(key, answers);
  if (!supabase || !patch) return false;
  try {
    const result = await withTimeout(supabase.from('profiles').update(patch).eq('id', userId).select('id'));
    const rows: unknown = result.data;
    return !result.error && Array.isArray(rows) && rows.length > 0;
  } catch {
    return false;
  }
}
