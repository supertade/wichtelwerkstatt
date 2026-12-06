import type { Collections } from '../db';
import { log } from '../log';
import { runDueDraws } from './draws';
import { runGiftDayTransitions } from './giftday';
import { runRetention } from './retention';

/** Tests and manual runs only: limits a job to these editions or groups. */
export interface JobScope {
  editionIds?: string[];
  groupIds?: string[];
}

type Job = (db: Collections, now: Date, scope?: JobScope) => Promise<object>;

const frequent: Record<string, Job> = {
  draws: (_db, now, scope) => runDueDraws(now, scope?.editionIds),
  giftday: (db, now, scope) => runGiftDayTransitions(db, now, scope?.editionIds),
};

// All frequent jobs in one call. A failing job doesn't stop the rest.
const tick: Job = async (db, now, scope) => {
  const results: Record<string, unknown> = {};
  for (const [name, job] of Object.entries(frequent)) {
    try {
      results[name] = await job(db, now, scope);
    } catch (error) {
      log.error({ err: error, job: name }, 'tick job failed');
      results[name] = { failed: true };
    }
  }
  return results;
};

/**
 * Scheduled jobs: lib/server/scheduler.ts runs `tick` every few minutes and `retention` daily, and
 * pages/api/cron/[job].ts runs one by hand. Each is idempotent.
 */
export const jobs: Record<string, Job> = { ...frequent, tick, retention: runRetention };
