import { supabase } from '@/lib/supabase';
import { withTimeout } from '@/lib/timeout';
import { classifySaveError, classifyThrown, isTimeoutError, type PersonalSaveResult } from '@/lib/personalSaveError';
import type { ProfileRow } from '@/types/database';

export type PersonalPatch = Partial<Pick<ProfileRow, 'birth_date' | 'sex' | 'height_cm' | 'weight_kg'>>;

export async function savePersonalData(userId: string, patch: PersonalPatch): Promise<PersonalSaveResult> {
  if (!supabase) return 'failed';
  try {
    const result = await withTimeout(supabase.from('profiles').update(patch).eq('id', userId).select('id'));
    if (result.error) return classifySaveError(result.error);
    const rows: unknown = result.data;
    return Array.isArray(rows) && rows.length > 0 ? 'saved' : 'failed';
  } catch (caught: unknown) {
    return isTimeoutError(caught) ? 'uncertain' : classifyThrown(caught);
  }
}

export async function saveOwnCpf(cpf: string): Promise<PersonalSaveResult> {
  if (!supabase) return 'failed';
  try {
    const result = await withTimeout(supabase.rpc('set_own_cpf', { p_cpf: cpf }));
    return result.error ? classifySaveError(result.error) : 'saved';
  } catch (caught: unknown) {
    return isTimeoutError(caught) ? 'uncertain' : classifyThrown(caught);
  }
}
