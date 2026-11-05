import { visibleLength } from '@/lib/visibleText';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_MIN_LENGTH = 2;
const NAME_MAX_LENGTH = 60;

export function validateEmail(email: string): string | null {
  return emailPattern.test(email.trim()) ? null : 'Informe um e-mail válido.';
}

export function validateCredentials(email: string, password: string): string | null {
  if (email.trim() === '' && password === '') {
    return 'Informe e-mail e senha.';
  }
  const invalidEmail = validateEmail(email);
  if (invalidEmail) {
    return invalidEmail;
  }
  if (password.length < 6) {
    return 'A senha deve ter pelo menos 6 caracteres.';
  }
  return null;
}

export const invalidNameMessage = 'Informe um nome válido.';

export function validateName(value: string): string | null {
  const trimmed = value.trim();
  if (/\p{Cc}/u.test(trimmed)) {
    return invalidNameMessage;
  }
  if (visibleLength(value) < NAME_MIN_LENGTH || trimmed.length > NAME_MAX_LENGTH) {
    return `O nome deve ter entre ${NAME_MIN_LENGTH.toString()} e ${NAME_MAX_LENGTH.toString()} caracteres.`;
  }
  return null;
}

export type SignUpField = 'name' | 'email' | 'password';

export interface SignUpFieldError {
  field: SignUpField;
  message: string;
}

export function validateSignUp(name: string, email: string, password: string): SignUpFieldError | null {
  const invalidName = validateName(name);
  if (invalidName) {
    return { field: 'name', message: invalidName };
  }
  const invalidEmail = validateEmail(email);
  if (invalidEmail) {
    return { field: 'email', message: invalidEmail };
  }
  if (password.length < 6) {
    return { field: 'password', message: 'A senha deve ter pelo menos 6 caracteres.' };
  }
  return null;
}

export function validateNewPassword(password: string, confirmation: string): string | null {
  if (password.length < 6) {
    return 'A senha deve ter pelo menos 6 caracteres.';
  }
  if (password !== confirmation) {
    return 'As senhas não coincidem.';
  }
  return null;
}
