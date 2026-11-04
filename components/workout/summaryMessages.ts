import type { QueuedOutcome } from '@/hooks/useQueuedSync';
import type { SummaryStatus } from '@/lib/workoutSummary';

export const queuedOutcomeStatus: Record<QueuedOutcome, SummaryStatus> = {
  synced: 'saved',
  synced_unlinked: 'saved_unlinked',
  dropped: 'failed',
};

export const statusMessages: Record<SummaryStatus, string> = {
  saved: 'Treino salvo',
  saved_unlinked: 'Treino salvo, mas sem vínculo com o plano.',
  queued: 'Treino guardado. Será enviado quando houver conexão.',
  quota: 'Limite diário de atividades atingido. O treino está guardado e será enviado quando o limite liberar.',
  failed: 'Não foi possível guardar o treino. Toque em tentar de novo para salvá-lo.',
};
