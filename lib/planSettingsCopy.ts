import { formatLongDate } from '@/lib/planCalendar';
import type { ConfirmOptions } from '@/providers/DialogProvider';

export function restartConfirmOptions(restartsPlan: boolean, nextStart: string | null): ConfirmOptions {
  const start = nextStart ? ` O novo plano começa em ${formatLongDate(nextStart).toLowerCase()}.` : '';
  return {
    title: restartsPlan ? 'Refazer o plano?' : 'Salvar configurações?',
    message: restartsPlan
      ? `O progresso da semana do plano será reiniciado. Suas atividades registradas continuam salvas.${start}`
      : `Seu plano será atualizado.${start}`,
    confirmLabel: 'Salvar',
    cancelLabel: 'Cancelar',
  };
}

export const downgradeConfirmOptions: ConfirmOptions = {
  title: 'Reduzir o plano?',
  message: 'Algumas semanas do seu plano deixam de estar liberadas no plano gratuito.',
  confirmLabel: 'Reduzir plano',
  cancelLabel: 'Cancelar',
  destructive: true,
};
