// The whole family round in a real browser against a running app, with checks along the way: create the group,
// seven join by link, wishes, draw, anonymous questions, gift day with dice and live guesses, scoreboard.
//   pnpm e2e                                   against http://localhost:3000 and the Mongo container of docker-compose.yml
//   BASE=… MONGO_CONTAINER=… MONGO_DB=… pnpm e2e   another app or database (MONGO_DB falls back to MONGODB_DB)
//   BASE=https://… MONGO_SSH=user@host pnpm e2e    a server: database checks over SSH, the test group is deleted at the end
// Signs up 9 people: the sign-up limit (10 per IP in 10 minutes) allows one run at a time.
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const OUT = resolve(process.env.E2E_OUT ?? 'e2e-results');
const here = (p) => join(OUT, p);
rmSync(OUT, { recursive: true, force: true });
for (const dir of ['state', 'shots']) mkdirSync(here(dir), { recursive: true });

const BASE = process.env.BASE ?? 'http://localhost:3000';
const MONGO_SSH = process.env.MONGO_SSH;
const MONGO_DB = process.env.MONGO_DB ?? process.env.MONGODB_DB ?? (MONGO_SSH ? 'wichtelpost' : 'wichtelpost_dev');
const MONGO_CONTAINER = process.env.MONGO_CONTAINER ?? 'wichtelwerkstatt-mongo-1';
const DESKTOP = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 };
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const FAMILY = ['Mia', 'Lena', 'Emma', 'Paul', 'Ben', 'Jonas', 'Oma'];
const EVERYONE = ['Alex', ...FAMILY];
const WISHES = {
  Alex: ['Mechanische Tastatur', 'Brettspiel Azul'],
  Mia: ['Yogamatte', 'Kuschelsocken'],
  Lena: ['Kinogutschein', 'Fotobuch vom Sommer'],
  Emma: ['Gartenschere', 'Duftkerze mit Zimt'],
  Paul: ['Kaffeebohnen aus der Rösterei', 'Werkzeugkoffer'],
  Ben: ['LEGO Technic', 'Fußball'],
  Jonas: ['Angelzubehör', 'Kapuzenpullover'],
  Oma: ['Kreuzworträtselbuch', 'Fotokalender mit den Enkeln'],
};
const ROLLS = ['Oma', 'Ben', 'Jonas', 'Lena', 'Alex', 'Emma', 'Mia', 'Paul'];

const run = { checks: [], giftees: {}, guesses: [], latencies: [] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const statePath = (name) => here(`state/${name}.json`);
const group = () => `/g/${run.slug}`;
const save = () => writeFileSync(here('result.json'), JSON.stringify(run, null, 2));

const check = (label, ok, detail = '') => {
  run.checks.push({ label, ok: Boolean(ok), detail });
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${label}${detail ? `  (${detail})` : ''}`);
  save();
};

const mongo = (js) => {
  const script = `print(EJSON.stringify((() => { ${js} })(), {relaxed: true}))`;
  // Over SSH the script travels base64-encoded, so no shell quoting can break it.
  const out = MONGO_SSH
    ? execFileSync('ssh', ['-o', 'BatchMode=yes', MONGO_SSH, `mongosh ${MONGO_DB} --quiet --eval "$(echo ${Buffer.from(script).toString('base64')} | base64 -d)"`], { encoding: 'utf8' })
    : execFileSync('docker', ['exec', MONGO_CONTAINER, 'mongosh', MONGO_DB, '--quiet', '--eval', script], { encoding: 'utf8' });
  return JSON.parse(out);
};
const dbGroup = () => mongo(`return db.groups.findOne({ slug: ${JSON.stringify(run.slug)} })`);
const dbEdition = () => mongo(`const g = db.groups.findOne({ slug: ${JSON.stringify(run.slug)} }); return db.editions.find({ groupId: g._id }).sort({ number: -1 }).limit(1).toArray()[0]`);
// On a server questions and Psst!s arrive at the next full hour (lib/server/delivery.ts): wait for the latest one.
const waitForDelivery = async (collection, field, what) => {
  const at = mongo(`const g = db.groups.findOne({ slug: ${JSON.stringify(run.slug)} }); const e = db.editions.find({ groupId: g._id }).sort({ number: -1 }).limit(1).toArray()[0]; return db.${collection}.find({ editionId: e._id }).sort({ ${field}: -1 }).limit(1).toArray()[0]?.${field} ?? null`);
  const wait = at ? new Date(at.$date ?? at).getTime() - Date.now() : 0;
  if (wait <= 0) return;
  console.log(`     warte ${Math.ceil(wait / 60_000)} min, bis die ${what} zugestellt sind`);
  await sleep(wait + 5_000);
};
const ids = () => Object.fromEntries(dbGroup().members.filter((m) => m.status === 'joined').map((m) => [m.name, m.id]));

const browsers = {};
// A script the CSP blocks shows up as a console error; the production build allows inline scripts by hash only.
const cspBlocked = [];
const watchCsp = (page, who) =>
  page.on('console', (msg) => msg.type() === 'error' && /Content Security Policy/.test(msg.text()) && cspBlocked.push(`${who}: ${msg.text().slice(0, 160)}`));
const open = async (name, device) => {
  const browser = (browsers.b ??= await chromium.launch({ channel: 'chromium', args: ['--lang=de-DE'] }));
  const ctx = await browser.newContext({ baseURL: BASE, locale: 'de-DE', timezoneId: 'Europe/Berlin', ...device, ...(name && { storageState: statePath(name) }) });
  const page = await ctx.newPage();
  watchCsp(page, name ?? 'new');
  const bodies = [];
  page.on('pageerror', (e) => console.log(`  [${name}] pageerror`, e.message.split('\n')[0]));
  page.on('response', async (res) => {
    if (!res.url().includes('/api/trpc')) return;
    try { bodies.push({ t: Date.now(), url: res.url(), text: await res.text() }); } catch {}
  });
  // Every live message as it arrives in the page, to tell a stalled stream from a view overwritten later.
  await ctx.addInitScript(() => {
    const Native = window.EventSource;
    window.__live = [];
    window.EventSource = class extends Native {
      constructor(...args) {
        super(...args);
        this.addEventListener('message', (e) => window.__live.push(`${new Date().toISOString().slice(11, 19)} ${e.data.length}B`));
        this.addEventListener('error', () => window.__live.push(`${new Date().toISOString().slice(11, 19)} error`));
      }
    };
  });
  // The live stream (server-sent events): when a phone misses an update, this says whether it was ever connected.
  const streams = [];
  const live = (req) => req.url().includes('/api/giftday/');
  page.on('request', (req) => live(req) && streams.push(`${new Date().toISOString().slice(11, 19)} open`));
  page.on('response', (res) => live(res.request()) && streams.push(`${new Date().toISOString().slice(11, 19)} ${res.status()}`));
  page.on('requestfailed', (req) => live(req) && streams.push(`${new Date().toISOString().slice(11, 19)} failed ${req.failure()?.errorText}`));
  page.on('requestfinished', (req) => live(req) && streams.push(`${new Date().toISOString().slice(11, 19)} closed`));
  return { ctx, page, bodies, streams, save: (as = name) => ctx.storageState({ path: statePath(as) }), close: () => ctx.close() };
};
const fresh = async (device) => {
  const browser = (browsers.b ??= await chromium.launch({ channel: 'chromium', args: ['--lang=de-DE'] }));
  const ctx = await browser.newContext({ baseURL: BASE, locale: 'de-DE', timezoneId: 'Europe/Berlin', ...device });
  const page = await ctx.newPage();
  watchCsp(page, 'fresh');
  return { ctx, page, bodies: [], save: (as) => ctx.storageState({ path: statePath(as) }), close: () => ctx.close() };
};
// The dev server's "N" badge sits over the page; hidden so shots look like production (README pictures come from here).
const shot = async (page, name) => {
  await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' });
  await page.screenshot({ path: here(`shots/${name}.png`), fullPage: true });
};
const textOf = (page) => page.locator('body').innerText();

/** All objects in a tRPC body (deep), for checks on what the server sends. */
const objectsIn = (text) => {
  const out = [];
  const walk = (v) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') { out.push(v); Object.values(v).forEach(walk); }
  };
  try { walk(JSON.parse(text)); } catch {}
  return out;
};

const openLetter = async (page) => {
  await page.getByRole('tab', { name: 'Mein Brief' }).click();
  // Envelope, then seal, then the letter: each appears after an animation, slower over a real network.
  const envelope = page.getByRole('button', { name: /Brief ist da/ });
  const seal = page.getByRole('button', { name: /Siegel brechen/ });
  const letter = page.getByText(/du beschenkst/).first();
  for (const deadline = Date.now() + 30_000; Date.now() < deadline; await sleep(250)) {
    if (await letter.isVisible()) return;
    if (await seal.first().isVisible()) await seal.first().click().catch(() => undefined);
    else if (await envelope.first().isVisible()) await envelope.first().click().catch(() => undefined);
  }
  await letter.waitFor({ timeout: 1 });
};

// ---------------------------------------------------------------------------------------------------------------

const steps = {
  // Pages without a group, also on the narrowest phone (320 px, iPhone SE 1st gen): nothing sticks out sideways.
  async pages() {
    const paths = [['/', 200], ['/en', 200], ['/auth/sign-in', 200], ['/privacy', 200], ['/k', 200], ['/gibt-es-nicht', 404]];
    for (const device of [DESKTOP, { ...PHONE, viewport: { width: 320, height: 568 } }]) {
      const t = await fresh(device);
      for (const [path, status] of paths) {
        const response = await t.page.goto(path, { waitUntil: 'networkidle' });
        // Against the device width: a mobile browser widens its layout viewport to fit what sticks out.
        const { width } = device.viewport;
        const scroll = await t.page.evaluate(() => document.documentElement.scrollWidth);
        check(`${path} bei ${width} px: Status ${status}, nichts ragt seitlich raus`, response.status() === status && scroll <= width, `${response.status()}, ${scroll} px breit`);
      }
      await t.close();
    }
  },
  async create() {
    const t = await fresh(DESKTOP);
    await t.page.goto('/', { waitUntil: 'networkidle' });
    await t.page.getByRole('link', { name: /Wichteln starten/ }).first().click();
    await t.page.waitForURL('**/new');
    await t.page.waitForLoadState('networkidle');
    await t.page.locator('#group-name').fill('Familienwichteln Probelauf');
    await t.page.locator('#gift-date').fill('2026-12-24');
    await t.page.locator('#budget-amount').fill('25');
    await t.page.locator('#budget-max').fill('40');
    await t.page.getByRole('button', { name: 'Weiter zu den Leuten' }).click();
    await t.page.getByLabel('Dein Name').fill('Alex');
    await t.page.getByRole('button', { name: 'Runde anlegen' }).click();
    const key = t.page.locator('input[value*="/k#"]');
    await key.waitFor();
    run.tadeKey = await key.inputValue();
    await t.page.getByRole('button', { name: 'Ohne Speichern weiter' }).click();
    const join = t.page.locator('#join-link');
    await join.waitFor();
    run.link = await join.inputValue();
    run.slug = new URL(run.link).pathname.split('/')[2];
    check('Alex legt die Gruppe an und bekommt einen Einladungslink', run.link && run.slug, run.link);
    await t.save('Alex');
    await t.close();
  },

  async join() {
    // Before anyone joined, Alex can't draw alone.
    const t0 = await open('Alex', DESKTOP);
    await t0.page.goto(group(), { waitUntil: 'networkidle' });
    await shot(t0.page, '01-tade-allein');
    await t0.close();

    for (const name of FAMILY) {
      const p = await fresh(PHONE);
      await p.page.goto(run.link, { waitUntil: 'networkidle' });
      await p.page.locator('#person-name').fill(name);
      await p.page.getByRole('button', { name: 'Mitmachen' }).click();
      await p.page.locator('input[value*="/k#"]').waitFor();
      await p.page.getByRole('button', { name: 'Ohne Speichern weiter' }).click();
      await p.page.waitForURL(`**${group()}`);
      await p.page.waitForLoadState('networkidle');
      const joined = await p.page.getByText('Familienwichteln Probelauf').first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
      check(`${name} tritt über den Link bei (Handy, ohne Konto)`, joined);
      await p.save(name);
      await p.close();
    }
    // Alex's phone: the personal key link from creating the group signs Alex in on a second device. It shows a letter
    // first and signs in only after a tap, so a link alone can't switch anyone's account.
    const tp = await fresh(PHONE);
    await tp.page.goto(run.tadeKey, { waitUntil: 'networkidle' });
    const letter = tp.page.getByTestId('letter-name');
    await letter.waitFor();
    const letterTo = (await letter.innerText()).trim();
    const before = await tp.page.evaluate(() => fetch('/api/auth/get-session').then((r) => r.json()));
    check('Der Schlüssel-Link zeigt erst einen Brief an Alex und meldet noch niemanden an', letterTo === 'Alex' && !before, letterTo);
    await tp.page.getByRole('button', { name: 'Brief öffnen' }).click();
    await tp.page.waitForURL('**/app');
    await tp.page.goto(group(), { waitUntil: 'networkidle' });
    const tpText = await textOf(tp.page);
    check('Alex meldet sich zusätzlich am eigenen Handy an (Schlüssel-Link)', tpText.includes('Familienwichteln Probelauf') && !/Mitmachen/.test(tpText));
    await tp.save('AlexPhone');
    await tp.close();

    // Airmail pairing: a laptop shows a code and a motif, Alex's phone scans it and picks the same motif.
    const laptop = await fresh(DESKTOP);
    await laptop.page.goto('/auth/sign-in', { waitUntil: 'networkidle' });
    await laptop.page.getByRole('button', { name: 'Mit dem Handy anmelden' }).click();
    const pairCode = laptop.page.locator('[data-pair-link]');
    await pairCode.waitFor();
    const pairUrl = await pairCode.getAttribute('data-pair-link');
    const motif = (await laptop.page.getByTestId('pair-motif').innerText()).trim();
    const phone = await open('AlexPhone', PHONE);
    await phone.page.goto(pairUrl, { waitUntil: 'networkidle' });
    await phone.page.getByRole('button', { name: motif }).click();
    await phone.page.getByText('Erledigt').waitFor();
    const paired = await laptop.page.waitForURL('**/app', { timeout: 15_000 }).then(() => true, () => false);
    check('Alex meldet einen Laptop per Luftpost-Kopplung an (Handy scannt, Motiv passt)', paired, motif);
    await phone.close();
    await laptop.close();

    const members = dbGroup().members.filter((m) => m.status === 'joined');
    check('Alle 8 sind in der Gruppe', members.length === 8, members.map((m) => m.name).join(', '));
  },

  async wishes() {
    for (const name of EVERYONE) {
      const p = await open(name, name === 'Alex' ? DESKTOP : PHONE);
      await p.page.goto('/wishlist', { waitUntil: 'networkidle' });
      for (const wish of WISHES[name].toReversed()) {
        await p.page.locator('input[id$="-title"]').first().fill(wish);
        await p.page.getByRole('button', { name: 'Auf den Zettel' }).click();
        await p.page.getByText(wish, { exact: true }).first().waitFor();
        await sleep(150);
      }
      await p.close();
    }
    const n = mongo(`return db.wishes.countDocuments({ ownerId: { $in: db.groups.findOne({ slug: ${JSON.stringify(run.slug)} }).members.map((m) => m.userId) } })`);
    check('Alle haben ihren Wunschzettel geschrieben', n === 16, `${n} Wünsche`);
  },

  async draw() {
    const b = await open('Mia', PHONE);
    await b.page.goto(group(), { waitUntil: 'networkidle' });
    check('Mia (keine Orga) kann keine Lose ziehen', (await b.page.getByRole('button', { name: 'Lose ziehen' }).count()) === 0);
    await b.close();

    const t = await open('Alex', DESKTOP);
    await t.page.goto(group(), { waitUntil: 'networkidle' });
    await t.page.getByRole('button', { name: 'Lose ziehen' }).first().click();
    await t.page.getByRole('dialog').getByRole('button', { name: 'Lose ziehen' }).click();
    await t.page.getByRole('button', { name: /Dein Brief ist da/ }).filter({ visible: true }).first().waitFor();
    await t.close();

    const id = ids();
    const nameOf = Object.fromEntries(Object.entries(id).map(([n, i]) => [i, n]));
    const a = dbEdition().draw.assignments;
    run.assign = Object.fromEntries(Object.entries(a).map(([s, g]) => [nameOf[s], nameOf[g]]));
    const santas = Object.keys(run.assign), giftees = Object.values(run.assign);
    check('Auslosung: jede Person beschenkt genau eine andere', santas.length === 8 && new Set(giftees).size === 8 && santas.every((s) => run.assign[s] !== s && EVERYONE.includes(run.assign[s])), JSON.stringify(run.assign));
  },

  async letters() {
    for (const name of EVERYONE) {
      const p = await open(name, PHONE);
      await p.page.goto(group(), { waitUntil: 'networkidle' });
      await openLetter(p.page);
      await sleep(600);
      const text = await p.page.locator('main').innerText();
      const shown = /du beschenkst[^\n]*\n+\s*(.+)/.exec(text)?.[1].trim();
      const want = run.assign[name];
      check(`${name} sieht im Brief das richtige Wichtelkind mit Wunschzettel`, shown === want && text.includes(WISHES[want][0]), `${shown}, Wunsch ${WISHES[want][0]}`);
      const others = EVERYONE.filter((n) => n !== want && n !== name).filter((n) => text.includes(`du beschenkst ${n}`));
      if (name === 'Mia') await shot(p.page, '02-brief-birte');
      await p.close();
    }
  },

  async questions() {
    const id = ids();
    const asked = {};
    for (const [i, santa] of EVERYONE.entries()) {
      const p = await open(santa, PHONE);
      await p.page.goto(group(), { waitUntil: 'networkidle' });
      await openLetter(p.page);
      await p.page.getByRole('button', { name: 'Frage stellen' }).first().click();
      const q = `Was wäre dein Traumgeschenk? (Frage ${i + 1})`;
      await p.page.getByRole('dialog').locator('textarea').fill(q);
      await p.page.getByRole('button', { name: 'Anonym fragen' }).click();
      await sleep(1200);
      asked[run.assign[santa]] = { santa, q };
      await p.close();
    }
    await waitForDelivery('questions', 'notifyAfter', 'Fragen');
    for (const giftee of EVERYONE) {
      const { santa, q } = asked[giftee];
      const p = await open(giftee, PHONE);
      await p.page.goto(group(), { waitUntil: 'networkidle' });
      await sleep(800);
      const text = await textOf(p.page);
      const leaks = p.bodies.flatMap((b) => objectsIn(b.text)).filter((o) => o.text === q && (('askerMemberId' in o) || Object.values(o).includes(id[santa])));
      const nameNear = new RegExp(`${santa}[^\\n]{0,40}(fragt|gefragt)|(Frage|gefragt) von ${santa}`).test(text);
      check(`${giftee} bekommt die Frage, ohne zu erfahren, dass sie von ${santa} ist`, text.includes(q) && leaks.length === 0 && !nameNear);
      if (giftee === 'Oma') await shot(p.page, '03-frage-bei-oma');
      const answer = p.page.locator('main textarea:visible').first();
      await answer.scrollIntoViewIfNeeded();
      await answer.fill(`Antwort von ${giftee}: Socken gehen immer!`);
      await p.page.getByRole('button', { name: 'Antwort abschicken' }).first().click();
      await sleep(1200);
      await p.close();
    }
    for (const santa of EVERYONE) {
      const giftee = run.assign[santa];
      const p = await open(santa, PHONE);
      await p.page.goto(group(), { waitUntil: 'networkidle' });
      await openLetter(p.page);
      await sleep(600);
      check(`${santa} sieht die Antwort von ${giftee}`, (await textOf(p.page)).includes(`Antwort von ${giftee}: Socken gehen immer!`));
      await p.close();
    }
  },

  async shopping() {
    for (const name of EVERYONE) {
      const p = await open(name, PHONE);
      await p.page.goto(group(), { waitUntil: 'networkidle' });
      await openLetter(p.page);
      await p.page.getByRole('button', { name: /Ich hab das Geschenk/ }).first().click();
      const dialog = p.page.getByRole('dialog');
      await dialog.waitFor();
      await dialog.getByRole('checkbox').first().click();
      await dialog.getByRole('button', { name: 'Speichern' }).click();
      await sleep(900);
      await p.close();
    }
    const n = mongo(`const g = db.groups.findOne({ slug: ${JSON.stringify(run.slug)} }); const e = db.editions.find({ groupId: g._id }).sort({ number: -1 }).limit(1).toArray()[0]; return db.gifts.countDocuments({ editionId: e._id })`);
    check('Alle haben ihr Geschenk als besorgt markiert', n === 8, `${n} Geschenke`);
  },

  async giftday() {
    const t = await open('Alex', DESKTOP);
    await t.page.goto(group(), { waitUntil: 'networkidle' });
    await t.page.getByRole('button', { name: 'Mehr' }).click();
    await t.page.getByRole('menuitem', { name: 'Bescherung jetzt starten' }).click();
    await t.page.getByRole('dialog').getByRole('button', { name: 'Bescherung starten' }).click();
    await t.page.getByText('Heute ist Bescherung!').first().waitFor();
    check('Alex startet die Bescherung', true);
    await t.close();
  },

  async live() {
    const id = ids();
    const nameOf = Object.fromEntries(Object.entries(id).map(([n, i]) => [i, n]));
    const santaOf = Object.fromEntries(Object.entries(run.assign).map(([s, g]) => [g, s]));

    const t = await open('Alex', { ...DESKTOP, viewport: { width: 1920, height: 1080 } });
    await t.page.goto(`${group()}/present`, { waitUntil: 'networkidle' });
    await t.page.getByRole('button', { name: 'Einstellungen der Präsentation' }).click();
    await t.page.getByLabel('Wer ist als Nächstes dran?').selectOption({ label: 'Ihr würfelt' });
    await sleep(1500);
    await t.page.keyboard.press('Escape');
    await sleep(800);
    check('Würfeln in der Präsentation eingestellt', dbEdition().unwrapPick === 'dice');
    const liveUrl = (await t.page.locator('p.mono').first().innerText()).trim();
    check('Der QR-Code zeigt auf die Live-Seite der Gruppe', liveUrl === `${BASE}/g/${run.slug}/live`, liveUrl);
    await shot(t.page, '04-tv-intro');

    // Someone who scans the QR without having joined.
    const stranger = await fresh(PHONE);
    await stranger.page.goto(liveUrl, { waitUntil: 'networkidle' });
    await sleep(2500);
    run.strangerUrl = stranger.page.url();
    run.strangerText = (await textOf(stranger.page)).slice(0, 300);
    await shot(stranger.page, '05-fremdes-handy-scannt-qr');
    await stranger.close();

    const phoneOf = { Alex: 'AlexPhone' };
    const phones = {};
    for (const name of EVERYONE) {
      phones[name] = await open(phoneOf[name] ?? name, PHONE);
      await phones[name].page.goto(liveUrl, { waitUntil: 'networkidle' });
    }
    await sleep(1500);
    for (const name of EVERYONE) check(`${name} scannt den QR-Code und landet in der Live-Ansicht`, /Warten auf die Präsentation|Bescherung/.test(await textOf(phones[name].page)));

    const controls = t.page.locator('form').filter({ has: t.page.getByRole('button', { name: 'Zurück' }) });
    await controls.getByRole('button', { name: 'Weiter' }).click();
    await t.page.getByText('Wer hat gewürfelt?').waitFor();
    await sleep(1500);
    check('Fernseher fragt „Wer hat gewürfelt?“', true);
    check('Handys zeigen „Es wird gewürfelt“', /gewürfelt/.test(await textOf(phones.Oma.page)));
    await shot(phones.Oma.page, '06-oma-wartet-auf-wuerfel');

    const knows = (guesser, turn) => (guesser.length + turn) % 3 === 0 || (guesser === 'Oma' && turn % 2 === 0);
    for (const [turn, name] of ROLLS.entries()) {
      const santa = santaOf[name];
      const pick = t.page.getByRole('button', { name: `${name} ist dran` });
      const last = turn === ROLLS.length - 1;
      if (!last) {
        check(`Runde ${turn + 1}: ${name} ist auf dem Fernseher antippbar`, (await pick.count()) === 1);
        await pick.click();
      } else {
        check(`Runde ${turn + 1}: ${name} ist als Letzte(r) automatisch dran`, (await pick.count()) === 0);
      }
      const tapped = Date.now();
      await t.page.getByText('Ratet auf euren Handys').first().waitFor();
      const since = Date.now();

      // Every phone except the Santa's gets the vote.
      const shownAt = {};
      await Promise.all(EVERYONE.map(async (guesser) => {
        const fs = phones[guesser].page.locator('fieldset').filter({ hasText: 'Dein Tipp' });
        // 30 s: a phone whose connection died on the way reopens it after 12 s of silence (lib/schema/live.ts).
        try { await fs.waitFor({ timeout: guesser === santa ? 4000 : 30_000 }); shownAt[guesser] = Date.now() - tapped; } catch {}
      }));
      const missing = EVERYONE.filter((g) => g !== santa && !(g in shownAt));
      const slowest = Math.max(...Object.values(shownAt));
      run.latencies.push(slowest);
      for (const g of missing) await shot(phones[g].page, `fehlt-runde${turn + 1}-${g}`);
      const received = await Promise.all(missing.map((g) => phones[g].page.evaluate(() => window.__live.slice(-6).join(', '))));
      const streamLog = missing.map((g, i) => `${g}: ${phones[g].streams.join(', ') || 'nie verbunden'} | Nachrichten: ${received[i] || 'keine'}`).join('; ');
      const late = Object.entries(shownAt).filter(([, ms]) => ms > 5000).map(([g, ms]) => `${g} erst nach ${(ms / 1000).toFixed(1)} s, Verbindung neu aufgebaut`);
      check(`Runde ${turn + 1}: Abstimmung erscheint bei allen außer ${santa} (Wichtel)`, missing.length === 0 && !(santa in shownAt), missing.length ? `fehlt bei ${streamLog}` : `nach spätestens ${(slowest / 1000).toFixed(1)} s${late.length ? ` (${late.join('; ')})` : ''}`);
      const unwrapText = await textOf(phones.Oma.page);
      check(`Runde ${turn + 1}: Handys zeigen „${name}“ beim Auspacken`, unwrapText.includes(name));

      for (const guesser of EVERYONE) {
        if (guesser === santa || missing.includes(guesser)) continue;
        const fs = phones[guesser].page.locator('fieldset').filter({ hasText: 'Dein Tipp' });
        // Wait for the buttons: over a real network the vote can re-render right after it appeared.
        await fs.getByRole('button').first().waitFor();
        const options = (await fs.getByRole('button').allInnerTexts()).map((o) => o.trim());
        const choice = knows(guesser, turn) && options.includes(santa) ? santa : options.find((o) => o !== santa);
        await fs.getByRole('button', { name: choice, exact: true }).click();
        run.guesses.push({ turn: name, guesser, choice, right: choice === santa });
        await sleep(150);
      }
      await sleep(1500);
      // Before "Who was it from?" no phone may have received this Santa.
      const leak = Object.entries(phones).filter(([, p]) => p.bodies.filter((b) => b.t >= since).flatMap((b) => objectsIn(b.text)).some((o) => (o.memberId === id[name] && typeof o.santa === 'string') || o.santaMemberId === id[santa] || ('right' in o && o.santa === santa)));
      check(`Runde ${turn + 1}: vor dem Auflösen kennt kein Handy den Wichtel`, leak.length === 0, leak.map(([n]) => n).join(', '));
      if (turn === 0) { await shot(phones.Oma.page, '07-oma-tippt'); await shot(t.page, '08-tv-ratet'); }

      await controls.getByRole('button', { name: "Von wem war's?" }).click();
      await t.page.getByText(new RegExp(santa)).first().waitFor();
      await sleep(2500);
      const resolved = await Promise.all(EVERYONE.map(async (g) => (await textOf(phones[g].page)).includes(`Von ${santa}`)));
      check(`Runde ${turn + 1}: aufgelöst, alle Handys zeigen „Von ${santa}“`, resolved.every(Boolean), EVERYONE.filter((_, i) => !resolved[i]).join(', '));
      if (turn === 0) { await shot(phones.Oma.page, '09-oma-aufgeloest'); await shot(t.page, '10-tv-aufgeloest'); }
      await controls.getByRole('button', { name: /Weiter/ }).click();
      await sleep(1500);
    }
    for (let i = 0; i < 4; i++) {
      const submit = controls.locator('button[type=submit]');
      if (!(await submit.count())) break;
      await submit.click();
      await sleep(3000);
    }
    await sleep(2500);
    await shot(t.page, '11-tv-ende');

    const expected = Object.fromEntries(EVERYONE.map((n) => [n, run.guesses.filter((g) => g.guesser === n && g.right).length]));
    run.expected = expected;
    const readBoard = async (page) => {
      const items = await page.locator('ol[aria-label="Rangliste"] li').allInnerTexts();
      return Object.fromEntries(items.map((s) => s.replace(/\s+/g, ' ').trim()).map((s) => { const m = /^\d+\. (.+?) (\d+) Punkte?$/.exec(s); return m ? [m[1], Number(m[2])] : [s, NaN]; }));
    };
    const same = (board) => EVERYONE.every((n) => board[n] === expected[n]);
    const tv = await readBoard(t.page);
    run.tvBoard = tv;
    check('Fernseher: Rangliste stimmt mit allen abgegebenen Tipps überein', same(tv), JSON.stringify(tv));
    for (const name of EVERYONE) {
      const board = await readBoard(phones[name].page);
      check(`${name}: Rangliste am Handy stimmt`, same(board), same(board) ? '' : JSON.stringify(board));
    }
    await shot(phones.Oma.page, '12-oma-ende');
    await shot(phones.Alex.page, '13-tade-handy-ende');

    const progress = dbEdition().unwrapOrder.progress;
    const unwrapped = progress.turns.map((x) => nameOf[x.memberId]);
    check('Jede Person hat genau ein Geschenk ausgepackt', unwrapped.length === 8 && new Set(unwrapped).size === 8, unwrapped.join(', '));
    check('Reihenfolge entspricht den Würfeln', JSON.stringify(unwrapped) === JSON.stringify(ROLLS));
    for (const p of [t, ...Object.values(phones)]) await p.close();
  },

  async finish() {
    const t = await open('Alex', DESKTOP);
    await t.page.goto(group(), { waitUntil: 'networkidle' });
    await t.page.getByRole('button', { name: 'Mehr' }).click();
    await t.page.getByRole('menuitem', { name: 'Bescherung beenden' }).click();
    await sleep(1000);
    const dialog = t.page.getByRole('dialog');
    if (await dialog.count()) await dialog.getByRole('button').filter({ hasText: /beenden/i }).last().click();
    await sleep(2500);
    check('Alex beendet die Bescherung, Runde ist abgeschlossen', dbEdition().status === 'done', dbEdition().status);
    await t.close();
    const o = await open('Oma', PHONE);
    await o.page.goto(group(), { waitUntil: 'networkidle' });
    await sleep(1000);
    await shot(o.page, '14-oma-gruppe-danach');
    await o.close();
  },

  /** On a server the test group goes again, so the real groups stay among themselves. */
  async cleanup() {
    if (!MONGO_SSH) return;
    const t = await open('Alex', DESKTOP);
    await t.page.goto(`${group()}/settings`, { waitUntil: 'networkidle' });
    await t.page.locator('#danger').getByRole('button', { name: 'Gruppe löschen' }).click();
    await t.page.getByRole('dialog').getByRole('button', { name: 'Für alle löschen' }).click();
    await t.page.waitForURL('**/app');
    check('Testgruppe auf dem Server wieder gelöscht', mongo(`return db.groups.countDocuments({ slug: ${JSON.stringify(run.slug)}, deletedAt: { $exists: false } })`) === 0);
    await t.close();
  },
};

try {
  const only = process.argv.slice(2);
  for (const [name, step] of Object.entries(steps)) {
    if (only.length && !only.includes(name)) continue;
    console.log(`== ${name}`);
    await step();
  }
  const csp = (await fetch(new URL('/', BASE))).headers.get('content-security-policy') ?? '';
  const scriptSrc = csp.split(';').find((d) => d.trim().startsWith('script-src')) ?? '';
  // Dev allows eval and inline scripts; a production build allows inline scripts by hash only.
  if (!scriptSrc.includes('unsafe-eval')) check('CSP erlaubt Inline-Skripte nur per Hash', scriptSrc.includes("'sha256-") && !scriptSrc.includes('unsafe-inline'), scriptSrc.slice(0, 60));
  check('Keine Seite hat ein Skript wegen der CSP blockiert', cspBlocked.length === 0, cspBlocked[0]);
} catch (e) {
  check('Skript lief durch', false, e.message.split('\n')[0]);
  throw e;
} finally {
  save();
  await Promise.all(Object.values(browsers).map((b) => b.close()));
  const failed = run.checks.filter((c) => !c.ok);
  console.log(`\n${run.checks.length - failed.length}/${run.checks.length} Prüfungen ok`);
  if (failed.length) process.exitCode = 1;
}
