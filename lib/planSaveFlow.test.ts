import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { runPlanSave, type PlanSaveSteps, type SaveOutcome } from './planSaveFlow.ts';

interface Recorded {
  calls: string[];
  steps: Required<PlanSaveSteps>;
}

function recorder(outcome: SaveOutcome, persisted = true): Recorded {
  const calls: string[] = [];
  return {
    calls,
    steps: {
      persist: async (): Promise<boolean> => {
        calls.push('persist');
        return persisted;
      },
      regenerate: async (): Promise<SaveOutcome> => {
        calls.push('regenerate');
        return outcome;
      },
      refresh: async (): Promise<void> => {
        calls.push('refresh');
      },
    },
  };
}

describe('runPlanSave', () => {
  it('não atualiza o perfil local quando a regeneração falha, para o lembrete seguir o plano antigo', async () => {
    const run = recorder('regeneration_failed');
    assert.equal(await runPlanSave(run.steps), 'regeneration_failed');
    assert.deepEqual(run.calls, ['persist', 'regenerate']);
  });

  it('não regenera nem atualiza quando a gravação das configurações falha', async () => {
    const run = recorder('saved', false);
    assert.equal(await runPlanSave(run.steps), 'failed');
    assert.deepEqual(run.calls, ['persist']);
  });

  it('não atualiza enquanto a redução espera confirmação', async () => {
    const run = recorder('downgrade_pending');
    assert.equal(await runPlanSave(run.steps), 'downgrade_pending');
    assert.deepEqual(run.calls, ['persist', 'regenerate']);
  });

  it('atualiza o perfil depois que o plano foi regenerado', async () => {
    const run = recorder('saved');
    assert.equal(await runPlanSave(run.steps), 'saved');
    assert.deepEqual(run.calls, ['persist', 'regenerate', 'refresh']);
  });

  it('confirmação de redução, sem gravação própria, não atualiza após falha', async () => {
    const run = recorder('regeneration_failed');
    assert.equal(
      await runPlanSave({ regenerate: run.steps.regenerate, refresh: run.steps.refresh }),
      'regeneration_failed',
    );
    assert.deepEqual(run.calls, ['regenerate']);
  });
});
