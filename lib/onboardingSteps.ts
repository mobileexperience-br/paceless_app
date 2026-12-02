import { runDaysFor } from '@/lib/planRunDays';
import { joinDayNames, shortDayName } from '@/lib/planStructureCopy';
import { combosForGroup, trainingDayCombos } from '@/lib/trainingDayCombos';
import {
  personalStepKey,
  type OnboardingAnswers,
  type PartialOnboardingAnswers,
  type OnboardingFlowKey,
  type OnboardingLabels,
  type OnboardingStepKey,
} from '@/types/onboarding';

export const onboardingLabels: OnboardingLabels = {
  goal: {
    complete_5k: 'Completar 5 km',
    race: 'Fazer uma prova',
    fitness: 'Ganhar condicionamento',
    weight_loss: 'Emagrecer',
  },
  level: {
    total_beginner: 'Iniciante total',
    beginner: 'Iniciante',
    intermediate: 'Intermediário',
    advanced: 'Avançado',
  },
  daysPerWeek: {
    two: '2 dias',
    three: '3 dias',
    four: '4 dias',
    five_plus: '5 dias ou mais',
  },
  strength: {
    yes: 'Sim, quero',
    maybe_later: 'Talvez depois',
    no: 'Não, só corrida',
  },
};

export const levelDescriptions: Record<OnboardingAnswers['level'], string> = {
  total_beginner: 'Não corro ou estou voltando agora',
  beginner: 'Corro trechos curtos, mas ainda não 5 km sem parar',
  intermediate: 'Já corro 5 km sem parar',
  advanced: 'Treino corrida com regularidade há bastante tempo',
};

const runCapNote = 'Para quem está começando, o plano tem até 3 corridas. Os outros dias ficam para descanso.';

export const daysPerWeekDescriptions: Partial<Record<OnboardingAnswers['daysPerWeek'], string>> = {
  four: runCapNote,
  five_plus: runCapNote,
};

const onboardingDaysNote =
  'Por enquanto, o plano usa até 3 corridas por semana. Os outros dias ficam para descanso — ou para o fortalecimento.';

export const onboardingDaysPerWeekDescriptions: Partial<Record<OnboardingAnswers['daysPerWeek'], string>> = {
  four: onboardingDaysNote,
  five_plus: onboardingDaysNote,
};

export const strengthDescriptions: Record<OnboardingAnswers['strength'], string> = {
  yes: 'Uma sessão curta por semana, num dia sem corrida',
  maybe_later: 'Você pode ativar em Configurações do plano',
  no: 'O plano fica só com corrida e caminhada',
};

export function trainingDaysSubtitle(daysPerWeek: OnboardingAnswers['daysPerWeek'] | undefined): string {
  if (daysPerWeek === 'four' || daysPerWeek === 'five_plus') {
    return 'Escolha seus dias livres. Vamos usar 3 para correr; os outros ficam para descanso ou fortalecimento.';
  }
  return 'Escolha os dias em que você vai correr.';
}

export const personalStepTitle = 'Conte um pouco sobre você';

export interface OnboardingOption {
  id: string;
  label: string;
  description?: string;
}

export interface OnboardingStepConfig {
  key: OnboardingStepKey;
  title: string;
  subtitle: string;
  options: OnboardingOption[];
}

function buildStep(
  key: OnboardingStepKey,
  title: string,
  subtitle: string,
  labels: Readonly<Record<string, string>>,
  descriptions?: Readonly<Record<string, string>>,
): OnboardingStepConfig {
  const options = Object.entries(labels).map(([id, label]) => {
    const description = descriptions?.[id];
    return description === undefined ? { id, label } : { id, label, description };
  });
  return { key, title, subtitle, options };
}

export const onboardingSteps: readonly OnboardingStepConfig[] = [
  buildStep(
    'goal',
    'Qual é o seu objetivo?',
    'Seu objetivo define a meta e o ritmo do plano.',
    onboardingLabels.goal,
  ),
  buildStep(
    'daysPerWeek',
    'Quantos dias por semana você pode correr?',
    'Conte só os dias de corrida. O fortalecimento, se você quiser, fica em outro dia, para o corpo descansar entre as corridas.',
    onboardingLabels.daysPerWeek,
    onboardingDaysPerWeekDescriptions,
  ),
  {
    key: 'trainingDays',
    title: 'Quais dias?',
    subtitle: trainingDaysSubtitle(undefined),
    options: trainingDayCombos.map(({ id, label }) => ({ id, label })),
  },
  buildStep(
    'strength',
    'Quer incluir fortalecimento?',
    'Corrida treina coração e fôlego. Fortalecimento são exercícios curtos em casa, sem equipamento, que deixam pernas e core mais firmes e ajudam a evitar lesões.',
    onboardingLabels.strength,
    strengthDescriptions,
  ),
  buildStep(
    'level',
    'Como está seu preparo hoje?',
    'Seja honesto — dá para evoluir de qualquer ponto.',
    onboardingLabels.level,
    levelDescriptions,
  ),
];

export function stepSubtitle(step: OnboardingStepConfig, answers: PartialOnboardingAnswers): string {
  if (step.key !== 'trainingDays') return step.subtitle;
  return trainingDaysSubtitle(answers.daysPerWeek);
}

export function optionsForStep(
  step: OnboardingStepConfig,
  answers: PartialOnboardingAnswers,
): OnboardingOption[] {
  if (step.key !== 'trainingDays') return step.options;
  return combosForGroup(answers.daysPerWeek).map(({ id, label, group, days }) => {
    if (group === 'two' || group === 'three') return { id, label };
    const runDays = runDaysFor(days).map(shortDayName);
    return { id, label, description: `Corrida: ${joinDayNames(runDays)}` };
  });
}

export function flowStepTitle(key: OnboardingFlowKey): string {
  if (key === personalStepKey) return personalStepTitle;
  return onboardingSteps.find((step) => step.key === key)?.title ?? '';
}
