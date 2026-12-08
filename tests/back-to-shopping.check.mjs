// Run: pnpm test (or node --import ./tests/ts-hooks.mjs tests/back-to-shopping.check.mjs)
import assert from 'node:assert/strict';
import { plannedDates, shoppingDates } from '../lib/server/edition/status.ts';

// Gift day planned for 24.12. at 18:00, posting by 18.12.; started early on 20.12., which moved everything to today.
const planned = { giftDay: { date: '2026-12-24', time: '18:00', place: 'Oma' }, wishlistBy: '2026-12-10', postBy: '2026-12-18' };
const started = { giftDay: { date: '2026-12-20', place: 'Oma' }, wishlistBy: '2026-12-10', postBy: '2026-12-20', plannedDates: plannedDates(planned) };

// Back to shopping with 27.12.: the time and the deadlines come back.
assert.deepEqual(shoppingDates(started, '2026-12-27'), {
  giftDay: { date: '2026-12-27', time: '18:00', place: 'Oma' },
  wishlistBy: '2026-12-10',
  postBy: '2026-12-18',
});
// A new date before an old deadline: the deadline can't be after gift day.
const latePost = { ...started, plannedDates: plannedDates({ ...planned, postBy: '2026-12-23' }) };
assert.equal(shoppingDates(latePost, '2026-12-22').postBy, '2026-12-22');
// Started without a plan kept (older editions): only the date changes.
assert.deepEqual(shoppingDates({ giftDay: { date: '2026-12-20' }, postBy: '2026-12-20' }, '2026-12-27'), {
  giftDay: { date: '2026-12-27' },
  postBy: '2026-12-20',
});

console.log('back-to-shopping: ok');
