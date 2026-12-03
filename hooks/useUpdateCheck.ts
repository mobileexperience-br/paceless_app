import { useCallback, useState } from 'react';
import * as Updates from 'expo-updates';
import { formatDateTime } from '@/lib/buildInfoFormat';

export interface UpdateCheckState {
  checking: boolean;
  result: string | null;
  check: () => void;
}

function describeManifest(manifest: unknown): string {
  if (typeof manifest !== 'object' || manifest === null) return '';
  const id: unknown = Reflect.get(manifest, 'id');
  const createdAt: unknown = Reflect.get(manifest, 'createdAt');
  const idText = typeof id === 'string' ? ` ID ${id}.` : '';
  const dateText =
    typeof createdAt === 'string' ? ` Publicado em ${formatDateTime(new Date(createdAt))}.` : '';
  return `${idText}${dateText}`;
}

export function useUpdateCheck(): UpdateCheckState {
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const check = useCallback(() => {
    if (__DEV__ || !Updates.isEnabled) {
      setResult('Verificação indisponível neste modo (desenvolvimento ou atualizações desativadas).');
      return;
    }
    setChecking(true);
    Updates.checkForUpdateAsync()
      .then((outcome) => {
        setResult(
          outcome.isAvailable
            ? `Nova atualização disponível.${describeManifest(outcome.manifest)}`
            : 'Você está na versão mais recente deste canal.',
        );
      })
      .catch((error: unknown) => {
        setResult(`Erro ao verificar: ${error instanceof Error ? error.message : String(error)}`);
      })
      .finally(() => {
        setChecking(false);
      });
  }, []);

  return { checking, result, check };
}
