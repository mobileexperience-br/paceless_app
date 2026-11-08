export type SaveOutcome = 'saved' | 'regeneration_failed' | 'downgrade_pending' | 'failed';

export interface PlanSaveSteps {
  persist?: () => Promise<boolean>;
  regenerate: () => Promise<SaveOutcome>;
  refresh: () => Promise<unknown>;
}

export async function runPlanSave(steps: PlanSaveSteps): Promise<SaveOutcome> {
  if (steps.persist && !(await steps.persist())) return 'failed';
  const outcome = await steps.regenerate();
  if (outcome === 'saved') await steps.refresh();
  return outcome;
}
