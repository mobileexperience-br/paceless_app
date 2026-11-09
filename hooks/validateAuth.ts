import { normalizeName } from '@/lib/nameClean';
import { visibleLength } from '@/lib/visibleText';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_MIN_LENGTH = 2;
const NAME_MAX_LENGTH = 60;

export function validateEmail(email: string): string | null {
  return emailPattern.test(email.trim()) ? null : 'Informe um e-mail válido.';
}

export interface CredentialError {
  field: 'email' | 'password' | null;
  message: string;
}

export function validateCredentials(email: string, password: string): CredentialError | null {
  if (email.trim() === '' && password === '') {
    return { field: null, message: 'Informe e-mail e senha.' };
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

export const invalidNameMessage = 'Informe um nome válido.';

const forbiddenNameCharacters =
  /[\p{Cc}\u061C\u180E\u200B\u200E\u200F\u202A-\u202E\u2060-\u206F\uFEFF\uE000-\uF8FF\u{F0000}-\u{10FFFF}\u{E0000}-\u{E007F}]/u;
const letter = /\p{L}/u;

export function validateName(value: string): string | null {
  const name = normalizeName(value);
  if (forbiddenNameCharacters.test(name) || !letter.test(name)) {
    return invalidNameMessage;
  }
  if (visibleLength(name) < NAME_MIN_LENGTH || name.length > NAME_MAX_LENGTH) {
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
