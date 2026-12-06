// Run: pnpm test (or node --import ./tests/ts-hooks.mjs tests/edition-draft.check.mjs)
import assert from 'node:assert/strict';
import { draftFromEdition, toEditionInput } from '../components/settings/edition-draft.ts';

const edition = {
  number: 1,
  title: 'Wichteln 2027',
  kind: 'secretSanta',
  exchangeMode: 'inPerson',
  timeZone: 'Europe/Berlin',
  giftDay: { date: '2027-01-03', time: '17:00', place: 'bei Oma' },
};

// The place on gift day survives a save from the settings, and can be changed or cleared there.
const draft = draftFromEdition(edition);
assert.equal(draft.place, 'bei Oma');
assert.deepEqual(toEditionInput(draft, 'g', 1).giftDay, { date: '2027-01-03', time: '17:00', place: 'bei Oma' });
assert.equal(toEditionInput({ ...draft, place: 'im Garten' }, 'g', 1).giftDay.place, 'im Garten');
assert.equal('place' in toEditionInput({ ...draft, place: '  ' }, 'g', 1).giftDay, false);

// Without a gift day there's nowhere to put it.
assert.equal(toEditionInput({ ...draft, giftDate: '' }, 'g', 1).giftDay, undefined);
console.log('edition draft check ok');
