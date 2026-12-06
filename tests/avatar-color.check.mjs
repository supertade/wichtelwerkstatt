// Run: pnpm test (or node --import ./tests/ts-hooks.mjs tests/avatar-color.check.mjs)
import assert from 'node:assert/strict';
import { avatarColors, readAvatarColor } from '../lib/schema/user.ts';

// The six colours of design/wichtelpost-web's Konto, in its order.
assert.deepEqual([...avatarColors], ['gold', 'red', 'green', 'rose', 'cream', 'ink']);
for (const color of avatarColors) assert.equal(readAvatarColor(color), color);

// Picks saved before the switch to these six map to the nearest new one.
assert.equal(readAvatarColor('yellow'), 'gold');
assert.equal(readAvatarColor('mint'), 'green');
assert.equal(readAvatarColor('coral'), 'rose');
assert.equal(readAvatarColor('primary-muted'), 'rose');

// No pick, or something unknown: none, so the colour is derived from the member id.
assert.equal(readAvatarColor(undefined), undefined);
assert.equal(readAvatarColor(null), undefined);
assert.equal(readAvatarColor('lila'), undefined);
console.log('avatar-color check ok');
