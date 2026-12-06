// Run: pnpm test (or node --import ./tests/ts-hooks.mjs tests/scheduler.check.mjs)
import assert from 'node:assert/strict';
import { SCHEDULE, startScheduler } from '../lib/server/scheduler.ts';

// A fake clock: timers fire only when the test says so.
const timers = [];
const clock = {
  setInterval: (fn, ms) => {
    const timer = { fn, ms, cleared: false };
    timers.push(timer);
    return timer;
  },
  clearInterval: (timer) => {
    timer.cleared = true;
  },
};
const fire = async (ms) => {
  for (const timer of timers.filter((t) => t.ms === ms && !t.cleared)) await timer.fn();
};

const runs = [];
let release;
const run = (job) => {
  runs.push(job);
  // `tick` hangs until released, to check overlapping runs are skipped.
  return job === 'tick' ? new Promise((resolve) => (release = resolve)) : Promise.resolve();
};

const stop = startScheduler(run, clock);
assert.deepEqual(timers.map((t) => t.ms).sort((a, b) => a - b), [SCHEDULE.tickMs, SCHEDULE.retentionMs]);
assert.equal(SCHEDULE.tickMs, 5 * 60 * 1000, 'draws and gift day every 5 minutes');
assert.equal(SCHEDULE.retentionMs, 24 * 60 * 60 * 1000, 'retention once a day');

const first = fire(SCHEDULE.tickMs);
await fire(SCHEDULE.tickMs);
assert.deepEqual(runs, ['tick'], 'a tick still running is not started twice');
release();
await first;
const second = fire(SCHEDULE.tickMs);
assert.deepEqual(runs, ['tick', 'tick'], 'the next tick runs once the last one is done');
release();
await second;

await fire(SCHEDULE.retentionMs);
assert.deepEqual(runs, ['tick', 'tick', 'retention']);

// A failing job is logged, not thrown: the timer keeps going.
const failing = startScheduler(() => Promise.reject(new Error('db down')), clock);
await assert.doesNotReject(fire(SCHEDULE.retentionMs));
failing();

stop();
assert.ok(timers.slice(0, 2).every((t) => t.cleared), 'stop clears both timers');
console.log('ok  scheduler: tick every 5 min, retention daily, no overlaps, failures logged');
