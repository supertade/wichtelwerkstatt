// Run: pnpm test (or node --import ./tests/ts-hooks.mjs tests/giftday-stream.check.mjs)
import assert from 'node:assert/strict';
import { MAX_STREAMS_PER_USER, openStreamsOf, subscribeGiftDay } from '../lib/server/giftday-stream.ts';

// A change stream that never yields; enough to count subscribers.
const db = {
  editions: {
    watch: () => ({
      close: async () => undefined,
      async *[Symbol.asyncIterator]() {
        await new Promise(() => undefined);
      },
    }),
  },
};
const closed = [];
const subscriber = (userId, name) => ({ userId, send: () => undefined, close: () => closed.push(name) });

const mine = Array.from({ length: MAX_STREAMS_PER_USER }, (_, i) => subscribeGiftDay(db, `edition-${i % 2}`, subscriber('ann', `ann-${i}`)));
assert.equal(openStreamsOf('ann'), MAX_STREAMS_PER_USER);

// One more: the oldest goes, never the new one. A phone on a flaky network leaves dead streams the server can't
// tell from live ones for minutes; refusing new ones would lock it out right when it reconnects.
const newest = subscribeGiftDay(db, 'edition-0', subscriber('ann', 'ann-new'));
assert.deepEqual(closed, ['ann-0']);
assert.equal(openStreamsOf('ann'), MAX_STREAMS_PER_USER);

// The evicted stream's own unsubscribe (when its request ends) changes nothing more.
mine[0]();
assert.equal(openStreamsOf('ann'), MAX_STREAMS_PER_USER);

// Others are not affected.
const ben = subscribeGiftDay(db, 'edition-0', subscriber('ben', 'ben-0'));
assert.equal(openStreamsOf('ben'), 1);
assert.deepEqual(closed, ['ann-0']);

for (const unsubscribe of [...mine.slice(1), newest, ben]) unsubscribe();
assert.equal(openStreamsOf('ann'), 0);
assert.equal(openStreamsOf('ben'), 0);
console.log('gift day stream check ok');
