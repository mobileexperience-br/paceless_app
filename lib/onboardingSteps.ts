import { combosForGroup, trainingDayCombos } from '@/lib/trainingDayCombos';
import {
  personalStepKey,
  type OnboardingAnswers,
  type OnboardingFlowKey,
  type OnboardingLabels,
  type OnboardingStepKey,
  type PartialOnboardingAnswers,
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
  'Para quem está começando, usamos até 3 dias de corrida. Os outros ficam para descanso — ou para sua musculação por conta própria.';

export const onboardingDaysPerWeekDescriptions: Partial<Record<OnboardingAnswers['daysPerWeek'], string>> = {
  four: onboardingDaysNote,
  five_plus: onboardingDaysNote,
};

export const strengthDescriptions: Record<OnboardingAnswers['strength'], string> = {
  yes: 'Uma sessão curta por semana, junto da corrida',
  maybe_later: 'Você pode ativar em Configurações do plano',
  no: 'O plano fica só com corrida e caminhada',
};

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
    'Conte só os dias de corrida. A musculação, se você quiser, entra como um treino curto nesses mesmos dias.',
    onboardingLabels.daysPerWeek,
    onboardingDaysPerWeekDescriptions,
  ),
  {
    key: 'trainingDays',
    title: 'Quais dias?',
    subtitle: 'Escolha os dias em que você vai correr.',
    options: trainingDayCombos.map(({ id, label }) => ({ id, label })),
  },
  buildStep(
    'strength',
    'Quer incluir fortalecimento?',
    'Exercícios curtos de força, feitos no mesmo dia de alguns treinos de corrida. Ajudam a prevenir lesões.',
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

export function optionsForStep(
  step: OnboardingStepConfig,
  answers: PartialOnboardingAnswers,
): OnboardingOption[] {
  if (step.key !== 'trainingDays') return step.options;
  return combosForGroup(answers.daysPerWeek).map(({ id, label }) => ({ id, label }));
}

export function flowStepTitle(key: OnboardingFlowKey): string {
  if (key === personalStepKey) return personalStepTitle;
  return onboardingSteps.find((step) => step.key === key)?.title ?? '';
}
