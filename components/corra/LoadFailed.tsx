import type { ReactElement } from 'react';
import { Button, EmptyState } from '@/components';

interface LoadFailedProps {
  message: string;
  onRetry: () => void;
}

export function LoadFailed({ message, onRetry }: LoadFailedProps): ReactElement {
  return (
    <EmptyState
      title="Não foi possível carregar"
      description={message}
      action={<Button label="Tentar novamente" variant="secondary" onPress={onRetry} />}
    />
  );
}
