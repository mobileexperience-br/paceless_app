import { useRouter } from 'expo-router';
import { useDialog } from '@/hooks/useDialog';

interface SummaryExitOptions {
  failed: boolean;
  discardSession: () => Promise<void>;
}

export function useSummaryExit({ failed, discardSession }: SummaryExitOptions): () => Promise<void> {
  const router = useRouter();
  const { confirm } = useDialog();

  return async (): Promise<void> => {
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
    router.dismissAll();
    router.replace('/');
  };
}
