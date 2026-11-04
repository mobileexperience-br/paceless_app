export type DeleteResponseOutcome = 'deleted' | 'unauthorized' | 'network' | 'service' | 'failed';

const FETCH_ERROR_NAME = 'FunctionsFetchError';
const HTTP_ERROR_NAME = 'FunctionsHttpError';
const UNAUTHORIZED_STATUS = 401;
const NOT_FOUND_STATUS = 404;
const USER_GONE_STATUS = 410;

function httpStatusOf(error: Error): number | null {
  const context: unknown = Reflect.get(error, 'context');
  return context instanceof Response ? context.status : null;
}

export function classifyDeleteError(error: unknown): DeleteResponseOutcome {
  if (!(error instanceof Error)) return 'failed';
  if (error.name === FETCH_ERROR_NAME) return 'network';
  if (error.name !== HTTP_ERROR_NAME) return 'failed';
  const status = httpStatusOf(error);
  if (status === USER_GONE_STATUS) return 'deleted';
  if (status === UNAUTHORIZED_STATUS) return 'unauthorized';
  if (status === NOT_FOUND_STATUS) return 'service';
  return 'failed';
}
