import { useCallback, useRef, useState } from 'react';
import { Keyboard } from 'react-native';
import { useDialog } from '@/hooks/useDialog';

export type EditorKind = 'name' | 'personal' | 'cpf';

export interface AccountEditor {
  openEditor: EditorKind | null;
  openEditorKind: (kind: EditorKind) => void;
  closeEditor: () => void;
  reportDirty: (dirty: boolean) => void;
}

export function useAccountEditor(): AccountEditor {
  const { confirm } = useDialog();
  const [openEditor, setOpenEditor] = useState<EditorKind | null>(null);
  const dirtyRef = useRef<boolean>(false);

  const reportDirty = useCallback((dirty: boolean): void => {
    dirtyRef.current = dirty;
  }, []);

  const switchEditor = useCallback((current: EditorKind | null, kind: EditorKind): void => {
    if (current !== kind) Keyboard.dismiss();
    dirtyRef.current = false;
    setOpenEditor(kind);
  }, []);

  const openEditorKind = useCallback(
    (kind: EditorKind): void => {
      if (openEditor === kind) return;
      if (openEditor === null || !dirtyRef.current) {
        switchEditor(openEditor, kind);
        return;
      }
      void confirm({
        title: 'Descartar alterações?',
        message: 'As alterações que você não salvou neste campo serão perdidas.',
        confirmLabel: 'Descartar',
        cancelLabel: 'Continuar editando',
        destructive: true,
      }).then((discard) => {
        if (discard) switchEditor(openEditor, kind);
      });
    },
    [confirm, openEditor, switchEditor],
  );

  const closeEditor = useCallback((): void => {
    dirtyRef.current = false;
    setOpenEditor(null);
  }, []);

  return { openEditor, openEditorKind, closeEditor, reportDirty };
}
