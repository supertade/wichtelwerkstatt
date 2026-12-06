// Run: pnpm test (or node --import ./tests/ts-hooks.mjs tests/format-budget.check.mjs)
import assert from 'node:assert/strict';
import { formatBudget } from '../lib/format-budget.ts';

const eur = (amount, maxAmount) => ({ currency: 'EUR', amount, ...(maxAmount !== undefined && { maxAmount }) });
const clean = (text) => text.replace(/\s/g, ' ');

// A range shows the currency once, as design/wichtelpost writes it: "30–50 €".
assert.equal(clean(formatBudget(eur(3000, 5000), 'de')), '30–50 €');
assert.equal(clean(formatBudget(eur(2500), 'de')), '25 €');
assert.equal(clean(formatBudget(eur(2500, 2500), 'de')), '25 €');
assert.equal(clean(formatBudget(eur(1250, 2000), 'de')), '12,50–20,00 €');
assert.match(clean(formatBudget(eur(3000, 5000), 'en')), /^€30\s?–\s?€?50$/);
console.log('format-budget check ok');
