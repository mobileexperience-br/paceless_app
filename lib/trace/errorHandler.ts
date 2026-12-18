import { traceError } from './trace';

type GlobalHandler = (error: unknown, isFatal?: boolean) => void;

interface GlobalErrorUtils {
  getGlobalHandler: () => GlobalHandler;
  setGlobalHandler: (handler: GlobalHandler) => void;
}

interface RejectionTrackerOptions {
  allRejections: boolean;
  onUnhandled: (id: number, rejection: unknown) => void;
  onHandled: (id: number) => void;
}

interface HermesRuntime {
  enablePromiseRejectionTracker?: (options: RejectionTrackerOptions) => void;
}

let installed = false;

function installRejectionTracker(): void {
  const hermes = (globalThis as { HermesInternal?: HermesRuntime }).HermesInternal;
  if (!hermes?.enablePromiseRejectionTracker) return;
  hermes.enablePromiseRejectionTracker({
    allRejections: true,
    onUnhandled: (id, rejection) => {
      traceError(rejection, 'error.unhandled_rejection', { rejection_id: id });
      if (__DEV__) console.warn('Unhandled promise rejection', rejection);
    },
    onHandled: () => undefined,
  });
}

export function installTraceErrorHandler(): void {
  if (installed) return;
  installed = true;
  installRejectionTracker();
  const utils = (globalThis as { ErrorUtils?: GlobalErrorUtils }).ErrorUtils;
  if (!utils) return;
  const previous = utils.getGlobalHandler();
  utils.setGlobalHandler((error, isFatal) => {
    traceError(error, isFatal ? 'error.fatal' : 'error.global', { fatal: isFatal === true });
    previous(error, isFatal);
  });
}
