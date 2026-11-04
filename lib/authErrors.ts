export const networkErrorMessage = 'Sem conexão. Tente novamente.';

export interface AuthErrorLike {
  message: string;
  code?: string | undefined;
}

const errorCodeMessages: Record<string, string> = {
  email_address_invalid: 'Informe um e-mail válido.',
  over_email_send_rate_limit: 'Muitas tentativas agora. Tente novamente em alguns minutos.',
  over_request_rate_limit: 'Muitas tentativas. Aguarde um instante e tente novamente.',
  user_already_exists: 'Este e-mail já está cadastrado.',
};

export function translateError(message: string, code?: string): string {
  const byCode = code === undefined ? undefined : errorCodeMessages[code];
  if (byCode !== undefined) {
    return byCode;
  }
  const text = message.toLowerCase();
  if (text.includes('invalid login credentials')) {
    return 'E-mail ou senha incorretos.';
  }
  if (text.includes('email not confirmed')) {
    return 'Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.';
  }
  if (text.includes('already registered')) {
    return 'Este e-mail já está cadastrado.';
  }
  if (text.includes('network') || text.includes('fetch')) {
    return networkErrorMessage;
  }
  if (text.includes('rate limit') || text.includes('too many') || text.includes('security purposes')) {
    return 'Muitas tentativas. Aguarde um instante e tente novamente.';
  }
  if (text.includes('password should be')) {
    return 'A senha deve ter pelo menos 6 caracteres.';
  }
  if (text.includes('invalid email') || text.includes('unable to validate email')) {
    return 'Informe um e-mail válido.';
  }
  return 'Não foi possível concluir. Tente novamente.';
}

