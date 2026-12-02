import { traceError } from './trace';

interface GlobalErrorUtils {
  getGlobalHandler: () => (error: unknown, isFatal?: boolean) => void;
  setGlobalHandler: (handler: (error: unknown, isFatal?: boolean) => void) => void;
}

let installed = false;

export function installTraceErrorHandler(): void {
  if (installed) return;
  installed = true;
  const utils = (globalThis as { ErrorUtils?: GlobalErrorUtils }).ErrorUtils;
  if (!utils) return;
  const previous = utils.getGlobalHandler();
  utils.setGlobalHandler((error, isFatal) => {
    traceError(error, isFatal ? 'error.fatal' : 'error.global', { fatal: isFatal === true });
    previous(error, isFatal);
  });
}
