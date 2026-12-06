// Run: pnpm test (or node tests/delivery.check.mjs)
import assert from 'node:assert/strict';
import { deliveryTime } from '../lib/server/delivery.ts';

const HOUR = 60 * 60_000;
const at = (iso) => new Date(iso);

// Sent at 14:07 or 14:59: both arrive at 15:00, so the arrival time doesn't tell who was on their phone when.
assert.deepEqual(deliveryTime(at('2026-12-10T14:07:12.345Z'), HOUR), at('2026-12-10T15:00:00.000Z'));
assert.deepEqual(deliveryTime(at('2026-12-10T14:59:59.999Z'), HOUR), at('2026-12-10T15:00:00.000Z'));
// Right on the slot: no extra hour.
assert.deepEqual(deliveryTime(at('2026-12-10T15:00:00.000Z'), HOUR), at('2026-12-10T15:00:00.000Z'));
// A slot of 0 delivers at once (CI's family round and local development).
assert.deepEqual(deliveryTime(at('2026-12-10T14:07:12.345Z'), 0), at('2026-12-10T14:07:12.345Z'));

// From the environment: DELIVERY_SLOT_MINUTES, an hour when unset or invalid.
const sent = at('2026-12-10T14:07:00.000Z');
for (const [raw, expected] of [
  [undefined, '2026-12-10T15:00:00.000Z'],
  ['', '2026-12-10T15:00:00.000Z'],
  ['nonsense', '2026-12-10T15:00:00.000Z'],
  ['-5', '2026-12-10T15:00:00.000Z'],
  ['0', '2026-12-10T14:07:00.000Z'],
  ['15', '2026-12-10T14:15:00.000Z'],
]) {
  if (raw === undefined) delete process.env.DELIVERY_SLOT_MINUTES;
  else process.env.DELIVERY_SLOT_MINUTES = raw;
  assert.deepEqual(deliveryTime(sent), at(expected), `DELIVERY_SLOT_MINUTES=${raw}`);
}

console.log('delivery: ok');
