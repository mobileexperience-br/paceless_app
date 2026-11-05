import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { withoutSensitiveFields } from '@/lib/profileRow';
import type { ProfileRow } from '@/types/database';

const row: ProfileRow = {
  id: 'user-1',
  name: 'Ana',
  avatar_path: null,
  goal: null,
  level: null,
  days_per_week: null,
  training_days: [],
  strength: null,
  onboarding_completed_at: null,
  distance_unit: 'km',
  theme: 'system',
  max_heart_rate: null,
  birth_date: '1990-05-04',
  sex: 'female',
  height_cm: 170,
  weight_kg: 65.5,
  cpf: '52998224725',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

describe('withoutSensitiveFields', () => {
  it('remove cpf, data de nascimento, sexo, altura e peso do cache', () => {
    const cached = withoutSensitiveFields(row);
    assert.equal(cached.cpf, null);
    assert.equal(cached.birth_date, null);
    assert.equal(cached.sex, null);
    assert.equal(cached.height_cm, null);
    assert.equal(cached.weight_kg, null);
  });

  it('mantém o restante do perfil', () => {
    const cached = withoutSensitiveFields(row);
    assert.equal(cached.name, 'Ana');
    assert.equal(cached.id, 'user-1');
    assert.equal(cached.onboarding_completed_at, null);
  });
});
