import * as Sentry from '@sentry/nextjs';
import { SENTRY_DSN, sentryOptions } from './lib/sentry-options';

export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  if (SENTRY_DSN) Sentry.init(sentryOptions);
  // Scheduled draws, gift day and retention run in this process (no external cron). Loaded here, not at the top:
  // the database driver is Node-only.
  const [{ startScheduler }, { jobs }, { getDb }] = await Promise.all([
    import('./lib/server/scheduler'),
    import('./lib/server/jobs'),
    import('./lib/server/db'),
  ]);
  startScheduler(async (job) => jobs[job](await getDb(), new Date()));
}

// Errors thrown in API routes and page rendering. tRPC catches its own: see reportUnexpected (lib/server/errors.ts).
export const onRequestError = Sentry.captureRequestError;
