// Run: pnpm test (or node --import ./tests/ts-hooks.mjs tests/shopping-progress.check.mjs)
import assert from 'node:assert/strict';
import { shoppingProgress } from '../lib/gift-progress.ts';

const assignments = { orga: 'mia', mia: 'ben', ben: 'oma', oma: 'orga' };
const names = { orga: 'Alex', mia: 'Mia', ben: 'Ben', oma: 'Oma' };
const nameOf = (id) => names[id];
// Mia has a gift and posted it; Ben has one, not posted; Oma and the organizer have nothing yet.
const gifts = new Map([
  ['mia', { postedAt: new Date() }],
  ['ben', {}],
]);

// An organizer outside the draw sees who's missing.
const outside = shoppingProgress({ assignments, gifts, viewerId: 'host', posted: true, nameOf });
assert.deepEqual(outside, {
  santas: 4,
  stillShopping: { count: 2, names: ['Alex', 'Oma'] },
  notPosted: { count: 3, names: ['Alex', 'Ben', 'Oma'] },
});

// An organizer in the draw gets counts only: names next to their own "your gift is on its way" (or their
// own gift count on gift day) would single out their Santa.
const inside = shoppingProgress({ assignments, gifts, viewerId: 'orga', posted: true, nameOf });
assert.deepEqual(inside, { santas: 4, stillShopping: { count: 2 }, notPosted: { count: 3 } });

// In person, nothing about posting.
assert.equal(shoppingProgress({ assignments, gifts, viewerId: 'orga', posted: false, nameOf }).notPosted, undefined);
console.log('shopping progress check ok');
