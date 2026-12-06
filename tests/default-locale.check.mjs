// Run: pnpm test (or node --import ./tests/ts-hooks.mjs tests/default-locale.check.mjs)
import assert from 'node:assert/strict';
import { localePath, publicPathOf } from '../components/shell/public-pages.ts';
import { preferredLocale } from '../lib/server/locale.ts';

const headers = (init) => new Headers(init);

// German unless someone switched: an English browser alone doesn't change the language.
assert.equal(preferredLocale(undefined), 'de');
assert.equal(preferredLocale(headers({ 'accept-language': 'en-US,en;q=0.9' })), 'de');
assert.equal(preferredLocale(headers({ 'accept-language': 'en-US', cookie: 'NEXT_LOCALE=en' })), 'en');
assert.equal(preferredLocale(headers({ cookie: 'a=1; NEXT_LOCALE=de' })), 'de');
assert.equal(preferredLocale(headers({ cookie: 'NEXT_LOCALE=fr' })), 'de');
// The group's language is the fallback for its join page.
assert.equal(preferredLocale(headers({ 'accept-language': 'de' }), 'en'), 'en');

// Public pages: German without a prefix, English under /en.
assert.equal(localePath('/', 'de'), '/');
assert.equal(localePath('/privacy', 'de'), '/privacy');
assert.equal(localePath('/', 'en'), '/en');
assert.equal(localePath('/pick', 'en'), '/en/pick');
assert.equal(publicPathOf('/en'), '/');
assert.equal(publicPathOf('/en/privacy'), '/privacy');
assert.equal(publicPathOf('/pick'), '/pick');
assert.equal(publicPathOf('/de/pick'), undefined);
assert.equal(publicPathOf('/g/[slug]'), undefined);
console.log('default locale check ok');
