import type { City } from '@/types/corra';

export type CityPickPurpose = 'activate' | 'profile' | 'travel';

const picked = new Map<CityPickPurpose, City>();

export function setPickedCity(purpose: CityPickPurpose, city: City): void {
  picked.set(purpose, city);
}

export function peekPickedCity(purpose: CityPickPurpose): City | null {
  return picked.get(purpose) ?? null;
}

export function isCityPickPurpose(value: unknown): value is CityPickPurpose {
  return value === 'activate' || value === 'profile' || value === 'travel';
}
