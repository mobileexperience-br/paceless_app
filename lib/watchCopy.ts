import type { WatchFailure, WatchProvider, WatchReturnReason } from '@/types/watch';

export interface WatchProviderInfo {
  id: WatchProvider;
  label: string;
  description: string;
  exportsWorkouts: boolean;
  live: boolean;
}

export const watchProviders: readonly WatchProviderInfo[] = [
  {
    id: 'garmin',
    label: 'Garmin',
    description: 'Importa seus treinos de corrida e caminhada e envia treinos do plano para o relógio.',
    exportsWorkouts: true,
    live: true,
  },
  {
    id: 'polar',
    label: 'Polar',
    description: 'Importa seus treinos de corrida e caminhada do Polar Flow.',
    exportsWorkouts: false,
    live: false,
  },
  {
    id: 'coros',
    label: 'COROS',
    description: 'Importa seus treinos de corrida e caminhada da COROS.',
    exportsWorkouts: false,
    live: false,
  },
];

export const liveWatchProviders: readonly WatchProviderInfo[] = watchProviders.filter((item) => item.live);

export const NOT_CONFIGURED_LABEL = 'Integração indisponível no momento. Tente mais tarde.';
export const RECONNECT_LABEL = 'A conexão expirou. Conecte de novo para voltar a importar.';
export const CONNECTING_LABEL = 'Abrindo o Garmin Connect...';
export const LOADING_LABEL = 'Carregando...';
export const CONFIRMING_LABEL = 'Confirmando conexão...';
export const AWAITING_FIRST_LABEL = 'Conectado. Aguardando a primeira atividade.';
export const AWAITING_FIRST_HINT = 'Faça um treino com o relógio e sincronize no app Garmin Connect.';
export const CONNECT_DIALOG_TITLE = 'Conectar ao Garmin';
export const CONNECT_DIALOG_MESSAGE = 'Você será levado ao Garmin Connect para autorizar. Se já estiver logado, basta confirmar.';
export const CONNECTED_BANNER = 'Garmin conectado. Seus próximos treinos vão chegar automaticamente.';
export const DISCONNECT_MESSAGE = 'O Paceless para de importar treinos do Garmin. Os dados que já estão no Garmin Connect continuam lá.';
export const APPLE_WATCH_PLATFORM_NOTE = 'Apple Watch: os treinos chegam pelo Apple Saúde, na seção abaixo.';
export const ANDROID_WATCH_PLATFORM_NOTE =
  'Outros relógios (Samsung, Xiaomi, Amazfit...): os treinos chegam pelo Health Connect, na seção abaixo.';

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

const HOUR_MS = 3600000;

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function relativeSyncLabel(date: Date, now: Date): string {
  const elapsed = now.getTime() - date.getTime();
  if (elapsed < HOUR_MS) return 'agora há pouco';
  if (elapsed < 24 * HOUR_MS) return `há ${Math.floor(elapsed / HOUR_MS)} h`;
  const yesterday = startOfDay(now) - 24 * HOUR_MS;
  if (startOfDay(date) === yesterday) return 'ontem';
  return `em ${pad(date.getDate())}/${pad(date.getMonth() + 1)}`;
}

export function importedCountLabel(count: number): string {
  return count === 1 ? '1 treino importado' : `${count} treinos importados`;
}

export function sentLabel(provider: WatchProvider): string {
  const name = watchProviders.find((item) => item.id === provider)?.label ?? '';
  return `Enviado ao ${name}. Sincronize o relógio.`;
}
