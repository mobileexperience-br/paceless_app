import type { ReportReason } from '@/types/corra';

export const CORRA_NAME = 'Corra Junto';

export const corraErrorCodes = [
  'feature_disabled',
  'not_adult',
  'not_active',
  'verification_required',
  'event_full',
  'event_unavailable',
  'invite_unavailable',
  'limit_reached',
  'blocked',
  'content_rejected',
  'rate_limited',
  'invalid_body',
  'invalid_time',
  'different_city',
  'phone_missing',
  'phone_banned',
  'premium_required',
  'city_cooldown',
  'offline',
  'unexpected',
] as const;

export type CorraErrorCode = (typeof corraErrorCodes)[number];

export const corraErrorMessages: Record<CorraErrorCode, string> = {
  feature_disabled: `O ${CORRA_NAME} ainda não está disponível.`,
  not_adult: `O ${CORRA_NAME} é só para maiores de 18 anos.`,
  not_active: 'Seu perfil do Corra Junto não está ativo.',
  verification_required: 'Para criar eventos, confirme seu telefone primeiro.',
  event_full: 'Este evento já está lotado.',
  event_unavailable: 'Este evento não está mais disponível.',
  invite_unavailable: 'Este convite não está mais disponível.',
  limit_reached: 'Você atingiu o limite por agora. Tente novamente mais tarde.',
  blocked: 'Não é possível interagir com esta pessoa.',
  content_rejected: 'O texto tem palavras que não são permitidas. Revise e tente de novo.',
  rate_limited: 'Muitas ações em pouco tempo. Aguarde alguns minutos.',
  invalid_body: 'Confira os dados e tente novamente.',
  invalid_time: 'Escolha um horário entre 2 horas e alguns dias a partir de agora.',
  different_city: 'Vocês precisam estar na mesma cidade.',
  phone_missing: 'Confirme um número de telefone na sua conta para continuar.',
  phone_banned: 'Este telefone não pode usar o Corra Junto.',
  premium_required: 'Recurso disponível no Premium.',
  city_cooldown: 'Você trocou de cidade há pouco. Dá para trocar de novo 30 dias depois da última troca.',
  offline: 'Sem conexão. Verifique sua internet e tente de novo.',
  unexpected: 'Algo deu errado. Tente novamente.',
};

export function isCorraErrorCode(value: unknown): value is CorraErrorCode {
  return corraErrorCodes.some((code) => code === value);
}

export function corraErrorMessage(code: string | null): string {
  return isCorraErrorCode(code) ? corraErrorMessages[code] : corraErrorMessages.unexpected;
}

export const reportReasonLabels: Record<ReportReason, string> = {
  harassment: 'Assédio',
  violence: 'Ameaça ou violência',
  minor: 'Parece menor de idade',
  fake: 'Perfil falso',
  spam: 'Spam ou propaganda',
  other: 'Outro motivo',
};

export const conductSummary: readonly string[] = [
  'Encontros só em locais públicos e movimentados.',
  'Respeito sempre: assédio, ameaça ou preconceito levam a banimento.',
  'Nada de pedir contato pessoal, dinheiro ou fotos.',
  'Denuncie qualquer situação estranha. A equipe revisa em até 24 horas.',
];

export const emptyEventsCopy = {
  title: 'Ainda não há eventos na sua cidade',
  description: 'Crie o primeiro ou peça para ser avisado quando surgir um evento perto.',
  create: 'Criar o primeiro evento',
  watch: 'Me avise quando houver evento perto',
  watching: 'Você será avisado',
} as const;
