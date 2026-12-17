// Everything between the draw and gift day in a real browser, with checks: Psst! and questions arriving only at the
// next delivery slot and never naming the Santa, tips, wishlists (links, edit, order, archive, two groups, Dibs!),
// import from a URL (SSRF), posted gifts with addresses, the calendar file, conspiracy boards and the gift day
// organizer tools (presenter settings, reveal, back to shopping, finish, reopen).
//   BASE=http://localhost:3012 MONGO_DB=wichtelpost_feat_b node e2e/feature-between.mjs           all steps
//   … node e2e/feature-between.mjs psst tips                                                       some steps (state from the last run)
// The server must run with DELIVERY_SLOT_MINUTES=2 (or another small slot). Signs up 7 people and clears the
// sign-up limit in its own database first, so never point MONGO_DB at a shared database.
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const OUT = resolve(process.env.E2E_OUT ?? 'e2e-results/between');
const here = (p) => join(OUT, p);
const only = process.argv.slice(2);
if (!only.length) rmSync(OUT, { recursive: true, force: true });
for (const dir of ['state', 'shots', 'downloads']) mkdirSync(here(dir), { recursive: true });

const BASE = process.env.BASE ?? 'http://localhost:3012';
const MONGO_DB = process.env.MONGO_DB ?? process.env.MONGODB_DB ?? 'wichtelpost_feat_b';
const MONGO_CONTAINER = process.env.MONGO_CONTAINER ?? 'wichtelwerkstatt-mongo-1';
const SLOT_MS = Number(process.env.DELIVERY_SLOT_MINUTES ?? 2) * 60_000;
const DESKTOP = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 };
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

const resultPath = here('result.json');
const run = only.length && existsSync(resultPath) ? JSON.parse(readFileSync(resultPath, 'utf8')) : {};
run.checks = [];
run.problems = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const statePath = (name) => here(`state/${name}.json`);
const save = () => writeFileSync(resultPath, JSON.stringify(run, null, 2));

const check = (label, ok, detail = '') => {
  run.checks.push({ label, ok: Boolean(ok), detail });
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${label}${detail ? `  (${typeof detail === 'string' ? detail : JSON.stringify(detail)})` : ''}`);
  save();
};

const mongo = (js) => {
  const script = `print(EJSON.stringify((() => { ${js} })(), {relaxed: true}))`;
  const out = execFileSync('docker', ['exec', MONGO_CONTAINER, 'mongosh', MONGO_DB, '--quiet', '--eval', script], { encoding: 'utf8' });
  return JSON.parse(out);
};
const q = JSON.stringify;
const dbGroup = (slug) => mongo(`return db.groups.findOne({ slug: ${q(slug)} })`);
const dbEdition = (slug) => mongo(`const g = db.groups.findOne({ slug: ${q(slug)} }); return db.editions.find({ groupId: g._id }).sort({ number: -1 }).limit(1).toArray()[0]`);
const memberIds = (slug) => Object.fromEntries(dbGroup(slug).members.filter((m) => m.status === 'joined').map((m) => [m.name, m.id]));
const dateOf = (v) => new Date(v?.$date ?? v);

// --- Browser -------------------------------------------------------------------------------------------------------

const browsers = {};
/** Page errors, console errors, CSP violations and 5xx answers, on every page. */
const watch = (page, who) => {
  page.on('pageerror', (e) => run.problems.push(`${who} pageerror: ${e.message.split('\n')[0]}`));
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    // Expected 4xx from deliberate API probes show up as "Failed to load resource"; those are judged by the checks.
    if (/Failed to load resource: the server responded with a status of 4\d\d/.test(text)) return;
    run.problems.push(`${who} console: ${text.slice(0, 200)}`);
  });
  page.on('response', (res) => res.status() >= 500 && run.problems.push(`${who} ${res.status()} ${res.url().slice(0, 160)}`));
};
const launch = async () => (browsers.b ??= await chromium.launch({ channel: 'chromium', args: ['--lang=de-DE'] }));
const open = async (name, device = PHONE) => {
  const ctx = await (await launch()).newContext({ baseURL: BASE, locale: 'de-DE', timezoneId: 'Europe/Berlin', acceptDownloads: true, ...device, ...(name && { storageState: statePath(name) }) });
  const page = await ctx.newPage();
  watch(page, name ?? 'neu');
  const bodies = [];
  page.on('response', async (res) => {
    if (!res.url().includes('/api/trpc')) return;
    try { bodies.push({ t: Date.now(), url: res.url(), text: await res.text() }); } catch {}
  });
  return { ctx, page, bodies, save: (as = name) => ctx.storageState({ path: statePath(as) }), close: () => ctx.close() };
};
const fresh = (device = PHONE) => open(undefined, device);
const shot = (page, name) => page.screenshot({ path: here(`shots/${name}.png`), fullPage: true }).catch(() => undefined);
const textOf = (page) => page.locator('body').innerText();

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

/** The results of one procedure in the page's (batched) tRPC answers. */
const resultsFor = (bodies, procedure) =>
  bodies.flatMap((b) => {
    const names = decodeURIComponent(new URL(b.url).pathname.replace('/api/trpc/', '')).split(',');
    let parsed;
    try { parsed = JSON.parse(b.text); } catch { return []; }
    const list = Array.isArray(parsed) ? parsed : [parsed];
    return names.flatMap((n, i) => (n === procedure && list[i] ? [list[i]] : []));
  });

/** A tRPC call from inside the page (its cookies), superjson envelope. Returns { ok, data } or { ok: false, code, status }. */
const api = (page, path, input, mutation = false) =>
  page.evaluate(async ({ path, input, mutation }) => {
    const body = JSON.stringify({ json: input });
    const res = mutation
      ? await fetch(`/api/trpc/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body })
      : await fetch(`/api/trpc/${path}?input=${encodeURIComponent(body)}`);
    const json = await res.json().catch(() => null);
    if (json?.error) return { ok: false, status: res.status, code: json.error.json?.data?.appCode ?? json.error.json?.data?.code, details: json.error.json?.data?.details };
    return { ok: true, status: res.status, data: json?.result?.data?.json };
  }, { path, input, mutation });

const openLetter = async (page) => {
  // /g/x#giftee shows the letter on its own, without the tab bar.
  const tab = page.getByRole('tab', { name: 'Mein Brief' });
  if (!page.url().endsWith('#giftee') || (await tab.count())) await tab.click();
  const envelope = page.getByRole('button', { name: /Brief ist da/ }).filter({ visible: true });
  const seal = page.getByRole('button', { name: /Siegel brechen/ }).filter({ visible: true });
  const letter = page.getByText(/du beschenkst/).filter({ visible: true }).first();
  for (const deadline = Date.now() + 30_000; Date.now() < deadline; await sleep(250)) {
    if (await letter.isVisible()) return;
    if (await seal.count()) { await seal.first().click({ timeout: 3000 }).catch(() => undefined); await sleep(800); }
    else if (await envelope.count()) { await envelope.first().click({ timeout: 3000 }).catch(() => undefined); await sleep(800); }
  }
  await page.screenshot({ path: here(`shots/fehler-brief-${Date.now()}.png`) });
  run.letterDebug = (await page.getByRole('button').allInnerTexts()).join(' | ').slice(0, 400);
  await letter.waitFor({ timeout: 1 });
};
const gotoGroup = async (p, slug, tab) => {
  await p.page.goto(`/g/${slug}${tab ? `#${tab}` : ''}`, { waitUntil: 'networkidle' });
  await p.page.getByRole('tab', { name: 'Übersicht' }).waitFor({ timeout: 15_000 });
};
const toast = (page, text) => page.getByText(text).first().waitFor({ timeout: 8000 }).then(() => true, () => false);

// --- People and groups ----------------------------------------------------------------------------------------------

const A = 'A'; // classic, by post (video call), 5 people
const B = 'B'; // classic, in person, Clara's second group
const C = 'C'; // conspiracy
const slugOf = (g) => run.groups[g].slug;
const santaOf = (g, giftee) => Object.entries(run.assign[g]).find(([, x]) => x === giftee)?.[0];

const createGroup = async (key, owner, { name, kind, online, date, time, budget }, device = DESKTOP) => {
  const signedIn = existsSync(statePath(owner));
  const t = signedIn ? await open(owner, device) : await fresh(device);
  await t.page.goto('/new', { waitUntil: 'networkidle' });
  await t.page.locator('#group-name').fill(name);
  if (kind) await t.page.locator(`input[name="edition-kind"][value="${kind}"]`).check({ force: true });
  if (date) await t.page.locator('#gift-date').fill(date);
  if (time) {
    await t.page.getByRole('button', { name: 'Uhrzeit' }).click();
    await t.page.locator('#gift-time').fill(time);
  }
  if (budget) await t.page.locator('#budget-amount').fill(budget);
  if (online) await t.page.locator('input[name="exchange-mode"][value="online"]').check({ force: true });
  const next = t.page.getByRole('button', { name: /Weiter zu den Leuten|Runde anlegen/ }).first();
  await next.click();
  if (!signedIn) {
    await t.page.getByLabel('Dein Name').fill(owner);
    await t.page.getByRole('button', { name: 'Runde anlegen' }).click();
    await t.page.locator('input[value*="/k#"]').waitFor();
    await t.page.getByRole('button', { name: 'Ohne Speichern weiter' }).click();
  }
  const link = t.page.locator('#join-link');
  await link.waitFor({ timeout: 20_000 });
  const url = await link.inputValue();
  run.groups ??= {};
  run.groups[key] = { link: url, slug: new URL(url).pathname.split('/')[2], name };
  await t.save(owner);
  await t.close();
  return run.groups[key];
};

const joinGroup = async (key, name) => {
  const signedUp = existsSync(statePath(name));
  const p = signedUp ? await open(name) : await fresh();
  await p.page.goto(run.groups[key].link, { waitUntil: 'networkidle' });
  const nameField = p.page.locator('#person-name');
  if (await nameField.isVisible().catch(() => false)) await nameField.fill(name);
  await p.page.getByRole('button', { name: 'Mitmachen' }).click();
  if (!signedUp) {
    await p.page.locator('input[value*="/k#"]').waitFor();
    await p.page.getByRole('button', { name: 'Ohne Speichern weiter' }).click();
  }
  await p.page.waitForURL(`**/g/${slugOf(key)}`, { timeout: 20_000 });
  const ok = await p.page.getByText(run.groups[key].name).first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
  check(`${name} tritt ${run.groups[key].name} bei (Handy${signedUp ? ', schon angemeldet' : ''})`, ok);
  await p.save(name);
  await p.close();
};

/** Wish via /wishlist on the phone, the way people type it: title (a shop link in it gets read on save). */
const addWish = async (p, title) => {
  await p.page.locator('input[id$="-title"]').first().fill(title);
  await p.page.getByRole('button', { name: 'Auf den Zettel' }).click();
  await sleep(1200);
};

/** Waits until at least `margin` ms are left in the current delivery slot, so "not yet" checks mean something. */
const roomInSlot = async (margin = 45_000) => {
  const left = SLOT_MS - (Date.now() % SLOT_MS);
  if (left < margin) { console.log(`     warte ${Math.ceil(left / 1000)} s auf den nächsten Slot`); await sleep(left + 1500); }
};

// ---------------------------------------------------------------------------------------------------------------

const steps = {
  async setup() {
    mongo(`return db.rateLimits.deleteMany({}).deletedCount`);
    await createGroup(A, 'Anna', { name: 'Familie Prüfstand', online: true, date: '2026-12-24', time: '18:00', budget: '30' });
    check('Anna legt „Familie Prüfstand“ im Videocall-Modus an', dbEdition(slugOf(A)).exchangeMode === 'byPost', dbEdition(slugOf(A)).exchangeMode);
    for (const name of ['Ben', 'Clara', 'Dora', 'Emil']) await joinGroup(A, name);
    await createGroup(B, 'Clara', { name: 'Freundeskreis Clara', date: '2026-12-20' }, PHONE);
    for (const name of ['Fritz', 'Gina']) await joinGroup(B, name);
    await createGroup(C, 'Anna', { name: 'Gemeinsam Prüfstand', kind: 'conspiracy', date: '2026-12-26' });
    check('Anna legt eine Runde „Gemeinsam schenken“ an', dbEdition(slugOf(C)).kind === 'conspiracy', dbEdition(slugOf(C)).kind);
    for (const name of ['Ben', 'Emil']) await joinGroup(C, name);
  },

  async wishes() {
    // A rerun starts from empty wishlists.
    mongo(`const ids = db.groups.find({ slug: { $in: ${q([slugOf(A), slugOf(B)])} } }).toArray().flatMap((g) => g.members.map((m) => m.userId)); db.claims.deleteMany({}); db.groups.updateMany({}, { $unset: { 'members.$[].wishlistView': '' } }); return db.wishes.deleteMany({ ownerId: { $in: ids } }).deletedCount`);
    const b = await open('Ben');
    await b.page.goto('/wishlist', { waitUntil: 'networkidle' });
    // A shop link in the title: the shop can't be reached (.example has no DNS), the link stays with a guessed title.
    await addWish(b, 'Rote Wollsocken https://www.socken-laden.example/produkt/rote-wollsocken-42');
    await addWish(b, 'Hörbuch Krabat');
    await addWish(b, 'Thermoskanne');
    const sock = mongo(`return db.wishes.findOne({ 'links.url': /socken-laden/ })`);
    check('Ben: Wunsch mit Shop-Link gespeichert, Link bleibt trotz unerreichbarem Shop', sock?.links?.[0]?.url?.includes('socken-laden.example'), sock ? `${sock.title} | ${sock.links?.map((l) => l.url).join(', ')}` : 'kein Wunsch mit Link');
    run.benSockTitle = sock?.title;
    await shot(b.page, 'w01-ben-wunschzettel');

    // Edit
    await b.page.getByRole('button', { name: '„Thermoskanne“ bearbeiten' }).click();
    const editTitle = b.page.locator('li form input[id$="-title"]').first();
    await editTitle.fill('Thermoskanne 0,5 l, dunkelgrün');
    await b.page.getByRole('button', { name: 'Speichern' }).click();
    await sleep(1200);
    const listed = await api(b.page, 'wish.list', undefined);
    const titles = listed.data.map((w) => w.title);
    check('Ben bearbeitet einen Wunsch', titles.includes('Thermoskanne 0,5 l, dunkelgrün'), titles.join(' | '));

    // Order: newest on top; move the top one down.
    const top = titles[0];
    await b.page.getByRole('button', { name: `„${top}“ nach unten` }).click();
    await sleep(1200);
    const after = (await api(b.page, 'wish.list', undefined)).data.map((w) => w.title);
    check('Ben verschiebt einen Wunsch nach unten (Reihenfolge gespeichert)', after[1] === top && after[0] === titles[1], after.join(' | '));
    await b.page.reload({ waitUntil: 'networkidle' });
    const shownOrder = await b.page.locator('main li').allInnerTexts();
    check('Neue Reihenfolge bleibt nach dem Neuladen', shownOrder.findIndex((t) => t.includes(top)) > shownOrder.findIndex((t) => t.includes(titles[1])));

    // Archive, undo via toast; archive again, restore from the archive.
    await b.page.getByRole('button', { name: '„Hörbuch Krabat“ archivieren' }).click();
    const undo = b.page.getByRole('button', { name: 'Rückgängig' });
    const undoShown = await undo.first().waitFor({ timeout: 6000 }).then(() => true, () => false);
    if (undoShown) await undo.first().click();
    await sleep(1500);
    const afterUndo = (await api(b.page, 'wish.list', undefined)).data.map((w) => w.title);
    check('Archivieren lässt sich über „Rückgängig“ zurücknehmen', undoShown && afterUndo.includes('Hörbuch Krabat'), afterUndo.join(' | '));
    await b.page.getByRole('button', { name: '„Hörbuch Krabat“ archivieren' }).click();
    await sleep(1500);
    const archived = (await api(b.page, 'wish.archived', undefined)).data.map((w) => w.title);
    check('Archivierter Wunsch landet im Archiv und nicht mehr auf dem Zettel', archived.includes('Hörbuch Krabat') && !(await api(b.page, 'wish.list', undefined)).data.some((w) => w.title === 'Hörbuch Krabat'));
    await b.page.reload({ waitUntil: 'networkidle' });
    await b.page.getByText(/^Archiv \(\d+\)$/).first().click().catch(() => undefined);
    await b.page.getByRole('button', { name: '„Hörbuch Krabat“ zurückholen' }).click();
    await sleep(1500);
    const restored = (await api(b.page, 'wish.list', undefined)).data.map((w) => w.title);
    check('Wunsch aus dem Archiv zurückgeholt (am Ende der Liste)', restored.at(-1) === 'Hörbuch Krabat', restored.join(' | '));
    await b.close();

    // Clara is in two groups: a wish added on /wishlist shows in both by default.
    const c = await open('Clara');
    await c.page.goto('/wishlist', { waitUntil: 'networkidle' });
    await addWish(c, 'Bergschuhe Größe 39');
    await addWish(c, 'Kochbuch Levante');
    await addWish(c, 'Kinogutschein');
    const g = (k) => dbGroup(slugOf(k)).members.find((m) => m.name === 'Clara')?.wishlistView?.shownWishIds?.length ?? 0;
    check('Claras Wünsche erscheinen in beiden Gruppen (ein Konto, zwei Gruppen)', g(A) === 3 && g(B) === 3, `A ${g(A)}, B ${g(B)}`);
    // Hide one wish in group B only.
    const viewB = await api(c.page, 'wish.groupView', { groupSlug: slugOf(B) });
    const kino = viewB.data.find((w) => w.title === 'Kinogutschein');
    await c.page.goto(`/g/${slugOf(B)}#wishlist`, { waitUntil: 'networkidle' });
    const hide = c.page.getByRole('button', { name: '„Kinogutschein“ in dieser Gruppe ausblenden' });
    const canHide = await hide.first().waitFor({ timeout: 8000 }).then(() => true, () => false);
    if (canHide) await hide.first().click();
    else await api(c.page, 'wish.setShown', { groupSlug: slugOf(B), wishId: kino.id, shown: false }, true);
    await sleep(1200);
    const shownB = (await api(c.page, 'wish.groupView', { groupSlug: slugOf(B) })).data.filter((w) => w.shown).map((w) => w.title);
    const shownA = (await api(c.page, 'wish.groupView', { groupSlug: slugOf(A) })).data.filter((w) => w.shown).map((w) => w.title);
    check('Clara blendet „Kinogutschein“ nur in Gruppe B aus (Knopf in der Gruppe)', canHide && !shownB.includes('Kinogutschein') && shownA.includes('Kinogutschein'), `A: ${shownA.join(', ')} | B: ${shownB.join(', ')}`);
    await shot(c.page, 'w02-clara-wuensche-gruppe-b');
    await c.close();

    for (const [name, wish] of [['Anna', 'Gartenschere'], ['Emil', 'LEGO Technic'], ['Fritz', 'Schachbrett'], ['Gina', 'Yogamatte']]) {
      const p = await open(name, name === 'Anna' ? DESKTOP : PHONE);
      await p.page.goto('/wishlist', { waitUntil: 'networkidle' });
      await addWish(p, wish);
      await p.close();
    }
  },

  async import() {
    // The import limit is 20 per 10 minutes per person; this step needs more, so it starts each part from zero.
    const resetLimits = () => mongo(`return db.rateLimits.deleteMany({}).deletedCount`);
    resetLimits();
    const b = await open('Ben');
    await b.page.goto('/wishlist', { waitUntil: 'networkidle' });

    // UI: a private address pasted as a wish.
    await b.page.locator('input[id$="-title"]').first().fill('http://127.0.0.1:3012/');
    await b.page.getByRole('button', { name: 'Auf den Zettel' }).click();
    const notice = await b.page.getByText('Diese Adresse geht nicht').first().waitFor({ timeout: 8000 }).then(() => true, () => false);
    await sleep(1500);
    await shot(b.page, 'i01-import-privat');
    const stored = (await api(b.page, 'wish.list', undefined)).data.find((w) => w.title.includes('127.0.0.1') || w.links?.some((l) => l.url.includes('127.0.0.1')));
    run.importPrivateWish = stored ?? null;
    const refused = b.bodies.some((x) => x.url.includes('import.fromUrl') && x.text.includes('IMPORT_BLOCKED'));
    // By design (wish-form.tsx) a link that can't be read stays as text; the form resets after saving, so the notice goes too.
    check('Getippte private Adresse: Server verweigert den Abruf, gespeichert wird nur Text ohne Link', refused && (!stored || stored.links.length === 0), `${notice ? 'Hinweis sichtbar' : 'kein Hinweis sichtbar (Formular leert sich nach dem Speichern)'}; ${stored ? `Wunsch „${stored.title}“ ohne Link` : 'nichts gespeichert'}`);
    if (stored) await api(b.page, 'wish.delete', { wishId: stored.id }, true);

    // UI: paste a link into the title field (the paste handler reads it right away).
    await b.page.locator('input[id$="-title"]').first().fill('');
    await b.page.locator('input[id$="-title"]').first().focus();
    await b.page.evaluate(() => {
      const input = document.activeElement;
      const data = new DataTransfer();
      data.setData('text/plain', 'http://192.168.178.1/admin');
      input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    });
    const pasteNotice = await b.page.getByText('Diese Adresse geht nicht').first().waitFor({ timeout: 8000 }).then(() => true, () => false);
    check('Private Adresse eingefügt (Paste): Hinweis „Diese Adresse geht nicht“', pasteNotice);

    // A shop page the server can't read, pasted on a phone: the link shows up in the form at once, but the wish is
    // only saved with the button. The form has to say so, keep it across pages, and save it without a typed title.
    const titleField = b.page.locator('input[id$="-title"]').first();
    const unsavedHint = b.page.getByText('Noch nicht gespeichert').first();
    await titleField.fill('');
    await titleField.focus();
    await b.page.evaluate(() => {
      const data = new DataTransfer();
      data.setData('text/plain', 'https://www.gibt-es-nicht.invalid/p/4711');
      document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    });
    check('Nicht lesbarer Shop eingefügt: Formular sagt sichtbar „Noch nicht gespeichert“', await unsavedHint.waitFor({ timeout: 8000 }).then(() => unsavedHint.isVisible(), () => false));
    await b.page.goto('/account', { waitUntil: 'networkidle' });
    await b.page.goto('/wishlist', { waitUntil: 'networkidle' });
    const linkKept = await b.page.getByText('gibt-es-nicht.invalid').first().waitFor({ timeout: 8000 }).then(() => true, () => false);
    check('Seitenwechsel: der eingefügte Link ist danach noch im Formular, mit Hinweis', linkKept && (await unsavedHint.isVisible()));
    await shot(b.page, 'i02-entwurf-nach-seitenwechsel');
    await b.page.getByRole('button', { name: 'Auf den Zettel' }).click();
    await sleep(1500);
    const linkWish = (await api(b.page, 'wish.list', undefined)).data.find((w) => w.links?.some((l) => l.url.includes('gibt-es-nicht.invalid')));
    check('Ohne getippten Titel: „Auf den Zettel“ speichert den Wunsch als „Etwas von …“', linkWish?.title === 'Etwas von gibt-es-nicht.invalid', linkWish?.title ?? 'nichts gespeichert');
    await b.page.reload({ waitUntil: 'networkidle' });
    check('Nach dem Speichern ist der Entwurf weg', !(await unsavedHint.isVisible()) && (await titleField.inputValue()) === '');
    if (linkWish) await api(b.page, 'wish.delete', { wishId: linkWish.id }, true);

    // One request to a public page.
    const ex = await api(b.page, 'import.fromUrl', { url: 'https://example.com/' }, true);
    check('Import von https://example.com liefert einen Titel', ex.ok && /Example Domain/i.test(ex.data?.title ?? ''), JSON.stringify(ex.ok ? ex.data : ex).slice(0, 200));
    const unknown = await api(b.page, 'import.fromUrl', { url: 'https://www.gibt-es-nicht.invalid/produkte/blaue-tasse' }, true);
    check('Nicht erreichbarer Shop: Link bleibt, Titel aus der Adresse geraten', !unknown.ok && unknown.code === 'IMPORT_FAILED' && unknown.details?.url && unknown.details?.title, JSON.stringify(unknown.details ?? unknown));

    resetLimits();
    const blocked = [
      'http://localhost:3012/api/trpc/health', 'http://localhost/', 'http://127.0.0.1:80/', 'http://127.1/', 'http://0x7f000001/',
      'http://2130706433/', 'http://[::1]/', 'http://[::ffff:127.0.0.1]/', 'http://169.254.169.254/latest/meta-data/', 'http://10.0.0.1/',
      'http://192.168.1.1/', 'http://172.17.0.1/', 'http://0.0.0.0/', 'http://[fd00::1]/', 'http://user:pw@example.com/',
      'http://example.com:8080/', 'http://host.docker.internal/', 'http://localtest.me/',
    ];
    const results = [];
    for (const url of blocked) results.push([url, await api(b.page, 'import.fromUrl', { url }, true)]);
    const leaked = results.filter(([, r]) => r.ok || (!['IMPORT_BLOCKED', 'INVALID_INPUT'].includes(r.code) && !(r.code === 'IMPORT_FAILED' && r.details?.reason === 'network')));
    run.importBlocked = results.map(([u, r]) => `${u} → ${r.ok ? 'OK!' : `${r.code}${r.details?.reason ? `/${r.details.reason}` : ''}`}`);
    check('Import verweigert localhost, private und interne Adressen (SSRF)', leaked.length === 0, leaked.map(([u, r]) => `${u}: ${r.ok ? 'geladen' : r.code}`).join('; ') || `${results.length} Adressen geprüft`);
    const limited = await api(b.page, 'import.fromUrl', { url: 'http://10.1.2.3/' }, true);
    const limited2 = await api(b.page, 'import.fromUrl', { url: 'http://10.1.2.4/' }, true);
    const limited3 = await api(b.page, 'import.fromUrl', { url: 'http://10.1.2.5/' }, true);
    check('Import-Limit greift nach 20 Versuchen in 10 Minuten (RATE_LIMITED)', [limited, limited2, limited3].some((r) => r.code === 'RATE_LIMITED'), [limited, limited2, limited3].map((r) => r.code).join(', '));
    const garbage = ['kein link', 'javascript:alert(1)', 'ftp://example.com/x', 'http://', 'https://exa mple.com', 'data:text/html,hi', `https://example.com/${'a'.repeat(2100)}`, 'file:///etc/passwd'];
    const gres = [];
    for (const url of garbage) gres.push([url.slice(0, 40), await api(b.page, 'import.fromUrl', { url }, true)]);
    const bad = gres.filter(([, r]) => r.ok || r.status >= 500 || r.code !== 'INVALID_INPUT');
    run.importGarbage = gres.map(([u, r]) => `${u} → ${r.ok ? 'OK' : `${r.status} ${r.code}`}`);
    check('Import mit Unsinn-Adressen: INVALID_INPUT, kein 500', bad.length === 0, bad.map(([u, r]) => `${u}: ${r.status} ${r.code}`).join('; '));
    resetLimits();
    await b.close();
  },

  async addresses() {
    const fill = async (p, line1, city) => {
      await gotoGroup(p, slugOf(A));
      await p.page.locator('#address-line1').waitFor({ timeout: 10_000 });
      await p.page.locator('#address-line1').fill(line1);
      await p.page.locator('#address-postalCode').fill('24103');
      await p.page.locator('#address-city').fill(city);
      await p.page.locator('#address-country').selectOption('DE');
      await p.page.getByRole('button', { name: 'Anschrift speichern' }).click();
      await sleep(1500);
    };
    run.addresses = { Anna: 'Lindenweg 1', Ben: 'Hafenstraße 7', Clara: 'Bergring 12', Emil: 'Am Deich 3' };
    for (const [name, line1] of Object.entries(run.addresses)) {
      const p = await open(name, name === 'Anna' ? DESKTOP : PHONE);
      await fill(p, line1, 'Kiel');
      const mine = await api(p.page, 'address.mine', { groupSlug: slugOf(A) });
      check(`${name} trägt eine Anschrift für die Gruppe ein`, mine.data?.address?.lines?.[0] === line1, mine.data?.address?.lines?.join(', '));
      await p.close();
    }
    const a = await open('Anna', DESKTOP);
    await gotoGroup(a, slugOf(A));
    await sleep(1000);
    const text = await textOf(a.page);
    check('Orga sieht vor der Auslosung, wer noch keine Anschrift hat (nur Dora)', /Noch keine Anschrift: Dora/.test(text) && /4\/5/.test(text), (/Anschrift eingetragen[^\n]*\n[^\n]*\n?[^\n]*/.exec(text) ?? [''])[0].replace(/\n/g, ' | '));
    const leak = a.bodies.flatMap((x) => objectsIn(x.text)).some((o) => Object.values(run.addresses).some((l) => l !== run.addresses.Anna && JSON.stringify(o).includes(l)));
    check('Orga bekommt keine fremde Anschrift vom Server', !leak);
    await shot(a.page, 'a01-orga-anschriften');
    await a.close();
  },

  async draw() {
    const drawIn = async (key, owner, device, lockIn = false) => {
      const t = await open(owner, device);
      await gotoGroup(t, slugOf(key));
      const label = lockIn ? 'Festlegen' : 'Lose ziehen';
      await t.page.getByRole('button', { name: label }).first().click();
      await t.page.locator('[data-slot="dialog-content"]').getByRole('button', { name: label }).click();
      await sleep(2500);
      await t.close();
      const e = dbEdition(slugOf(key));
      const id = memberIds(slugOf(key));
      const nameOf = Object.fromEntries(Object.entries(id).map(([n, i]) => [i, n]));
      run.ids ??= {};
      run.ids[key] = id;
      if (e.draw) {
        run.assign ??= {};
        run.assign[key] = Object.fromEntries(Object.entries(e.draw.assignments).map(([s, g]) => [nameOf[s], nameOf[g]]));
      }
      return e;
    };
    const ea = await drawIn(A, 'Anna', DESKTOP);
    check('Gruppe A: Lose gezogen', ea.status === 'drawn' && Object.keys(run.assign[A]).length === 5, JSON.stringify(run.assign[A]));
    const eb = await drawIn(B, 'Clara', PHONE);
    check('Gruppe B: Lose gezogen', eb.status === 'drawn' && Object.keys(run.assign[B]).length === 3, JSON.stringify(run.assign[B]));
    const ec = await drawIn(C, 'Anna', DESKTOP, true);
    check('Gruppe C (Gemeinsam schenken): festgelegt', ec.status === 'drawn', ec.status);
  },

  /** Psst! (both kinds) and a question: only from the next delivery slot on, never naming the Santa. */
  async psst() {
    const slug = slugOf(A);
    const ids = run.ids[A];
    const emptyOne = 'Dora';
    const detailsOne = ['Clara', 'Ben', 'Emil', 'Anna'].find((n) => santaOf(A, n) !== santaOf(A, emptyOne));
    const asked = ['Emil', 'Anna', 'Ben', 'Clara'].find((n) => ![emptyOne, detailsOne].includes(n));
    const santaEmpty = santaOf(A, emptyOne), santaDetails = santaOf(A, detailsOne), santaAsk = santaOf(A, asked);
    run.psst = { emptyOne, detailsOne, asked, santaEmpty, santaDetails, santaAsk };
    const doraUser = dbGroup(slug).members.find((m) => m.name === emptyOne).userId;
    mongo(`return db.wishes.deleteMany({ ownerId: ${q(doraUser)} }).deletedCount`);
    mongo(`const e = db.editions.findOne({ _id: ${q(dbEdition(slug)._id)} }); db.nudges.deleteMany({ editionId: e._id }); db.questions.deleteMany({ editionId: e._id }); return db.rateLimits.deleteMany({}).deletedCount`);
    await roomInSlot(70_000);

    const sendPsst = async (santa, giftee, expect) => {
      const p = await open(santa, santa === 'Anna' ? DESKTOP : PHONE);
      await gotoGroup(p, slug);
      await openLetter(p.page);
      await p.page.getByRole('button', { name: 'Psst-Hinweis' }).click();
      const dialog = p.page.locator('[data-slot="dialog-content"]');
      await dialog.waitFor();
      const text = await dialog.innerText();
      check(`${santa}: Psst!-Dialog für ${giftee} passt zum Wunschzettel (${expect})`, expect === 'leer' ? text.includes(`Der Wunschzettel von ${giftee} ist leer`) : text.includes('mehr Details'), text.replace(/\n+/g, ' | ').slice(0, 160));
      await dialog.getByRole('button', { name: 'Psst! schicken' }).click();
      const sent = await toast(p.page, 'Psst! verschickt');
      check(`${santa} schickt ${giftee} ein Psst! (Bestätigung erscheint)`, sent);
      await shot(p.page, `p01-psst-${santa}`);
      return p;
    };
    const pEmpty = await sendPsst(santaEmpty, emptyOne, 'leer');
    const pDetails = await sendPsst(santaDetails, detailsOne, 'Details');

    // Question by UI.
    const pAsk = await open(santaAsk, santaAsk === 'Anna' ? DESKTOP : PHONE);
    await gotoGroup(pAsk, slug);
    await openLetter(pAsk.page);
    const question = `Welche Farbe magst du am liebsten? (${Date.now() % 10000})`;
    run.psst.question = question;
    await pAsk.page.getByRole('button', { name: 'Frage stellen' }).first().click();
    await pAsk.page.locator('[data-slot="dialog-content"]').locator('textarea').fill(question);
    await pAsk.page.getByRole('button', { name: 'Anonym fragen' }).click();
    check(`${santaAsk} stellt ${asked} eine anonyme Frage`, await toast(pAsk.page, 'Frage ist unterwegs'));
    await pAsk.close();

    const edition = dbEdition(slug);
    const nudges = mongo(`return db.nudges.find({ editionId: ${q(edition._id)} }).toArray()`);
    const questions = mongo(`return db.questions.find({ editionId: ${q(edition._id)} }).toArray()`);
    const slotOf = (d) => Math.ceil(dateOf(d).getTime() / SLOT_MS) * SLOT_MS;
    const onSlot = [...nudges.map((n) => [n.createdAt, n.sendAfter]), ...questions.map((x) => [x.createdAt, x.notifyAfter])]
      .every(([created, after]) => dateOf(after).getTime() === slotOf(created) && dateOf(after).getTime() > dateOf(created).getTime());
    check('Psst!s und Frage sind für den nächsten 2-Minuten-Slot geplant, nicht sofort', nudges.length === 2 && questions.length === 1 && onSlot, nudges.map((n) => `${n.kind} ${dateOf(n.createdAt).toISOString().slice(11, 19)} → ${dateOf(n.sendAfter).toISOString().slice(11, 19)}`).join(', '));
    const deliverAt = Math.max(...nudges.map((n) => dateOf(n.sendAfter).getTime()), ...questions.map((x) => dateOf(x.notifyAfter).getTime()));

    // Before the slot: nothing for the giftees.
    const giftees = {};
    for (const name of [emptyOne, detailsOne, asked]) {
      giftees[name] = await open(name, name === 'Anna' ? DESKTOP : PHONE);
      await gotoGroup(giftees[name], slug);
    }
    await sleep(800);
    const early = async () => Promise.all([emptyOne, detailsOne, asked].map(async (n) => {
      const g = giftees[n];
      const nudge = await api(g.page, 'nudge.forMe', { groupSlug: slug, editionNumber: 1 });
      const qs = await api(g.page, 'question.forMe', { groupSlug: slug, editionNumber: 1 });
      return { n, nudges: nudge.data?.length ?? -1, questions: qs.data?.length ?? -1 };
    }));
    const before = await early();
    const textBefore = await textOf(giftees[emptyOne].page);
    check('Vor dem Slot: noch kein Psst! und keine Frage bei den Wichtelkindern', before.every((x) => x.nudges === 0 && x.questions === 0) && !/Psst!/.test(textBefore) && Date.now() < deliverAt, JSON.stringify(before));

    // The limit: a second Psst! is refused, the dialog says from when.
    run.psst.urlAfterSend = pEmpty.page.url();
    await gotoGroup(pEmpty, slug);
    await openLetter(pEmpty.page);
    await pEmpty.page.getByRole('button', { name: 'Psst-Hinweis' }).click();
    const dialogText = await pEmpty.page.locator('[data-slot="dialog-content"]').innerText();
    const nextDay = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Berlin' }).format(new Date(Date.now() + 3 * 86_400_000));
    check('Zweites Psst!: Dialog nennt, ab wann das nächste geht (in 3 Tagen), ohne Senden-Knopf', dialogText.includes(`Das nächste Psst! kannst du ab ${nextDay} um `) && (await pEmpty.page.locator('[data-slot="dialog-content"]').getByRole('button', { name: 'Psst! schicken' }).count()) === 0, dialogText.replace(/\n+/g, ' | ').slice(0, 220));
    await shot(pEmpty.page, 'p02-psst-limit');
    const again = await api(pEmpty.page, 'nudge.send', { groupSlug: slug, editionNumber: 1, kind: 'emptyWishlist' }, true);
    check('Zweites Psst! innerhalb von 3 Tagen wird vom Server abgelehnt', !again.ok && again.code === 'RATE_LIMITED', again.code);
    await pEmpty.close();
    await pDetails.close();

    // Just before the slot: still nothing.
    const wait1 = deliverAt - Date.now() - 6000;
    if (wait1 > 0) { console.log(`     warte ${Math.ceil(wait1 / 1000)} s bis kurz vor den Slot`); await sleep(wait1); }
    const justBefore = await early();
    check('Kurz vor dem Slot: immer noch nichts zugestellt', justBefore.every((x) => x.nudges === 0 && x.questions === 0), JSON.stringify(justBefore));
    await sleep(Math.max(0, deliverAt - Date.now()) + 3000);

    for (const name of [emptyOne, detailsOne, asked]) {
      const g = giftees[name];
      g.bodies.length = 0;
      await g.page.reload({ waitUntil: 'networkidle' });
      await sleep(1200);
    }
    const tEmpty = await textOf(giftees[emptyOne].page);
    const tDetails = await textOf(giftees[detailsOne].page);
    check(`Nach dem Slot: ${emptyOne} sieht „Dein Wichtel würde sich über Ideen freuen“`, tEmpty.includes('Dein Wichtel würde sich über Ideen freuen'));
    check(`Nach dem Slot: ${detailsOne} sieht „Dein Wichtel hätte gern mehr Details“`, tDetails.includes('Dein Wichtel hätte gern mehr Details'));
    await shot(giftees[emptyOne].page, 'p03-psst-angekommen');
    const nudgeAnswers = (who) => resultsFor(giftees[who].bodies, 'nudge.forMe');
    const nudgeLeak = (who, santa) => nudgeAnswers(who).flatMap((r) => objectsIn(JSON.stringify(r)))
      .filter((o) => 'santaMemberId' in o || Object.values(o).includes(ids[santa]) || Object.values(o).includes(santa));
    run.psst.forMe = nudgeAnswers(emptyOne).map((r) => r.result?.data?.json);
    const leaks = [...nudgeLeak(emptyOne, santaEmpty), ...nudgeLeak(detailsOne, santaDetails)];
    if (nudgeAnswers(emptyOne).length === 0) leaks.push('keine nudge.forMe-Antwort gesehen');
    const nameNear = (text, santa) => new RegExp(`Psst[^\\n]{0,80}${santa}|${santa}[^\\n]{0,40}Psst`).test(text);
    check('Psst! verrät den Wichtel nicht (weder in der Antwort des Servers noch im Text)', leaks.length === 0 && !nameNear(tEmpty, santaEmpty) && !nameNear(tDetails, santaDetails), JSON.stringify(leaks).slice(0, 200));
    // The ids the giftee gets: an ObjectId's first 4 bytes are its creation time, which the delivery slot is meant to hide.
    const idTime = (id) => (/^[0-9a-f]{24}$/.test(id ?? '') ? parseInt(id.slice(0, 8), 16) * 1000 : null);
    const shownIds = [
      ...run.psst.forMe.flat().filter(Boolean).map((n) => ['Psst!', n.id]),
      ...resultsFor(giftees[asked].bodies, 'question.forMe').flatMap((r) => r.result?.data?.json ?? []).map((x) => ['Frage', x.id]),
    ];
    const created = Object.fromEntries([...nudges, ...questions].map((x) => [x._id, dateOf(x.createdAt).getTime()]));
    const exact = shownIds.filter(([, id]) => idTime(id) !== null && Math.abs(idTime(id) - created[id]) < 2000);
    run.psst.idTimes = exact.map(([what, id]) => `${what} ${id} → ${new Date(idTime(id)).toISOString()} (gesendet ${new Date(created[id]).toISOString()}, zugestellt ${new Date(deliverAt).toISOString()})`);
    check('Die ids von Psst! und Frage beim Wichtelkind verraten nicht die genaue Sendezeit', exact.length === 0, run.psst.idTimes.join('; '));
    const tAsked = await textOf(giftees[asked].page);
    const qLeak = giftees[asked].bodies.flatMap((x) => objectsIn(x.text)).filter((o) => o.text === question && ('askerMemberId' in o || Object.values(o).includes(ids[santaAsk])));
    check(`Nach dem Slot: ${asked} sieht die Frage, ohne den Wichtel zu erfahren`, tAsked.includes(question) && qLeak.length === 0);

    // Once Dora has a wish, "add some ideas" is done and goes away.
    const d = giftees[emptyOne];
    await d.page.goto('/wishlist', { waitUntil: 'networkidle' });
    await addWish(d, 'Hängematte');
    await gotoGroup(d, slug);
    await sleep(1000);
    check(`${emptyOne} trägt einen Wunsch ein: der Psst!-Hinweis „Ideen“ verschwindet`, !(await textOf(d.page)).includes('Dein Wichtel würde sich über Ideen freuen'));
    for (const g of Object.values(giftees)) await g.close();
  },

  /** Dibs!: the Santa reserves, the giftee never sees it, the other group's Santa sees "taken". */
  async claims() {
    const slugA = slugOf(A), slugB = slugOf(B);
    const santaA = santaOf(A, 'Clara'), santaB = santaOf(B, 'Clara');
    run.claimSantas = { santaA, santaB };
    mongo(`return db.claims.deleteMany({}).deletedCount`);
    const s = await open(santaA, santaA === 'Anna' ? DESKTOP : PHONE);
    await gotoGroup(s, slugA);
    await openLetter(s.page);
    await s.page.getByRole('button', { name: '„Bergschuhe Größe 39“ reservieren' }).click();
    const mine = await s.page.getByText('Reserviert, du besorgst es').first().waitFor({ timeout: 8000 }).then(() => true, () => false);
    check(`${santaA} (Wichtel von Clara in A) reserviert „Bergschuhe“`, mine);
    await shot(s.page, 'c01-reserviert');

    const g = await open(santaB, santaB === 'Anna' ? DESKTOP : PHONE);
    await gotoGroup(g, slugB);
    await openLetter(g.page);
    await sleep(1000);
    const view = await api(g.page, 'claim.gifteeWishlist', { groupSlug: slugB, editionNumber: 1 });
    const boots = view.data?.wishes.find((w) => w.title === 'Bergschuhe Größe 39');
    const gText = await textOf(g.page);
    check(`${santaB} (Wichtel von Clara in B) sieht „Bergschuhe“ als vergeben`, boots?.claim === 'taken' && gText.includes('Vergeben'), `${boots?.claim}`);
    check('Ausgeblendeter Wunsch („Kinogutschein“) erscheint in Gruppe B nicht beim Wichtel', !view.data?.wishes.some((w) => w.title === 'Kinogutschein') && !gText.includes('Kinogutschein'));
    const steal = await api(g.page, 'claim.add', { groupSlug: slugB, editionNumber: 1, wishId: boots?.id }, true);
    check('Zweite Reservierung desselben Wunschs wird abgelehnt (WISH_TAKEN)', steal.code === 'WISH_TAKEN', steal.code);
    await shot(g.page, 'c02-vergeben-gruppe-b');
    await g.close();

    // Someone who isn't Clara's Santa can't claim her wishes.
    const other = ['Ben', 'Dora', 'Emil', 'Anna'].find((n) => n !== santaA && n !== 'Clara');
    const o = await open(other);
    await gotoGroup(o, slugA);
    const oc = await api(o.page, 'claim.add', { groupSlug: slugA, editionNumber: 1, wishId: boots?.id }, true);
    check(`${other} (nicht Claras Wichtel) kann Claras Wunsch nicht reservieren`, !oc.ok, oc.code);
    await o.close();

    // Clara: nothing about claims on her wishlist page or in her groups.
    const c = await open('Clara');
    for (const path of ['/wishlist', `/g/${slugA}`, `/g/${slugA}#wishlist`, `/g/${slugB}#wishlist`, `/g/${slugB}`]) {
      await c.page.goto(path, { waitUntil: 'networkidle' });
      await sleep(900);
    }
    const cText = await textOf(c.page);
    const claimObjs = c.bodies.flatMap((x) => objectsIn(x.text)).filter((o) => ('claim' in o && o.claim) || 'santaMemberId' in o || ('claims' in o));
    const leakedBoots = claimObjs.filter((o) => JSON.stringify(o).includes('Bergschuhe'));
    check('Clara sieht nirgends, dass „Bergschuhe“ reserviert ist (Seite und Server-Antworten)', leakedBoots.length === 0 && !/Reserviert|Vergeben/.test(cText), JSON.stringify(leakedBoots).slice(0, 200));
    await c.close();

    // Undo and claim again (stays for the gift flow).
    await s.page.getByRole('button', { name: 'Reservierung für „Bergschuhe Größe 39“ aufheben' }).click();
    await sleep(1500);
    const free = (await api(s.page, 'claim.gifteeWishlist', { groupSlug: slugA, editionNumber: 1 })).data.wishes.find((w) => w.title === 'Bergschuhe Größe 39');
    check('Reservierung aufheben klappt', free?.claim === null, String(free?.claim));
    await s.page.getByRole('button', { name: '„Bergschuhe Größe 39“ reservieren' }).click();
    await sleep(1200);
    await s.close();
  },

  /** Tips from a third person: create, edit, delete, undo; the Santa marks one as used; the giftee never sees them. */
  async tips() {
    const slug = slugOf(A);
    const about = 'Clara';
    const santa = santaOf(A, about);
    const author = ['Emil', 'Dora', 'Ben', 'Anna'].find((n) => n !== santa && n !== about);
    run.tips = { about, santa, author };
    mongo(`return db.tips.deleteMany({ board: { $exists: false } }).deletedCount`);
    const a = await open(author, author === 'Anna' ? DESKTOP : PHONE);
    await a.page.goto(`/g/${slug}#people`, { waitUntil: 'networkidle' });
    await a.page.getByRole('tab', { name: 'Leute' }).click();
    const options = async () => (await a.page.locator('[data-slot="dialog-content"]').locator('select option').allInnerTexts()).map((x) => x.trim());
    const writeTip = async (text, anonymous) => {
      await a.page.getByRole('button', { name: 'Tipp geben' }).first().click();
      const dialog = a.page.locator('[data-slot="dialog-content"]');
      await dialog.waitFor();
      run.tips.people = await options();
      await dialog.locator('select').selectOption({ label: about });
      await dialog.locator('textarea').fill(text);
      if (!anonymous) await dialog.getByRole('switch').click();
      await dialog.getByRole('button', { name: 'Tipp geben' }).click();
      return toast(a.page, `Tipp gespeichert. Nur der Wichtel von ${about} sieht ihn.`);
    };
    const T1 = 'Sammelt Mumin-Tassen, hat schon die blaue.';
    const T1b = 'Sammelt Mumin-Tassen, hat schon die blaue und die gelbe.';
    const T2 = 'Friert immer an den Füßen.';
    const T3 = 'Liest gerade gern Krimis.';
    check(`${author} gibt einen anonymen Tipp über ${about}`, await writeTip(T1, true));
    check('Tipp-Auswahl: alle anderen außer mir', !run.tips.people.includes(author) && run.tips.people.includes(about), run.tips.people.join(', '));
    check(`${author} gibt einen Tipp mit Namen über ${about}`, await writeTip(T2, false));
    check(`${author} gibt einen dritten Tipp über ${about}`, await writeTip(T3, true));
    await sleep(800);
    await shot(a.page, 't01-tipps-autor');
    // Edit the first.
    await a.page.getByRole('button', { name: `Deinen Tipp über ${about} bearbeiten` }).first().click();
    await a.page.locator('li textarea').first().fill(T1b);
    await a.page.getByRole('button', { name: 'Speichern' }).click();
    await sleep(1200);
    const authored = await api(a.page, 'tip.authored', { groupSlug: slug, editionNumber: 1 });
    check('Tipp bearbeitet', authored.data.tips.some((t) => t.text === T1b) && !authored.data.tips.some((t) => t.text === T1));
    // Delete the second, undo.
    const del = a.page.getByRole('button', { name: `Deinen Tipp über ${about} löschen` });
    await del.nth(1).click();
    const undo = a.page.getByRole('button', { name: 'Rückgängig' });
    const undoShown = await undo.first().waitFor({ timeout: 6000 }).then(() => true, () => false);
    if (undoShown) await undo.first().click();
    await sleep(1500);
    const afterUndo = (await api(a.page, 'tip.authored', { groupSlug: slug, editionNumber: 1 })).data.tips.map((t) => t.text);
    check('Tipp gelöscht und per „Rückgängig“ wiederhergestellt', undoShown && afterUndo.includes(T2), afterUndo.join(' | '));
    // Delete the third for good.
    await a.page.reload({ waitUntil: 'networkidle' });
    await a.page.getByRole('tab', { name: 'Leute' }).click();
    await a.page.getByRole('button', { name: `Deinen Tipp über ${about} löschen` }).nth(2).click();
    await sleep(1500);
    const final = (await api(a.page, 'tip.authored', { groupSlug: slug, editionNumber: 1 })).data.tips.map((t) => t.text);
    check('Dritter Tipp gelöscht', !final.includes(T3), final.join(' | '));
    const self = await api(a.page, 'tip.create', { groupSlug: slug, editionNumber: 1, aboutMemberId: run.ids[A][author], text: 'über mich', anonymous: true }, true);
    check('Tipp über sich selbst wird abgelehnt', !self.ok, self.code);

    // The Santa sees the tips with the giftee's wishlist and marks one as used.
    const s = await open(santa, santa === 'Anna' ? DESKTOP : PHONE);
    await gotoGroup(s, slug);
    await openLetter(s.page);
    await s.page.getByText('Tipps aus der Gruppe').first().scrollIntoViewIfNeeded().catch(() => undefined);
    await sleep(800);
    const sText = await textOf(s.page);
    check(`${santa} (Wichtel von ${about}) sieht die Tipps (bearbeitet, mit und ohne Namen), den gelöschten nicht`, sText.includes(T1b) && sText.includes(T2) && !sText.includes(T3) && sText.includes(`von ${author}`) && /anonym/.test(sText));
    await shot(s.page, 't02-tipps-wichtel');
    await s.page.getByRole('button', { name: 'Als erledigt markieren' }).first().click();
    await sleep(1500);
    const used = mongo(`return db.tips.countDocuments({ usedAt: { $exists: true }, board: { $exists: false } })`);
    check(`${santa} markiert einen Tipp als erledigt`, used === 1, `${used}`);
    await s.close();
    const usedLeak = (await api(a.page, 'tip.authored', { groupSlug: slug, editionNumber: 1 })).data.tips.some((t) => 'usedAt' in t || 'used' in t);
    check(`${author} sieht nicht, ob der Tipp genutzt wurde`, !usedLeak);
    await a.close();

    // The giftee: no tip anywhere.
    const c = await open(about);
    for (const tab of ['', '#giftee', '#people', '#wishlist']) {
      await c.page.goto(`/g/${slug}${tab}`, { waitUntil: 'networkidle' });
      await sleep(900);
      if (tab === '#giftee') await openLetter(c.page).catch(() => undefined);
    }
    await c.page.goto('/wishlist', { waitUntil: 'networkidle' });
    const all = c.bodies.map((x) => x.text).join('\n');
    check(`${about} sieht keinen Tipp über sich (Seite und Server-Antworten)`, ![T1b, T2, T3, 'Mumin'].some((t) => all.includes(t)));
    await c.close();

    // Tips stay in their group: Clara's Santa in group B doesn't get them.
    const gB = await open(santaOf(B, about));
    await gotoGroup(gB, slugOf(B));
    const fg = await api(gB.page, 'tip.forGiftee', { groupSlug: slugOf(B), editionNumber: 1 });
    check('Tipps aus Gruppe A erscheinen nicht beim Wichtel in Gruppe B', !JSON.stringify(fg.data ?? {}).includes('Mumin'));
    await gB.close();
  },


  /** By post: the Santa sees the giftee's address (only theirs), posts, the giftee says it arrived. */
  async posted() {
    const slug = slugOf(A);
    const people = ['Anna', 'Ben', 'Clara', 'Dora', 'Emil'];
    const results = {};
    for (const santa of people) {
      const p = await open(santa);
      await gotoGroup(p, slug);
      await openLetter(p.page);
      await sleep(800);
      const giftee = run.assign[A][santa];
      const text = await p.page.locator('main').innerText();
      const own = run.addresses[giftee];
      const others = Object.entries(run.addresses).filter(([n]) => n !== giftee && n !== santa).map(([, l]) => l);
      const bodiesText = p.bodies.map((x) => x.text).join('\n');
      results[santa] = { giftee, shows: own ? text.includes(own) : text.includes(`${giftee} hat noch keine Anschrift eingetragen`), leak: others.filter((l) => bodiesText.includes(l)) };
      if (santa === santaOf(A, 'Dora')) await shot(p.page, 'a02-anschrift-fehlt');
      await p.close();
    }
    check('Jeder Wichtel sieht unter „Schick es an“ genau die Anschrift seines Wichtelkinds (Dora: „noch keine Anschrift“)', Object.values(results).every((r) => r.shows && r.leak.length === 0), JSON.stringify(results));

    // Dora adds hers after the draw: her Santa sees it, the organizer's row says everyone.
    const d = await open('Dora');
    await gotoGroup(d, slug);
    await d.page.locator('#address-line1').fill('Mühlenweg 5');
    await d.page.locator('#address-postalCode').fill('24103');
    await d.page.locator('#address-city').fill('Kiel');
    await d.page.locator('#address-country').selectOption('DE');
    await d.page.getByRole('button', { name: 'Anschrift speichern' }).click();
    await sleep(1500);
    await d.close();
    const sd = await open(santaOf(A, 'Dora'));
    await gotoGroup(sd, slug);
    const ga = await api(sd.page, 'address.giftee', { groupSlug: slug, editionNumber: 1 });
    check(`${santaOf(A, 'Dora')} sieht Doras nachgetragene Anschrift`, ga.data?.address?.lines?.[0] === 'Mühlenweg 5', JSON.stringify(ga.data));
    await sd.close();
    const org = await open('Anna', DESKTOP);
    await gotoGroup(org, slug);
    await sleep(800);
    check('Orga sieht danach „Alle haben ihre eingetragen“ (5/5)', /Alle haben ihre eingetragen/.test(await textOf(org.page)) && /5\/5/.test(await textOf(org.page)));
    const member = await open('Ben');
    await gotoGroup(member, slug);
    const miss = await api(member.page, 'address.missing', { groupSlug: slug, editionNumber: 1 });
    check('Nicht-Orga bekommt die Liste fehlender Anschriften nicht', !miss.ok && miss.code === 'NOT_ORGANIZER', miss.code);
    await member.close();
    await org.close();

    // Posting: Clara's Santa marks the gift, then "posted"; Clara says it arrived.
    const santa = santaOf(A, 'Clara');
    const s = await open(santa);
    await gotoGroup(s, slug);
    const c0 = await open('Clara');
    await gotoGroup(c0, slug);
    const early = await api(c0.page, 'gift.setArrived', { groupSlug: slug, editionNumber: 1, arrived: true }, true);
    check('„Ist angekommen“ geht nicht, bevor der Wichtel es abgeschickt hat', !early.ok, early.code);
    const tooEarly = await api(s.page, 'gift.setPosted', { groupSlug: slug, editionNumber: 1, posted: true }, true);
    check('„Abgeschickt“ geht erst, wenn das Geschenk als besorgt markiert ist', !tooEarly.ok && tooEarly.code === 'NOT_FOUND', tooEarly.code);
    await openLetter(s.page);
    await s.page.getByRole('button', { name: /Ich hab das Geschenk/ }).first().click();
    const dialog = s.page.locator('[data-slot="dialog-content"]');
    await dialog.waitFor();
    // The Dibs! on the boots come pre-checked.
    const checked = await dialog.getByRole('checkbox', { checked: true }).count();
    check('Im Dialog „Ich hab das Geschenk“ ist die Reservierung schon angehakt', checked >= 1, `${checked} angehakt`);
    if (!checked) await dialog.getByRole('checkbox').first().click();
    await dialog.getByRole('button', { name: 'Speichern' }).click();
    await sleep(1200);
    const postBtn = s.page.getByRole('button', { name: 'Ich hab es abgeschickt' });
    const hasPost = await postBtn.first().waitFor({ timeout: 8000 }).then(() => true, () => false);
    if (hasPost) await postBtn.first().click();
    const postedToast = await toast(s.page, 'Als abgeschickt markiert');
    check(`${santa} markiert das Geschenk für Clara als abgeschickt`, hasPost && postedToast);
    await shot(s.page, 'g01-abgeschickt');

    await c0.page.reload({ waitUntil: 'networkidle' });
    await sleep(1000);
    const onWay = await textOf(c0.page);
    check('Clara sieht „Dein Geschenk ist unterwegs“', onWay.includes('Dein Geschenk ist unterwegs'));
    const arrivalAnswers = resultsFor(c0.bodies, 'gift.arrival');
    const arrivalObjs = arrivalAnswers.flatMap((r) => objectsIn(JSON.stringify(r)));
    run.arrivalAnswer = arrivalAnswers.map((r) => r.result?.data?.json);
    check('Die Ankunfts-Info für Clara verrät den Wichtel nicht', arrivalAnswers.length > 0 && arrivalObjs.every((o) => !Object.values(o).includes(run.ids[A][santa]) && !('santaMemberId' in o)), JSON.stringify(run.arrivalAnswer));
    await c0.page.getByRole('button', { name: 'Ist angekommen' }).click();
    const arrived = await c0.page.getByText('Dein Geschenk ist angekommen').first().waitFor({ timeout: 8000 }).then(() => true, () => false);
    check('Clara meldet „Ist angekommen“', arrived);
    await shot(c0.page, 'g02-angekommen');
    await c0.close();
    await s.page.reload({ waitUntil: 'networkidle' });
    await openLetter(s.page);
    await sleep(800);
    check(`${santa} sieht „Clara sagt, es ist angekommen“`, (await textOf(s.page)).includes('Clara sagt, es ist angekommen'));
    // Un-posting clears "arrived".
    const un = await api(s.page, 'gift.setPosted', { groupSlug: slug, editionNumber: 1, posted: false }, true);
    const g = mongo(`return db.gifts.findOne({ santaMemberId: ${q(run.ids[A][santa])} })`);
    check('„Abgeschickt“ zurücknehmen löscht auch „angekommen“', un.ok && !g.postedAt && !g.arrivedAt);
    await api(s.page, 'gift.setPosted', { groupSlug: slug, editionNumber: 1, posted: true }, true);
    await s.close();
  },

  /** "In den Kalender": the .ics file. */
  async calendar() {
    const p = await open('Anna', DESKTOP);
    // Post-by date and the video call link in the settings, so the file has both events.
    const seqBefore = dbEdition(slugOf(A)).calendarSequence ?? 0;
    await p.page.goto(`/g/${slugOf(A)}/settings`, { waitUntil: 'networkidle' });
    await p.page.locator('#edition-postBy').fill('2026-12-18');
    await p.page.locator('#edition-call-url').fill('https://meet.example.test/familie-pruefstand');
    await p.page.getByRole('button', { name: 'Speichern' }).filter({ visible: true }).first().click();
    await sleep(2000);
    const ed = dbEdition(slugOf(A));
    check('Einstellungen: „Abschicken bis“ und Videocall-Link gespeichert', ed.postBy === '2026-12-18' && ed.giftDay?.callUrl === 'https://meet.example.test/familie-pruefstand', `${ed.postBy} ${ed.giftDay?.callUrl}`);
    run.calendarSequenceChange = `${seqBefore} → ${ed.calendarSequence ?? 0}`;
    await gotoGroup(p, slugOf(A));
    await p.page.getByRole('button', { name: 'In den Kalender' }).filter({ visible: true }).first().click();
    const [download] = await Promise.all([
      p.page.waitForEvent('download', { timeout: 10_000 }),
      p.page.getByRole('menuitem', { name: 'Apple oder Outlook (.ics)' }).click(),
    ]);
    const file = here(`downloads/${download.suggestedFilename()}`);
    await download.saveAs(file);
    const ics = (await import('node:fs')).readFileSync(file, 'utf8');
    run.ics = ics;
    const lines = ics.split('\r\n');
    const has = (l) => lines.includes(l);
    check('.ics: Dateiname und Grundgerüst (VCALENDAR, VERSION 2.0, CRLF)', /\.ics$/.test(download.suggestedFilename()) && has('BEGIN:VCALENDAR') && has('VERSION:2.0') && has('END:VCALENDAR') && ics.endsWith('\r\n') && !/[^\r]\n/.test(ics), download.suggestedFilename());
    // 24.12.2026 18:00 in Berlin (CET, UTC+1) is 17:00 UTC; three hours long.
    check('.ics: Bescherung 24.12.2026 18:00 Berlin = 17:00 UTC, bis 20:00 UTC', has('DTSTART:20261224T170000Z') && has('DTEND:20261224T200000Z'), lines.filter((l) => /^DT(START|END)/.test(l)).join(', '));
    check('.ics: UID, DTSTAMP, SUMMARY mit Gruppenname', lines.some((l) => /^UID:gift-day-.+@wichtelpost$/.test(l)) && lines.some((l) => /^DTSTAMP:\d{8}T\d{6}Z$/.test(l)) && lines.some((l) => l.startsWith('SUMMARY:Familie Prüfstand: Bescherung')));
    const tooLong = lines.filter((l) => Buffer.byteLength(l) > 75);
    check('.ics: keine Zeile länger als 75 Byte (RFC 5545)', tooLong.length === 0, tooLong[0]);
    const desc = ics.replace(/\r\n /g, '');
    check('.ics: Beschreibung enthält den Link zur Gruppe', desc.includes(`${BASE}/g/${slugOf(A)}`));
    run.calendarSequence = /SEQUENCE:(\d+)/.exec(ics)?.[1];
    check('.ics: „Geschenk abschicken“ als ganztägiger Termin am 18.12.', has('DTSTART;VALUE=DATE:20261218') && has('DTEND;VALUE=DATE:20261219') && lines.some((l) => l.startsWith('SUMMARY:Familie Prüfstand: Geschenk abschicken')), lines.filter((l) => /VALUE=DATE/.test(l)).join(', '));
    check('.ics: Videocall-Link in der Beschreibung der Bescherung', desc.includes('https://meet.example.test/familie-pruefstand'));
    check('.ics: SEQUENCE steigt, wenn sich Termine ändern (sonst kein Update beim erneuten Import)', Number(run.calendarSequence) > 0, `SEQUENCE ${run.calendarSequence}, in der DB ${run.calendarSequenceChange}`);
    // Google link: same time, with the time zone.
    await p.page.getByRole('button', { name: 'In den Kalender' }).filter({ visible: true }).first().click();
    const google = await p.page.getByRole('menuitem', { name: 'Google Kalender' }).first().getAttribute('href');
    check('Google-Kalender-Link: 17:00 bis 20:00 UTC und Zeitzone Europe/Berlin', google?.includes('dates=20261224T170000Z%2F20261224T200000Z') && google.includes('ctz=Europe%2FBerlin'), google?.slice(0, 200));
    await p.page.keyboard.press('Escape');
    await p.close();
    // Phones offer it too.
    const b = await open('Ben');
    await gotoGroup(b, slugOf(A));
    const btn = await b.page.getByRole('button', { name: 'In den Kalender' }).filter({ visible: true }).count();
    check('Am Handy gibt es „In den Kalender“ auch', btn > 0);
    await b.close();
  },

  /** Conspiracy boards: post, edit, delete, undo; nobody sees their own board. */
  async board() {
    const slug = slugOf(C);
    mongo(`return db.tips.deleteMany({ board: true }).deletedCount`);
    const ids = memberIds(slug);
    const b = await open('Ben');
    await gotoGroup(b, slug);
    await b.page.getByRole('tab', { name: 'Pinnwände' }).click();
    await sleep(1000);
    const P1 = 'Wir legen zusammen für die Gartenschere, ok?';
    const P1b = 'Wir legen zusammen für die Gartenschere von Felco, ok?';
    await b.page.getByRole('textbox', { name: 'Dein Beitrag auf der Pinnwand für Anna' }).fill(P1);
    await b.page.getByRole('button', { name: 'Auf der Pinnwand für Anna posten' }).click();
    await sleep(1500);
    const list = await api(b.page, 'board.list', { groupSlug: slug, editionNumber: 1 });
    const annaBoard = list.data?.boards.find((x) => x.name === 'Anna');
    check('Ben postet auf Annas Pinnwand', annaBoard?.posts.some((x) => x.text === P1), JSON.stringify(annaBoard?.posts));
    check('Ben sieht Annas Wunschzettel auf der Pinnwand', annaBoard?.wishes.some((w) => w.title === 'Gartenschere'));
    check('Ben hat keine eigene Pinnwand', !list.data?.boards.some((x) => x.name === 'Ben'));
    check('Bei drei Leuten bietet die Pinnwand kein „Anonym“ an (zwei Schreibende verraten sich)', annaBoard?.canBeAnonymous === false && (await b.page.getByRole('switch', { name: 'Anonym auf der Pinnwand für Anna posten' }).count()) === 0);
    await shot(b.page, 'b01-pinnwand');
    await b.page.getByRole('button', { name: 'Deinen Beitrag auf der Pinnwand für Anna bearbeiten' }).click();
    await b.page.getByRole('textbox', { name: 'Deinen Beitrag auf der Pinnwand für Anna bearbeiten' }).fill(P1b);
    await b.page.getByRole('button', { name: 'Deinen Beitrag auf der Pinnwand für Anna speichern' }).click();
    await sleep(1500);
    const edited = (await api(b.page, 'board.list', { groupSlug: slug, editionNumber: 1 })).data.boards.find((x) => x.name === 'Anna').posts.map((x) => x.text);
    check('Beitrag bearbeitet', edited.includes(P1b) && !edited.includes(P1), edited.join(' | '));
    await b.page.getByRole('button', { name: 'Deinen Beitrag auf der Pinnwand für Anna löschen' }).click();
    const undo = b.page.getByRole('button', { name: 'Rückgängig' });
    const undoShown = await undo.first().waitFor({ timeout: 6000 }).then(() => true, () => false);
    const gone = (await api(b.page, 'board.list', { groupSlug: slug, editionNumber: 1 })).data.boards.find((x) => x.name === 'Anna').posts.length;
    if (undoShown) await undo.first().click();
    await sleep(1500);
    const back = (await api(b.page, 'board.list', { groupSlug: slug, editionNumber: 1 })).data.boards.find((x) => x.name === 'Anna').posts.map((x) => x.text);
    check('Beitrag gelöscht und per „Rückgängig“ zurückgeholt', gone === 0 && undoShown && back.includes(P1b), `nach Löschen ${gone}, danach ${back.join(' | ')}`);
    // Anonymous over the API although the UI hides it.
    const anon = await api(b.page, 'board.create', { groupSlug: slug, editionNumber: 1, aboutMemberId: ids.Anna, text: 'Anonymer Test', anonymous: true }, true);
    run.boardAnonWithTwoWriters = anon.ok ? 'angenommen' : anon.code;
    if (anon.ok) await api(b.page, 'board.delete', { groupSlug: slug, editionNumber: 1, postId: anon.data.id }, true);
    const own = await api(b.page, 'board.create', { groupSlug: slug, editionNumber: 1, aboutMemberId: ids.Ben, text: 'Auf meine eigene', anonymous: false }, true);
    check('Ben kann nicht auf seine eigene Pinnwand schreiben', !own.ok, own.code);
    await b.close();

    const e = await open('Emil');
    await gotoGroup(e, slug);
    await e.page.getByRole('tab', { name: 'Pinnwände' }).click();
    await sleep(1000);
    check('Emil sieht Bens Beitrag auf Annas Pinnwand mit Namen', (await textOf(e.page)).includes(P1b) && /Von Ben/.test(await textOf(e.page)));
    await e.close();

    const a = await open('Anna', DESKTOP);
    for (const path of [`/g/${slug}`, `/g/${slug}#boards`, `/g/${slug}#wishlist`, `/g/${slug}#people`]) {
      await a.page.goto(path, { waitUntil: 'networkidle' });
      await sleep(900);
    }
    const aList = await api(a.page, 'board.list', { groupSlug: slug, editionNumber: 1 });
    check('Anna sieht ihre eigene Pinnwand nicht und keinen Beitrag darauf', !aList.data?.boards.some((x) => x.name === 'Anna') && !a.bodies.some((x) => x.text.includes('Gartenschere von Felco')), aList.data?.boards.map((x) => x.name).join(', '));
    await a.close();
  },

  /** Gift day organizer tools: start, back to shopping, presenter settings, shuffle, a turn, reveal, finish, reopen. */
  async giftday() {
    const slug = slugOf(A);
    // A rerun starts from the drawn edition as the earlier steps leave it.
    mongo(`return db.editions.updateOne({ _id: ${q(dbEdition(slug)._id)} }, { $set: { status: 'drawn', giftDay: { date: '2026-12-24', time: '18:00', callUrl: 'https://meet.example.test/familie-pruefstand' }, postBy: '2026-12-18', reveal: { enabled: false } }, $unset: { unwrapOrder: '', unwrapMode: '', unwrapPick: '', 'statusChangedAt.giftday': '', 'statusChangedAt.done': '', results: '', wishlists: '' } }).modifiedCount`);
    const input = { groupSlug: slug, editionNumber: 1 };
    const menu = async (page, item) => {
      await page.getByRole('button', { name: 'Mehr' }).first().click();
      await page.getByRole('menuitem', { name: item }).click();
    };
    // Members can't reach the organizer tools.
    const m = await open('Ben');
    await m.page.goto(`/g/${slug}/present`, { waitUntil: 'networkidle' });
    await sleep(1200);
    check('Präsentation: Nicht-Orga sieht „Nur die Orga kann die Präsentation öffnen.“', (await textOf(m.page)).includes('Nur die Orga kann die Präsentation öffnen'));
    const forbidden = await Promise.all([
      api(m.page, 'giftday.setMode', { ...input, mode: 'oneByOne' }, true), api(m.page, 'giftday.setPick', { ...input, pick: 'dice' }, true),
      api(m.page, 'giftday.shuffle', input, true), api(m.page, 'giftday.reveal', input, true), api(m.page, 'manage.startGiftDay', input, true),
    ]);
    check('Mitglieder dürfen setMode/setPick/shuffle/reveal/startGiftDay nicht', forbidden.every((r) => r.code === 'NOT_ORGANIZER'), forbidden.map((r) => r.code).join(', '));
    const earlyReveal = await (async () => { const t = await open('Anna', DESKTOP); await gotoGroup(t, slug); const r = await api(t.page, 'giftday.reveal', input, true); await t.close(); return r; })();
    check('Aufdecken vor der Bescherung wird abgelehnt', !earlyReveal.ok, earlyReveal.code);

    const today0 = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
    const t = await open('Anna', DESKTOP);
    await gotoGroup(t, slug);
    await menu(t.page, 'Bescherung jetzt starten');
    await t.page.locator('[data-slot="dialog-content"]').getByRole('button', { name: 'Bescherung starten' }).click();
    await t.page.getByText('Heute ist Bescherung!').first().waitFor({ timeout: 15_000 });
    let e = dbEdition(slug);
    check('Bescherung gestartet (Status giftday, Reihenfolge gemischt)', e.status === 'giftday' && e.unwrapOrder?.memberIds?.length === 5, e.status);

    // Back to shopping, with a new date; the time stays.
    await menu(t.page, 'Zurück zum Einkaufen');
    const dlg = t.page.locator('[data-slot="dialog-content"]');
    await dlg.waitFor();
    await dlg.locator('input[type="date"]').fill('2026-12-27');
    await dlg.getByRole('button', { name: 'Zurück zum Einkaufen' }).click();
    await sleep(2500);
    e = dbEdition(slug);
    check('„Zurück zum Einkaufen“: Status drawn, neues Datum 27.12.', e.status === 'drawn' && e.giftDay.date === '2026-12-27', `${e.status} ${e.giftDay.date}`);
    check('„Zurück zum Einkaufen“: Uhrzeit 18:00 und Videocall-Link bleiben', e.giftDay.time === '18:00' && e.giftDay.callUrl, `Uhrzeit ${e.giftDay.time ?? 'weg'}, Link ${e.giftDay.callUrl ?? 'weg'}`);
    check('„Zurück zum Einkaufen“: „Abschicken bis“ (vorher 18.12.) liegt nicht in der Vergangenheit', e.postBy > today0, `postBy ${e.postBy}`);

    await gotoGroup(t, slug);
    await menu(t.page, 'Bescherung jetzt starten');
    await t.page.locator('[data-slot="dialog-content"]').getByRole('button', { name: 'Bescherung starten' }).click();
    await t.page.getByText('Heute ist Bescherung!').first().waitFor({ timeout: 15_000 });
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
    const past = await api(t.page, 'manage.backToShopping', { ...input, giftDayDate: today }, true);
    check('„Zurück zum Einkaufen“ mit heutigem Datum wird abgelehnt (DATE_IN_PAST)', past.code === 'DATE_IN_PAST', past.code);

    // Presenter settings.
    const pres = await open('Anna', { ...DESKTOP, viewport: { width: 1920, height: 1080 } });
    await pres.page.goto(`/g/${slug}/present`, { waitUntil: 'networkidle' });
    await pres.page.getByRole('button', { name: 'Einstellungen der Präsentation' }).click();
    await pres.page.getByLabel('Wie packt ihr aus?').selectOption({ label: 'Eins nach dem anderen' });
    await sleep(800);
    const restart = pres.page.getByRole('button', { name: 'Ändern und neu anfangen' });
    if (await restart.count()) await restart.click();
    await sleep(1200);
    check('Präsentation: Auspackart „Eins nach dem anderen“ gespeichert', dbEdition(slug).unwrapMode === 'oneByOne', dbEdition(slug).unwrapMode);
    await pres.page.getByLabel('Wer ist als Nächstes dran?').selectOption({ label: 'Ihr würfelt' });
    await sleep(1200);
    check('Präsentation: „Ihr würfelt“ gespeichert', dbEdition(slug).unwrapPick === 'dice');
    await pres.page.getByLabel('Wer ist als Nächstes dran?').selectOption({ label: 'Das Glücksrad' });
    await sleep(1200);
    check('Präsentation: zurück auf „Das Glücksrad“', dbEdition(slug).unwrapPick === 'reel');
    const revealSwitch = pres.page.getByRole('switch', { name: 'Wichtel nach den Geschenken aufdecken' });
    const hasSwitch = await revealSwitch.count();
    if (hasSwitch) await revealSwitch.click();
    await sleep(1200);
    check('Präsentation: „Wichtel nach den Geschenken aufdecken“ eingeschaltet', dbEdition(slug).reveal.enabled === true, `Schalter ${hasSwitch ? 'da' : 'fehlt'}`);
    await shot(pres.page, 'd01-praesentation-einstellungen');
    await pres.page.keyboard.press('Escape');
    await sleep(600);

    const before = dbEdition(slug).unwrapOrder;
    const sh = await api(pres.page, 'giftday.shuffle', input, true);
    const after = dbEdition(slug).unwrapOrder;
    check('Neu mischen: neue Reihenfolge gespeichert, Auspacken beginnt von vorn', sh.ok && dateOf(after.shuffledAt) > dateOf(before.shuffledAt) && !after.progress, `${before.memberIds.join(',')} → ${after.memberIds.join(',')}`);

    // First turn in the presenter: reel, then the person unwraps.
    await pres.page.reload({ waitUntil: 'networkidle' });
    for (let i = 0; i < 6 && !(dbEdition(slug).unwrapOrder?.progress?.turns?.length > 0); i++) {
      const skip = pres.page.getByRole('button', { name: /Drehen überspringen|Überspringen/ });
      if (await skip.count()) await skip.first().click().catch(() => undefined);
      else await pres.page.keyboard.press('ArrowRight');
      await sleep(2500);
    }
    e = dbEdition(slug);
    run.giftdayProgress = e.unwrapOrder?.progress;
    check('Präsentation: erste Person ist am Auspacken (Zug gespeichert)', (e.unwrapOrder?.progress?.turns?.length ?? 0) > 0 || e.unwrapOrder?.progress?.currentShown, JSON.stringify(e.unwrapOrder?.progress ?? {}).slice(0, 160));
    await shot(pres.page, 'd02-praesentation-zug');

    // Now back to shopping is no longer allowed.
    const blocked = await api(t.page, 'manage.backToShopping', { ...input, giftDayDate: '2026-12-28' }, true);
    check('Nach dem ersten Auspacken: „Zurück zum Einkaufen“ abgelehnt', !blocked.ok && ['GIFT_DAY_UNDERWAY', 'EDITION_CHANGED'].includes(blocked.code), blocked.code);
    await gotoGroup(t, slug);
    await t.page.getByRole('button', { name: 'Mehr' }).first().click();
    const item = t.page.getByRole('menuitem', { name: /Zurück zum Einkaufen/ });
    const disabled = (await item.count()) === 0 || (await item.first().getAttribute('aria-disabled')) === 'true' || (await item.first().isDisabled().catch(() => false));
    check('Im Menü ist „Zurück zum Einkaufen“ dann gesperrt', disabled, (await t.page.getByRole('menu').innerText().catch(() => '')).replace(/\n+/g, ' | '));
    await t.page.keyboard.press('Escape');

    // The big reveal by hand.
    const rv = await api(t.page, 'giftday.reveal', input, true);
    const ben = await open('Ben');
    await gotoGroup(ben, slug);
    await sleep(1200);
    const benText = await textOf(ben.page);
    check('Aufdecken: alle sehen, wer wessen Wichtel war', rv.ok && dbEdition(slug).reveal.revealedAt && /wurde beschenkt von/.test(benText), rv.code ?? '');
    await shot(ben.page, 'd03-aufgedeckt-ben');
    await ben.close();
    await pres.close();

    // Finish, reopen, finish.
    await gotoGroup(t, slug);
    await menu(t.page, 'Bescherung beenden');
    await t.page.locator('[data-slot="dialog-content"]').getByRole('button', { name: 'Bescherung beenden' }).click();
    await sleep(2500);
    check('Bescherung beendet (done)', dbEdition(slug).status === 'done', dbEdition(slug).status);
    const closedTip = await api(t.page, 'tip.create', { ...input, aboutMemberId: run.ids[A].Ben, text: 'zu spät', anonymous: true }, true);
    check('Nach dem Ende: Tipps geschlossen', closedTip.code === 'EDITION_CLOSED', closedTip.code);
    await gotoGroup(t, slug);
    await menu(t.page, 'Bescherung wieder öffnen');
    await t.page.locator('[data-slot="dialog-content"]').getByRole('button', { name: 'Bescherung wieder öffnen' }).click();
    await sleep(2500);
    e = dbEdition(slug);
    check('Bescherung wieder geöffnet (giftday, Datum heute, Aufdeckung bleibt)', e.status === 'giftday' && e.giftDay.date === today && Boolean(e.reveal.revealedAt), `${e.status} ${e.giftDay.date}`);
    await gotoGroup(t, slug);
    await menu(t.page, 'Bescherung beenden');
    await t.page.locator('[data-slot="dialog-content"]').getByRole('button', { name: 'Bescherung beenden' }).click();
    await sleep(2500);
    check('Wieder beendet', dbEdition(slug).status === 'done');
    await t.close();
  },


  /** Nothing sticks out sideways on a phone on the pages of this area (a long shop link included). */
  async overflow() {
    const pages = [['Ben', '/wishlist'], ['Ben', `/g/${slugOf(A)}`], ['Ben', `/g/${slugOf(A)}#people`], ['Ben', `/g/${slugOf(C)}#boards`], ['Clara', `/g/${slugOf(B)}#wishlist`]];
    for (const [name, path] of pages) {
      const p = await open(name, { ...PHONE, viewport: { width: 360, height: 740 } });
      await p.page.goto(path, { waitUntil: 'networkidle' });
      await sleep(800);
      if (path.endsWith(slugOf(A))) await openLetter(p.page).catch(() => undefined);
      const width = await p.page.evaluate(() => document.documentElement.scrollWidth);
      check(`${path} bei 360 px (${name}): nichts ragt seitlich raus`, width <= 360, `${width} px`);
      await p.close();
    }
  },

};

try {
  const order = ['setup', 'wishes', 'import', 'addresses', 'draw', 'claims', 'psst', 'tips', 'posted', 'calendar', 'board', 'overflow', 'giftday'];
  for (const name of order) {
    const step = steps[name];
    if (only.length && !only.includes(name)) continue;
    console.log(`== ${name}`);
    await step();
  }
  check('Keine Seitenfehler, Konsolenfehler, CSP-Verstöße oder 5xx-Antworten', run.problems.length === 0, run.problems.slice(0, 8).join(' | '));
} catch (e) {
  check('Skript lief durch', false, e.message.split('\n')[0]);
  console.error(e);
  process.exitCode = 1;
} finally {
  save();
  await Promise.all(Object.values(browsers).map((b) => b.close()));
  const failed = run.checks.filter((c) => !c.ok);
  console.log(`\n${run.checks.length - failed.length}/${run.checks.length} Prüfungen ok`);
  if (failed.length) process.exitCode = 1;
}
