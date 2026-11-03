import { useRouter } from 'expo-router';
import { useDialog } from '@/hooks/useDialog';
import { useHardwareBack } from '@/hooks/useHardwareBack';
import type { PerceivedEffort } from '@/lib/activities';
import { savePerceivedEffort } from '@/lib/saveEffort';

interface SummaryExitOptions {
  failed: boolean;
  discardSession: () => Promise<void>;
  activityId: string | null;
  unsavedEffort: { current: PerceivedEffort | null };
}

export function useSummaryExit({
  failed,
  discardSession,
  activityId,
  unsavedEffort,
}: SummaryExitOptions): () => Promise<void> {
  const router = useRouter();
  const { confirm } = useDialog();

  const exit = async (): Promise<void> => {
    if (failed) {
      const discard = await confirm({
        title: 'Descartar treino?',
        message: 'Este treino não foi salvo e será perdido.',
        confirmLabel: 'Descartar',
        cancelLabel: 'Voltar',
        destructive: true,
        tone: 'dark',
      });
      if (!discard) return;
      await discardSession();
    }
    const pendingEffort = unsavedEffort.current;
    if (activityId !== null && pendingEffort !== null) await savePerceivedEffort(activityId, pendingEffort);
    router.dismissAll();
    router.replace('/');
  };

  useHardwareBack(() => void exit());
  return exit;
}
