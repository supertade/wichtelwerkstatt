// Run: pnpm test (or node --import ./tests/ts-hooks.mjs tests/pairing.check.mjs)
import assert from 'node:assert/strict';
import { deviceLabel, PAIR_CHOICES, PAIR_MOTIFS, pairIdFromLink, pairLink } from '../lib/pairing.ts';
import { approvalFor, claimFor, hashPairSecret, motifChoices, newPairing } from '../lib/server/pairing.ts';

const now = new Date('2026-12-24T18:00:00Z');
const later = (seconds) => new Date(now.getTime() + seconds * 1000);

// A new pairing: the id goes in the QR code, the secret stays on the new device; only hashes are stored.
const { id, secret, doc } = newPairing({ device: 'Mac · Safari', now });
assert.match(id, /^[A-Za-z0-9_-]{22}$/);
assert.match(secret, /^[A-Za-z0-9_-]{43}$/);
assert.notEqual(doc._id, id);
assert.equal(doc.secretHash, hashPairSecret(secret));
assert.notEqual(doc.secretHash, secret);
assert.equal(doc.status, 'pending');
assert.ok(PAIR_MOTIFS.includes(doc.motif));
assert.equal(doc.choices.length, PAIR_CHOICES);
assert.ok(doc.choices.includes(doc.motif));
assert.equal(new Set(doc.choices).size, PAIR_CHOICES);
assert.equal(doc.expiresAt.getTime() - now.getTime(), 2 * 60 * 1000);
assert.notEqual(newPairing({ device: '', now }).id, id);

// The right motif can sit anywhere among the choices, never twice.
const positions = new Set();
for (let i = 0; i < 200; i++) {
  const choices = motifChoices('star');
  assert.equal(new Set(choices).size, PAIR_CHOICES);
  positions.add(choices.indexOf('star'));
}
assert.deepEqual([...positions].sort(), [0, 1, 2, 3]);

// The link carries the id in the fragment, which never reaches the server's logs.
const link = pairLink('https://wichteln.example', id);
assert.equal(link, `https://wichteln.example/pair#${id}`);
assert.equal(pairIdFromLink(new URL(link).hash), id);
assert.equal(pairIdFromLink(link), id);
assert.equal(pairIdFromLink('#kurz'), null);
assert.equal(pairIdFromLink(''), null);

// Approving: one try. The right motif approves, a wrong one burns the code; expired or used codes stay closed.
assert.equal(approvalFor(doc, { motif: doc.motif, now }), 'approved');
const wrong = doc.choices.find((motif) => motif !== doc.motif);
assert.equal(approvalFor(doc, { motif: wrong, now }), 'rejected');
assert.equal(approvalFor(doc, { motif: doc.motif, now: later(121) }), 'expired');
assert.equal(approvalFor({ ...doc, status: 'approved' }, { motif: doc.motif, now }), 'used');
assert.equal(approvalFor({ ...doc, status: 'rejected' }, { motif: doc.motif, now }), 'used');

// Claiming: only with the secret, only once approved, and nothing about the account before that.
const secretHash = hashPairSecret(secret);
assert.deepEqual(claimFor(doc, { secretHash, now }), { state: 'pending' });
const approved = { ...doc, status: 'approved', userId: 'u1' };
assert.deepEqual(claimFor(approved, { secretHash, now }), { state: 'approved', userId: 'u1' });
assert.deepEqual(claimFor(approved, { secretHash: hashPairSecret('falsch'), now }), { state: 'gone' });
assert.deepEqual(claimFor({ ...doc, status: 'rejected' }, { secretHash, now }), { state: 'gone' });
assert.deepEqual(claimFor(approved, { secretHash, now: later(121) }), { state: 'gone' });
assert.deepEqual(claimFor(null, { secretHash, now }), { state: 'gone' });

// Device names from the user agent, so the phone can say what it is letting in.
const ua = {
  macSafari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Safari/605.1.15',
  winEdge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0',
  winChrome: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
  linuxFirefox: 'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1',
  android: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36',
  tv: 'Mozilla/5.0 (SMART-TV; Linux; Tizen 8.0) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/7.0 Chrome/120.0 TV Safari/537.36',
};
assert.equal(deviceLabel(ua.macSafari), 'Mac · Safari');
assert.equal(deviceLabel(ua.winEdge), 'Windows · Edge');
assert.equal(deviceLabel(ua.winChrome), 'Windows · Chrome');
assert.equal(deviceLabel(ua.linuxFirefox), 'Linux · Firefox');
assert.equal(deviceLabel(ua.iphone), 'iPhone · Safari');
assert.equal(deviceLabel(ua.android), 'Android · Chrome');
assert.equal(deviceLabel(ua.tv), 'Smart-TV · Samsung Internet');
assert.equal(deviceLabel(''), '');
assert.equal(deviceLabel(null), '');
assert.equal(deviceLabel('x'.repeat(5000)), '');
console.log('pairing check ok');
