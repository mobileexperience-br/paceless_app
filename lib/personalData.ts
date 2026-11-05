import { personalLimits } from '@/types/personalData';

const CPF_LENGTH = 11;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

export function isValidCpf(value: string): boolean {
  if (!/^\d{11}$/.test(value) || /^(\d)\1{10}$/.test(value)) return false;
  const digits = value.split('').map(Number);
  const checkDigit = (length: number): number => {
    const total = digits
      .slice(0, length)
      .reduce((sum, digit, index) => sum + digit * (length + 1 - index), 0);
    const remainder = total % 11;
    return remainder < 2 ? 0 : 11 - remainder;
  };
  return checkDigit(9) === digits[9] && checkDigit(10) === digits[10];
}

export function maskCpf(value: string): string {
  const digits = onlyDigits(value).slice(0, CPF_LENGTH);
  const parts = [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6, 9)].filter(Boolean);
  const head = parts.join('.');
  return digits.length > 9 ? `${head}-${digits.slice(9)}` : head;
}

export function maskBirthDate(value: string): string {
  const digits = onlyDigits(value).slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/');
}

export function ageFromBirthDate(isoDate: string, today: Date = new Date()): number | null {
  const match = ISO_DATE.exec(isoDate);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const hadBirthday =
    today.getMonth() + 1 > month || (today.getMonth() + 1 === month && today.getDate() >= day);
  const age = today.getFullYear() - year - (hadBirthday ? 0 : 1);
  return age >= 0 ? age : null;
}

export function formatBirthDate(isoDate: string): string {
  const match = ISO_DATE.exec(isoDate);
  return match ? `${match[3] ?? ''}/${match[2] ?? ''}/${match[1] ?? ''}` : '';
}

export type BirthDateCheck =
  | { status: 'valid'; iso: string }
  | { status: 'impossible' }
  | { status: 'out_of_range' };

export function checkBirthDate(masked: string, today: Date = new Date()): BirthDateCheck {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(masked);
  if (!match) return { status: 'impossible' };
  const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(year, month - 1, day);
  const real =
    date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  if (!real) return { status: 'impossible' };
  const iso = `${match[3] ?? ''}-${match[2] ?? ''}-${match[1] ?? ''}`;
  const age = ageFromBirthDate(iso, today);
  if (age === null) return { status: 'impossible' };
  const inRange = age >= personalLimits.minAge && age <= personalLimits.maxAge;
  return inRange ? { status: 'valid', iso } : { status: 'out_of_range' };
}

export function parseBirthDate(masked: string, today: Date = new Date()): string | null {
  const check = checkBirthDate(masked, today);
  return check.status === 'valid' ? check.iso : null;
}

export type MeasureCheck<T> = { status: 'valid'; value: T } | { status: 'format' | 'out_of_range' };

export type WeightCheck = { status: 'valid'; value: number } | { status: 'format' | 'malformed' | 'out_of_range' };

export function checkHeightCm(text: string): MeasureCheck<number> {
  const trimmed = text.trim();
  if (!/^\d{3}$/.test(trimmed)) return { status: 'format' };
  const value = Number(trimmed);
  const inRange = value >= personalLimits.minHeightCm && value <= personalLimits.maxHeightCm;
  return inRange ? { status: 'valid', value } : { status: 'out_of_range' };
}

export function maskWeightKg(value: string): string {
  const cleaned = value.replace(/[^\d.,]/g, '');
  const separator = cleaned.search(/[.,]/);
  if (separator === -1) return cleaned.slice(0, 3);
  const whole = cleaned.slice(0, separator).slice(0, 3);
  const fraction = cleaned.slice(separator + 1).replace(/[.,]/g, '').slice(0, 1);
  return `${whole},${fraction}`;
}

const leadingSeparator = /^[.,]/;
const multipleSeparators = /[.,].*[.,]/;
const trailingSeparator = /[.,]$/;

export function checkWeightKg(text: string): WeightCheck {
  const trimmed = text.trim();
  if (leadingSeparator.test(trimmed) || multipleSeparators.test(trimmed)) return { status: 'malformed' };
  const normalized = trimmed.replace(trailingSeparator, '').replace(',', '.');
  const decimals = /^\d+\.(\d+)$/.exec(normalized)?.[1];
  if (decimals !== undefined && decimals.length > 1) return { status: 'format' };
  if (!/^\d+(\.\d)?$/.test(normalized)) return { status: 'format' };
  const value = Number(normalized);
  const inRange = value >= personalLimits.minWeightKg && value <= personalLimits.maxWeightKg;
  return inRange ? { status: 'valid', value } : { status: 'out_of_range' };
}

export function formatWeightKg(value: number): string {
  return value.toFixed(1).replace('.', ',');
}
