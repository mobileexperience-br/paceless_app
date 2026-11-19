import { useCallback } from 'react';
import { joinEvent } from '@/lib/corraApi';
import { cancelEvent, leaveEvent } from '@/lib/corraQueries';
import { useCorraAction } from '@/hooks/useCorraLoad';
import { useDialog } from '@/hooks/useDialog';

export interface UseCorraEventActions {
  busy: boolean;
  join: () => Promise<void>;
  leave: () => Promise<void>;
  cancel: () => Promise<void>;
}

export function useCorraEventActions(eventId: string, userId: string | null, reload: () => Promise<void>): UseCorraEventActions {
  const dialog = useDialog();
  const { busy, run } = useCorraAction();

  const perform = useCallback(
    async (action: () => Promise<void>): Promise<void> => {
      const result = await run(action);
      if (!result.ok) await dialog.alert({ title: 'Não foi possível concluir', message: result.message });
      await reload();
    },
    [run, dialog, reload],
  );

  const join = useCallback(() => perform(() => joinEvent(eventId)), [perform, eventId]);

  const leave = useCallback(async (): Promise<void> => {
    if (!userId) return;
    const ok = await dialog.confirm({ title: 'Sair do evento?', confirmLabel: 'Sair', destructive: true });
    if (ok) await perform(() => leaveEvent(eventId, userId));
  }, [dialog, perform, eventId, userId]);

  const cancel = useCallback(async (): Promise<void> => {
    const ok = await dialog.confirm({
      title: 'Cancelar o evento?',
      message: 'As pessoas confirmadas deixam de ver o evento na lista.',
      confirmLabel: 'Cancelar evento',
      cancelLabel: 'Voltar',
      destructive: true,
    });
    if (ok) await perform(() => cancelEvent(eventId));
  }, [dialog, perform, eventId]);

  return { busy, join, leave, cancel };
}
