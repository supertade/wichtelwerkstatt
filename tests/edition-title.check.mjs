// Run: pnpm test (or node --import ./tests/ts-hooks.mjs tests/edition-title.check.mjs)
import assert from 'node:assert/strict';
import { defaultEditionTitle, titleForKind } from '../lib/schema/edition.ts';

assert.equal(titleForKind('White Elephant 2026', 'whiteElephant', 'secretSanta', []), 'Secret Santa 2026');
assert.equal(titleForKind('White elephant 2026', 'whiteElephant', 'conspiracy', []), 'Conspiracy Santa 2026');
assert.equal(titleForKind('White Elephant 2026 (2)', 'whiteElephant', 'secretSanta', ['Secret Santa 2026']), 'Secret Santa 2026 (2)');
assert.equal(titleForKind('Conspiracy Santa 2027', 'conspiracy', 'secretSanta', ['Secret Santa 2027', 'Secret Santa 2027 (2)']), 'Secret Santa 2027 (3)');
assert.equal(titleForKind('Office swap 2026', 'whiteElephant', 'secretSanta', []), 'Office swap 2026');
assert.equal(titleForKind('Secret Santa 2026', 'whiteElephant', 'conspiracy', []), 'Secret Santa 2026');

// German groups get German default titles, numbered the same way.
assert.equal(defaultEditionTitle(2026, [], 'secretSanta', 'de'), 'Wichteln 2026');
assert.equal(defaultEditionTitle(2026, ['Wichteln 2026'], 'secretSanta', 'de'), 'Wichteln 2026 (2)');
assert.equal(defaultEditionTitle(2026, [], 'whiteElephant', 'de'), 'Klauwichteln 2026');
assert.equal(defaultEditionTitle(2026, [], 'conspiracy', 'en'), 'Conspiracy Santa 2026');
// Switching kind keeps the title's language.
assert.equal(titleForKind('Wichteln 2026', 'secretSanta', 'whiteElephant', []), 'Klauwichteln 2026');
assert.equal(titleForKind('Klauwichteln 2026 (2)', 'whiteElephant', 'conspiracy', ['Gemeinsam schenken 2026']), 'Gemeinsam schenken 2026 (2)');
console.log('edition title check ok');
