// Run: pnpm test (or node --import ./tests/ts-hooks.mjs tests/wish-draft.check.mjs)
import assert from 'node:assert/strict';
import { emptyDraft, isDraftChanged, readStoredDraft, titleForSave } from '../components/wishlist/wish-draft.ts';

const untitled = (shop) => `Etwas von ${shop}`;
const link = { url: 'https://www.otto.de/p/123' };

// A pasted link no page title could be read from: the wish can still be saved, named after the shop.
assert.equal(titleForSave({ ...emptyDraft, links: [link] }, untitled), 'Etwas von otto.de');
assert.equal(titleForSave({ ...emptyDraft, links: [{ ...link, title: 'Wollpullover' }] }, untitled), 'Wollpullover');
assert.equal(titleForSave({ ...emptyDraft, title: '  Socken ', links: [link] }, untitled), 'Socken');
// Without a link the title stays required.
assert.equal(titleForSave(emptyDraft, untitled), '');

// Unsaved: anything typed or pasted.
assert.equal(isDraftChanged(emptyDraft, emptyDraft), false);
assert.equal(isDraftChanged({ ...emptyDraft, links: [link] }, emptyDraft), true);
assert.equal(isDraftChanged({ ...emptyDraft, title: 'Socken' }, emptyDraft), true);

// localStorage is read back defensively: only a well-formed draft with something in it comes back.
const saved = { ...emptyDraft, title: 'Socken', links: [link] };
assert.deepEqual(readStoredDraft(JSON.stringify(saved)), saved);
assert.deepEqual(readStoredDraft(JSON.stringify({ title: 'Nur Titel' })), { ...emptyDraft, title: 'Nur Titel' });
assert.equal(readStoredDraft(null), null);
assert.equal(readStoredDraft('{kaputt'), null);
assert.equal(readStoredDraft(JSON.stringify(emptyDraft)), null);
assert.equal(readStoredDraft(JSON.stringify({ ...saved, links: [{ url: 'javascript:alert(1)' }] })), null);
assert.equal(readStoredDraft(JSON.stringify({ ...saved, kind: 'bribe' })), null);
assert.equal(readStoredDraft(JSON.stringify([1, 2])), null);

console.log('wish-draft: ok');
