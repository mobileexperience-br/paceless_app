import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { effectiveRunDays } from './planRunDays.ts';
import { strengthDaysFor } from './planStructureCopy.ts';
import { trainingDayComboIds, trainingDaysFor } from './trainingDayCombos.ts';
import { runDaysFor } from '../supabase/functions/_shared/plan/hash.ts';
import { pickRunDays, strengthDays } from '../supabase/functions/_shared/plan/days.ts';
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

  for (const level of levels) {
    for (const id of trainingDayComboIds) {
      it(`${level} em ${id} usa os mesmos dias de fortalecimento no cliente e no servidor`, () => {
        const trainingDays = [...trainingDaysFor(id)];
        const serverRuns = runDaysFor({ level, trainingDays });
        assert.deepEqual(strengthDaysFor(trainingDays, effectiveRunDays(id)), strengthDays(trainingDays, serverRuns));
      });
    }
  }

  it('o fortalecimento do cliente bate com o servidor em todo conjunto de dias', () => {
    for (let mask = 1; mask < 128; mask += 1) {
      const trainingDays = [1, 2, 3, 4, 5, 6, 7].filter((day) => mask & (1 << (day - 1)));
      const serverRuns = pickRunDays(trainingDays, Math.min(trainingDays.length, 3));
      assert.deepEqual(strengthDaysFor(trainingDays, serverRuns), strengthDays(trainingDays, serverRuns), `dias ${trainingDays.join(',')}`);
    }
  });
});
