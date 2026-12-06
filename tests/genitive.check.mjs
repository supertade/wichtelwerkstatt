// Run: pnpm test (or node --import ./tests/ts-hooks.mjs tests/genitive.check.mjs)
import assert from 'node:assert/strict';
import { ownerName } from '../lib/genitive.ts';

assert.equal(ownerName('Daniel Schulz', 'de'), 'Daniels');
assert.equal(ownerName('Jonas Neumann', 'de'), 'Jonas’');
assert.equal(ownerName('Max', 'de'), 'Max’');
assert.equal(ownerName('Daniel', 'en'), 'Daniel’s');
assert.equal(ownerName('James', 'en'), 'James’');
console.log('ok  genitive: first name as owner');
