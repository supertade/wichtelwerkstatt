// Run: pnpm test (or node tests/draw-rules.check.mjs)
import assert from 'node:assert/strict';
import { assertDrawable, effectiveRules } from '../lib/server/draw/rules.ts';

// Last time: ann→bob, bob→cee, cee→ann. With only these three this time, "not the same" leaves one draw: the reverse.
const ids = ['ann', 'bob', 'cee'];
const previous = [{ from: 'ann', to: 'bob' }, { from: 'bob', to: 'cee' }, { from: 'cee', to: 'ann' }];
assert.deepEqual(effectiveRules(ids, { standing: [], previous }), previous);

// Four people, Ann may only give to Bob (standing rule), but she had Bob last time: no draw honours both, so the draw
// quietly goes without "not the same".
const four = ['ann', 'bob', 'cee', 'dan'];
const lastFour = [{ from: 'ann', to: 'bob' }, { from: 'bob', to: 'cee' }, { from: 'cee', to: 'dan' }, { from: 'dan', to: 'ann' }];
const standing = [{ from: 'ann', to: 'cee' }, { from: 'ann', to: 'dan' }];
assert.deepEqual(effectiveRules(four, { standing, previous: lastFour }), standing);

// Never an error that singles out last time's pairs: that answer would let an organizer probe them.
assert.doesNotThrow(() => assertDrawable(four, { standing, previous: lastFour }));
// The standing rules still refuse with names.
assert.throws(
  () => assertDrawable(ids, { standing: [{ from: 'ann', to: 'cee' }, { from: 'cee', to: 'ann' }], previous: [] }),
  (error) => error.code === 'DRAW_IMPOSSIBLE' || error.message === 'DRAW_IMPOSSIBLE'
);

console.log('draw-rules: ok');
