// Run: pnpm test (or node --import ./tests/ts-hooks.mjs tests/key.check.mjs)
import assert from 'node:assert/strict';
import { isKeyEmail, keyFromLink } from '../lib/key.ts';
import { hashKey, keyEmail, newKey } from '../lib/server/key.ts';

// A key account's address is a placeholder no mail can reach.
const email = keyEmail();
assert.match(email, /^[a-f0-9]{24}@schluessel\.invalid$/);
assert.notEqual(keyEmail(), email);
assert.equal(isKeyEmail(email), true);
assert.equal(isKeyEmail('ann@example.com'), false);
assert.equal(isKeyEmail(undefined), false);

// 256 bits, URL-safe, never the same twice; only the hash is stored.
const key = newKey();
assert.match(key, /^[A-Za-z0-9_-]{43}$/);
assert.notEqual(newKey(), key);
assert.equal(hashKey(key), hashKey(key));
assert.notEqual(hashKey(key), key);
assert.match(hashKey(key), /^[a-f0-9]{64}$/);

// The link carries the key in the fragment; a pasted link or the bare key both work.
assert.equal(keyFromLink(`https://wichtel.example/k#${key}`), key);
assert.equal(keyFromLink(`  ${key} `), key);
for (const junk of ['', 'https://wichtel.example/k#', 'https://wichtel.example/k#kurz', 'x'.repeat(500)]) {
  assert.equal(keyFromLink(junk), null);
}
console.log('key check ok');
