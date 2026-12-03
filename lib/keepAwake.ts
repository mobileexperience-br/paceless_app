export interface KeepAwakeApi {
  activate: (tag: string) => Promise<void>;
  deactivate: (tag: string) => Promise<void>;
}

export interface KeepAwakeController {
  activate: () => Promise<void>;
  deactivate: () => Promise<void>;
}

function ignoreRejection(call: () => Promise<void>): Promise<void> {
  try {
    return call().catch(() => undefined);
  } catch {
    return Promise.resolve();
  }
}

export function createKeepAwake(api: KeepAwakeApi, tag: string): KeepAwakeController {
  let active = false;
  return {
    activate: async (): Promise<void> => {
      active = true;
      await ignoreRejection(() => api.deactivate(tag));
      await ignoreRejection(() => api.activate(tag));
    },
    deactivate: (): Promise<void> => {
      if (!active) return Promise.resolve();
      active = false;
      return ignoreRejection(() => api.deactivate(tag));
    },
  };
}
