import { TRPCClientError } from '@trpc/client';
import { knownAppError } from '../group/app-error-code';

const knownErrors = [
  'DATE_IN_PAST',
  'DATES_OUT_OF_ORDER',
  'INVALID_INPUT',
  'ALREADY_DRAWN',
  'EDITION_CLOSED',
  'EDITION_CHANGED',
  'OWNER_CANNOT_LEAVE',
  'NOT_OWNER',
  'DRAW_IMPOSSIBLE',
] as const;

/** Key under `settings.errors`. The schema's date-order check gets its own message. */
export const settingsErrorKey = (error: unknown) => {
  const issues: { message: string }[] = (error instanceof TRPCClientError && error.data?.issues) || [];
  if (issues.some((issue) => issue.message === 'dates_out_of_order')) return 'DATES_OUT_OF_ORDER';
  return knownAppError(error, knownErrors);
};
