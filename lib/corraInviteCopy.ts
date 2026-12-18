import type { InviteStatus } from '@/types/corra';

export const inviteStatusLabels: Record<InviteStatus, string> = {
  pending: 'Aguardando',
  accepted: 'Aceito',
  declined: 'Recusado',
  cancelled: 'Cancelado',
  expired: 'Expirado',
  done: 'Concluído',
};
