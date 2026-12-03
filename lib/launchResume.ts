export type LaunchResumeChoice = 'resume' | 'discard' | 'later';

const MS_PER_MINUTE = 60000;

export function shouldPromptLaunchResume(activityId: string, promptedActivityId: string | null): boolean {
  return activityId !== promptedActivityId;
}

export function launchResumeChoice(first: boolean | null, discardConfirmed: boolean | null): LaunchResumeChoice {
  if (first === true) return 'resume';
  if (first === false && discardConfirmed === true) return 'discard';
  return 'later';
}

export function launchResumeMessage(accumulatedMs: number): string {
  const minutes = Math.floor(Math.max(0, accumulatedMs) / MS_PER_MINUTE);
  const recorded = minutes < 1 ? 'menos de 1 min' : `${String(minutes)} min`;
  return `O app foi fechado durante o seu treino, com ${recorded} registrados. Retome de onde parou ou descarte. Se preferir, toque em voltar para decidir depois: o treino continua salvo e você pode retomá-lo ao iniciar um novo treino.`;
}
