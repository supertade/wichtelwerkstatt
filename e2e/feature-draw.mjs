// Draw variants and draw rules in a real browser against a running app: Klauwichteln, Gemeinsam schenken, keep-apart
// rows, "not the same as last time", re-draw, late joiners and people leaving or being removed after the draw.
//   BASE=http://localhost:3011 MONGO_DB=wichtelpost_feat_a CRON_SECRET=… node e2e/feature-draw.mjs [step …]
// Signs up 10 people once (people step) and reuses them in a group per step; clears the sign-up and group limits in its
// own database first, so only point it at a test database.
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const OUT = resolve(process.env.E2E_OUT ?? join(tmpdir(), 'wichtelpost-feature-draw'));
const here = (p) => join(OUT, p);
for (const dir of ['state', 'shots']) mkdirSync(here(dir), { recursive: true });

const BASE = process.env.BASE ?? 'http://localhost:3011';
const MONGO_DB = process.env.MONGO_DB ?? process.env.MONGODB_DB ?? 'wichtelpost_feat_a';
const MONGO_CONTAINER = process.env.MONGO_CONTAINER ?? 'wichtelwerkstatt-mongo-1';
const CRON_SECRET = process.env.CRON_SECRET;
const DESKTOP = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 };
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const PEOPLE = ['Mia', 'Lena', 'Emma', 'Paul', 'Ben', 'Jonas', 'Oma', 'Kai', 'Zoe'];

// Slugs and links survive between runs, so single steps can be run again.
const runFile = here('run.json');
const run = existsSync(runFile) ? JSON.parse(readFileSync(runFile, 'utf8')) : {};
run.checks = [];
run.problems = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const statePath = (name) => here(`state/${name}.json`);
const save = () => writeFileSync(runFile, JSON.stringify(run, null, 2));

const check = (label, ok, given = '') => {
  const detail = (typeof given === 'string' ? given : JSON.stringify(given) ?? '').slice(0, 400);
  run.checks.push({ label, ok: Boolean(ok), detail });
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${label}${detail ? `  (${detail})` : ''}`);
  save();
  return Boolean(ok);
};

const mongo = (js) => {
  const script = `print(EJSON.stringify((() => { ${js} })(), {relaxed: true}))`;
  const out = execFileSync('docker', ['exec', MONGO_CONTAINER, 'mongosh', MONGO_DB, '--quiet', '--eval', script], { encoding: 'utf8' });
  return JSON.parse(out);
};
const clearLimits = () => mongo(`return db.rateLimits.deleteMany({}).deletedCount`);
const dbGroup = (slug) => mongo(`return db.groups.findOne({ slug: ${JSON.stringify(slug)} })`);
const dbEdition = (slug, number) =>
  mongo(`const g = db.groups.findOne({ slug: ${JSON.stringify(slug)} }); return db.editions.find({ groupId: g._id${number ? `, number: ${number}` : ''} }).sort({ number: -1 }).limit(1).toArray()[0]`);
/** Member id ↔ name for everyone ever in the group. */
const namesOf = (slug) => {
  const members = dbGroup(slug).members;
  return { id: Object.fromEntries(members.map((m) => [m.name, m.id])), name: Object.fromEntries(members.map((m) => [m.id, m.name])) };
};
const byName = (assignments, slug) => {
  const { name } = namesOf(slug);
  return Object.fromEntries(Object.entries(assignments ?? {}).map(([s, g]) => [name[s], name[g]]));
};
/** One giftee each, nobody themselves, everyone a giftee once, everyone in `expected`. */
const validDraw = (pairs, expected) => {
  const santas = Object.keys(pairs).sort();
  const giftees = Object.values(pairs).sort();
  const issues = [];
  if (JSON.stringify(santas) !== JSON.stringify([...expected].sort())) issues.push(`Wichtel ${santas.join(',')} statt ${[...expected].sort().join(',')}`);
  if (JSON.stringify(giftees) !== JSON.stringify(santas)) issues.push(`Wichtelkinder ${giftees.join(',')}`);
  for (const [s, g] of Object.entries(pairs)) if (s === g) issues.push(`${s} beschenkt sich selbst`);
  return issues;
};
const breaksRows = (pairs, rows) => Object.entries(pairs).filter(([s, g]) => rows.some((row) => row.includes(s) && row.includes(g)));

// --- Browser -----------------------------------------------------------------------------------------------------

const browsers = {};
const problems = (who, page) => {
  page.on('pageerror', (e) => run.problems.push(`${who} pageerror ${page.url()}: ${e.message.split('\n')[0]}`));
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    // A refused tRPC call logs its 4xx as a console error: expected where a check provokes one.
    if (/Failed to load resource: the server responded with a status of 4\d\d/.test(text)) return;
    run.problems.push(`${who} console ${page.url()}: ${text.slice(0, 200)}`);
  });
  page.on('response', (res) => res.status() >= 500 && run.problems.push(`${who} ${res.status()} ${res.url()}`));
};
const launch = async () => (browsers.b ??= await chromium.launch({ channel: 'chromium', args: ['--lang=de-DE'] }));
const open = async (name, device = PHONE) => {
  const browser = await launch();
  const ctx = await browser.newContext({ baseURL: BASE, locale: 'de-DE', timezoneId: 'Europe/Berlin', ...device, ...(name && { storageState: statePath(name) }) });
  const page = await ctx.newPage();
  problems(name ?? 'neu', page);
  const bodies = [];
  page.on('response', async (res) => {
    if (!res.url().includes('/api/trpc')) return;
    try { bodies.push({ url: res.url(), text: await res.text() }); } catch {}
  });
  return { ctx, page, bodies, save: (as = name) => ctx.storageState({ path: statePath(as) }), close: () => ctx.close() };
};
const textOf = (page) => page.locator('body').innerText();
const shot = (page, name) => page.screenshot({ path: here(`shots/${name}.png`), fullPage: true }).catch(() => undefined);

/** All objects in a tRPC body (deep). */
const objectsIn = (text) => {
  const out = [];
  const walk = (v) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') { out.push(v); Object.values(v).forEach(walk); }
  };
  try { walk(JSON.parse(text)); } catch {}
  return out;
};

/** A tRPC call from inside the page, with its session: { ok, data } or { ok: false, code, status }. */
const api = async (page, path, input, mutation = false) => {
  const res = await page.evaluate(
    async ({ path, input, mutation }) => {
      const url = `/api/trpc/${path}${mutation ? '' : `?input=${encodeURIComponent(JSON.stringify({ json: input }))}`}`;
      const r = await fetch(url, mutation ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ json: input }) } : {});
      return { status: r.status, body: await r.text() };
    },
    { path, input, mutation }
  );
  const body = JSON.parse(res.body);
  if (body.error) return { ok: false, status: res.status, code: body.error.json?.data?.appCode ?? body.error.json?.data?.code, error: body.error.json };
  return { ok: true, status: res.status, data: body.result?.data?.json, raw: res.body };
};

// --- Flows --------------------------------------------------------------------------------------------------------

/** Alex creates a group of this kind (signed in: the details step creates it) and gets the join link. */
const createGroup = async (key, kind, title) => {
  clearLimits();
  const t = await open('Alex', DESKTOP);
  await t.page.goto('/new', { waitUntil: 'networkidle' });
  await t.page.locator(`input[name="edition-kind"][value="${kind}"]`).check();
  await t.page.locator('#group-name').fill(title);
  await t.page.getByRole('button', { name: 'Weiter zu den Leuten' }).click();
  const link = t.page.locator('#join-link');
  await link.waitFor({ timeout: 20_000 });
  const url = await link.inputValue();
  run[key] = { link: url, slug: new URL(url).pathname.split('/')[2] };
  save();
  check(`${title}: Alex legt die Gruppe an (${kind})`, run[key].slug && dbEdition(run[key].slug).kind === (kind === 'secretSanta' ? undefined : kind) || dbEdition(run[key].slug).kind === kind, run[key].slug);
  await t.close();
  return run[key];
};

/** Someone with an account joins by link; `fresh` signs them up first (name form, then the key step). */
const joinByLink = async (name, link, { fresh = false } = {}) => {
  const p = await open(fresh ? undefined : name, PHONE);
  await p.page.goto(link, { waitUntil: 'networkidle' });
  if (fresh) await p.page.locator('#person-name').fill(name);
  await p.page.getByRole('button', { name: 'Mitmachen' }).click();
  if (fresh) {
    await p.page.locator('input[value*="/k#"]').waitFor();
    await p.page.getByRole('button', { name: 'Ohne Speichern weiter' }).click();
  }
  const slug = new URL(link).pathname.split('/')[2];
  const ok = await p.page.waitForURL(`**/g/${slug}`, { timeout: 15_000 }).then(() => true, () => false);
  await p.page.waitForLoadState('networkidle');
  if (fresh) await p.save(name);
  await p.close();
  return ok;
};

const groupPage = async (name, slug, device = PHONE) => {
  const p = await open(name, device);
  await p.page.goto(`/g/${slug}`, { waitUntil: 'networkidle' });
  return p;
};

/** Alex: "Lose ziehen" / "Festlegen" and confirm; returns the dialog's text when it stays open (refused). */
const drawByAlex = async (slug, button = 'Lose ziehen') => {
  const t = await groupPage('Alex', slug, DESKTOP);
  await t.page.getByRole('button', { name: button }).first().click();
  const dialog = t.page.getByRole('dialog');
  const confirm = dialog.getByRole('button', { name: button });
  await confirm.click();
  await sleep(3000);
  // Refused: the dialog stays open with the reason above its confirm button.
  const stillOpen = await confirm.isVisible().catch(() => false);
  const text = stillOpen ? await dialog.innerText() : null;
  await t.close();
  return text;
};

const openLetter = async (page) => {
  await page.getByRole('tab', { name: 'Mein Brief' }).click();
  const envelope = page.getByRole('button', { name: /Brief ist da/ });
  const seal = page.getByRole('button', { name: /Siegel brechen/ });
  const letter = page.getByText(/du beschenkst/).first();
  for (const deadline = Date.now() + 20_000; Date.now() < deadline; await sleep(250)) {
    if (await letter.isVisible()) break;
    if (await seal.first().isVisible()) await seal.first().click().catch(() => undefined);
    else if (await envelope.first().isVisible()) await envelope.first().click().catch(() => undefined);
  }
  await sleep(500);
  const text = await page.locator('main').innerText();
  return /du beschenkst[^\n]*\n+\s*(.+)/.exec(text)?.[1].trim() ?? null;
};

const settingsPage = async (slug) => {
  const t = await open('Alex', DESKTOP);
  await t.page.goto(`/g/${slug}/settings`, { waitUntil: 'networkidle' });
  return t;
};

/** Keep-apart rows through the wide settings: add a row and pick people for it, then save. */
const setRowsInUi = async (t, rows) => {
  const page = t.page;
  for (const [i, row] of rows.entries()) {
    await page.getByRole('button', { name: 'Zeile hinzufügen' }).click();
    for (const name of row) await page.getByRole('combobox', { name: `Jemanden zu Zeile ${i + 1} hinzufügen` }).selectOption({ label: name });
  }
  await sleep(300);
  const note = await page.locator('#keep-apart, section, div').filter({ hasText: /geht die Auslosung|kann nur|kann niemanden/ }).last().innerText().catch(() => '');
  await page.getByRole('button', { name: 'Speichern' }).last().click();
  await sleep(1500);
  return note;
};

const steps = {
  /** Ten accounts, once: Alex creates a group, everyone else signs up through its link. */
  async people() {
    clearLimits();
    const t = await open(undefined, DESKTOP);
    await t.page.goto('/new', { waitUntil: 'networkidle' });
    await t.page.locator('#group-name').fill('Sammelgruppe');
    await t.page.getByRole('button', { name: 'Weiter zu den Leuten' }).click();
    await t.page.getByLabel('Dein Name').fill('Alex');
    await t.page.getByRole('button', { name: 'Runde anlegen' }).click();
    await t.page.locator('input[value*="/k#"]').waitFor();
    await t.page.getByRole('button', { name: 'Ohne Speichern weiter' }).click();
    const link = await t.page.locator('#join-link').inputValue();
    await t.save('Alex');
    await t.close();
    for (const name of PEOPLE) check(`${name} legt ein Konto an (Beitritt per Link)`, await joinByLink(name, link, { fresh: true }));
    run.pool = { link, slug: new URL(link).pathname.split('/')[2] };
  },

  /** Klauwichteln: no draw, "Festlegen", a latecomer is in, gift day with open, steal, freeze and the final steal. */
  async whiteElephant() {
    const g = await createGroup('we', 'whiteElephant', 'Klauwichteln Test');
    for (const name of ['Mia', 'Lena', 'Emma', 'Paul']) check(`Klauwichteln: ${name} tritt bei`, await joinByLink(name, g.link));
    const m = await groupPage('Mia', g.slug);
    const before = await textOf(m.page);
    check('Klauwichteln: Mia wartet aufs Festlegen, kein Brief-Tab, kein Wunschzettel-Tab', /bis Alex festlegt/.test(before) && !/Mein Brief/.test(before) && (await m.page.getByRole('tab', { name: /Wünsche/ }).count()) === 0);
    check('Klauwichteln: Mia (keine Orga) sieht kein „Festlegen“', (await m.page.getByRole('button', { name: 'Festlegen' }).count()) === 0);
    const forbidden = await api(m.page, 'draw.lockIn', { groupSlug: g.slug, editionNumber: 1 }, true);
    check('Klauwichteln: Mia kann per API nicht festlegen', !forbidden.ok && forbidden.code === 'NOT_ORGANIZER', forbidden.code);
    await m.close();

    const a = await groupPage('Alex', g.slug, DESKTOP);
    const drawRun = await api(a.page, 'draw.run', { groupSlug: g.slug, editionNumber: 1 }, true);
    check('Klauwichteln: Lose ziehen ist für Klauwichteln gesperrt', !drawRun.ok && drawRun.code === 'FORBIDDEN', drawRun.code);
    await a.close();

    const refused = await drawByAlex(g.slug, 'Festlegen');
    const e = dbEdition(g.slug);
    check('Klauwichteln: Alex legt fest (Status drawn, keine Auslosung)', !refused && e.status === 'drawn' && !e.draw, refused ?? e.status);

    check('Klauwichteln: Kai kommt nach dem Festlegen dazu', await joinByLink('Kai', g.link));
    check('Klauwichteln: Zoe kommt nach dem Festlegen dazu', await joinByLink('Zoe', g.link));
    const k = await groupPage('Kai', g.slug);
    const kText = await textOf(k.page);
    check('Klauwichteln: Kai ist dabei und soll ein Geschenk mitbringen', /verpacktes Geschenk/.test(kText), kText.slice(0, 200).replace(/\n/g, ' '));
    await k.close();
    const z = await groupPage('Zoe', g.slug);
    await z.page.getByRole('tab', { name: 'Leute' }).click();
    await z.page.getByRole('button', { name: 'Gruppe verlassen' }).click();
    const leaveText = await z.page.getByRole('dialog').innerText();
    await z.page.getByRole('dialog').getByRole('button', { name: 'Verlassen' }).click();
    await z.page.waitForURL('**/app', { timeout: 10_000 }).catch(() => undefined);
    check('Klauwichteln: Zoe verlässt die Gruppe nach dem Festlegen (Dialog erklärt das Aussetzen)', /setzt du diesmal aus/.test(leaveText), leaveText.replace(/\n/g, ' '));
    await z.close();
    const { id } = namesOf(g.slug);
    const parts = dbEdition(g.slug).participants;
    const inIds = parts.filter((p) => p.participates && p.status !== 'declined').map((p) => p.memberId);
    check('Klauwichteln: Kai ist Teilnehmer, Zoe nicht mehr', inIds.includes(id.Kai) && !inIds.includes(id.Zoe), parts.map((p) => `${p.memberId === id.Kai ? 'Kai' : p.memberId === id.Zoe ? 'Zoe' : '.'}:${p.status}/${p.participates}`).join(' '));

    // Gift day: start now, then the presenter.
    const t = await groupPage('Alex', g.slug, DESKTOP);
    await t.page.getByRole('button', { name: 'Mehr' }).click();
    await t.page.getByRole('menuitem', { name: 'Bescherung jetzt starten' }).click();
    await t.page.getByRole('dialog').getByRole('button', { name: 'Bescherung starten' }).click();
    await t.page.getByText(/Heute ist Bescherung/).first().waitFor({ timeout: 15_000 }).catch(() => undefined);
    const order = dbEdition(g.slug).unwrapOrder?.memberIds ?? [];
    const { name } = namesOf(g.slug);
    check('Klauwichteln: Bescherung gestartet, Reihenfolge mit den 6 Spielenden (ohne Zoe)', order.length === 6 && !order.includes(id.Zoe) && order.includes(id.Kai), order.map((i) => name[i]).join(', '));
    const dice = await api(t.page, 'giftday.setPick', { groupSlug: g.slug, editionNumber: 1, pick: 'dice' }, true);
    check('Klauwichteln: Würfeln ist nicht möglich', !dice.ok && dice.code === 'FORBIDDEN', dice.code);
    const oneByOne = await api(t.page, 'giftday.setMode', { groupSlug: g.slug, editionNumber: 1, mode: 'oneByOne' }, true);
    check('Klauwichteln: „Einzeln auspacken“ ist nicht möglich', !oneByOne.ok && oneByOne.code === 'FORBIDDEN', oneByOne.code);

    await t.page.goto(`/g/${g.slug}/present`, { waitUntil: 'networkidle' });
    const page = t.page;
    // Mia's phone follows live.
    const phone = await open('Mia', PHONE);
    await phone.page.goto(`/g/${g.slug}/live`, { waitUntil: 'networkidle' });
    const controls = page.locator('form').filter({ has: page.getByRole('button', { name: 'Zurück' }) });
    let steals = 0;
    let finalDone = false;
    const log = [];
    for (let i = 0; i < 60 && !finalDone; i++) {
      await sleep(700);
      const body = await textOf(page);
      if (/Das waren alle/.test(body)) break;
      const keep = page.getByRole('button', { name: 'Deins behalten' });
      if (await keep.isVisible().catch(() => false)) {
        const swaps = page.getByRole('button', { name: /^Gegen Geschenk \d+ von .+ tauschen$/ });
        if ((await swaps.count()) > 0) {
          log.push(`final: ${await swaps.first().getAttribute('aria-label')}`);
          await swaps.first().click();
        } else {
          log.push('final: behalten');
          await keep.click();
        }
        finalDone = true;
        break;
      }
      const openBtn = page.getByRole('button', { name: 'Neues Geschenk geöffnet' });
      if (await openBtn.isVisible().catch(() => false)) {
        // Gift 1 is stolen until it freezes (third steal); otherwise a new gift is opened.
        const steal1 = page.getByRole('button', { name: /^Geschenk 1 von .+ klauen$/ });
        if (steals < 3 && (await steal1.count()) > 0) {
          log.push(await steal1.getAttribute('aria-label'));
          await steal1.click();
          steals++;
        } else {
          await page.getByLabel('Was ist drin? (optional)').fill(`Päckchen ${i}`);
          log.push(`öffnet Päckchen ${i}`);
          await openBtn.click();
        }
        await sleep(800);
        continue;
      }
      const submit = controls.locator('button[type=submit]');
      if (await submit.count()) {
        const label = (await submit.innerText()).trim();
        if (label === 'Drehen') {
          await submit.click();
          await sleep(5500);
        } else {
          await submit.click();
        }
        continue;
      }
    }
    await sleep(2500);
    console.log('     ' + log.join(' | '));
    await shot(page, 'we-03-presenter-ende');
    const final = dbEdition(g.slug);
    const moves = final.unwrapOrder?.progress?.moves ?? [];
    const holders = {};
    for (const mv of moves) {
      if (mv.action === 'open') holders[mv.giftNo] = mv.memberId;
      else if (mv.action === 'steal') {
        const mine = Object.keys(holders).find((no) => holders[no] === mv.memberId);
        const from = holders[mv.giftNo];
        holders[mv.giftNo] = mv.memberId;
        if (mine) holders[mine] = from;
      }
    }
    const held = Object.values(holders);
    check('Klauwichteln: 6 Geschenke geöffnet, am Ende hat jede Person genau eins', Object.keys(holders).length === 6 && new Set(held).size === 6 && order.every((p) => held.includes(p)), moves.map((mv) => `${name[mv.memberId]}:${mv.action}${mv.giftNo ?? ''}`).join(' '));
    const steals1 = moves.filter((mv) => mv.action === 'steal' && mv.giftNo === 1).length;
    check('Klauwichteln: Geschenk 1 wurde dreimal geklaut und ist dann eingefroren (kein vierter Klau)', steals1 === 3, `${steals1} Mal`);
    check('Klauwichteln: Präsentation endet mit „Das waren alle!“ nach dem letzten Klau', /Das waren alle/.test(await textOf(page)) && finalDone, log.at(-1));
    const live = await textOf(phone.page);
    await shot(phone.page, 'we-04-mia-live');
    check('Klauwichteln: Mias Handy zeigt die Geschenk-Tabelle', /Wer hat welches Geschenk|Geschenk 1/.test(live), live.slice(0, 200).replace(/\n/g, ' '));
    await phone.close();

    await page.goto(`/g/${g.slug}`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Mehr' }).click();
    await page.getByRole('menuitem', { name: 'Bescherung beenden' }).click();
    await sleep(800);
    const dialog = page.getByRole('dialog');
    if (await dialog.count()) await dialog.getByRole('button').filter({ hasText: /beenden/i }).last().click();
    await sleep(2000);
    check('Klauwichteln: Alex beendet die Bescherung', dbEdition(g.slug).status === 'done', dbEdition(g.slug).status);
    await t.close();
  },

  /** Gemeinsam schenken: a board per person, nobody reaches their own, also not through the API or a response. */
  async conspiracy() {
    const g = await createGroup('cs', 'conspiracy', 'Gemeinsam Test');
    const people = ['Alex', 'Mia', 'Lena', 'Emma', 'Paul'];
    for (const name of people.slice(1)) check(`Gemeinsam: ${name} tritt bei`, await joinByLink(name, g.link));
    const { id } = namesOf(g.slug);
    const input = { groupSlug: g.slug, editionNumber: 1 };

    // Mia posts through the UI: one signed, one anonymous.
    const m = await groupPage('Mia', g.slug);
    await m.page.getByRole('tab', { name: 'Pinnwände' }).click();
    await sleep(800);
    const titles = await m.page.getByText(/^Pinnwand für /).allInnerTexts();
    check('Gemeinsam: Mia sieht die Pinnwände der 4 anderen, nicht ihre eigene', titles.length === 4 && !titles.some((t) => t.includes('Mia')), titles.join(', '));
    await m.page.getByLabel('Dein Beitrag auf der Pinnwand für Lena').fill('Plan für Lena von Mia: Kinogutschein');
    await m.page.getByRole('button', { name: 'Auf der Pinnwand für Lena posten' }).click();
    await sleep(800);
    await m.page.getByLabel('Dein Beitrag auf der Pinnwand für Emma').fill('Plan für Emma von Mia (anonym): Gartenschere');
    const anon = m.page.getByLabel('Anonym auf der Pinnwand für Emma posten');
    const anonOffered = await anon.count();
    if (anonOffered) await anon.check();
    await m.page.getByRole('button', { name: 'Auf der Pinnwand für Emma posten' }).click();
    await sleep(1000);
    const mText = await textOf(m.page);
    check('Gemeinsam: Mias Beiträge stehen auf den Pinnwänden (einer anonym)', mText.includes('Plan für Lena von Mia') && mText.includes('Plan für Emma von Mia (anonym)') && anonOffered > 0);
    await shot(m.page, 'cs-01-mia-pinnwaende');
    const self = await api(m.page, 'board.create', { ...input, aboutMemberId: id.Mia, text: 'Meine eigene Pinnwand?', anonymous: false }, true);
    check('Gemeinsam: Mia kann per API nicht auf ihre eigene Pinnwand schreiben', !self.ok && self.code === 'NOT_FOUND', self.code);
    await m.close();

    // Everyone else posts on every other board through the API; Lena anonymously.
    for (const author of people.filter((p) => p !== 'Mia')) {
      const p = await groupPage(author, g.slug);
      for (const about of people.filter((x) => x !== author)) {
        const r = await api(p.page, 'board.create', { ...input, aboutMemberId: id[about], text: `Plan für ${about} von ${author}${author === 'Lena' ? ' (anonym)' : ''}`, anonymous: author === 'Lena' }, true);
        if (!r.ok) check(`Gemeinsam: ${author} postet auf der Pinnwand für ${about}`, false, r.code);
      }
      await p.close();
    }
    // Someone else's post can't be edited or deleted.
    const lenaPost = mongo(`return db.tips.findOne({ board: true, text: 'Plan für Paul von Lena (anonym)' })._id`);
    const e1 = await groupPage('Emma', g.slug);
    const upd = await api(e1.page, 'board.update', { ...input, postId: lenaPost, text: 'überschrieben' }, true);
    const del = await api(e1.page, 'board.delete', { ...input, postId: lenaPost }, true);
    check('Gemeinsam: Emma kann Lenas Beitrag nicht ändern oder löschen', !upd.ok && !del.ok, `${upd.code}, ${del.code}`);
    await e1.close();

    const leakCheck = async (who, label) => {
      const { id } = namesOf(g.slug);
      const p = await groupPage(who, g.slug);
      await p.page.getByRole('tab', { name: 'Pinnwände' }).click();
      await sleep(1200);
      for (const tab of ['Übersicht', 'Leute']) {
        await p.page.getByRole('tab', { name: tab }).click();
        await sleep(500);
      }
      const list = await api(p.page, 'board.list', input);
      const text = await textOf(p.page);
      const bodies = [...p.bodies.map((b) => b.text), list.raw ?? ''];
      const aboutMe = bodies.flatMap(objectsIn).filter((o) => o.aboutMemberId === id[who] || o.memberId === id[who] && Array.isArray(o.posts) || (typeof o.text === 'string' && o.text.startsWith(`Plan für ${who} `)));
      const anonLeak = bodies.flatMap(objectsIn).filter((o) => o.anonymous === true && !o.mine && (o.author || 'authorMemberId' in o));
      check(`${label}: ${who} sieht nichts von der Planung für sich (Seite und tRPC-Antworten)`, aboutMe.length === 0 && !text.includes(`Plan für ${who} `), aboutMe.slice(0, 2));
      check(`${label}: anonyme Beiträge verraten ${who} keinen Namen`, anonLeak.length === 0, anonLeak.slice(0, 2));
      await p.close();
      return list.data;
    };
    for (const who of people) await leakCheck(who, 'Gemeinsam vor dem Festlegen');

    const refused = await drawByAlex(g.slug, 'Festlegen');
    check('Gemeinsam: Alex legt fest', !refused && dbEdition(g.slug).status === 'drawn' && !dbEdition(g.slug).draw, refused);
    check('Gemeinsam: Kai kommt nach dem Festlegen dazu', await joinByLink('Kai', g.link));
    const kaiId = namesOf(g.slug).id.Kai;
    const kai = await leakCheck('Kai', 'Gemeinsam nach dem Festlegen');
    check('Gemeinsam: Kai sieht 5 Pinnwände (alle außer seiner)', kai?.boards.length === 5 && !kai.boards.some((b) => b.memberId === kaiId), kai?.boards.map((b) => b.name).join(', '));
    const pa = await groupPage('Paul', g.slug);
    const paulList = await api(pa.page, 'board.list', input);
    check('Gemeinsam: Paul sieht jetzt auch Kais Pinnwand', paulList.data?.boards.some((b) => b.memberId === kaiId), paulList.data?.boards.map((b) => b.name).join(', '));
    await pa.page.getByRole('tab', { name: 'Leute' }).click();
    await pa.page.getByRole('button', { name: 'Gruppe verlassen' }).click();
    await pa.page.getByRole('dialog').getByRole('button', { name: 'Verlassen' }).click();
    await pa.page.waitForURL('**/app', { timeout: 10_000 }).catch(() => undefined);
    await pa.close();
    const mi = await groupPage('Mia', g.slug);
    const miaList = await api(mi.page, 'board.list', input);
    check('Gemeinsam: nach Pauls Austritt ist seine Pinnwand weg', miaList.data && !miaList.data.boards.some((b) => b.name === 'Paul') && miaList.data.boards.length === 4, miaList.data?.boards.map((b) => b.name).join(', '));
    await mi.close();
    for (const who of ['Alex', 'Mia', 'Lena', 'Emma']) await leakCheck(who, 'Gemeinsam nach dem Festlegen');

    // Gift day through the presenter: one gift each, "from all of us".
    const t = await groupPage('Alex', g.slug, DESKTOP);
    await t.page.getByRole('button', { name: 'Mehr' }).click();
    await t.page.getByRole('menuitem', { name: 'Bescherung jetzt starten' }).click();
    await t.page.getByRole('dialog').getByRole('button', { name: 'Bescherung starten' }).click();
    await sleep(2000);
    const { name } = namesOf(g.slug);
    const order = dbEdition(g.slug).unwrapOrder?.memberIds ?? [];
    check('Gemeinsam: Auspack-Reihenfolge mit Kai, ohne Paul', order.length === 5 && order.includes(kaiId) && !order.includes(id.Paul), order.map((i) => name[i]).join(', '));
    await t.page.goto(`/g/${g.slug}/present`, { waitUntil: 'networkidle' });
    const controls = t.page.locator('form').filter({ has: t.page.getByRole('button', { name: 'Zurück' }) });
    let sawFromAll = false;
    for (let i = 0; i < 30; i++) {
      await sleep(700);
      const body = await textOf(t.page);
      sawFromAll ||= /Von uns allen/.test(body);
      if (/Das waren alle/.test(body)) break;
      const submit = controls.locator('button[type=submit]');
      if (!(await submit.count())) continue;
      const label = (await submit.innerText()).trim();
      await submit.click();
      if (label === 'Drehen') await sleep(5500);
    }
    const turns = dbEdition(g.slug).unwrapOrder?.progress?.turns ?? [];
    check('Gemeinsam: Präsentation läuft durch, jede Person packt einmal aus („Von uns allen“)', turns.length === 5 && sawFromAll && /Das waren alle/.test(await textOf(t.page)), `${turns.length} Züge`);
    await shot(t.page, 'cs-02-presenter-ende');
    await t.close();
  },

  /**
   * Classic draw with rules: Oma doesn't take part, Jonas leaves before the draw, keep-apart rows through the settings
   * (an impossible set is refused), a draw made impossible by unticking someone, then the draw, the lock and re-draws.
   */
  async rules() {
    const g = await createGroup('rules', 'secretSanta', 'Regeln Test');
    for (const name of ['Mia', 'Lena', 'Emma', 'Paul', 'Ben', 'Jonas', 'Oma']) check(`Regeln: ${name} tritt bei`, await joinByLink(name, g.link));
    const input = { groupSlug: g.slug, editionNumber: 1 };
    const title = dbEdition(g.slug).title;

    // 8. Oma is in the group but doesn't take part.
    let t = await settingsPage(g.slug);
    await t.page.getByLabel(`Oma ist bei ${title} dabei`).click();
    await sleep(1500);
    const { id } = namesOf(g.slug);
    const omaPart = dbEdition(g.slug).participants.find((p) => p.memberId === id.Oma);
    check('Regeln: Alex nimmt Oma aus dieser Runde (Häkchen weg), Oma bleibt in der Gruppe', omaPart && omaPart.participates === false && dbGroup(g.slug).members.find((m) => m.name === 'Oma').status === 'joined', JSON.stringify(omaPart));
    const bad = await api(t.page, 'settings.setParticipants', { ...input, memberIds: [...Object.values(id), '0123456789abcdef01234567'] }, true);
    check('Regeln: setParticipants mit fremder Id wird abgelehnt', !bad.ok && bad.code === 'INVALID_INPUT', bad.code);
    await t.close();

    // 7. Jonas leaves before the draw.
    const j = await groupPage('Jonas', g.slug);
    await j.page.getByRole('tab', { name: 'Leute' }).click();
    await j.page.getByRole('button', { name: 'Gruppe verlassen' }).click();
    await j.page.getByRole('dialog').getByRole('button', { name: 'Verlassen' }).click();
    const left = await j.page.waitForURL('**/app', { timeout: 10_000 }).then(() => true, () => false);
    await j.page.goto(`/g/${g.slug}`, { waitUntil: 'networkidle' });
    const jText = await textOf(j.page);
    await j.close();
    const jonasPart = dbEdition(g.slug).participants.find((p) => p.memberId === id.Jonas);
    check('Regeln: Jonas verlässt die Gruppe vor der Auslosung (nicht mehr in der Runde, Gruppe nicht mehr sichtbar)', left && !jonasPart && dbGroup(g.slug).members.find((m) => m.name === 'Jonas').status === 'removed' && !/Mein Brief/.test(jText), jText.slice(0, 120).replace(/\n/g, ' '));

    // 3. An impossible set of rows is refused with a clear message.
    t = await settingsPage(g.slug);
    const badNote = await setRowsInUi(t, [['Mia', 'Lena'], ['Paul', 'Ben', 'Emma', 'Mia']]);
    const badText = await textOf(t.page);
    await shot(t.page, 'rules-01-unmoeglich');
    check('Regeln: unmögliche Ausschlüsse zeigen vorher einen Hinweis, wer niemanden/zu wenige ziehen kann', /kann nur .+ beschenken|kann niemanden beschenken/.test(badText), badNote.replace(/\n/g, ' ').slice(0, 200));
    check('Regeln: unmögliche Ausschlüsse werden beim Speichern abgelehnt (klare Meldung, nichts gespeichert)', /Mit diesen Zeilen geht die Auslosung nicht auf/.test(badText) && dbGroup(g.slug).households.length === 0, dbGroup(g.slug).households.length);
    await t.close();
    t = await settingsPage(g.slug);
    const rows = [['Mia', 'Lena'], ['Paul', 'Ben', 'Emma']];
    const okNote = await setRowsInUi(t, rows);
    const saved = dbGroup(g.slug).households.map((h) => h.memberIds.map((i) => namesOf(g.slug).name[i]).sort());
    check('Regeln: Ausschlüsse [Mia, Lena] und [Paul, Ben, Emma] gespeichert', JSON.stringify(saved) === JSON.stringify(rows.map((r) => [...r].sort())), `${JSON.stringify(saved)} ${okNote.replace(/\n/g, ' ').slice(0, 120)}`);
    // Unticking Alex makes the draw impossible: setParticipants doesn't check that, the draw has to say so.
    await t.page.getByLabel(`Alex ist bei ${title} dabei`).click();
    await sleep(1500);
    const untickedText = await textOf(t.page);
    const alexOut = dbEdition(g.slug).participants.find((p) => p.memberId === id.Alex)?.participates === false;
    check('Regeln: Alex nimmt sich selbst raus, die Einstellungen warnen, dass die Auslosung so nicht aufgeht', alexOut && /kann nur .+ beschenken|kann niemanden/.test(untickedText), alexOut ? 'kein Hinweis' : 'Häkchen nicht weg');
    await t.close();
    const refusedText = await drawByAlex(g.slug);
    check('Regeln: Auslosung, die nicht aufgeht, zeigt eine klare Meldung statt eines Absturzes', refusedText && /kann nur .+ beschenken|kann niemanden beschenken/.test(refusedText) && dbEdition(g.slug).status === 'open', refusedText?.replace(/\n/g, ' ').slice(0, 250));
    t = await settingsPage(g.slug);
    await t.page.getByLabel(`Alex ist bei ${title} dabei`).click();
    await sleep(1500);
    await t.close();

    // The draw.
    const drawText = await drawByAlex(g.slug);
    const e = dbEdition(g.slug);
    const pairs = byName(e.draw?.assignments, g.slug);
    run.rules.pairs = pairs;
    const expected = ['Alex', 'Mia', 'Lena', 'Emma', 'Paul', 'Ben'];
    check('Regeln: Auslosung gültig, ohne Oma und Jonas', !drawText && validDraw(pairs, expected).length === 0, drawText ?? JSON.stringify(pairs) + validDraw(pairs, expected).join('; '));
    check('Regeln: Ausschlüsse eingehalten', breaksRows(pairs, rows).length === 0, JSON.stringify(breaksRows(pairs, rows)));

    const o = await groupPage('Oma', g.slug);
    const omaOverview = await textOf(o.page);
    const omaMine = await api(o.page, 'draw.mine', input);
    await shot(o.page, 'rules-02-oma-uebersicht');
    await o.page.getByRole('tab', { name: 'Mein Brief' }).click();
    await sleep(800);
    const omaLetter = await o.page.locator('main').innerText();
    check('Regeln: Oma (nimmt nicht teil) hat kein Wichtelkind, „Mein Brief“ sagt „nicht dabei“', !omaMine.data?.giftee && omaMine.data?.inEdition === false && /nicht dabei/.test(omaLetter), omaLetter.slice(0, 120));
    check('Regeln: Omas Übersicht zeigt ihr keinen „Dein Brief ist da“-Umschlag', !/Dein Brief ist da/.test(omaOverview), omaOverview.slice(omaOverview.indexOf('Dein Brief'), omaOverview.indexOf('Dein Brief') + 80).replace(/\n/g, ' '));
    await o.close();

    // 5. Locked after the draw.
    t = await settingsPage(g.slug);
    const lockKeep = await api(t.page, 'group.setKeepApart', { groupSlug: g.slug, households: [] }, true);
    const lockPart = await api(t.page, 'settings.setParticipants', { ...input, memberIds: [id.Alex, id.Mia, id.Lena] }, true);
    const lockAvoid = await api(t.page, 'settings.setAvoidPrevious', { ...input, enabled: true }, true);
    const lockKind = await api(t.page, 'settings.updateEdition', { ...input, title, kind: 'whiteElephant', exchangeMode: 'inPerson' }, true);
    const lockIn = await api(t.page, 'draw.lockIn', input, true);
    const again = await api(t.page, 'draw.run', input, true);
    check('Regeln: nach der Auslosung gesperrt: Ausschlüsse, Teilnehmende, „nicht wie letztes Mal“, Variante, erneutes Ziehen, Festlegen',
      [lockKeep, lockPart, lockAvoid, lockKind, again].every((r) => !r.ok && r.code === 'ALREADY_DRAWN') && lockIn.code === 'FORBIDDEN',
      [lockKeep, lockPart, lockAvoid, lockKind, lockIn, again].map((r) => r.code).join(', '));
    const sText = await textOf(t.page);
    check('Regeln: Einstellungen sagen, dass Ausschlüsse und Teilnehmende jetzt fest sind', /Ausschlüsse für diese Runde nicht mehr ändern/.test(sText) && /nicht mehr ändern, wer dabei ist/.test(sText));
    check('Regeln: in den Einstellungen steht nirgends, wer wen gezogen hat', !t.bodies.flatMap((b) => objectsIn(b.text)).some((o) => o.assignments || o.giftee));
    await t.close();

    // 5. Re-draw before anyone opened their letter, through the settings.
    t = await settingsPage(g.slug);
    await t.page.getByRole('button', { name: 'Neu losen' }).first().click();
    const redrawDialog = await t.page.getByRole('dialog').innerText();
    await t.page.getByRole('dialog').getByRole('button', { name: 'Ja, neu losen' }).click();
    await sleep(2000);
    await t.close();
    const e2 = dbEdition(g.slug);
    const pairs2 = byName(e2.draw.assignments, g.slug);
    check('Regeln: Neu losen über die Einstellungen (Warnung vorher), neue Auslosung gültig, alte in der Historie',
      validDraw(pairs2, expected).length === 0 && breaksRows(pairs2, rows).length === 0 && e2.draw.history.length === 1 && /neu gezogen/.test(redrawDialog),
      `${JSON.stringify(pairs2)} history ${e2.draw.history.length}`);
    // Someone whose giftee changed but who never saw the first one: does the letter say it changed? Tight rules can
    // draw the same again, so re-draw until someone has a new giftee.
    const ar = await groupPage('Alex', g.slug, DESKTOP);
    for (let i = 0; i < 10 && expected.every((n) => n === 'Alex' || pairs[n] === pairs2[n]); i++) {
      await api(ar.page, 'draw.redraw', input, true);
      Object.assign(pairs2, byName(dbEdition(g.slug).draw.assignments, g.slug));
    }
    await ar.close();
    const who = expected.find((n) => n !== 'Alex' && pairs[n] !== pairs2[n]);
    if (who) {
      const p = await groupPage(who, g.slug);
      const shown = await openLetter(p.page);
      const letterText = await p.page.locator('main').innerText();
      check(`Regeln: ${who} öffnet den Brief nach dem Neulosen und sieht das neue Wichtelkind`, shown === pairs2[who], `${shown} statt ${pairs2[who]}`);
      // Opening the letter is only known in the browser, so everyone whose giftee changed hears of the re-draw; true either way.
      check(`Regeln: ${who} sieht, dass die Orga neu gelost hat`, /neu gelost/.test(letterText), /Dein Wichtelkind hat sich[^\n]+/.exec(letterText)?.[0]);
      await shot(p.page, 'rules-03-brief-nach-neulosen');
      await p.close();
    }
    // Mia opens her letter, then Alex re-draws: Mia is told.
    const mia = await groupPage('Mia', g.slug);
    await openLetter(mia.page);
    await mia.close();
    const ad = await groupPage('Alex', g.slug, DESKTOP);
    let pairs3 = pairs2;
    for (let i = 0; i < 10 && pairs3.Mia === pairs2.Mia; i++) {
      await api(ad.page, 'draw.redraw', input, true);
      pairs3 = byName(dbEdition(g.slug).draw.assignments, g.slug);
    }
    await ad.close();
    const mia2 = await groupPage('Mia', g.slug);
    const shown3 = await openLetter(mia2.page);
    const mia2Text = await mia2.page.locator('main').innerText();
    check('Regeln: Mia hatte ihren Brief schon offen, nach dem Neulosen sieht sie das neue Wichtelkind mit „Die Orga hat neu gelost“', shown3 === pairs3.Mia && /Die Orga hat neu gelost/.test(mia2Text), `${shown3}/${pairs3.Mia} ${/Dein Wichtelkind hat sich[^\n]+/.exec(mia2Text)?.[0]}`);
    await mia2.close();

    // Many re-draws through the API: the rules hold every time.
    const a = await groupPage('Alex', g.slug, DESKTOP);
    const broken = [];
    for (let i = 0; i < 15; i++) {
      const r = await api(a.page, 'draw.redraw', input, true);
      const p = byName(dbEdition(g.slug).draw.assignments, g.slug);
      if (!r.ok || validDraw(p, expected).length || breaksRows(p, rows).length) broken.push(r.code ?? JSON.stringify(p));
    }
    check('Regeln: 15 weitere Neulosungen halten alle Regeln ein', broken.length === 0, broken.slice(0, 3).join('; '));
    // Re-draw on a locked White Elephant has nothing to re-draw.
    if (run.we?.slug) {
      const weRedraw = await api(a.page, 'draw.redraw', { groupSlug: run.we.slug, editionNumber: 1 }, true);
      check('Regeln: Neu losen bei Klauwichteln geht nicht (keine Auslosung)', !weRedraw.ok, weRedraw.code);
    }
    await a.close();
  },

  /** "Not the same as last time" with a second edition: honoured when it fits, quietly dropped when it can't. */
  async avoidPrevious() {
    const startNext = async (slug) => {
      const t = await groupPage('Alex', slug, DESKTOP);
      await t.page.getByRole('button', { name: 'Mehr' }).click();
      await t.page.getByRole('menuitem', { name: 'Neue Runde starten' }).click();
      await t.page.getByRole('dialog').getByRole('button', { name: 'Neue Runde starten' }).click();
      await t.page.waitForURL('**/settings', { timeout: 15_000 }).catch(() => undefined);
      await t.page.waitForLoadState('networkidle');
      const text = await textOf(t.page);
      const sw = t.page.getByRole('switch', { name: 'Nicht dieselbe Person wie letztes Mal' });
      await sw.waitFor({ timeout: 10_000 }).catch(() => undefined);
      const on = (await sw.count()) ? await sw.isChecked() : null;
      // Off and on again through the switch.
      if (on) {
        await sw.click();
        await sleep(1200);
        const off = dbEdition(slug).avoidPreviousGiftees === false;
        await sw.click();
        await sleep(1200);
        check('Vorjahr: Schalter „Nicht dieselbe Person wie letztes Mal“ lässt sich aus- und wieder einschalten', off && dbEdition(slug).avoidPreviousGiftees === true);
      }
      await t.page.goto(`/g/${slug}`, { waitUntil: 'networkidle' });
      await t.page.getByRole('button', { name: 'Runde öffnen' }).first().click();
      await sleep(1500);
      await t.close();
      return { on, text };
    };

    // A: five people, honoured.
    const g = await createGroup('prev', 'secretSanta', 'Vorjahr Test');
    const five = ['Alex', 'Mia', 'Lena', 'Emma', 'Paul'];
    for (const name of five.slice(1)) check(`Vorjahr: ${name} tritt bei`, await joinByLink(name, g.link));
    check('Vorjahr: Runde 1 ausgelost', !(await drawByAlex(g.slug)));
    const first = byName(dbEdition(g.slug, 1).draw.assignments, g.slug);
    const { on } = await startNext(g.slug);
    const e2 = dbEdition(g.slug);
    check('Vorjahr: Runde 2 als Entwurf mit „nicht wie letztes Mal“ an, geöffnet', e2.number === 2 && e2.avoidPreviousGiftees === true && on === true && e2.status === 'open' && dbEdition(g.slug, 1).status === 'done', `${e2.number} ${e2.status} ${e2.avoidPreviousGiftees} Schalter ${on}`);
    const t = await groupPage('Alex', g.slug, DESKTOP);
    await t.page.getByRole('button', { name: 'Lose ziehen' }).first().click();
    const dialogText = await t.page.getByRole('dialog').innerText();
    check('Vorjahr: der Auslose-Dialog nennt die Regel, aber keine Paare vom letzten Mal', /Nicht dasselbe Wichtelkind wie letztes Mal/.test(dialogText) && !Object.entries(first).some(([a, b]) => dialogText.includes(`${a} → ${b}`)), dialogText.replace(/\n/g, ' ').slice(0, 200));
    await t.page.getByRole('dialog').getByRole('button', { name: 'Lose ziehen' }).click();
    await sleep(2500);
    const same = [];
    for (let i = 0; i < 12; i++) {
      const pairs = byName(dbEdition(g.slug).draw?.assignments, g.slug);
      const issues = validDraw(pairs, five);
      const repeats = five.filter((n) => pairs[n] === first[n]);
      if (issues.length || repeats.length) same.push(`${issues.join(',')} gleich: ${repeats.join(',')}`);
      await api(t.page, 'draw.redraw', { groupSlug: g.slug, editionNumber: 2 }, true);
    }
    check('Vorjahr: in 12 Auslosungen zieht niemand dieselbe Person wie in Runde 1', same.length === 0, same.slice(0, 3).join('; '));
    const leak = t.bodies.flatMap((b) => objectsIn(b.text)).filter((o) => o.previous || o.history || o.assignments);
    check('Vorjahr: keine Antwort an Alex enthält die alte Auslosung', leak.length === 0);
    await t.close();

    // B: four people with rows that leave exactly one possible draw: round 2 can't avoid it and draws it anyway.
    const h = await createGroup('prevTight', 'secretSanta', 'Vorjahr eng');
    for (const name of ['Mia', 'Lena', 'Emma']) check(`Vorjahr eng: ${name} tritt bei`, await joinByLink(name, h.link));
    const s = await settingsPage(h.slug);
    const rows = [['Alex', 'Mia'], ['Lena', 'Emma'], ['Alex', 'Lena'], ['Mia', 'Emma']];
    await setRowsInUi(s, rows);
    await s.close();
    check('Vorjahr eng: vier Ausschluss-Zeilen gespeichert', dbGroup(h.slug).households.length === 4, dbGroup(h.slug).households.length);
    check('Vorjahr eng: Runde 1 ausgelost', !(await drawByAlex(h.slug)));
    const only = byName(dbEdition(h.slug, 1).draw.assignments, h.slug);
    await startNext(h.slug);
    const refused = await drawByAlex(h.slug);
    const again = byName(dbEdition(h.slug).draw?.assignments, h.slug);
    check('Vorjahr eng: Runde 2 lässt sich trotzdem auslosen (Wunsch fällt still weg), Regeln eingehalten',
      !refused && dbEdition(h.slug).status === 'drawn' && validDraw(again, ['Alex', 'Mia', 'Lena', 'Emma']).length === 0 && breaksRows(again, rows).length === 0,
      refused?.replace(/\n/g, ' ').slice(0, 200) ?? `${JSON.stringify(only)} → ${JSON.stringify(again)}`);
  },

  /** 6 + 7: late joiners slotted in, people removed or leaving after the draw; the draw stays valid every time. */
  async latecomers() {
    const g = await createGroup('late', 'secretSanta', 'Nachzügler Test');
    const six = ['Alex', 'Mia', 'Lena', 'Emma', 'Paul', 'Ben'];
    for (const name of six.slice(1)) check(`Nachzügler: ${name} tritt bei`, await joinByLink(name, g.link));
    const rows = [['Mia', 'Lena'], ['Paul', 'Ben']];
    let s = await settingsPage(g.slug);
    await setRowsInUi(s, rows);
    await s.close();
    check('Nachzügler: Auslosung', !(await drawByAlex(g.slug)));
    const input = { groupSlug: g.slug, editionNumber: 1 };
    const p0 = byName(dbEdition(g.slug).draw.assignments, g.slug);
    // Mia and Paul already bought their gift: their giftee must stay.
    for (const who of ['Mia', 'Paul']) {
      const p = await groupPage(who, g.slug);
      const r = await api(p.page, 'gift.set', { ...input, wishIds: [], lines: ['Schal'] }, true);
      check(`Nachzügler: ${who} hat das Geschenk schon besorgt`, r.ok, r.code);
      await p.close();
    }
    const valid = (pairs, people, label) => {
      const issues = [...validDraw(pairs, people), ...breaksRows(pairs, rows).map(([a, b]) => `${a}→${b} verletzt Ausschluss`)];
      return check(label, issues.length === 0, issues.length ? `${issues.join('; ')} ${JSON.stringify(pairs)}` : JSON.stringify(pairs));
    };
    const changed = (a, b) => Object.keys(b).filter((n) => a[n] !== undefined && a[n] !== b[n]);

    // Kai joins after the draw.
    check('Nachzügler: Kai tritt nach der Auslosung bei', await joinByLink('Kai', g.link));
    const p1 = byName(dbEdition(g.slug).draw.assignments, g.slug);
    valid(p1, [...six, 'Kai'], 'Nachzügler: Kai ist eingefügt, alle haben genau ein gültiges Wichtelkind');
    check('Nachzügler: Mia und Paul (Geschenk besorgt) behalten ihr Wichtelkind', p1.Mia === p0.Mia && p1.Paul === p0.Paul, `${p0.Mia}/${p1.Mia} ${p0.Paul}/${p1.Paul}`);
    const c1 = changed(p0, p1);
    check('Nachzügler: höchstens zwei Wichtel bekommen ein neues Wichtelkind', c1.length >= 1 && c1.length <= 2, c1.join(', '));
    const k = await groupPage('Kai', g.slug);
    const kaiShown = await openLetter(k.page);
    const kaiText = await k.page.locator('main').innerText();
    check('Nachzügler: Kai sieht im Brief sein Wichtelkind, ohne „hat sich geändert“', kaiShown === p1.Kai && !/hat sich am/.test(kaiText), `${kaiShown} statt ${p1.Kai}`);
    await k.close();
    for (const who of c1) {
      const p = await groupPage(who, g.slug);
      const shown = await openLetter(p.page);
      const text = await p.page.locator('main').innerText();
      check(`Nachzügler: ${who} sieht das neue Wichtelkind mit Hinweis „Jemand ist dazugekommen oder ausgestiegen“`, shown === p1[who] && /dazugekommen oder ausgestiegen/.test(text), `${shown}/${p1[who]} ${/Dein Wichtelkind hat sich[^\n]+/.exec(text)?.[0]}`);
      await p.close();
    }
    check('Nachzügler: Zoe tritt nach der Auslosung bei', await joinByLink('Zoe', g.link));
    const p2 = byName(dbEdition(g.slug).draw.assignments, g.slug);
    valid(p2, [...six, 'Kai', 'Zoe'], 'Nachzügler: auch Zoe ist eingefügt, alles gültig');
    check('Nachzügler: Mia und Paul behalten weiter ihr Wichtelkind', p2.Mia === p0.Mia && p2.Paul === p0.Paul);

    // Alex removes Ben: the dialog says first what happens to the draw.
    s = await settingsPage(g.slug);
    await s.page.getByRole('button', { name: 'Ben entfernen' }).click();
    const dialog = s.page.getByRole('dialog');
    await sleep(1500);
    const removeText = await dialog.innerText();
    const effect = await api(s.page, 'settings.removalEffect', { groupSlug: g.slug, memberId: namesOf(g.slug).id.Ben });
    await dialog.getByRole('button', { name: 'Ben entfernen' }).click();
    await sleep(2000);
    await s.close();
    const p3 = byName(dbEdition(g.slug).draw.assignments, g.slug);
    const people3 = [...six, 'Kai', 'Zoe'].filter((n) => n !== 'Ben');
    valid(p3, people3, 'Nachzügler: nach Bens Entfernen hat jede Person genau ein gültiges Wichtelkind');
    const c3 = changed(p2, p3);
    check('Nachzügler: der Entfernen-Dialog sagt vorher, was mit der Auslosung passiert', effect.data === 'patch' ? /Der Wichtel von Ben bekommt jemand anderen/.test(removeText) : /neu gelost/.test(removeText), `${effect.data}: ${removeText.replace(/\n/g, ' ').slice(0, 220)}`);
    if (effect.data === 'patch') {
      // Ben's Santa and at most one more who hasn't bought anything, as the dialog says.
      const bensSanta = Object.keys(p2).find((n) => p2[n] === 'Ben');
      check('Nachzügler: wie im Dialog versprochen, ändert sich nur Bens Wichtel und höchstens eine Person ohne Geschenk', c3.includes(bensSanta) && c3.length <= 2 && !c3.includes('Mia') && !c3.includes('Paul'), `geändert: ${c3.join(', ')} (Bens Wichtel war ${bensSanta})`);
    }
    check('Nachzügler: Mia und Paul behalten auch nach dem Entfernen ihr Wichtelkind (Geschenk besorgt)', p3.Mia === p0.Mia && p3.Paul === p0.Paul, `${p3.Mia}/${p0.Mia} ${p3.Paul}/${p0.Paul}`);

    // 7. Emma leaves after the draw, then comes back through the link and sits it out.
    const e = await groupPage('Emma', g.slug);
    await e.page.getByRole('tab', { name: 'Leute' }).click();
    await e.page.getByRole('button', { name: 'Gruppe verlassen' }).click();
    const leaveText = await e.page.getByRole('dialog').innerText();
    await e.page.getByRole('dialog').getByRole('button', { name: 'Verlassen' }).click();
    await e.page.waitForURL('**/app', { timeout: 10_000 }).catch(() => undefined);
    await e.close();
    const p4 = byName(dbEdition(g.slug).draw.assignments, g.slug);
    const people4 = people3.filter((n) => n !== 'Emma');
    valid(p4, people4, 'Nachzügler: nach Emmas Austritt hat jede Person genau ein gültiges Wichtelkind');
    check('Nachzügler: der Verlassen-Dialog sagt, dass man nach der Auslosung aussetzt', /setzt du diesmal aus/.test(leaveText));
    check('Nachzügler: Emma kommt über den Link zurück', await joinByLink('Emma', g.link));
    const p5 = byName(dbEdition(g.slug).draw.assignments, g.slug);
    check('Nachzügler: zurückgekehrte Emma setzt aus, die Auslosung bleibt wie sie war', !('Emma' in p5) && JSON.stringify(p5) === JSON.stringify(p4), JSON.stringify(p5));
    const e2 = await groupPage('Emma', g.slug);
    const emmaMine = await api(e2.page, 'draw.mine', input);
    await e2.page.getByRole('tab', { name: 'Mein Brief' }).click();
    await sleep(800);
    const emmaText = await e2.page.locator('main').innerText();
    check('Nachzügler: Emma hat kein Wichtelkind und „Mein Brief“ sagt „nicht dabei“', !emmaMine.data?.giftee && /nicht dabei/.test(emmaText), emmaText.slice(0, 150).replace(/\n/g, ' '));
    await e2.close();
    const a = await groupPage('Alex', g.slug, DESKTOP);
    const aText = await textOf(a.page);
    check('Nachzügler: Alex sieht keinen Hinweis auf Lücken in der Auslosung', !/Nicht bei der Auslosung dabei|Ausgestiegen, aber noch/.test(aText));
    await a.close();
    // Nobody can read anyone else's giftee.
    const m = await groupPage('Mia', g.slug);
    const leaks = m.bodies.flatMap((b) => objectsIn(b.text)).filter((o) => o.assignments || (o.giftee && o.giftee.name && o.giftee.name !== p5.Mia));
    check('Nachzügler: Mias Antworten enthalten nur ihr eigenes Wichtelkind', leaks.length === 0);
    await m.close();
  },

  /** Removing someone when no draw works without them; latecomers that can't be slotted in; a draw of three. */
  async stuck() {
    const g = await createGroup('stuck', 'secretSanta', 'Klemmt Test');
    for (const name of ['Mia', 'Lena', 'Paul']) check(`Klemmt: ${name} tritt bei`, await joinByLink(name, g.link));
    const s0 = await settingsPage(g.slug);
    await setRowsInUi(s0, [['Mia', 'Lena']]);
    await s0.close();
    check('Klemmt: Auslosung', !(await drawByAlex(g.slug)));
    const input = { groupSlug: g.slug, editionNumber: 1 };
    const p0 = byName(dbEdition(g.slug).draw.assignments, g.slug);

    let s = await settingsPage(g.slug);
    await s.page.getByRole('button', { name: 'Paul entfernen' }).click();
    const dialog = s.page.getByRole('dialog');
    await sleep(1500);
    const before = await dialog.innerText();
    // The dialog says up front that it can't be done and offers no Remove.
    const removeDisabled = await dialog.getByRole('button', { name: 'Paul entfernen' }).isDisabled();
    const after = before;
    await shot(s.page, 'stuck-01-entfernen-abgelehnt');
    await s.close();
    const still = dbGroup(g.slug).members.find((mm) => mm.name === 'Paul').status === 'joined' && 'Paul' in byName(dbEdition(g.slug).draw.assignments, g.slug);
    check('Klemmt: Paul entfernen geht nicht, weil die Auslosung ohne ihn nicht aufgeht; Paul bleibt drin', still && removeDisabled && /kann nicht mehr raus/.test(after), after.replace(/\n/g, ' ').slice(0, 300));
    check('Klemmt: die Ablehnung schlägt nichts Unmögliches vor (Ausschlüsse sind nach der Auslosung gesperrt)', !/Ändere die Ausschlüsse/.test(after), /[^.]*Ändere die Ausschlüsse[^.]*\./.exec(after)?.[0]);
    check('Klemmt: der Dialog sagt vorher, dass es nicht geht (statt „neu gelost“)', !/neu gelost/.test(before), before.replace(/\n/g, ' ').slice(0, 200));
    check('Klemmt: Auslosung unverändert', JSON.stringify(byName(dbEdition(g.slug).draw.assignments, g.slug)) === JSON.stringify(p0));

    // Everyone has bought: Zoe can't be slotted in.
    for (const who of ['Alex', 'Mia', 'Lena', 'Paul']) {
      const p = await groupPage(who, g.slug);
      await api(p.page, 'gift.set', { ...input, wishIds: [], lines: ['Buch'] }, true);
      await p.close();
    }
    check('Klemmt: Zoe tritt bei, nachdem alle eingekauft haben', await joinByLink('Zoe', g.link));
    const p1 = byName(dbEdition(g.slug).draw.assignments, g.slug);
    check('Klemmt: Zoe wird nicht eingefügt, niemandes Wichtelkind ändert sich', !('Zoe' in p1) && JSON.stringify(p1) === JSON.stringify(p0), JSON.stringify(p1));
    const z = await groupPage('Zoe', g.slug);
    await z.page.getByRole('tab', { name: 'Mein Brief' }).click();
    await sleep(800);
    const zText = await z.page.locator('main').innerText();
    check('Klemmt: Zoe erfährt, dass sie nicht eingefügt werden konnte', /konnten dich nicht einfügen/.test(zText), zText.slice(0, 200).replace(/\n/g, ' '));
    await z.close();
    const a = await groupPage('Alex', g.slug, DESKTOP);
    const aText = await textOf(a.page);
    check('Klemmt: Alex sieht „Nicht bei der Auslosung dabei: Zoe“ mit Neu-losen-Knopf', /Nicht bei der Auslosung dabei: Zoe/.test(aText));
    await a.close();

    // Paul leaves himself: no draw without him? With Zoe in, there is one: re-drawn for everyone.
    const pa = await groupPage('Paul', g.slug);
    await pa.page.getByRole('tab', { name: 'Leute' }).click();
    await pa.page.getByRole('button', { name: 'Gruppe verlassen' }).click();
    await pa.page.getByRole('dialog').getByRole('button', { name: 'Verlassen' }).click();
    await pa.page.waitForURL('**/app', { timeout: 10_000 }).catch(() => undefined);
    await pa.close();
    const ed = dbEdition(g.slug);
    const p2 = byName(ed.draw.assignments, g.slug);
    const issues = [...validDraw(p2, ['Alex', 'Mia', 'Lena', 'Zoe']), ...breaksRows(p2, [['Mia', 'Lena']]).map(([x, y]) => `${x}→${y}`)];
    check('Klemmt: nach Pauls Austritt gültige Auslosung mit Zoe (neu gelost wegen Austritt)', issues.length === 0, `${issues.join('; ')} ${JSON.stringify(p2)} cause ${ed.draw.redrawCause}`);
    const giftsLeft = mongo(`return db.gifts.countDocuments({ editionId: ${JSON.stringify(ed._id)} })`);
    run.stuck.giftsAfterLeaveRedraw = giftsLeft;

    // A draw of three: removing one leaves two who give to each other.
    const h = await createGroup('three', 'secretSanta', 'Drei Test');
    for (const name of ['Mia', 'Lena']) check(`Drei: ${name} tritt bei`, await joinByLink(name, h.link));
    check('Drei: Auslosung', !(await drawByAlex(h.slug)));
    s = await settingsPage(h.slug);
    await s.page.getByRole('button', { name: 'Lena entfernen' }).click();
    await sleep(1500);
    const threeText = await s.page.getByRole('dialog').innerText();
    await s.page.getByRole('dialog').getByRole('button', { name: 'Lena entfernen' }).click();
    await sleep(2000);
    const threeAfter = await s.page.getByRole('dialog').innerText().catch(() => '');
    await s.close();
    const p3 = byName(dbEdition(h.slug).draw.assignments, h.slug);
    const lenaStatus = dbGroup(h.slug).members.find((mm) => mm.name === 'Lena').status;
    // Two left give to each other (better than a Santa for someone who's gone), and the dialog says so beforehand.
    check('Drei: Lena entfernen lässt ein Paar zurück, und der Dialog sagt das vorher', lenaStatus === 'removed' && p3.Alex === 'Mia' && p3.Mia === 'Alex' && /gegenseitig/.test(threeText), `${lenaStatus}, ${JSON.stringify(p3)}; Dialog: ${threeText.replace(/\n/g, ' ').slice(0, 160)} ${threeAfter.replace(/\n/g, ' ').slice(0, 100)}`);
  },

  /** Someone leaves after the others bought their gifts: only the leaver's Santa should get someone new. */
  async boughtKept() {
    const g = await createGroup('bought', 'secretSanta', 'Gekauft Test');
    const six = ['Alex', 'Mia', 'Lena', 'Emma', 'Paul', 'Ben'];
    for (const name of six.slice(1)) check(`Gekauft: ${name} tritt bei`, await joinByLink(name, g.link));
    check('Gekauft: Auslosung', !(await drawByAlex(g.slug)));
    const input = { groupSlug: g.slug, editionNumber: 1 };
    for (const who of six) {
      const p = await groupPage(who, g.slug);
      await api(p.page, 'gift.set', { ...input, wishIds: [], lines: [`Geschenk von ${who}`] }, true);
      await p.close();
    }
    const edId = dbEdition(g.slug)._id;
    const giftOwners = () => mongo(`return db.gifts.find({ editionId: ${JSON.stringify(edId)} }).toArray().map((x) => x.santaMemberId)`).map((i) => namesOf(g.slug).name[i]).sort();
    check('Gekauft: alle sechs haben „Ich hab das Geschenk“ gesetzt', giftOwners().length === 6, giftOwners().join(', '));
    const p0 = byName(dbEdition(g.slug).draw.assignments, g.slug);

    const a = await groupPage('Alex', g.slug, DESKTOP);
    const { id } = namesOf(g.slug);
    const r = await api(a.page, 'settings.removePerson', { groupSlug: g.slug, memberId: id.Ben }, true);
    await a.close();
    const p1 = byName(dbEdition(g.slug).draw.assignments, g.slug);
    const bensSanta = Object.keys(p0).find((n) => p0[n] === 'Ben');
    const others = Object.keys(p1).filter((n) => n !== bensSanta && p0[n] !== p1[n]);
    check('Gekauft: Ben wird entfernt, die Auslosung bleibt gültig', r.ok && validDraw(p1, six.filter((n) => n !== 'Ben')).length === 0, JSON.stringify(p1));
    check(`Gekauft: außer Bens Wichtel (${bensSanta}) bekommt niemand, der schon gekauft hat, ein neues Wichtelkind`, others.length === 0,
      `auch geändert: ${others.join(', ')}; Geschenk-Markierungen übrig: ${giftOwners().join(', ')}`);

    const e = await groupPage('Emma', g.slug);
    await api(e.page, 'membership.leave', { groupSlug: g.slug }, true);
    await e.close();
    const p2 = byName(dbEdition(g.slug).draw.assignments, g.slug);
    const emmasSanta = Object.keys(p1).find((n) => p1[n] === 'Emma');
    const others2 = Object.keys(p2).filter((n) => n !== emmasSanta && p1[n] !== p2[n]);
    // Only when Emma and her Santa gave to each other does one more (who already bought) have to swap; never a re-draw.
    const mutual = p1.Emma === emmasSanta;
    check(`Gekauft: Emma verlässt die Gruppe, außer ihrem Wichtel (${emmasSanta}) behalten alle ihr Wichtelkind${mutual ? ' bis auf einen Tausch' : ''}`, others2.length <= (mutual ? 1 : 0) && validDraw(p2, ['Alex', 'Mia', 'Lena', 'Paul']).length === 0,
      `auch geändert: ${others2.join(', ')}; ${JSON.stringify(p2)}`);
  },

  /** Scheduled draw (drawOn) run by the cron job: with the rules, and what happens when it can't draw. */
  async scheduled() {
    if (!CRON_SECRET) return check('Geplante Auslosung: übersprungen, CRON_SECRET fehlt', false);
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
    const cron = async () => (await fetch(new URL('/api/cron/draws', BASE), { headers: { authorization: `Bearer ${CRON_SECRET}` } })).json();
    const schedule = async (slug) => {
      const t = await settingsPage(slug);
      await t.page.locator('#edition-drawOn').fill(today);
      await t.page.getByRole('button', { name: 'Speichern' }).first().click();
      await sleep(1500);
      await t.close();
      return Boolean(dbEdition(slug).drawAt);
    };
    const g = await createGroup('sched', 'secretSanta', 'Geplant Test');
    for (const name of ['Mia', 'Lena', 'Emma']) check(`Geplant: ${name} tritt bei`, await joinByLink(name, g.link));
    const s = await settingsPage(g.slug);
    await setRowsInUi(s, [['Mia', 'Lena']]);
    await s.close();
    check('Geplant: Auslosung für heute geplant', await schedule(g.slug), today);
    const m = await groupPage('Mia', g.slug);
    const mText = await textOf(m.page);
    check('Geplant: Mia sieht, wann gelost wird', /8\. Dezember|Lose ziehen am|die Lose zieht/.test(mText), mText.slice(0, 300).replace(/\n/g, ' '));
    await m.close();
    const res = await cron();
    const pairs = byName(dbEdition(g.slug).draw?.assignments, g.slug);
    check('Geplant: der Cron-Job lost aus, Regeln eingehalten', dbEdition(g.slug).status === 'drawn' && validDraw(pairs, ['Alex', 'Mia', 'Lena', 'Emma']).length === 0 && breaksRows(pairs, [['Mia', 'Lena']]).length === 0, JSON.stringify(res.result));

    const h = await createGroup('sched2', 'secretSanta', 'Geplant klemmt');
    for (const name of ['Mia', 'Lena']) check(`Geplant klemmt: ${name} tritt bei`, await joinByLink(name, h.link));
    check('Geplant klemmt: Auslosung für heute geplant', await schedule(h.slug));
    const t = await settingsPage(h.slug);
    await t.page.getByLabel(`Lena ist bei ${dbEdition(h.slug).title} dabei`).click();
    await sleep(1500);
    await t.close();
    const res2 = await cron();
    const e = dbEdition(h.slug);
    check('Geplant klemmt: mit zu wenigen Leuten lost der Job nicht und nimmt den Termin raus', e.status === 'open' && !e.drawAt, JSON.stringify(res2.result));
    const a = await groupPage('Alex', h.slug, DESKTOP);
    const aText = await textOf(a.page);
    await shot(a.page, 'sched-01-alex-nach-fehlschlag');
    await a.close();
    check('Geplant klemmt: Alex erfährt, dass die geplante Auslosung nicht stattfand', /nicht ausgelost|konnte nicht|nicht geklappt|fehlgeschlagen|nicht gezogen/i.test(aText), aText.slice(0, 400).replace(/\n/g, ' '));
    const notes = mongo(`return db.getCollectionNames().includes('notifications') ? db.notifications.countDocuments({}) : -1`);
    run.sched2.notifications = notes;
  },
};

// --- Runner -------------------------------------------------------------------------------------------------------

try {
  const only = process.argv.slice(2);
  for (const [name, step] of Object.entries(steps)) {
    if (only.length ? !only.includes(name) : name === 'people' && run.pool) continue;
    console.log(`== ${name}`);
    try {
      await step();
    } catch (e) {
      check(`Schritt ${name} lief durch`, false, e.message.split('\n')[0]);
    }
  }
  check('Keine Seitenfehler, Konsolenfehler, CSP-Meldungen oder 5xx-Antworten', run.problems.length === 0, run.problems.slice(0, 8).join(' | '));
} finally {
  save();
  await Promise.all(Object.values(browsers).map((b) => b.close()));
  const failed = run.checks.filter((c) => !c.ok);
  console.log(`\n${run.checks.length - failed.length}/${run.checks.length} Prüfungen ok`);
  for (const c of failed) console.log(`  FAIL ${c.label}  ${c.detail}`);
  if (failed.length) process.exitCode = 1;
}
