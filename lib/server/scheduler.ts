import { log } from './log';

const MINUTE = 60 * 1000;

/** How often the jobs in lib/server/jobs/index.ts run. Each is idempotent, so a restart that runs one early is harmless. */
export const SCHEDULE = { tickMs: 5 * MINUTE, retentionMs: 24 * 60 * MINUTE } as const;

type Clock = {
  setInterval: (fn: () => Promise<void>, ms: number) => unknown;
  clearInterval: (timer: unknown) => void;
};

const realClock: Clock = {
  // unref: a pending timer never keeps a stopping server alive.
  setInterval: (fn, ms) => setInterval(() => void fn(), ms).unref(),
  clearInterval: (timer) => clearInterval(timer as NodeJS.Timeout),
};

/**
 * Runs `tick` (scheduled draws, gift day) and `retention` on timers inside the server process; no external cron.
 * A job still running is skipped rather than started twice. Returns a stop function.
 */
export const startScheduler = (run: (job: 'tick' | 'retention') => Promise<unknown>, clock: Clock = realClock) => {
  const running = new Set<string>();
  const every = (job: 'tick' | 'retention', ms: number) =>
    clock.setInterval(async () => {
      if (running.has(job)) return;
      running.add(job);
      try {
        await run(job);
      } catch (error) {
        log.error({ err: error, job }, 'scheduled job failed');
      } finally {
        running.delete(job);
      }
    }, ms);
  const timers = [every('tick', SCHEDULE.tickMs), every('retention', SCHEDULE.retentionMs)];
  return () => timers.forEach((timer) => clock.clearInterval(timer));
};
