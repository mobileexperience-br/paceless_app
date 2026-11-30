import type { ReactElement } from 'react';
import { Dialog } from '@/components/dialog/Dialog';

interface DisconnectDialogProps {
  label: string;
  message: string;
  visible: boolean;
  onChoose: (deleteImported: boolean) => void;
  onDismiss: () => void;
}

export function DisconnectDialog({ label, message, visible, onChoose, onDismiss }: DisconnectDialogProps): ReactElement {
  return (
    <Dialog
      visible={visible}
      title={`Desconectar ${label}?`}
      message={message}
      actions={[
        { label: 'Desconectar e apagar importados', variant: 'danger', onPress: (): void => { onChoose(true); } },
        { label: 'Desconectar e manter treinos', variant: 'secondary', onPress: (): void => { onChoose(false); } },
        { label: 'Cancelar', variant: 'text', onPress: onDismiss },
      ]}
      onDismiss={onDismiss}
    />
  );
}
