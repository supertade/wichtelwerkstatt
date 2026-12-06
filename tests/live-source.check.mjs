// Run: pnpm test (or node --import ./tests/ts-hooks.mjs tests/live-source.check.mjs)
import assert from 'node:assert/strict';
import { keepLive, LIVE_HEARTBEAT_MS, LIVE_STALE_AFTER_MS } from '../lib/schema/live.ts';

// The client gives up only after missing more than two heartbeats in a row.
assert.ok(LIVE_STALE_AFTER_MS > 2 * LIVE_HEARTBEAT_MS);

class FakeSource {
  static opened = [];
  listeners = {};
  closed = false;
  constructor() {
    FakeSource.opened.push(this);
  }
  addEventListener(type, listener) {
    this.listeners[type] = listener;
  }
  onmessage(event) {
    this.listeners.message(event);
  }
  close() {
    this.closed = true;
  }
}

let clock = 0;
const received = [];
const live = keepLive(() => new FakeSource(), (data) => received.push(data), { now: () => clock });
const first = FakeSource.opened[0];

// Messages reach the page.
first.onmessage({ data: 'view-1' });
assert.deepEqual(received, ['view-1']);

// Heartbeats keep a quiet connection alive.
clock = LIVE_STALE_AFTER_MS - 1;
first.listeners.ping();
clock += LIVE_STALE_AFTER_MS - 1;
live.check();
assert.equal(FakeSource.opened.length, 1);

// Silence longer than that: the connection is dead without saying so, open a new one.
clock += 2;
live.check();
assert.equal(first.closed, true);
assert.equal(FakeSource.opened.length, 2);
const second = FakeSource.opened[1];
second.onmessage({ data: 'view-2' });
assert.deepEqual(received, ['view-1', 'view-2']);

// The new connection starts a fresh wait.
live.check();
assert.equal(FakeSource.opened.length, 2);

// A phone waking up reconnects right away, without waiting for the silence.
live.reconnect();
assert.equal(second.closed, true);
assert.equal(FakeSource.opened.length, 3);

// A message from a replaced connection is ignored: it may be older than the new one's.
second.onmessage({ data: 'late' });
assert.deepEqual(received, ['view-1', 'view-2']);

live.close();
assert.equal(FakeSource.opened[2].closed, true);
console.log('live source check ok');
