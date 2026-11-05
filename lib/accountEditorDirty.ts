export type EditorKind = 'name' | 'personal' | 'cpf';

export type DirtyMap = Record<EditorKind, boolean>;

export const noDirty: DirtyMap = { name: false, personal: false, cpf: false };

export function withDirty(map: DirtyMap, kind: EditorKind, dirty: boolean): DirtyMap {
  return map[kind] === dirty ? map : { ...map, [kind]: dirty };
}

export function isOpenDirty(map: DirtyMap, open: EditorKind | null): boolean {
  return open !== null && map[open];
}
