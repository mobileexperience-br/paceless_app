import { useCallback, useRef, useState } from 'react';
import { Keyboard } from 'react-native';
import { useDialog } from '@/hooks/useDialog';
import { isOpenDirty, noDirty, withDirty, type DirtyMap, type EditorKind } from '@/lib/accountEditorDirty';

export type { EditorKind } from '@/lib/accountEditorDirty';

export interface AccountEditor {
  openEditor: EditorKind | null;
  openEditorKind: (kind: EditorKind) => void;
  closeEditor: (kind: EditorKind) => void;
  reportDirty: (kind: EditorKind) => (dirty: boolean) => void;
  reportSaving: (saving: boolean) => void;
}

export function useAccountEditor(): AccountEditor {
  const { confirm } = useDialog();
  const [openEditor, setOpenEditor] = useState<EditorKind | null>(null);
  const openRef = useRef<EditorKind | null>(null);
  const dirtyRef = useRef<DirtyMap>(noDirty);
  const savingRef = useRef<boolean>(false);

  const setOpen = useCallback((kind: EditorKind | null): void => {
    openRef.current = kind;
    setOpenEditor(kind);
  }, []);

  const reportDirty = useCallback(
    (kind: EditorKind) =>
      (dirty: boolean): void => {
        dirtyRef.current = withDirty(dirtyRef.current, kind, dirty);
      },
    [],
  );

  const reportSaving = useCallback((saving: boolean): void => {
    savingRef.current = saving;
  }, []);

  const switchEditor = useCallback(
    (kind: EditorKind): void => {
      if (openRef.current !== kind) Keyboard.dismiss();
      dirtyRef.current = noDirty;
      setOpen(kind);
    },
    [setOpen],
  );

  const openEditorKind = useCallback(
    (kind: EditorKind): void => {
      if (savingRef.current || openRef.current === kind) return;
      if (!isOpenDirty(dirtyRef.current, openRef.current)) {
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
      dirtyRef.current = withDirty(dirtyRef.current, kind, false);
      if (openRef.current !== kind) return;
      setOpen(null);
    },
    [setOpen],
  );

  return { openEditor, openEditorKind, closeEditor, reportDirty, reportSaving };
}
