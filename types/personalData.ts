export const sexOptions = ['male', 'female', 'prefer_not_to_say'] as const;

export type Sex = (typeof sexOptions)[number];

export const sexLabels: Record<Sex, string> = {
  male: 'Masculino',
  female: 'Feminino',
  prefer_not_to_say: 'Prefiro não informar',
};

export const personalLimits = {
  minAge: 13,
  maxAge: 100,
  minHeightCm: 100,
  maxHeightCm: 250,
  minWeightKg: 30,
  maxWeightKg: 300,
} as const;

export interface PersonalData {
  birth_date: string | null;
  sex: Sex | null;
  height_cm: number | null;
  weight_kg: number | null;
}
