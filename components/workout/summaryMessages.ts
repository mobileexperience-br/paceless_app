import type { SummaryStatus } from '@/lib/workoutSummary';

export const statusMessages: Record<SummaryStatus, string> = {
  saved: 'Treino salvo',
  saved_unlinked: 'Treino salvo, mas sem vínculo com o plano.',
  queued: 'Treino guardado. Será enviado quando houver conexão.',
  failed: 'Não foi possível guardar o treino. Toque em tentar de novo para salvá-lo.',
};
