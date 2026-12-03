import { useMemo, type ReactElement } from 'react';
import { CircleHelp, Flag, type LucideIcon } from 'lucide-react-native';
import { useDialog } from '@/hooks/useDialog';
import { palettes, sizes } from '@/theme';
import { launchResumeChoice, type LaunchResumeChoice } from '@/lib/launchResume';

interface WorkoutDialogs {
  confirmDiscard: (onConfirm: () => void, onCancel?: () => void) => void;
  confirmStop: (onConfirm: () => void, onCancel: () => void) => Promise<void>;
  showGpsHelp: () => void;
  askResume: () => Promise<boolean>;
  askLaunchResume: (message: string) => Promise<LaunchResumeChoice>;
}

const gpsHelpMessage = [
  'Fique ao ar livre, com céu aberto, e aguarde alguns segundos até o sinal estabilizar.',
  'Mantenha a localização ativada e permita o acesso ao Paceless durante o treino.',
  'Se a distância parar de contar com a tela bloqueada, desative a economia de bateria para o Paceless.',
  'O ritmo atual aparece após 100 m ou 30 s de treino.',
].join('\n\n');

function renderIcon(Icon: LucideIcon): ReactElement {
  return <Icon size={sizes.iconMd} color={palettes.dark.onPrimary} strokeWidth={sizes.iconStroke} />;
}

export function useWorkoutDialogs(): WorkoutDialogs {
  const { confirm, choose, alert } = useDialog();

  return useMemo(
    () => ({
      confirmDiscard: (onConfirm: () => void, onCancel?: () => void): void => {
        void confirm({
          title: 'Descartar treino?',
          message: 'O treino em andamento será descartado.',
          confirmLabel: 'Descartar',
          cancelLabel: 'Continuar',
          destructive: true,
          tone: 'dark',
        }).then((confirmed) => {
          if (confirmed) onConfirm();
          else onCancel?.();
        });
      },
      confirmStop: (onConfirm: () => void, onCancel: () => void): Promise<void> => {
        return confirm({
          title: 'Finalizar treino?',
          message: 'O treino será encerrado e salvo.',
          confirmLabel: 'Finalizar',
          cancelLabel: 'Continuar',
          icon: renderIcon(Flag),
          tone: 'dark',
        }).then((confirmed) => {
          if (confirmed) onConfirm();
          else onCancel();
        });
      },
      askResume: async (): Promise<boolean> => {
        const resume = await confirm({
          title: 'Retomar treino?',
          message: 'Você tem um treino em andamento que foi interrompido.',
          confirmLabel: 'Retomar treino',
          cancelLabel: 'Descartar',
          dismissable: false,
        });
        if (resume) return true;
        const discard = await confirm({
          title: 'Descartar treino?',
          message: 'O treino interrompido será descartado e não poderá ser recuperado.',
          confirmLabel: 'Descartar',
          cancelLabel: 'Voltar',
          destructive: true,
        });
        return !discard;
      },
      askLaunchResume: async (message: string): Promise<LaunchResumeChoice> => {
        const first = await choose({
          title: 'Treino interrompido',
          message,
          confirmLabel: 'Retomar treino',
          cancelLabel: 'Descartar',
        });
        if (first !== false) return launchResumeChoice(first, null);
        const discard = await choose({
          title: 'Descartar treino?',
          message: 'O treino interrompido será descartado e não poderá ser recuperado.',
          confirmLabel: 'Descartar',
          cancelLabel: 'Voltar',
          destructive: true,
        });
        return launchResumeChoice(first, discard);
      },
      showGpsHelp: (): void => {
        void alert({
          title: 'Ajuda com GPS',
          message: gpsHelpMessage,
          icon: renderIcon(CircleHelp),
          tone: 'dark',
        });
      },
    }),
    [confirm, choose, alert],
  );
}
