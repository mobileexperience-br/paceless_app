import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { effectiveRunDays } from './planRunDays.ts';
import { trainingDayComboIds, trainingDaysFor } from './trainingDayCombos.ts';
import { runDaysFor } from '../supabase/functions/_shared/plan/hash.ts';
import type { EligibleLevel } from '../supabase/functions/_shared/plan/types.ts';

const levels: readonly EligibleLevel[] = ['total_beginner', 'beginner'];

describe('paridade de corridas efetivas entre cliente e servidor', () => {
  it('tem 13 combinações de dias', () => {
    assert.equal(trainingDayComboIds.length, 13);
  });

  for (const level of levels) {
    for (const id of trainingDayComboIds) {
      it(`${level} em ${id} usa as mesmas corridas no cliente e no servidor`, () => {
        const server = runDaysFor({ level, trainingDays: [...trainingDaysFor(id)] });
        assert.deepEqual(effectiveRunDays(id), server);
      });
    }
  }
});
