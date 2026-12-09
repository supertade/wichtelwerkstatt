// Run: pnpm test (or node tests/draw-patch.check.mjs)
import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';
import { changedSantas, slotIn, takeOut } from '../lib/draw-patch.ts';

const isValid = (assignments, exclusions = []) => {
  const ids = Object.keys(assignments);
  return (
    ids.every((santa) => assignments[santa] !== santa) &&
    new Set(Object.values(assignments)).size === ids.length &&
    Object.values(assignments).every((giftee) => ids.includes(giftee)) &&
    exclusions.every(({ from, to }) => assignments[from] !== to)
  );
};

const cycle = { ann: 'bob', bob: 'cee', cee: 'dan', dan: 'ann' };

// Slot in rotates through two Santas: A→joiner, joiner→C's old giftee, C→A's old giftee. A one-Santa slot (A→joiner→B)
// would tell A for sure who gives to B.
for (let i = 0; i < 200; i++) {
  const next = slotIn(cycle, 'eve', [], randomInt);
  assert.ok(isValid(next), JSON.stringify(next));
  const changed = changedSantas(cycle, next).filter((santa) => santa !== 'eve');
  assert.equal(changed.length, 2, JSON.stringify(next));
  const toEve = changed.find((santa) => next[santa] === 'eve');
  assert.ok(toEve);
  assert.notEqual(next.eve, cycle[toEve], 'the joiner never takes the old giftee of the Santa who now gives to them');
}
// Slot in respects exclusions: Eve may only give to Dan, so Dan's Santa (Cee) hands Dan over and takes another giftee.
const slotRules = [{ from: 'eve', to: 'bob' }, { from: 'eve', to: 'cee' }, { from: 'eve', to: 'ann' }];
for (let i = 0; i < 50; i++) {
  const next = slotIn(cycle, 'eve', slotRules, randomInt);
  assert.ok(isValid(next, slotRules), JSON.stringify(next));
  assert.equal(next.eve, 'dan');
  assert.notEqual(next.cee, 'eve');
}
// Only one Santa hasn't started: no rotation possible, so the one-Santa slot is the fallback.
for (let i = 0; i < 50; i++) {
  assert.deepEqual(slotIn(cycle, 'eve', [], randomInt, ['ann', 'bob', 'cee']), { ...cycle, dan: 'eve', eve: 'ann' });
}
assert.equal(slotIn(cycle, 'eve', [], randomInt, ['ann', 'bob', 'cee', 'dan']), null);
// Nobody fits: Eve may give to nobody.
assert.equal(slotIn(cycle, 'eve', ['ann', 'bob', 'cee', 'dan'].map((to) => ({ from: 'eve', to })), randomInt), null);

// Take out: a swap when one fits (A→D, C→B), so A can't tell who gets the leaver's giftee.
const five = { ann: 'bob', bob: 'cee', cee: 'dan', dan: 'eve', eve: 'ann' };
for (let i = 0; i < 50; i++) {
  const next = takeOut(five, 'cee', [], randomInt);
  assert.ok(isValid(next), JSON.stringify(next));
  assert.equal(changedSantas(five, next).length, 2, JSON.stringify(next));
  assert.notEqual(next.bob, 'dan');
}
// No swap fits (four people, three left): A→leaver→B becomes A→B, nobody else changes.
const without = takeOut(cycle, 'cee', [], randomInt);
assert.deepEqual(without, { ann: 'bob', bob: 'dan', dan: 'ann' });
assert.deepEqual(changedSantas(cycle, without), ['bob']);
// A→B excluded: still one swap, still valid.
const bobDan = [{ from: 'bob', to: 'dan' }];
for (let i = 0; i < 50; i++) {
  const next = takeOut(five, 'cee', bobDan, randomInt);
  assert.ok(isValid(next, bobDan), JSON.stringify(next));
  assert.equal(changedSantas(five, next).length, 2);
}
// Mutual pair: Ann↔Bob, Cee→Dan→Eve→Cee. Bob leaves → Ann would give to herself → swap.
const pairs = { ann: 'bob', bob: 'ann', cee: 'dan', dan: 'eve', eve: 'cee' };
for (let i = 0; i < 50; i++) {
  const next = takeOut(pairs, 'bob', [], randomInt);
  assert.ok(isValid(next), JSON.stringify(next));
  assert.equal(changedSantas(pairs, next).length, 2);
}
// One swap isn't enough (all three would change): the caller re-draws.
assert.equal(takeOut(cycle, 'cee', bobDan, randomInt), null);
// No swap possible: two people left who may not give to each other.
assert.equal(takeOut({ ann: 'bob', bob: 'cee', cee: 'ann' }, 'cee', [{ from: 'bob', to: 'ann' }], randomInt), null);
// Someone has started (Dibs! or a gift marked): never swapped, their giftee stays. Only Bob (the leaver's Santa) or
// one of the others who haven't started may change.
for (let i = 0; i < 100; i++) {
  const next = takeOut(five, 'cee', [], randomInt, ['ann', 'dan']);
  assert.ok(isValid(next), JSON.stringify(next));
  assert.equal(next.ann, 'bob');
  assert.equal(next.dan, 'eve');
}
// Everyone else has started: only the leaver's Santa changes, A→B.
assert.deepEqual(takeOut(five, 'cee', [], randomInt, ['ann', 'dan', 'eve']), { ann: 'bob', bob: 'dan', dan: 'eve', eve: 'ann' });
// Leaver and their Santa give to each other and everyone else has started: one of them has to swap, which beats a
// re-draw for everyone.
const mutual = { ann: 'bob', bob: 'ann', cee: 'dan', dan: 'eve', eve: 'cee' };
for (let i = 0; i < 50; i++) {
  const next = takeOut(mutual, 'bob', [], randomInt, ['cee', 'dan', 'eve']);
  assert.ok(isValid(next), JSON.stringify(next));
  assert.equal(changedSantas(mutual, next).length, 2, JSON.stringify(next));
}
// Two left: they give to each other rather than to someone who's gone.
assert.deepEqual(takeOut({ ann: 'bob', bob: 'cee', cee: 'ann' }, 'cee', [], randomInt), { ann: 'bob', bob: 'ann' });
// Not in the draw: unchanged.
assert.equal(takeOut(cycle, 'zed', [], randomInt), cycle);

console.log('draw-patch: ok');
