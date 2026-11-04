import type { ReactElement } from 'react';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { useStartWorkout } from '@/hooks/useStartWorkout';

interface ActivitiesEmptyProps {
  filter: string;
  allFilter: string;
}

const filteredTitles: Record<string, string> = {
  Corrida: 'Nenhuma corrida registrada',
  Caminhada: 'Nenhuma caminhada registrada',
  Musculação: 'Nenhum treino de musculação registrado',
};

export function ActivitiesEmpty({ filter, allFilter }: ActivitiesEmptyProps): ReactElement {
  const { starting, startWorkout } = useStartWorkout();

  if (filter !== allFilter) {
    return (
      <EmptyState
        title={filteredTitles[filter] ?? 'Nenhuma atividade registrada'}
        description="Inicie um treino para vê-lo aqui."
        action={
          <Button
            label="Iniciar treino"
            disabled={starting}
            onPress={() => {
              void startWorkout();
            }}
          />
        }
      />
    );
  }

  return (
    <EmptyState
      title="Nenhuma atividade ainda"
      description="Seus treinos concluídos aparecem aqui."
    />
  );
}
