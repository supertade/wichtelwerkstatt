// Run: pnpm test (or node --import ./tests/ts-hooks.mjs tests/tips-open.check.mjs)
import assert from 'node:assert/strict';
import { tipsOpen } from '../lib/schema/edition.ts';

// From joining until gift day is over, for rounds that draw names.
for (const status of ['open', 'drawn', 'giftday']) assert.equal(tipsOpen({ status, kind: 'secretSanta' }), true, status);
// A finished round takes no more tips: the overview must not offer the link either.
assert.equal(tipsOpen({ status: 'done', kind: 'secretSanta' }), false);
assert.equal(tipsOpen({ status: 'draft', kind: 'secretSanta' }), false);
assert.equal(tipsOpen({ status: 'drawn', kind: 'whiteElephant' }), false);
assert.equal(tipsOpen({ status: 'drawn' }), true);
console.log('tips open check ok');
