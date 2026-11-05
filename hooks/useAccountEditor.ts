import { useCallback, useRef, useState } from 'react';
import { Keyboard } from 'react-native';
import { useDialog } from '@/hooks/useDialog';

export type EditorKind = 'name' | 'personal' | 'cpf';

export interface AccountEditor {
  openEditor: EditorKind | null;
  openEditorKind: (kind: EditorKind) => void;
  closeEditor: (kind: EditorKind) => void;
  reportDirty: (dirty: boolean) => void;
  reportSaving: (saving: boolean) => void;
}

export function useAccountEditor(): AccountEditor {
  const { confirm } = useDialog();
  const [openEditor, setOpenEditor] = useState<EditorKind | null>(null);
  const openRef = useRef<EditorKind | null>(null);
  const dirtyRef = useRef<boolean>(false);
  const savingRef = useRef<boolean>(false);

  const setOpen = useCallback((kind: EditorKind | null): void => {
    openRef.current = kind;
    setOpenEditor(kind);
  }, []);

  const reportDirty = useCallback((dirty: boolean): void => {
    dirtyRef.current = dirty;
  }, []);

  const reportSaving = useCallback((saving: boolean): void => {
    savingRef.current = saving;
  }, []);

  const switchEditor = useCallback(
    (kind: EditorKind): void => {
      if (openRef.current !== kind) Keyboard.dismiss();
      dirtyRef.current = false;
      setOpen(kind);
    },
    [setOpen],
  );

  const openEditorKind = useCallback(
    (kind: EditorKind): void => {
      if (savingRef.current || openRef.current === kind) return;
      if (openRef.current === null || !dirtyRef.current) {
        switchEditor(kind);
        return;
      }
      void confirm({
        title: 'Descartar alterações?',
        message: 'As alterações que você não salvou neste campo serão perdidas.',
        confirmLabel: 'Descartar',
        cancelLabel: 'Continuar editando',
        destructive: true,
      }).then((discard) => {
        if (discard) switchEditor(kind);
      });
    },
    [confirm, switchEditor],
  );

  const closeEditor = useCallback(
    (kind: EditorKind): void => {
      if (openRef.current !== kind) return;
      dirtyRef.current = false;
      setOpen(null);
    },
    [setOpen],
  );

  return { openEditor, openEditorKind, closeEditor, reportDirty, reportSaving };
}
