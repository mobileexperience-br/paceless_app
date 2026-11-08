import type { WatchFailure, WatchProvider, WatchReturnReason } from '@/types/watch';

export interface WatchProviderInfo {
  id: WatchProvider;
  label: string;
  description: string;
  exportsWorkouts: boolean;
  comingSoon: boolean;
}

export const watchProviders: readonly WatchProviderInfo[] = [
  {
    id: 'garmin',
    label: 'Garmin',
    description: 'Importa seus treinos de corrida e caminhada e envia treinos do plano para o relógio.',
    exportsWorkouts: true,
    comingSoon: false,
  },
  {
    id: 'polar',
    label: 'Polar',
    description: 'Importa seus treinos de corrida e caminhada do Polar Flow.',
    exportsWorkouts: false,
    comingSoon: false,
  },
  {
    id: 'coros',
    label: 'COROS',
    description: 'Importa seus treinos de corrida e caminhada da COROS.',
    exportsWorkouts: false,
    comingSoon: true,
  },
];

export const APPLE_WATCH_NOTE = 'O Apple Watch continua em Dispositivos conectados, pelo Apple Saúde.';
export const NOT_CONFIGURED_LABEL = 'Integração não configurada';
export const NO_ACTIVITY_LABEL = 'Nenhuma atividade recebida ainda';
export const RECONNECT_LABEL = 'Conexão expirou. Conecte de novo.';

const failureMessages: Record<WatchFailure, string> = {
  not_configured: NOT_CONFIGURED_LABEL,
  permission_missing: 'Permissão de envio de treinos não liberada na sua conta Garmin. Ative em Garmin Connect e tente de novo.',
  reconnect_required: RECONNECT_LABEL,
  not_connected: 'Conecte o relógio antes de enviar o treino.',
  not_supported: 'Esta marca ainda não recebe treinos pelo Paceless.',
  offline: 'Sem conexão. Verifique sua internet e tente novamente.',
  unknown: 'Não foi possível concluir agora. Tente novamente em instantes.',
};

export function failureMessage(failure: WatchFailure): string {
  return failureMessages[failure];
}

const returnMessages: Record<WatchReturnReason, string> = {
  denied: 'Conexão cancelada.',
  expired_state: 'O pedido de conexão expirou. Tente conectar de novo.',
  polar_consent: 'Aceite os termos no Polar Flow e tente de novo.',
  not_configured: NOT_CONFIGURED_LABEL,
  unknown: 'Não foi possível conectar. Tente novamente.',
};

export function returnMessage(reason: WatchReturnReason): string {
  return returnMessages[reason];
}

export function lastSyncLabel(lastSyncAt: Date | null): string {
  if (lastSyncAt === null) return NO_ACTIVITY_LABEL;
  return `Última atividade em ${lastSyncAt.toLocaleDateString('pt-BR')}`;
}

export function sentLabel(provider: WatchProvider): string {
  const name = watchProviders.find((item) => item.id === provider)?.label ?? '';
  return `Enviado ao ${name}. Sincronize o relógio.`;
}
