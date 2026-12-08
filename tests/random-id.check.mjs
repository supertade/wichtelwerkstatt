// Run: pnpm test (or node --import ./tests/ts-hooks.mjs tests/random-id.check.mjs)
import assert from 'node:assert/strict';
import { ObjectId } from 'mongodb';
import { randomId } from '../lib/server/db.ts';

// Questions and Psst!s reach the giftee with their id. An ObjectId starts with its creation time, which would show
// when the Santa wrote, past the delivery slot that hides it (lib/server/delivery.ts).
const ids = Array.from({ length: 50 }, randomId);
assert.ok(ids.every((id) => /^[0-9a-f]{24}$/.test(id) && ObjectId.isValid(id)));
assert.equal(new Set(ids).size, ids.length);
const now = Date.now() / 1000;
const nearNow = ids.filter((id) => Math.abs(new ObjectId(id).getTimestamp().getTime() / 1000 - now) < 24 * 60 * 60);
assert.ok(nearNow.length <= 1, `${nearNow.length} of 50 ids carry today's time`);

console.log('random-id: ok');
