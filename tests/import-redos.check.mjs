// Run: pnpm test (or node --import ./tests/ts-hooks.mjs tests/import-redos.check.mjs)
// A page anyone can point the importer at must not stall the server: the regexes stay linear on
// hostile markup of the full fetch size.
import assert from 'node:assert/strict';
import { extractProduct } from '../lib/server/import/extract-product.ts';
import { FETCH_LIMITS } from '../lib/server/import/safe-fetch.ts';

const size = FETCH_LIMITS.maxBytes;
const hostile = [
  '<meta ',
  '<title>',
  '<script type="application/ld+json">',
  '<span id="productTitle"',
  '<div itemtype="https://schema.org/Product"><b itemprop="name" ',
  '<a itemprop=x>',
  '<script type="application/ld+json"></script>',
  '<b itemprop="p" >x',
  '<',
];
const pages = hostile.map((piece) => [JSON.stringify(piece), piece.repeat(Math.ceil(size / piece.length)).slice(0, size)]);
// cleanText strips tags from values: a closed title made of unclosed `<` must not stall it either.
pages.push(['title of "<"', `<title>${'<'.repeat(size - 20)}</title>`]);
for (const [piece, html] of pages) {
  const started = performance.now();
  extractProduct(html, 'https://www.amazon.de/dp/B000000000');
  const ms = performance.now() - started;
  assert.ok(ms < 1500, `${piece} × ${size} B took ${ms.toFixed(0)} ms`);
}
console.log('import redos check ok');
