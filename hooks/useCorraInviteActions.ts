import { useCallback } from 'react';
import { respondInvite, type InviteDecision } from '@/lib/corraApi';
import { confirmInvite } from '@/lib/corraSocialQueries';
import { useCorraAction } from '@/hooks/useCorraLoad';
import { useDialog } from '@/hooks/useDialog';
import type { Invite } from '@/types/corra';

export interface UseCorraInviteActions {
  busy: boolean;
  respond: (decision: InviteDecision) => Promise<void>;
  confirmRun: () => Promise<void>;
}

export function useCorraInviteActions(invite: Invite | null, userId: string | null, reload: () => Promise<void>): UseCorraInviteActions {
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

  const respond = useCallback(
    async (decision: InviteDecision): Promise<void> => {
      if (!invite) return;
      if (decision !== 'accepted') {
        const ok = await dialog.confirm({
          title: decision === 'declined' ? 'Recusar convite?' : 'Cancelar convite?',
          confirmLabel: decision === 'declined' ? 'Recusar' : 'Cancelar convite',
          cancelLabel: 'Voltar',
          destructive: true,
        });
        if (!ok) return;
      }
      await perform(() => respondInvite(invite.id, decision));
    },
    [invite, dialog, perform],
  );

  const confirmRun = useCallback(async (): Promise<void> => {
    if (!invite || !userId) return;
    await perform(() => confirmInvite(invite, userId));
  }, [invite, userId, perform]);

  return { busy, respond, confirmRun };
}
