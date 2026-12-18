import { useCallback } from 'react';
import { reportContent, type ReportInput } from '@/lib/corraApi';
import { useCorraAction } from '@/hooks/useCorraLoad';

export interface UseCorraReport {
  busy: boolean;
  submit: (input: ReportInput) => Promise<string | null>;
}

export function useCorraReport(): UseCorraReport {
  const { busy, run } = useCorraAction();
  const submit = useCallback(
    async (input: ReportInput): Promise<string | null> => {
      const result = await run(() => reportContent(input));
      return result.ok ? null : result.message;
    },
    [run],
  );
  return { busy, submit };
}
