import { formatLongDate } from '@/lib/planCalendar';
import type { ConfirmOptions } from '@/providers/DialogProvider';

export function restartConfirmOptions(restartsPlan: boolean, nextStart: string | null): ConfirmOptions {
  const start = nextStart ? ` O novo plano começa em ${formatLongDate(nextStart).toLowerCase()}.` : '';
  return {
    title: restartsPlan ? 'Refazer o plano?' : 'Salvar configurações?',
    message: restartsPlan
      ? `Ao salvar, o progresso da semana atual será reiniciado.${start}`
      : `Seu plano será atualizado.${start}`,
    confirmLabel: 'Salvar',
    cancelLabel: 'Cancelar',
    destructive: restartsPlan,
  };
}
