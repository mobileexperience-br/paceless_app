import {
  createContext,
  useCallback,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { Dialog, type DialogAction, type DialogTone } from '@/components/dialog/Dialog';

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  cancelPrimary?: boolean;
  dismissable?: boolean;
  icon?: ReactNode;
  tone?: DialogTone;
}

export interface AlertOptions {
  title: string;
  message?: string;
  okLabel?: string;
  icon?: ReactNode;
  tone?: DialogTone;
}

export interface DialogContextValue {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  choose: (options: ConfirmOptions) => Promise<boolean | null>;
  alert: (options: AlertOptions) => Promise<void>;
}

interface DialogRequest {
  id: number;
  title: string;
  message?: string | undefined;
  icon?: ReactNode;
  tone?: DialogTone | undefined;
  dismissable: boolean;
  actions: { label: string; variant: DialogAction['variant']; result: boolean }[];
  resolve: (result: boolean | null) => void;
}

type DialogDraft = Omit<DialogRequest, 'id'>;

export const DialogContext = createContext<DialogContextValue | null>(null);

const HIDE_SETTLE_MS = 350;

export function DialogProvider({ children }: { children: ReactNode }): ReactElement {
  const queue = useRef<DialogRequest[]>([]);
  const active = useRef<DialogRequest | null>(null);
  const lastRequestId = useRef<number>(0);
  const [shown, setShown] = useState<DialogRequest | null>(null);
  const [visible, setVisible] = useState(false);

  const showNext = useCallback((): void => {
    const next = queue.current.shift() ?? null;
    active.current = next;
    if (next) {
      setShown(next);
    }
    setVisible(next !== null);
  }, []);

  const enqueue = useCallback(
    (draft: DialogDraft): void => {
      lastRequestId.current += 1;
      queue.current.push({ ...draft, id: lastRequestId.current });
      if (!active.current) {
        showNext();
      }
    },
    [showNext],
  );

  const close = useCallback(
    (closing: DialogRequest | null, result: boolean | null): void => {
      if (!closing || active.current !== closing) {
        return;
      }
      showNext();
      setTimeout(() => {
        closing.resolve(result);
      }, HIDE_SETTLE_MS);
    },
    [showNext],
  );

  const choose = useCallback(
    (options: ConfirmOptions): Promise<boolean | null> =>
      new Promise((resolve) => {
        enqueue({
          title: options.title,
          message: options.message,
          icon: options.icon,
          tone: options.tone,
          dismissable: options.dismissable !== false,
          actions: [
            {
              label: options.confirmLabel ?? 'Confirmar',
              variant: options.destructive ? 'danger' : 'primary',
              result: true,
            },
            {
              label: options.cancelLabel ?? 'Cancelar',
              variant: options.cancelPrimary === true ? 'primary' : 'secondary',
              result: false,
            },
          ],
          resolve,
        });
      }),
    [enqueue],
  );

  const confirm = useCallback(
    (options: ConfirmOptions): Promise<boolean> => choose(options).then((result) => result === true),
    [choose],
  );

  const alert = useCallback(
    (options: AlertOptions): Promise<void> =>
      new Promise((resolve) => {
        enqueue({
          title: options.title,
          message: options.message,
          icon: options.icon,
          tone: options.tone,
          dismissable: true,
          actions: [{ label: options.okLabel ?? 'OK', variant: 'primary', result: true }],
          resolve: (): void => {
            resolve();
          },
        });
      }),
    [enqueue],
  );

  const value = useMemo<DialogContextValue>(() => ({ confirm, choose, alert }), [confirm, choose, alert]);

  return (
    <DialogContext.Provider value={value}>
      {children}
      <Dialog
        visible={visible}
        requestId={shown?.id ?? 0}
        title={shown?.title ?? ''}
        message={shown?.message}
        icon={shown?.icon}
        tone={shown?.tone}
        actions={(shown?.actions ?? []).map((action) => ({
          label: action.label,
          variant: action.variant,
          onPress: (): void => {
            close(shown, action.result);
          },
        }))}
        onDismiss={() => {
          if (shown?.dismissable === false) return;
          close(shown, null);
        }}
      />
    </DialogContext.Provider>
  );
}
