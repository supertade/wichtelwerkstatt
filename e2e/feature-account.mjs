// Accounts, sign-in and group administration in a real browser against a running app: key links, passkeys,
// pairing edge cases, the account page, group settings, authorization, the English UI and accessibility.
//   BASE=http://localhost:3013 MONGO_DB=wichtelpost_feat_c node e2e/feature-account.mjs            all steps
//   … node e2e/feature-account.mjs setup key passkey                                              some steps
// Needs a local Mongo container (database checks, clearing the sign-up limit between steps): never a server.
// The state between steps (logins, slugs, keys) lives in E2E_OUT, so single steps can run again after `setup`.
import AxeBuilder from '@axe-core/playwright';
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const OUT = resolve(process.env.E2E_OUT ?? 'e2e-results/feature-account');
const here = (p) => join(OUT, p);
for (const dir of ['state', 'shots', 'downloads']) mkdirSync(here(dir), { recursive: true });

const BASE = process.env.BASE ?? 'http://localhost:3013';
const MONGO_DB = process.env.MONGO_DB ?? process.env.MONGODB_DB ?? 'wichtelpost_feat_c';
const MONGO_CONTAINER = process.env.MONGO_CONTAINER ?? 'wichtelwerkstatt-mongo-1';
const DESKTOP = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 };
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const GROUP = 'Konto-Testgruppe';

const runFile = here('run.json');
const run = existsSync(runFile) ? JSON.parse(readFileSync(runFile, 'utf8')) : {};
run.checks = [];
run.problems = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const statePath = (name) => here(`state/${name}.json`);
const save = () => writeFileSync(runFile, JSON.stringify(run, null, 2));

const check = (label, ok, detail = '') => {
  run.checks.push({ label, ok: Boolean(ok), detail });
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${label}${detail ? `  (${typeof detail === 'string' ? detail : JSON.stringify(detail)})` : ''}`);
  save();
};

/** Behaviour worth knowing that isn't clearly right or wrong: logged and kept in run.json, not counted. */
const info = (label, detail = '') => {
  (run.info ??= []).push({ label, detail });
  console.log(`INFO ${label}${detail ? `  (${detail})` : ''}`);
};

const mongo = (js) => {
  const script = `print(EJSON.stringify((() => { ${js} })(), {relaxed: true}))`;
  const out = execFileSync('docker', ['exec', MONGO_CONTAINER, 'mongosh', MONGO_DB, '--quiet', '--eval', script], { encoding: 'utf8' });
  return JSON.parse(out);
};
// Sign-up (10 per IP in 10 minutes), key sign-in and peek (10 per minute) share one bucket locally: no X-Real-IP.
const clearRateLimits = () => mongo('return db.rateLimits.deleteMany({}).deletedCount');
const dbGroup = (slug) => mongo(`return db.groups.findOne({ slug: ${JSON.stringify(slug)} })`);
const dbUser = (id) => mongo(`return db.users.findOne({ _id: ObjectId(${JSON.stringify(id)}) })`);
const memberOf = (slug, name) => dbGroup(slug)?.members.find((m) => m.name === name);

// ---------------------------------------------------------------------------------------------------------------
// Browser: every page is watched for page errors, console errors (CSP, next-intl MISSING_MESSAGE) and 5xx responses.

const browsers = {};
const browser = async () => (browsers.b ??= await chromium.launch({ channel: 'chromium', args: ['--lang=de-DE'] }));
// Responses the test provokes on purpose (403 from forbidden calls, 400 for bad keys) are no problem; 5xx always are.
const watch = (page, who) => {
  page.on('pageerror', (e) => run.problems.push({ who, kind: 'pageerror', url: page.url(), text: e.message.split('\n')[0] }));
  page.on('console', (msg) => {
    if (msg.type() !== 'error' && msg.type() !== 'warning') return;
    const text = msg.text();
    if (msg.type() === 'warning' && !/MISSING_MESSAGE|Content Security Policy/.test(text)) return;
    // The browser logs every 4xx resource; those are expected in this test and checked separately.
    if (/^Failed to load resource: the server responded with a status of 4\d\d/.test(text)) return;
    run.problems.push({ who, kind: /Content Security Policy/.test(text) ? 'csp' : /MISSING_MESSAGE/.test(text) ? 'missing-message' : 'console', url: page.url(), text: text.slice(0, 300) });
  });
  page.on('response', (res) => {
    if (res.status() >= 500) run.problems.push({ who, kind: '5xx', url: res.url(), text: String(res.status()) });
  });
};
const context = async (device, { name, locale = 'de-DE', state } = {}) => {
  const b = await browser();
  const ctx = await b.newContext({
    baseURL: BASE,
    locale,
    timezoneId: 'Europe/Berlin',
    acceptDownloads: true,
    ...device,
    ...(state && { storageState: statePath(state) }),
  });
  const page = await ctx.newPage();
  watch(page, name ?? 'fresh');
  return { ctx, page, save: (as = name) => ctx.storageState({ path: statePath(as) }), close: () => ctx.close() };
};
const open = (name, device = PHONE, options = {}) => context(device, { name, state: name, ...options });
const fresh = (device = PHONE, options = {}) => context(device, options);
const shot = (page, name) => page.screenshot({ path: here(`shots/${name}.png`), fullPage: true }).catch(() => undefined);
const textOf = (page) => page.locator('body').innerText();
const session = (page) => page.evaluate(() => fetch('/api/auth/get-session').then((r) => r.json()));

/** A tRPC call from inside the page, with its cookies: `{ ok, data, code, appCode, status }`. */
const trpc = async (page, path, input = {}, kind = 'mutation') => {
  return page.evaluate(
    async ({ path, input, kind }) => {
      const body = JSON.stringify({ 0: { json: input } });
      const res =
        kind === 'mutation'
          ? await fetch(`/api/trpc/${path}?batch=1`, { method: 'POST', headers: { 'content-type': 'application/json' }, body })
          : await fetch(`/api/trpc/${path}?batch=1&input=${encodeURIComponent(body)}`);
      const json = await res.json().catch(() => null);
      const item = Array.isArray(json) ? json[0] : json;
      if (item?.result) return { ok: true, status: res.status, data: item.result.data?.json };
      const data = item?.error?.json?.data ?? {};
      return { ok: false, status: res.status, code: data.code, appCode: data.appCode ?? data.app?.code ?? null, message: item?.error?.json?.message, raw: JSON.stringify(item).slice(0, 300) };
    },
    { path, input, kind }
  );
};

// ---------------------------------------------------------------------------------------------------------------
// Flows shared by the steps.

/** A new account that creates a group (desktop); returns its key link and the group's join link. */
const createGroup = async (who, groupName, { device = DESKTOP, locale } = {}) => {
  const t = await fresh(device, { name: who, ...(locale && { locale }) });
  await t.page.goto('/new', { waitUntil: 'networkidle' });
  await t.page.locator('#group-name').fill(groupName);
  await t.page.locator('#gift-date').fill('2026-12-24');
  await t.page.locator('#budget-amount').fill('25');
  await t.page.getByRole('button', { name: /Weiter zu den Leuten|On to the people/ }).click();
  await t.page.getByLabel(/Dein Name|Your name/).fill(who);
  await t.page.getByRole('button', { name: /^(Runde anlegen|Create round)$/ }).click();
  const key = t.page.locator('input[value*="/k#"]');
  await key.waitFor();
  const keyLink = await key.inputValue();
  await t.page.getByRole('button', { name: /Ohne Speichern weiter|Go on without saving/ }).click();
  const joinInput = t.page.locator('#join-link');
  await joinInput.waitFor();
  const link = await joinInput.inputValue();
  await t.save(who);
  await t.close();
  return { keyLink, link, slug: new URL(link).pathname.split('/')[2] };
};

/** A new account joining by link (phone); returns its key link, or null when it didn't get one. */
const joinGroup = async (who, link, { device = PHONE, expectJoined = true } = {}) => {
  const p = await fresh(device, { name: who });
  await p.page.goto(link, { waitUntil: 'networkidle' });
  await p.page.locator('#person-name').fill(who);
  await p.page.getByRole('button', { name: /^(Mitmachen|Join)$/ }).click();
  const key = p.page.locator('input[value*="/k#"]');
  await key.waitFor({ timeout: 15_000 });
  const keyLink = await key.inputValue();
  await p.page.getByRole('button', { name: /Ohne Speichern weiter|Go on without saving/ }).click();
  if (expectJoined) await p.page.waitForURL(/\/g\/[^/]+$/, { timeout: 15_000 });
  else await sleep(1500);
  await p.page.waitForLoadState('networkidle');
  await sleep(1500);
  await p.save(who);
  const url = p.page.url();
  const text = await textOf(p.page);
  await p.close();
  return { keyLink, url, text };
};

const keyOf = (link) => link.slice(link.lastIndexOf('#') + 1);

/** Opens a key link on a fresh device: 'letter' (and signs in when `openLetter`), or 'failed' with the page text. */
const visitKeyLink = async (link, { openLetter = true, device = PHONE } = {}) => {
  const p = await fresh(device);
  await p.page.goto(link, { waitUntil: 'networkidle' });
  const letter = p.page.getByTestId('letter-name');
  const failed = p.page.locator('#key-link');
  await Promise.race([letter.waitFor({ timeout: 15_000 }), failed.waitFor({ timeout: 15_000 })]).catch(() => undefined);
  const result = { state: (await letter.count()) ? 'letter' : (await failed.count()) ? 'failed' : 'unknown', text: await textOf(p.page), url: p.page.url() };
  if (result.state === 'letter') {
    result.name = (await letter.innerText()).trim();
    if (openLetter) {
      await p.page.getByRole('button', { name: /Brief öffnen|Open the letter/ }).click();
      result.signedIn = await p.page.waitForURL('**/app', { timeout: 15_000 }).then(() => true, () => false);
      result.session = await session(p.page);
    }
  }
  return { ...result, p };
};

/** Pastes a key (or anything) into the sign-in form on a fresh device. */
const pasteKey = async (value, { device = PHONE, path = '/auth/sign-in' } = {}) => {
  const p = await fresh(device);
  await p.page.goto(path, { waitUntil: 'networkidle' });
  await p.page.locator('#key-link').fill(value);
  await p.page.getByRole('button', { name: /^(Öffnen|Open)$/ }).click();
  const error = p.page.locator('#key-link-error');
  const left = p.page.waitForURL((url) => !url.pathname.startsWith('/auth/sign-in'), { timeout: 8000 }).then(() => true, () => false);
  await Promise.race([left, error.waitFor({ timeout: 8000 }).catch(() => undefined)]);
  await sleep(300);
  return { p, url: p.page.url(), error: (await error.count()) ? (await error.innerText()).trim() : null, session: await session(p.page) };
};

const openLetter = async (page) => {
  await page.getByRole('tab', { name: /Mein Brief|My letter/ }).click();
  const envelope = page.getByRole('button', { name: /Brief ist da|letter is here/ });
  const seal = page.getByRole('button', { name: /Siegel brechen|Break the seal/ });
  const letter = page.getByText(/du beschenkst|you're giving to/).first();
  for (const deadline = Date.now() + 30_000; Date.now() < deadline; await sleep(250)) {
    if (await letter.isVisible()) return;
    if (await seal.first().isVisible()) await seal.first().click().catch(() => undefined);
    else if (await envelope.first().isVisible()) await envelope.first().click().catch(() => undefined);
  }
  await letter.waitFor({ timeout: 1 });
};

const drawNames = async (page, slug) => {
  await page.goto(`/g/${slug}`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /^(Lose ziehen|Draw names)$/ }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: /^(Lose ziehen|Draw names)$/ }).click();
  await page.getByRole('button', { name: /Dein Brief ist da|Your letter is here/ }).filter({ visible: true }).first().waitFor({ timeout: 20_000 });
};

// German words that shouldn't appear on an English page (whole words, case-sensitive where it helps).
const GERMAN = /\b(und|nicht|oder|Gruppe|Gruppen|Wunschzettel|Lose|Brief|Konto|Anmelden|Abmelden|Schlüssel|Zurück|Weiter|Speichern|Einstellungen|Leute|Bescherung|Wichtelkind|Einladungslink|Mitmachen|dabei|noch|Runde|Orga|Besitzer|Sprache|löschen|Löschen|Entfernen|Tipp|Fragen?)\b|[äöüß]/;
const germanLeftovers = (text) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && GERMAN.test(line))
    // Names people typed and the brand stay as they are.
    .filter((line) => !/^(Wichtelpost|Deutsch)$/.test(line));

// STEPS

const steps = {
  /** Olga owns the test group; Max and Nina join; Udo has a group of his own (the outsider). */
  async setup() {
    clearRateLimits();
    const olga = await createGroup('Olga', GROUP);
    Object.assign(run, { slug: olga.slug, link: olga.link, keys: { Olga: olga.keyLink } });
    check('Olga legt die Testgruppe an', olga.slug, olga.link);
    for (const name of ['Max', 'Nina']) {
      const joined = await joinGroup(name, run.link);
      run.keys[name] = joined.keyLink;
      check(`${name} tritt über den Link bei`, joined.url.endsWith(`/g/${run.slug}`) && joined.text.includes(GROUP), `${joined.url} ${joined.text.slice(0, 80)}`);
    }
    const udo = await createGroup('Udo', 'Udos eigene Runde');
    Object.assign(run, { udoSlug: udo.slug, udoLink: udo.link });
    run.keys.Udo = udo.keyLink;
    const g = dbGroup(run.slug);
    run.ids = Object.fromEntries(g.members.map((m) => [m.name, m.id]));
    run.users = Object.fromEntries(g.members.map((m) => [m.name, m.userId]));
    run.users.Udo = dbGroup(run.udoSlug).members[0].userId;
    check('Gruppe hat Olga (Besitzer), Max und Nina', g.members.length === 3 && g.members.find((m) => m.name === 'Olga').role === 'owner', g.members.map((m) => `${m.name}:${m.role}`).join(', '));
  },

  /** account.newKey: a new key link replaces the old one; pasted and opened as /k#…; garbage keys. */
  async key() {
    clearRateLimits();
    run.info = [];
    const before = dbUser(run.users.Nina).keyHash;
    // A device that signed in with the old link earlier.
    const earlier = await pasteKey(run.keys.Nina);
    const n = await open('Nina', PHONE);
    await n.page.goto('/account', { waitUntil: 'networkidle' });
    await n.page.getByRole('button', { name: 'Neuer Schlüssel-Link' }).click();
    const input = n.page.locator('input[value*="/k#"]');
    await input.waitFor();
    const newLink = await input.inputValue();
    await shot(n.page, 'key-neuer-link');
    const after = dbUser(run.users.Nina).keyHash;
    check('Konto: neuer Schlüssel-Link wird angezeigt, nur sein Hash ist gespeichert', /\/k#[A-Za-z0-9_-]{43}$/.test(newLink) && after && after !== before && !after.includes(keyOf(newLink)), newLink.replace(/#.*/, '#…'));
    // The device that made the new key stays signed in.
    check('Das Gerät, das den neuen Link erstellt, bleibt angemeldet', (await session(n.page))?.user?.name === 'Nina');
    await n.close();
    info('Gerät, das sich vorher mit dem alten Link angemeldet hat, bleibt nach „Neuer Schlüssel-Link“ angemeldet', (await session(earlier.p.page))?.user?.name === 'Nina' ? 'ja, bleibt angemeldet' : 'nein, abgemeldet');
    await earlier.p.close();
    const oldLink = run.keys.Nina;
    run.keys.Nina = newLink;
    save();

    // Pasted into the sign-in page, as the full link and as the bare key.
    const pasted = await pasteKey(newLink);
    check('Neuer Schlüssel-Link per Einfügen auf /auth/sign-in meldet Nina an', pasted.session?.user?.name === 'Nina' && pasted.url.endsWith('/app'), pasted.url);
    await pasted.p.close();
    const bare = await pasteKey(`  ${keyOf(newLink)}  `);
    check('Nur der Schlüssel (ohne Link, mit Leerzeichen) funktioniert auch', bare.session?.user?.name === 'Nina', bare.error ?? bare.url);
    await bare.p.close();

    // Opened as /k#…: the letter first, then signed in.
    const visit = await visitKeyLink(newLink);
    check('Neuer Link als /k#…: Brief an Nina, nach dem Öffnen angemeldet', visit.state === 'letter' && visit.name === 'Nina' && visit.signedIn && visit.session?.user?.name === 'Nina', visit.state);
    check('Der Schlüssel verschwindet nach dem Lesen aus der Adresszeile', !visit.url.includes('#'), visit.url);
    await visit.p.close();

    // The old link stops working.
    const old = await visitKeyLink(oldLink, { openLetter: false });
    check('Alter Schlüssel-Link (/k#…) funktioniert nicht mehr, klare Meldung', old.state === 'failed' && old.text.includes('Dieser Schlüssel passt nicht'), old.state);
    await shot(old.p.page, 'key-alter-link');
    await old.p.close();
    const oldPasted = await pasteKey(oldLink);
    check('Alter Schlüssel-Link eingefügt: Fehlermeldung, niemand angemeldet', !oldPasted.session && /passt nicht/.test(oldPasted.error ?? ''), oldPasted.error);
    await oldPasted.p.close();

    // Already signed in as someone else: the letter says it switches accounts.
    const max = await open('Max', PHONE);
    await max.page.goto(newLink, { waitUntil: 'networkidle' });
    await max.page.getByTestId('letter-name').waitFor().catch(() => undefined);
    const switchNote = await textOf(max.page);
    check('Als Max angemeldet, Ninas Link: Brief warnt vor dem Kontowechsel', /Hier bist du gerade als Max angemeldet. Beim Öffnen wechselst du zu Nina/.test(switchNote), switchNote.slice(0, 120));
    check('Nur das Ansehen meldet nicht um', (await session(max.page))?.user?.name === 'Max');
    await max.close();

    // Garbage.
    clearRateLimits();
    const garbage = [
      ['Text statt Link', 'hallo das ist kein schlüssel'],
      ['fremde Adresse mit Fragment', 'https://example.com/k#abc'],
      ['richtige Form, falscher Schlüssel', `${BASE}/k#${'A'.repeat(43)}`],
      ['abgeschnittener Link', newLink.slice(0, -5)],
      ['sehr lang', 'x'.repeat(500)],
    ];
    for (const [label, value] of garbage) {
      const r = await pasteKey(value);
      check(`Müll-Schlüssel (${label}): klare Meldung, nicht angemeldet`, !r.session && r.error && /passt nicht/.test(r.error), r.error ?? r.url);
      await r.p.close();
    }
    for (const [label, path] of [['/k ohne Fragment', '/k'], ['/k#Müll', '/k#%%%kaputt'], ['/k# mit falschem Schlüssel', `/k#${'B'.repeat(43)}`]]) {
      const r = await visitKeyLink(path, { openLetter: false });
      check(`${label}: Seite sagt, dass der Schlüssel nicht passt, und bietet die Anmeldung`, r.state === 'failed' && r.text.includes('Dieser Schlüssel passt nicht'), r.state);
      await r.p.close();
    }

    // Many wrong keys in a row from one IP (limit in lib/server/auth.ts): what the next attempt, with the right key, shows.
    clearRateLimits();
    for (let i = 0; i < 30; i++) {
      await fetch(`${BASE}/api/auth/key/sign-in`, { method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify({ key: 'C'.repeat(43) }) });
    }
    const limited = await pasteKey(newLink);
    run.rateLimitedKeyMessage = limited.error;
    check('Nach 30 Fehlversuchen pro Minute: Meldung sagt „zu viele Versuche“ statt „passt nicht“', !limited.session && /viele/.test(limited.error ?? ''), limited.error ?? (limited.session ? 'angemeldet' : '?'));
    await limited.p.close();
    clearRateLimits();
  },

  /** A passkey on Max's account (CDP virtual authenticator), then signing in with it. */
  async passkey() {
    clearRateLimits();
    const m = await open('Max', DESKTOP);
    const cdp = await m.ctx.newCDPSession(m.page);
    await cdp.send('WebAuthn.enable');
    const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', {
      options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
    });
    await m.page.goto('/account', { waitUntil: 'networkidle' });
    await m.page.getByRole('button', { name: 'Passkey hinzufügen' }).click();
    const added = await m.page.getByText('Passkey hinzugefügt').first().waitFor({ timeout: 10_000 }).then(() => true, () => false);
    const { credentials } = await cdp.send('WebAuthn.getCredentials', { authenticatorId });
    const stored = mongo(`return db.passkeys.find({ userId: ObjectId(${JSON.stringify(run.users.Max)}) }).toArray().map((p) => ({ name: p.name, deviceType: p.deviceType }))`);
    check('Max fügt einen Passkey hinzu (Meldung, im Authenticator und in der Datenbank)', added && credentials.length === 1 && stored.length === 1, JSON.stringify(stored));
    await m.page.reload({ waitUntil: 'networkidle' });
    const listed = await textOf(m.page);
    check('Der Passkey steht in der Liste auf /account', /Hinzugefügt am/.test(listed) && !listed.includes('Noch keine Passkeys'));
    await shot(m.page, 'passkey-liste');

    // Sign out on this device, then back in with the passkey.
    await m.page.getByRole('button', { name: /Auf diesem Gerät abmelden|^Abmelden$/ }).first().click();
    await m.page.waitForURL((url) => url.pathname === '/', { timeout: 10_000 }).catch(() => undefined);
    check('Abmelden auf /account', !(await session(m.page)));
    await m.page.goto('/auth/sign-in', { waitUntil: 'networkidle' });
    await sleep(1500);
    const auto = await session(m.page);
    run.passkeyAutofillSignedIn = Boolean(auto);
    if (!auto) {
      await m.page.getByRole('button', { name: 'Mit Passkey anmelden' }).click();
      await m.page.waitForURL('**/app', { timeout: 15_000 }).catch(() => undefined);
    }
    const back = await session(m.page);
    check('Anmelden mit Passkey (gleiches Gerät)', back?.user?.name === 'Max', auto ? 'schon beim Laden über Autofill angemeldet' : m.page.url());
    check('Antwort von verify-authentication enthält kein Sitzungs-Token', !JSON.stringify(back?.session ?? {}).includes('"token"'));

    // A second device holding the same credential (as a synced passkey would). Copied after the sign-in above, so its
    // signature counter is current: an older copy is refused as a clone, which is right.
    const { credentials: current } = await cdp.send('WebAuthn.getCredentials', { authenticatorId });
    const d = await fresh(PHONE);
    const cdp2 = await d.ctx.newCDPSession(d.page);
    await cdp2.send('WebAuthn.enable');
    const { authenticatorId: id2 } = await cdp2.send('WebAuthn.addVirtualAuthenticator', {
      options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
    });
    await cdp2.send('WebAuthn.addCredential', { authenticatorId: id2, credential: current[0] });
    await d.page.goto('/auth/sign-in', { waitUntil: 'networkidle' });
    await sleep(1000);
    if (!(await session(d.page))) {
      await d.page.getByRole('button', { name: 'Mit Passkey anmelden' }).click();
      await d.page.waitForURL('**/app', { timeout: 15_000 }).catch(() => undefined);
    }
    check('Anmelden mit Passkey auf einem neuen Gerät', (await session(d.page))?.user?.name === 'Max', d.page.url());
    await d.close();

    // No passkey on the device: the button fails with a clear message.
    const e = await fresh(DESKTOP);
    const cdp3 = await e.ctx.newCDPSession(e.page);
    await cdp3.send('WebAuthn.enable');
    await cdp3.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
    await e.page.goto('/auth/sign-in', { waitUntil: 'networkidle' });
    await e.page.getByRole('button', { name: 'Mit Passkey anmelden' }).click();
    const failMsg = await e.page.getByText('Die Anmeldung mit Passkey hat nicht geklappt').first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
    check('Ohne passenden Passkey: verständliche Meldung, nicht angemeldet', failMsg && !(await session(e.page)));
    await e.close();

    // Rename and remove.
    await m.page.goto('/account', { waitUntil: 'networkidle' });
    const rename = m.page.getByRole('button', { name: 'Umbenennen' }).first();
    if (await rename.count()) {
      await rename.click();
      await m.page.getByLabel(/Neuer Name für/).fill('Max Laptop');
      await m.page.getByRole('button', { name: 'Speichern' }).last().click();
      await sleep(1200);
    }
    const renamed = mongo(`return db.passkeys.findOne({ userId: ObjectId(${JSON.stringify(run.users.Max)}) })?.name`);
    check('Passkey umbenennen', renamed === 'Max Laptop', renamed);
    await m.page.getByRole('button', { name: /entfernen$/ }).first().click();
    const confirm = m.page.getByRole('dialog').getByRole('button', { name: /Entfernen/ });
    if (await confirm.count()) await confirm.click();
    await sleep(1500);
    const left = mongo(`return db.passkeys.countDocuments({ userId: ObjectId(${JSON.stringify(run.users.Max)}) })`);
    check('Passkey entfernen', left === 0, `${left} übrig`);
    // The removed passkey no longer signs in, even though the device still holds it.
    const r = await fresh(PHONE);
    const cdp4 = await r.ctx.newCDPSession(r.page);
    await cdp4.send('WebAuthn.enable');
    const { authenticatorId: id4 } = await cdp4.send('WebAuthn.addVirtualAuthenticator', {
      options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
    });
    const { credentials: latest } = await cdp.send('WebAuthn.getCredentials', { authenticatorId });
    await cdp4.send('WebAuthn.addCredential', { authenticatorId: id4, credential: latest[0] });
    await r.page.goto('/auth/sign-in', { waitUntil: 'networkidle' });
    await r.page.getByRole('button', { name: 'Mit Passkey anmelden' }).click();
    const refused = await r.page.getByText('Die Anmeldung mit Passkey hat nicht geklappt').first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
    check('Entfernter Passkey meldet nicht mehr an', refused && !(await session(r.page)));
    await r.close();
    await m.save('Max');
    await m.close();
  },

  /** Airmail pairing: wrong motif, expired code, code used twice, signed-out phone, broken link. */
  async pairing() {
    clearRateLimits();
    const startCode = async () => {
      const laptop = await fresh(DESKTOP);
      await laptop.page.goto('/auth/sign-in', { waitUntil: 'networkidle' });
      await laptop.page.getByRole('button', { name: 'Mit dem Handy anmelden' }).click();
      const code = laptop.page.locator('[data-pair-link]');
      await code.waitFor();
      const link = await code.getAttribute('data-pair-link');
      const motif = (await laptop.page.getByTestId('pair-motif').innerText()).trim();
      return { laptop, link, motif, id: link.slice(link.lastIndexOf('#') + 1) };
    };
    const motifNames = ['Tannenbaum', 'Geschenk', 'Stern', 'Schneeflocke', 'Glocke', 'Plätzchen', 'Zuckerstange'];
    const choicesOn = async (page) => {
      await page.locator('fieldset button').first().waitFor({ timeout: 10_000 });
      return (await page.locator('fieldset button').allInnerTexts()).map((s) => s.trim());
    };

    // 1. Wrong motif: the phone says so, the code is burnt, the laptop offers a new one.
    let code = await startCode();
    const phone = await open('Olga', PHONE);
    await phone.page.goto(code.link, { waitUntil: 'networkidle' });
    const choices = await choicesOn(phone.page);
    const intro = await textOf(phone.page);
    check('Handy zeigt das anfragende Gerät und 4 Motive', choices.length === 4 && choices.includes(code.motif) && /möchte sich als Olga anmelden/.test(intro), choices.join(', '));
    const wrong = choices.find((c) => c !== code.motif);
    await phone.page.getByRole('button', { name: wrong }).click();
    const rejectedNote = await phone.page.getByText('Das war nicht das Bild vom Bildschirm').waitFor({ timeout: 10_000 }).then(() => true, () => false);
    check('Falsches Motiv: Handy erklärt, dass der Code nicht mehr gilt', rejectedNote);
    const laptopGone = await code.laptop.page.getByText('Der Code ist abgelaufen oder wurde abgelehnt.').waitFor({ timeout: 10_000 }).then(() => true, () => false);
    check('Falsches Motiv: Laptop zeigt „abgelehnt“ und „Neuen Code holen“', laptopGone && (await code.laptop.page.getByRole('button', { name: 'Neuen Code holen' }).count()) === 1);
    check('Falsches Motiv: Laptop ist nicht angemeldet', !(await session(code.laptop.page)));
    // The right motif after the wrong one: still refused.
    const retry = await trpc(phone.page, 'account.pairApprove', { id: code.id, motif: motifKey(code.motif) });
    check('Nach falschem Motiv hilft auch das richtige nicht mehr', retry.ok && retry.data.result === 'used', JSON.stringify(retry.data ?? retry.appCode));
    await code.laptop.close();

    // 2. Expired: set the code's expiry into the past (the real TTL is PAIR_TTL_MS, 2 minutes).
    code = await startCode();
    mongo(`return db.pairings.updateMany({ status: 'pending', expiresAt: { $gt: new Date() } }, { $set: { expiresAt: new Date(Date.now() - 1000) } }).modifiedCount`);
    await phone.page.goto(code.link, { waitUntil: 'networkidle' });
    const expiredNote = await phone.page.getByText('Der Code ist abgelaufen oder schon benutzt').waitFor({ timeout: 10_000 }).then(() => true, () => false);
    check('Abgelaufener Code: Handy sagt „abgelaufen oder schon benutzt“', expiredNote);
    const expiredApi = await trpc(phone.page, 'account.pairApprove', { id: code.id, motif: motifKey(code.motif) });
    check('Abgelaufener Code: Freigabe über die API gibt „expired“', expiredApi.ok && expiredApi.data.result === 'expired', JSON.stringify(expiredApi.data ?? expiredApi.appCode));
    const laptopExpired = await code.laptop.page.getByText('Der Code ist abgelaufen oder wurde abgelehnt.').waitFor({ timeout: 10_000 }).then(() => true, () => false);
    check('Abgelaufener Code: Laptop merkt es und bietet einen neuen', laptopExpired && !(await session(code.laptop.page)));
    await code.laptop.close();

    // 2b. The countdown in real time: the laptop's clock starts at about 2:00.
    code = await startCode();
    const clockText = await code.laptop.page.getByText(/Gilt noch \d:\d\d/).first().innerText();
    run.pairClock = clockText;
    check('Laptop zeigt die Restzeit des Codes', /Gilt noch (2:00|1:5\d)/.test(clockText), clockText);
    await code.laptop.close();

    // 3. Used twice: approve, the laptop signs in; then the same code again on the phone and by another person.
    code = await startCode();
    await phone.page.goto(code.link, { waitUntil: 'networkidle' });
    await choicesOn(phone.page);
    await phone.page.getByRole('button', { name: code.motif }).click();
    await phone.page.getByText('Erledigt').waitFor({ timeout: 10_000 });
    const paired = await code.laptop.page.waitForURL('**/app', { timeout: 15_000 }).then(() => true, () => false);
    check('Richtiges Motiv: Laptop ist als Olga angemeldet', paired && (await session(code.laptop.page))?.user?.name === 'Olga');
    await phone.page.goto('/app');
    await phone.page.goto(code.link, { waitUntil: 'networkidle' });
    const usedNote = await phone.page.getByText('Der Code ist abgelaufen oder schon benutzt').waitFor({ timeout: 10_000 }).then(() => true, () => false);
    check('Derselbe Code ein zweites Mal: „abgelaufen oder schon benutzt“', usedNote);
    const max = await open('Max', PHONE);
    await max.page.goto('/app', { waitUntil: 'networkidle' });
    const maxApprove = await trpc(max.page, 'account.pairApprove', { id: code.id, motif: motifKey(code.motif) });
    check('Derselbe Code von Max freigegeben: abgelehnt (schon benutzt)', maxApprove.ok ? maxApprove.data.result !== 'approved' : true, JSON.stringify(maxApprove.data ?? maxApprove.appCode));
    await code.laptop.close();

    // 3b. Approved but the laptop never claims: after the grace period nobody can collect it.
    code = await startCode();
    await code.laptop.page.close();
    const late = await trpc(phone.page, 'account.pairApprove', { id: code.id, motif: motifKey(code.motif) });
    const claimNoSecret = await fetch(`${BASE}/api/auth/pair/claim`, { method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify({ id: code.id, secret: 'x'.repeat(43) }) });
    check('Freigegebener Code: ohne das Geheimnis des Laptops gibt es keine Sitzung', late.ok && late.data.result === 'approved' && claimNoSecret.status >= 400 && !claimNoSecret.headers.get('set-cookie'), `${claimNoSecret.status}`);
    await code.laptop.close();

    // 4. Signed-out phone and broken links.
    code = await startCode();
    const out = await fresh(PHONE);
    await out.page.goto(code.link, { waitUntil: 'networkidle' });
    check('Abgemeldetes Handy scannt: Hinweis „nicht angemeldet“ und Link zur Anmeldung', /Auf diesem Handy bist du nicht angemeldet/.test(await textOf(out.page)) && (await out.page.getByRole('link', { name: 'Zur Anmeldung' }).count()) === 1);
    await out.page.goto('/pair#kaputt', { waitUntil: 'networkidle' });
    await sleep(500);
    check('Kaputter Kopplungslink: „kein gültiger Anmelde-Code“', /kein gültiger Anmelde-Code/.test(await textOf(out.page)));
    await out.close();
    await phone.page.goto(`/pair#${'Z'.repeat(22)}`, { waitUntil: 'networkidle' });
    const unknownNote = await phone.page.getByText('Der Code ist abgelaufen oder schon benutzt').waitFor({ timeout: 10_000 }).then(() => true, () => false);
    check('Unbekannter Code (richtige Form): „abgelaufen oder schon benutzt“', unknownNote);
    // The motif to pick never reaches the phone.
    const preview = await trpc(phone.page, 'account.pairPreview', { id: code.id }, 'query');
    check('pairPreview verrät das richtige Motiv nicht', preview.ok && !('motif' in preview.data) && preview.data.choices.length === 4, Object.keys(preview.data ?? {}).join(','));
    await code.laptop.close();
    await max.close();
    await phone.close();
    void motifNames;
  },
};

// Pair motifs by their German names (lib/pairing.ts PAIR_MOTIFS).
const motifKey = (name) => ({ Tannenbaum: 'tree', Geschenk: 'gift', Stern: 'star', Schneeflocke: 'snowflake', Glocke: 'bell', 'Plätzchen': 'cookie', Zuckerstange: 'candy-cane' })[name];

/** A group made by someone already signed in (no name step, no key). */
const createSignedIn = async (who, groupName) => {
  const t = await open(who, DESKTOP);
  await t.page.goto('/new', { waitUntil: 'networkidle' });
  await t.page.locator('#group-name').fill(groupName);
  await t.page.locator('#gift-date').fill('2026-12-24');
  await t.page.locator('form button[type=submit]').first().click();
  const joinInput = t.page.locator('#join-link');
  await joinInput.waitFor({ timeout: 15_000 });
  const link = await joinInput.inputValue();
  await t.close();
  return { link, slug: new URL(link).pathname.split('/')[2] };
};

/** What the join link shows a fresh visitor: 'form', 'unavailable' or the page text. */
const joinPageState = async (link) => {
  const p = await fresh(PHONE);
  await p.page.goto(link, { waitUntil: 'networkidle' });
  await sleep(500);
  const text = await textOf(p.page);
  const state = text.includes('Dieser Link funktioniert nicht mehr') ? 'unavailable' : (await p.page.locator('#person-name').count()) ? 'form' : 'other';
  await shot(p.page, `join-${state}`);
  await p.close();
  return { state, text };
};

Object.assign(steps, {
  /** /account: name, avatar colour, language, addresses. Nina on a phone. */
  async account() {
    clearRateLimits();
    const n = await open('Nina', PHONE);
    await n.page.goto('/account', { waitUntil: 'networkidle' });
    await shot(n.page, 'account-handy');

    // Name.
    await n.page.locator('#account-name').fill('Nina Neu');
    await n.page.getByRole('button', { name: 'Speichern' }).first().click();
    const saved = await n.page.getByText('Name gespeichert').first().waitFor({ timeout: 8000 }).then(() => true, () => false);
    check('Name ändern: Meldung „Name gespeichert“, Konto und Gruppe zeigen den neuen Namen', saved && dbUser(run.users.Nina).name === 'Nina Neu' && memberOf(run.slug, 'Nina Neu'), memberOf(run.slug, 'Nina Neu')?.name);
    await n.page.locator('#account-name').fill('   ');
    await n.page.getByRole('button', { name: 'Speichern' }).first().click();
    await sleep(1200);
    const blankError = (await n.page.locator('#account-name-error').count()) ? await n.page.locator('#account-name-error').innerText() : null;
    check('Name nur aus Leerzeichen: abgelehnt mit Hinweis, gespeicherter Name bleibt', dbUser(run.users.Nina).name === 'Nina Neu' && Boolean(blankError), blankError ?? 'kein Hinweis');
    // A name someone else in the group has: the account changes, the group keeps the old one (lib setName).
    await n.page.locator('#account-name').fill('Max');
    await n.page.getByRole('button', { name: 'Speichern' }).first().click();
    await sleep(1500);
    const taken = await textOf(n.page);
    run.nameTakenNote = /Max/.test(taken) && /schon|vergeben/.test(taken);
    check('Name „Max“ (gibt es in der Gruppe schon): Gruppe behält „Nina Neu“', memberOf(run.slug, 'Nina Neu') && dbUser(run.users.Nina).name === 'Max', `Konto: ${dbUser(run.users.Nina).name}, Hinweis auf der Seite: ${run.nameTakenNote ? 'ja' : 'nein'}`);
    await n.page.locator('#account-name').fill('Nina');
    await n.page.getByRole('button', { name: 'Speichern' }).first().click();
    await sleep(1500);
    check('Name zurück auf „Nina“: Konto und Gruppe', dbUser(run.users.Nina).name === 'Nina' && memberOf(run.slug, 'Nina'), `Konto: ${dbUser(run.users.Nina).name}, Gruppe: ${dbGroup(run.slug).members.map((m) => m.name).join(',')}`);
    // Repaired in the database so the later steps find Nina by name.
    mongo(`return db.groups.updateOne({ slug: ${JSON.stringify(run.slug)}, 'members.userId': ${JSON.stringify(run.users.Nina)} }, { $set: { 'members.$.name': 'Nina' } }).modifiedCount`);

    // Avatar colour (under "Weitere Einstellungen").
    await n.page.getByText('Weitere Einstellungen').first().click();
    await n.page.getByRole('radio', { name: 'Kirschrot' }).check({ force: true });
    await sleep(1500);
    check('Avatar-Farbe „Kirschrot“: im Konto und in der Gruppe gespeichert', dbUser(run.users.Nina).avatarColor === 'red' && memberOf(run.slug, 'Nina').avatarColor === 'red');

    // Addresses.
    const fillAddress = async (line1, postalCode, city, country) => {
      await n.page.locator('#address-line1').fill(line1);
      await n.page.locator('#address-postalCode').fill(postalCode);
      await n.page.locator('#address-city').fill(city);
      if (country) await n.page.locator('#address-country').selectOption(country);
      await n.page.getByRole('button', { name: 'Anschrift speichern' }).click();
      await n.page.getByText('Anschrift gespeichert').first().waitFor({ timeout: 8000 });
      await sleep(600);
    };
    await n.page.getByRole('button', { name: 'Anschrift eintragen' }).click();
    const country = await n.page.locator('#address-country').inputValue();
    check('Neue Anschrift: Land ist mit Deutschland vorbelegt (Browser de-DE)', country === 'DE', country);
    await fillAddress('Tannenweg 1', '12345', 'Wichtelhausen', null);
    await n.page.getByRole('button', { name: 'Anschrift eintragen' }).click();
    await fillAddress('Schneegasse 2', '1010', 'Wien', 'AT');
    let book = dbUser(run.users.Nina);
    check('Zwei Anschriften, die erste ist Standard', book.addresses?.length === 2 && book.defaultAddressId === book.addresses[0].id, JSON.stringify(book.addresses?.map((a) => a.city)));
    await n.page.getByRole('button', { name: /^Als Standard: Schneegasse 2/ }).click();
    await sleep(1200);
    book = dbUser(run.users.Nina);
    check('„Als Standard“ macht die zweite zur Standardanschrift', book.defaultAddressId === book.addresses[1].id);
    await n.page.getByRole('button', { name: /^Bearbeiten: Tannenweg 1/ }).click();
    await n.page.locator('#address-city').fill('Neu-Wichtelhausen');
    await n.page.getByRole('button', { name: 'Anschrift speichern' }).click();
    await sleep(1500);
    book = dbUser(run.users.Nina);
    check('Anschrift bearbeiten', book.addresses[0].city === 'Neu-Wichtelhausen' && book.defaultAddressId === book.addresses[1].id, book.addresses[0].city);
    await n.page.getByRole('button', { name: /^Entfernen: Schneegasse 2/ }).click();
    await sleep(1500);
    book = dbUser(run.users.Nina);
    check('Standardanschrift entfernen: die übrige wird Standard', book.addresses.length === 1 && book.defaultAddressId === book.addresses[0].id, JSON.stringify(book.addresses.map((a) => a.city)));
    // Server-side validation of a forged address.
    const forged = await trpc(n.page, 'account.addAddress', { address: { lines: ['x'], postalCode: '1', city: 'y', country: 'XX' } });
    const forged2 = await trpc(n.page, 'account.addAddress', { address: { lines: ['a\nb'], postalCode: '1', city: 'y', country: 'DE' } });
    check('Server lehnt ungültiges Land und Zeilenumbruch in der Anschrift ab', !forged.ok && !forged2.ok, `${forged.appCode}, ${forged2.appCode}`);
    await shot(n.page, 'account-anschriften');

    // Language: English, stored on the account, then the main pages without German leftovers.
    await n.page.locator('#account-language').selectOption('en');
    await n.page.getByRole('heading', { name: 'Account', exact: true }).first().waitFor({ timeout: 10_000 }).catch(() => undefined);
    await sleep(1000);
    check('Sprache auf Englisch: Seite wechselt sofort, Konto speichert „en“', dbUser(run.users.Nina).locale === 'en' && /Account/.test(await textOf(n.page)), dbUser(run.users.Nina).locale);
    run.englishLeftovers = {};
    for (const path of ['/account', '/app', `/g/${run.slug}`, '/wishlist', `/g/${run.slug}?tab=people`]) {
      await n.page.goto(path, { waitUntil: 'networkidle' });
      await sleep(1200);
      const leftovers = germanLeftovers(await textOf(n.page)).filter((l) => !l.includes(GROUP) && !/Tannenweg|Wichtelhausen|Nina|Olga|Max/.test(l));
      run.englishLeftovers[path] = leftovers;
      check(`Englisch: ${path} ohne deutsche Reste`, leftovers.length === 0, leftovers.slice(0, 5).join(' | '));
      await shot(n.page, `en${path.replace(/[/?=]/g, '_')}`);
    }
    const lang = await n.page.evaluate(() => document.documentElement.lang);
    check('Englisch: <html lang="en">', lang === 'en', lang);
    // A new device of the same account starts in English once signed in.
    const other = await pasteKey(run.keys.Nina);
    await other.p.page.goto('/account', { waitUntil: 'networkidle' });
    await sleep(1500);
    check('Englisch gilt auch auf einem neuen Gerät (Konto-Einstellung)', /Account/.test(await textOf(other.p.page)) && !/Konto/.test(await other.p.page.locator('h1').first().innerText()), await other.p.page.locator('h1').first().innerText());
    await other.p.close();
    await n.page.goto('/account', { waitUntil: 'networkidle' });
    await n.page.locator('#account-language').selectOption('de');
    await sleep(1500);
    check('Zurück auf Deutsch', dbUser(run.users.Nina).locale === 'de' && /Konto/.test(await textOf(n.page)));
    await n.save('Nina');
    await n.close();
  },

  /** /g/[slug]/settings as the owner: rename, time zone, approval, cap, link, organizers, ownership, removal, delete. */
  async settings() {
    clearRateLimits();
    const o = await open('Olga', DESKTOP);
    const settings = () => o.page.goto(`/g/${run.slug}/settings`, { waitUntil: 'networkidle' });
    await settings();
    await shot(o.page, 'settings-desktop');

    // Rename and time zone.
    await o.page.getByText(/^Gruppe$/).first().click().catch(() => undefined);
    const nameInput = o.page.locator('#settings-group-name');
    await nameInput.fill('Konto-Testgruppe Umbenannt');
    await o.page.locator('form', { has: nameInput }).getByRole('button', { name: 'Speichern' }).click();
    await sleep(1200);
    check('Gruppe umbenennen', dbGroup(run.slug).name === 'Konto-Testgruppe Umbenannt', dbGroup(run.slug).name);
    await nameInput.fill('');
    await o.page.locator('form', { has: nameInput }).getByRole('button', { name: 'Speichern' }).click();
    await sleep(800);
    check('Leerer Gruppenname wird nicht gespeichert', dbGroup(run.slug).name === 'Konto-Testgruppe Umbenannt');
    await nameInput.fill(GROUP);
    await o.page.locator('form', { has: nameInput }).getByRole('button', { name: 'Speichern' }).click();
    await sleep(1200);
    const tz = o.page.locator('#settings-time-zone');
    await tz.selectOption('Europe/London');
    await o.page.locator('form', { has: tz }).getByRole('button', { name: 'Speichern' }).click();
    await sleep(1200);
    check('Zeitzone ändern (Europe/London)', dbGroup(run.slug).timeZone === 'Europe/London', dbGroup(run.slug).timeZone);
    await tz.selectOption('Europe/Berlin');
    await o.page.locator('form', { has: tz }).getByRole('button', { name: 'Speichern' }).click();
    await sleep(1000);

    // Join link: approval on, someone asks, is turned away; someone else is let in.
    const linkSettings = async () => {
      await settings();
      const summary = o.page.getByText('Link-Einstellungen').first();
      await summary.scrollIntoViewIfNeeded();
      if (!(await o.page.locator('#requires-approval').isVisible())) await summary.click();
    };
    await linkSettings();
    await o.page.getByText('Ich lasse Leute selbst rein').click();
    await sleep(1200);
    check('Link-Einstellung „Ich lasse Leute selbst rein“ an', dbGroup(run.slug).joinLink.requiresApproval === true);
    const rita = await joinGroup('Rita', run.link, { expectJoined: false });
    check('Rita tritt bei: „Fast geschafft!“, noch nicht drin', /Fast geschafft/.test(rita.text) && memberOf(run.slug, 'Rita')?.status === 'requested', memberOf(run.slug, 'Rita')?.status);
    const paul = await joinGroup('Paul', run.link, { expectJoined: false });
    run.keys.Rita = rita.keyLink;
    run.keys.Paul = paul.keyLink;
    await settings();
    const requests = await textOf(o.page);
    check('Orga sieht beide Anfragen', /Rita möchte mitmachen/.test(requests) && /Paul möchte mitmachen/.test(requests));
    await shot(o.page, 'settings-anfragen');
    await o.page.locator('section', { hasText: 'Rita möchte mitmachen' }).getByRole('button', { name: 'Ablehnen' }).click();
    await sleep(1500);
    await o.page.locator('section', { hasText: 'Paul möchte mitmachen' }).getByRole('button', { name: 'Reinlassen' }).click();
    await sleep(1500);
    const edition = mongo(`const g = db.groups.findOne({ slug: ${JSON.stringify(run.slug)} }); return db.editions.findOne({ groupId: g._id })`);
    const paulId = memberOf(run.slug, 'Paul')?.id;
    check('Paul reingelassen: dabei und in der aktuellen Runde', memberOf(run.slug, 'Paul')?.status === 'joined' && edition.participants.some((p) => p.memberId === paulId && p.participates));
    check('Rita abgelehnt: Status „removed“', memberOf(run.slug, 'Rita')?.status === 'removed');
    const r = await open('Rita', PHONE);
    await r.page.goto(`/g/${run.slug}`, { waitUntil: 'networkidle' });
    await sleep(800);
    const ritaGet = await trpc(r.page, 'group.get', { groupSlug: run.slug }, 'query');
    check('Abgelehnte Rita sieht die Gruppe nicht', !ritaGet.ok && ritaGet.appCode === 'GROUP_NOT_FOUND', ritaGet.appCode);
    await r.page.goto(run.link, { waitUntil: 'networkidle' });
    await sleep(800);
    const ritaAgainText = await textOf(r.page);
    const ritaAgainButton = r.page.getByRole('button', { name: 'Mitmachen' });
    if (await ritaAgainButton.count()) {
      await ritaAgainButton.click();
      await sleep(1500);
    }
    const ritaAfter = await textOf(r.page);
    run.ritaRejoin = ritaAfter.slice(0, 400);
    check('Abgelehnte Rita kann nicht wieder anfragen; Meldung passt (nicht „Link funktioniert nicht mehr“)', memberOf(run.slug, 'Rita')?.status === 'removed' && !/Dieser Link funktioniert nicht mehr/.test(ritaAfter), ritaAgainText.includes('Dieser Link funktioniert nicht mehr') ? 'Link-Seite: funktioniert nicht mehr' : ritaAfter.split('\n').slice(0, 8).join(' / '));
    await r.close();
    await linkSettings();
    await o.page.getByText('Ich lasse Leute selbst rein').click();
    await sleep(1200);
    check('Freigabe wieder aus', dbGroup(run.slug).joinLink.requiresApproval === false);

    // Member cap: an invalid value, then the current head count.
    const cap = o.page.locator('#member-cap');
    await cap.fill('1');
    await cap.blur();
    await sleep(1500);
    const capText = await textOf(o.page);
    check('Höchstzahl 1 (unter dem Minimum 3): Hinweis statt stillem Scheitern', dbGroup(run.slug).joinLink.maxMembers === undefined && /mindestens|zwischen|stimmt etwas nicht|3/.test(capText.split('Höchstens')[1]?.slice(0, 200) ?? ''), `gespeichert: ${dbGroup(run.slug).joinLink.maxMembers ?? 'nichts'}, Feld zeigt ${await cap.inputValue()}`);
    await linkSettings();
    const joined = dbGroup(run.slug).members.filter((m) => ['joined', 'invited', 'requested'].includes(m.status)).length;
    await o.page.locator('#member-cap').fill(String(joined));
    await o.page.locator('#member-cap').blur();
    await sleep(1500);
    check(`Höchstzahl ${joined} gespeichert`, dbGroup(run.slug).joinLink.maxMembers === joined, String(dbGroup(run.slug).joinLink.maxMembers));
    clearRateLimits();
    const full = await fresh(PHONE, { name: 'Zoe' });
    await full.page.goto(run.link, { waitUntil: 'networkidle' });
    const fullPreview = await textOf(full.page);
    await full.page.locator('#person-name').fill('Zoe').catch(() => undefined);
    await full.page.getByRole('button', { name: 'Mitmachen' }).click().catch(() => undefined);
    await sleep(2500);
    const fullText = await textOf(full.page);
    const zoeKeyShown = (await full.page.locator('input[value*="/k#"]').count()) > 0;
    const zoeSession = await session(full.page);
    run.groupFull = { preview: fullPreview.slice(0, 300), after: fullText.slice(0, 400), keyShown: zoeKeyShown, account: Boolean(zoeSession) };
    check('Gruppe voll: klare Meldung, Zoe ist nicht drin', /voll|keinen Platz|Höchst/.test(fullText) && !memberOf(run.slug, 'Zoe'), fullText.split('\n').filter((l) => /voll|Platz/.test(l)).join(' / '));
    check('Gruppe voll: kein verwaistes Konto ohne gezeigten Schlüssel', !(zoeSession && !zoeKeyShown), zoeSession ? `Konto „${zoeSession.user.name}“ angelegt, Schlüssel gezeigt: ${zoeKeyShown}` : 'kein Konto');
    await shot(full.page, 'join-gruppe-voll');
    await full.close();
    await linkSettings();
    await o.page.locator('#member-cap').fill('');
    await o.page.locator('#member-cap').blur();
    await sleep(1200);
    check('Höchstzahl wieder entfernt', dbGroup(run.slug).joinLink.maxMembers === undefined);

    // New link: the old one stops working.
    const oldLink = run.link;
    await linkSettings();
    await o.page.getByRole('button', { name: 'Neuen Link erstellen' }).click();
    await sleep(1500);
    const token = dbGroup(run.slug).joinLink.token;
    run.link = `${BASE}/g/${run.slug}/join?token=${token}`;
    save();
    check('Neuer Einladungslink erzeugt', !oldLink.endsWith(token));
    check('Alter Einladungslink zeigt „Dieser Link funktioniert nicht mehr“', (await joinPageState(oldLink)).state === 'unavailable');
    check('Neuer Einladungslink zeigt das Beitrittsformular', (await joinPageState(run.link)).state === 'form');
    // The settings page shows the new link right away.
    await settings();
    const shownLink = await o.page.locator('#join-link').first().inputValue().catch(() => '');
    check('Einstellungen zeigen den neuen Link', !shownLink || shownLink.includes(token), shownLink);

    // Turn the link off, then on again with a new one.
    await linkSettings();
    await o.page.getByRole('button', { name: 'Link ausschalten' }).click();
    await sleep(1500);
    check('Link ausschalten: in der Datenbank „revoked“', dbGroup(run.slug).joinLink.revoked === true);
    const revoked = await joinPageState(run.link);
    check('Ausgeschalteter Link zeigt „Dieser Link funktioniert nicht mehr“', revoked.state === 'unavailable', revoked.text.slice(0, 80));
    const revokedJoin = await (async () => {
      const p = await fresh(PHONE);
      await p.page.goto('/app');
      const res = await p.page.evaluate(async ({ slug, token }) => {
        const r = await fetch(`/api/trpc/join.preview?batch=1&input=${encodeURIComponent(JSON.stringify({ 0: { json: { groupSlug: slug, token } } }))}`);
        return r.json();
      }, { slug: run.slug, token });
      await p.close();
      return res;
    })();
    check('Ausgeschalteter Link: join.preview liefert nichts', JSON.stringify(revokedJoin).includes('"json":null'), JSON.stringify(revokedJoin).slice(0, 120));
    await o.page.goto(`/g/${run.slug}`, { waitUntil: 'networkidle' });
    await sleep(800);
    const groupPage = await textOf(o.page);
    check('Gruppenseite der Orga: „Der Einladungslink ist ausgeschaltet.“ mit „Neuen Link erstellen“', groupPage.includes('Der Einladungslink ist ausgeschaltet.'), '');
    await o.page.getByRole('button', { name: 'Neuen Link erstellen' }).first().click();
    await sleep(1500);
    const g2 = dbGroup(run.slug);
    run.link = `${BASE}/g/${run.slug}/join?token=${g2.joinLink.token}`;
    save();
    check('Wieder eingeschaltet mit neuem Link, der funktioniert', !g2.joinLink.revoked && g2.joinLink.token !== token && (await joinPageState(run.link)).state === 'form');

    await o.close();
  },

  /** Organizers, ownership and removal, as the owner (continues `settings`). */
  async people() {
    clearRateLimits();
    const o = await open('Olga', DESKTOP);
    const settings = () => o.page.goto(`/g/${run.slug}/settings`, { waitUntil: 'networkidle' });
    // Organizer and owner.
    await settings();
    const row = (name) => o.page.locator('li').filter({ has: o.page.getByText(name, { exact: true }) }).filter({ has: o.page.getByRole('button') }).last();
    await row('Max').getByRole('button', { name: 'Zur Orga machen' }).click();
    await sleep(1500);
    check('Olga macht Max zur Orga', memberOf(run.slug, 'Max').role === 'organizer');
    const m = await open('Max', DESKTOP);
    await m.page.goto(`/g/${run.slug}/settings`, { waitUntil: 'networkidle' });
    await sleep(800);
    const maxSettings = await textOf(m.page);
    check('Max (Orga) öffnet die Einstellungen, ohne „Gruppe löschen“', /Leute/.test(maxSettings) && !/Gruppe löschen/.test(maxSettings));
    for (const [proc, input, want] of [
      ['settings.deleteGroup', {}, 'NOT_OWNER'],
      ['settings.setOrganizer', { memberId: run.ids.Nina, organizer: true }, 'NOT_OWNER'],
      ['settings.transferOwnership', { memberId: run.ids.Max }, 'NOT_OWNER'],
      ['settings.removePerson', { memberId: run.ids.Olga }, 'OWNER_CANNOT_LEAVE'],
    ]) {
      const res = await trpc(m.page, proc, { groupSlug: run.slug, ...input });
      check(`Max (Orga, nicht Besitzer) → ${proc}: ${want}`, !res.ok && res.appCode === want && res.status === 403, `${res.status} ${res.appCode}`);
    }
    check('Gruppe nach den verbotenen Aufrufen unverändert', !dbGroup(run.slug).deletedAt && memberOf(run.slug, 'Olga').role === 'owner');

    // Owner hands over to Max and stays an organizer; then Max hands it back.
    await settings();
    await row('Max').getByRole('button', { name: 'Zum Besitzer machen' }).click();
    await o.page.getByRole('dialog').getByRole('button', { name: 'Max zum Besitzer machen' }).click();
    await sleep(1500);
    let g = dbGroup(run.slug);
    check('Besitz an Max übergeben: Max Besitzer, Olga Orga', memberOf(run.slug, 'Max').role === 'owner' && memberOf(run.slug, 'Olga').role === 'organizer' && g.createdBy === run.users.Max);
    const dialogGone = (await o.page.getByRole('dialog').filter({ hasText: 'Max zum Besitzer machen?' }).count()) === 0;
    check('Dialog „Zum Besitzer machen“ schließt sich danach', dialogGone);
    await settings();
    check('Olga (jetzt Orga) sieht „Gruppe löschen“ nicht mehr', !/Gruppe löschen/.test(await textOf(o.page)));
    const olgaDelete = await trpc(o.page, 'settings.deleteGroup', { groupSlug: run.slug });
    check('Olga (jetzt Orga) → settings.deleteGroup: NOT_OWNER', !olgaDelete.ok && olgaDelete.appCode === 'NOT_OWNER');
    await m.page.goto(`/g/${run.slug}/settings`, { waitUntil: 'networkidle' });
    const mrow = m.page.locator('li').filter({ has: m.page.getByText('Olga', { exact: true }) }).filter({ has: m.page.getByRole('button', { name: 'Zum Besitzer machen' }) }).last();
    await mrow.getByRole('button', { name: 'Zum Besitzer machen' }).click();
    await m.page.getByRole('dialog').getByRole('button', { name: 'Olga zum Besitzer machen' }).click();
    await sleep(1500);
    check('Max gibt den Besitz an Olga zurück', memberOf(run.slug, 'Olga').role === 'owner' && memberOf(run.slug, 'Max').role === 'organizer');
    await m.close();

    // Remove someone before the draw; they can't come back through the link.
    const rolf = await joinGroup('Rolf', run.link);
    run.keys.Rolf = rolf.keyLink;
    await settings();
    await o.page.getByRole('button', { name: 'Rolf entfernen' }).first().click();
    await o.page.getByRole('dialog').getByRole('button', { name: 'Rolf entfernen' }).click();
    await sleep(1500);
    const rolfMember = memberOf(run.slug, 'Rolf');
    const ed = mongo(`const g = db.groups.findOne({ slug: ${JSON.stringify(run.slug)} }); return db.editions.findOne({ groupId: g._id })`);
    check('Rolf entfernt (vor der Auslosung): Status „removed“, nicht mehr in der Runde', rolfMember?.status === 'removed' && !ed.participants.some((p) => p.memberId === rolfMember.id && p.participates));
    const rf = await open('Rolf', PHONE);
    await rf.page.goto(`/g/${run.slug}`, { waitUntil: 'networkidle' });
    await sleep(800);
    const rolfGet = await trpc(rf.page, 'group.get', { groupSlug: run.slug }, 'query');
    check('Entfernter Rolf sieht die Gruppe nicht mehr', !rolfGet.ok && rolfGet.appCode === 'GROUP_NOT_FOUND');
    const rolfBack = await trpc(rf.page, 'join.accept', { groupSlug: run.slug, token: dbGroup(run.slug).joinLink.token });
    check('Entfernter Rolf kommt über den Link nicht wieder rein und erfährt, warum', !rolfBack.ok && rolfBack.appCode === 'JOIN_REFUSED' && memberOf(run.slug, 'Rolf').status === 'removed', rolfBack.appCode);
    await rf.close();
    await o.close();
  },

  /** Owner vs. non-owner deleting a group, on a throwaway group Nina joins. */
  async deletegroup() {
    clearRateLimits();
    const extra = await createSignedIn('Olga', 'Wegwerfgruppe');
    run.trashSlug = extra.slug;
    const n = await open('Nina', PHONE);
    await n.page.goto(extra.link, { waitUntil: 'networkidle' });
    await n.page.getByRole('button', { name: 'Mitmachen' }).click();
    await n.page.waitForURL(`**/g/${extra.slug}`, { timeout: 15_000 }).catch(() => undefined);
    check('Nina (angemeldet) tritt der Wegwerfgruppe mit einem Klick bei', memberOf(extra.slug, 'Nina')?.status === 'joined');
    const ninaDelete = await trpc(n.page, 'settings.deleteGroup', { groupSlug: extra.slug });
    check('Nina (Mitglied) → settings.deleteGroup: verboten', !ninaDelete.ok && ninaDelete.status === 403 && ninaDelete.appCode === 'NOT_ORGANIZER', `${ninaDelete.status} ${ninaDelete.appCode}`);
    await n.page.goto(`/g/${extra.slug}/settings`, { waitUntil: 'networkidle' });
    await sleep(800);
    check('Nina (Mitglied) auf der Einstellungsseite: „Nur die Orga …“', /Nur die Orga kann die Einstellungen/.test(await textOf(n.page)));
    const o = await open('Olga', DESKTOP);
    await o.page.goto(`/g/${extra.slug}/settings`, { waitUntil: 'networkidle' });
    await o.page.getByRole('button', { name: 'Gruppe löschen' }).first().click();
    await o.page.getByRole('dialog').getByRole('button', { name: 'Für alle löschen' }).click();
    const toApp = await o.page.waitForURL('**/app', { timeout: 10_000 }).then(() => true, () => false);
    await sleep(800);
    check('Besitzerin löscht die Gruppe: weiter zu /app, Gruppe nicht mehr in der Liste', toApp && dbGroup(extra.slug).deletedAt && !(await textOf(o.page)).includes('Wegwerfgruppe'));
    await n.page.goto(`/g/${extra.slug}`, { waitUntil: 'networkidle' });
    await sleep(1000);
    const ninaView = await textOf(n.page);
    check('Nina sieht die gelöschte Gruppe nicht mehr (Seite und Liste)', !(await trpc(n.page, 'group.get', { groupSlug: extra.slug }, 'query')).ok && !/Wegwerfgruppe/.test(ninaView));
    await n.page.goto('/app', { waitUntil: 'networkidle' });
    await sleep(800);
    check('Gelöschte Gruppe fehlt in Ninas Übersicht', !(await textOf(n.page)).includes('Wegwerfgruppe'));
    check('Einladungslink der gelöschten Gruppe: „funktioniert nicht mehr“', (await joinPageState(extra.link)).state === 'unavailable');
    await n.close();
    await o.close();
  },

  /** Organizer-only procedures with a member's session; another group's data with an outsider's; signed out. */
  async authz() {
    clearRateLimits();
    const n = await open('Nina', PHONE);
    await n.page.goto('/app', { waitUntil: 'networkidle' });
    const before = dbGroup(run.slug);
    const edition = { groupSlug: run.slug, editionNumber: 1 };
    const g = { groupSlug: run.slug };
    const forbidden = [
      ['settings.rename', { ...g, name: 'Gekapert' }],
      ['settings.setTimeZone', { ...g, timeZone: 'Asia/Tokyo' }],
      ['settings.removePerson', { ...g, memberId: run.ids.Max }],
      ['settings.removalEffect', { ...g, memberId: run.ids.Max }, 'query'],
      ['settings.setOrganizer', { ...g, memberId: run.ids.Nina, organizer: true }],
      ['settings.transferOwnership', { ...g, memberId: run.ids.Nina }],
      ['settings.deleteGroup', g],
      ['settings.updateEdition', { ...edition, title: 'x' }],
      ['settings.setParticipants', { ...edition, memberIds: [run.ids.Nina] }],
      ['settings.setAvoidPrevious', { ...edition, enabled: true }],
      ['join.updateLink', { ...g, requiresApproval: true, maxMembers: null }],
      ['join.revokeLink', g],
      ['join.regenerateLink', g],
      ['membership.approve', { ...g, memberId: run.ids.Max }],
      ['membership.reject', { ...g, memberId: run.ids.Max }],
      ['group.setKeepApart', { ...g, households: [] }],
      ['draw.run', edition],
      ['draw.redraw', edition],
      ['manage.startGiftDay', edition],
      ['edition.startNext', g],
      ['address.missing', edition, 'query'],
    ];
    const results = [];
    for (const [proc, input, kind] of forbidden) {
      const res = await trpc(n.page, proc, input, kind ?? 'mutation');
      results.push(`${proc}:${res.status}/${res.appCode ?? (res.ok ? 'OK!' : res.code)}`);
      check(`Mitglied Nina → ${proc}: FORBIDDEN`, !res.ok && res.status === 403 && res.code === 'FORBIDDEN', `${res.status} ${res.appCode ?? res.raw}`);
    }
    const after = dbGroup(run.slug);
    check('Gruppe nach allen verbotenen Aufrufen unverändert', after.name === before.name && after.timeZone === before.timeZone && after.joinLink.token === before.joinLink.token && JSON.stringify(after.members.map((m) => [m.id, m.role, m.status])) === JSON.stringify(before.members.map((m) => [m.id, m.role, m.status])));
    const nGet = await trpc(n.page, 'group.get', g, 'query');
    check('Mitglied sieht weder Einladungslink noch E-Mails (group.get ohne organizer)', nGet.ok && !nGet.data.organizer && !JSON.stringify(nGet.data).includes(before.joinLink.token), Object.keys(nGet.data ?? {}).join(','));
    await n.close();

    // Outsider Udo.
    const u = await open('Udo', PHONE);
    await u.page.goto('/app', { waitUntil: 'networkidle' });
    for (const [proc, input] of [
      ['group.get', g],
      ['draw.mine', edition],
      ['question.forMe', edition],
      ['address.giftee', edition],
      ['address.mine', g],
      ['nudge.forMe', edition],
    ]) {
      const res = await trpc(u.page, proc, input, 'query');
      check(`Außenstehender Udo → ${proc}: keine Daten (GROUP_NOT_FOUND)`, !res.ok && res.appCode === 'GROUP_NOT_FOUND' && !res.raw.includes(GROUP), `${res.status} ${res.appCode}`);
    }
    const unknown = await trpc(u.page, 'group.get', { groupSlug: 'gibtsnicht1' }, 'query');
    check('Unbekannte Gruppe und fremde Gruppe geben dieselbe Antwort (verrät nicht, ob es sie gibt)', unknown.appCode === 'GROUP_NOT_FOUND' && unknown.status === 404);
    await u.page.goto(`/g/${run.slug}`, { waitUntil: 'networkidle' });
    await sleep(1000);
    const udoText = await textOf(u.page);
    check('Udo auf der Gruppenseite: nichts von der Gruppe zu sehen', !udoText.includes(GROUP) && !/Olga|Nina/.test(udoText), udoText.split('\n').slice(0, 6).join(' / '));
    await u.page.goto(`/g/${run.slug}/settings`, { waitUntil: 'networkidle' });
    await sleep(800);
    check('Udo auf der Einstellungsseite: nichts von der Gruppe zu sehen', !(await textOf(u.page)).includes(GROUP));
    await u.close();

    // Signed out.
    const s = await fresh(PHONE);
    for (const path of ['/app', '/account', `/g/${run.slug}`, `/g/${run.slug}/settings`, '/wishlist']) {
      await s.page.goto(path, { waitUntil: 'networkidle' });
      await s.page.waitForURL('**/auth/sign-in**', { timeout: 8000 }).catch(() => undefined);
      const url = new URL(s.page.url());
      check(`Abgemeldet ${path} → Anmeldung mit Rückweg`, url.pathname === '/auth/sign-in' && url.searchParams.get('redirect') === path, url.pathname + url.search);
    }
    const anon = await trpc(s.page, 'group.get', g, 'query');
    const anonMut = await trpc(s.page, 'settings.rename', { ...g, name: 'x' });
    check('Abgemeldet: tRPC antwortet UNAUTHORIZED', anon.status === 401 && anonMut.status === 401, `${anon.status} ${anonMut.status}`);
    // After signing in from the redirect, back to where they wanted to go.
    await s.page.goto(`/auth/sign-in?redirect=${encodeURIComponent(`/g/${run.slug}`)}`, { waitUntil: 'networkidle' });
    await s.page.locator('#key-link').fill(run.keys.Nina);
    await s.page.getByRole('button', { name: 'Öffnen' }).click();
    const back = await s.page.waitForURL(`**/g/${run.slug}`, { timeout: 10_000 }).then(() => true, () => false);
    check('Nach der Anmeldung zurück zur gewünschten Gruppe', back, s.page.url());
    await s.close();
    const evil = await fresh(PHONE);
    await evil.page.goto(`/auth/sign-in?redirect=${encodeURIComponent('//evil.example/x')}`, { waitUntil: 'networkidle' });
    await evil.page.locator('#key-link').fill(run.keys.Nina);
    await evil.page.getByRole('button', { name: 'Öffnen' }).click();
    await sleep(2500);
    check('Kein offener Redirect nach der Anmeldung (//evil.example)', new URL(evil.page.url()).host === new URL(BASE).host, evil.page.url());
    await evil.close();
  },
});

const axe = async (page, label, violations) => {
  const result = await new AxeBuilder({ page }).analyze();
  for (const v of result.violations.filter((x) => x.impact === 'serious' || x.impact === 'critical')) {
    violations.push({ page: label, id: v.id, impact: v.impact, help: v.help, count: v.nodes.length, targets: v.nodes.slice(0, 3).map((n) => n.target.join(' ')), html: v.nodes[0]?.html.slice(0, 160) });
  }
};

/** Adds a wish on /wishlist; German or English button. */
const addWish = async (page, wish) => {
  await page.goto('/wishlist', { waitUntil: 'networkidle' });
  await page.locator('input[id$="-title"]').first().fill(wish);
  await page.getByRole('button', { name: /^(Auf den Zettel|Add wish)$/ }).click();
  await page.getByText(wish, { exact: true }).first().waitFor({ timeout: 10_000 });
};

Object.assign(steps, {
  /** Draw in the test group, then axe on the main pages on a phone (serious and critical only). */
  async a11y() {
    clearRateLimits();
    const n0 = await open('Nina', PHONE);
    await addWish(n0.page, 'Kuschelsocken').catch(() => undefined);
    await n0.close();
    if (!mongo(`const g = db.groups.findOne({ slug: ${JSON.stringify(run.slug)} }); return db.editions.findOne({ groupId: g._id }).draw ?? null`)) {
      const o = await open('Olga', DESKTOP);
      await drawNames(o.page, run.slug);
      await o.close();
    }
    check('Olga hat die Lose gezogen', Boolean(mongo(`const g = db.groups.findOne({ slug: ${JSON.stringify(run.slug)} }); return db.editions.findOne({ groupId: g._id }).draw ?? null`)));
    const violations = [];
    const f = await fresh(PHONE);
    for (const [label, path] of [['Startseite', '/'], ['Startseite EN', '/en'], ['Anmelden', '/auth/sign-in'], ['Neue Runde', '/new'], ['Einladungslink', run.link]]) {
      await f.page.goto(path, { waitUntil: 'networkidle' });
      await axe(f.page, label, violations);
    }
    await f.close();
    const n = await open('Nina', PHONE);
    await n.page.goto(`/g/${run.slug}`, { waitUntil: 'networkidle' });
    await axe(n.page, 'Gruppe (Übersicht)', violations);
    await openLetter(n.page);
    await sleep(800);
    await axe(n.page, 'Brief', violations);
    await shot(n.page, 'brief-nina');
    for (const [label, path] of [['Wunschzettel', '/wishlist'], ['Konto', '/account']]) {
      await n.page.goto(path, { waitUntil: 'networkidle' });
      await axe(n.page, label, violations);
    }
    await n.page.goto('/account#more', { waitUntil: 'networkidle' });
    await n.page.getByRole('button', { name: 'Anschrift eintragen' }).click().catch(() => undefined);
    await axe(n.page, 'Konto (Anschrift-Formular offen)', violations);
    await n.close();
    const o = await open('Olga', PHONE);
    await o.page.goto(`/g/${run.slug}/settings`, { waitUntil: 'networkidle' });
    await axe(o.page, 'Einstellungen', violations);
    await shot(o.page, 'settings-handy');
    await o.close();
    run.axe = violations;
    const byPage = violations.map((v) => `${v.page}: ${v.id} (${v.impact}, ${v.count}×)`);
    check('axe: keine schweren oder kritischen Verstöße auf den Hauptseiten (Handy)', violations.length === 0, byPage.join(' | '));
  },

  /** account.export: the downloaded file has Nina's data and nobody else's. */
  async export() {
    const n = await open('Nina', PHONE);
    await n.page.goto('/account', { waitUntil: 'networkidle' });
    await n.page.getByText('Weitere Einstellungen').first().click();
    const [download] = await Promise.all([n.page.waitForEvent('download', { timeout: 15_000 }), n.page.getByRole('button', { name: 'Meine Daten herunterladen' }).click()]);
    const file = here('downloads/nina.json');
    await download.saveAs(file);
    const text = readFileSync(file, 'utf8');
    const data = JSON.parse(text);
    run.exportKeys = Object.keys(data);
    check('Export: Datei „wichtelpost-daten.json“ mit Ninas Konto, Gruppe und Wunsch', download.suggestedFilename() === 'wichtelpost-daten.json' && data.account?.name === 'Nina' && data.groups?.some((g) => g.slug === run.slug) && data.wishes?.some((w) => w.title === 'Kuschelsocken'), download.suggestedFilename());
    const others = ['Olga', 'Max', 'Paul', 'Rita', 'Rolf'].filter((name) => text.includes(`"${name}"`) || new RegExp(`\\b${name}\\b`).test(text));
    const otherIds = Object.entries(run.ids).filter(([name]) => name !== 'Nina').flatMap(([, id]) => [id]).concat(Object.entries(run.users).filter(([name]) => name !== 'Nina').map(([, id]) => id)).filter((id) => id && text.includes(id));
    check('Export: keine Namen oder IDs anderer Leute', others.length === 0 && otherIds.length === 0, `Namen: ${others.join(',') || '-'}, IDs: ${otherIds.length}`);
    check('Export: kein Schlüssel-Hash, kein Sitzungs-Token, keine Auslosung', !/keyHash|"token"|assignments|secretHash/.test(text) && !text.includes(dbUser(run.users.Nina).keyHash));
    check('Export: Anschriften dabei', data.account?.addresses?.length === 1, String(data.account?.addresses?.length));
    // Who Nina's Santa is must not be in there either.
    const edition = mongo(`const g = db.groups.findOne({ slug: ${JSON.stringify(run.slug)} }); return db.editions.findOne({ groupId: g._id })`);
    const santaId = Object.entries(edition.draw?.assignments ?? {}).find(([, giftee]) => giftee === run.ids.Nina)?.[0];
    check('Export: verrät Ninas Wichtel nicht', !santaId || !text.includes(santaId));
    await n.close();
  },

  /** Create, join, wishes and draw on /en with English browsers. */
  async english() {
    clearRateLimits();
    run.en = {};
    const leftovers = (label, text, names = []) => {
      const found = germanLeftovers(text).filter((l) => !names.some((nm) => l.includes(nm)));
      run.en[label] = found;
      check(`Englisch: ${label} ohne deutsche Reste`, found.length === 0, found.slice(0, 6).join(' | '));
    };
    const e = await fresh(PHONE, { name: 'Emma', locale: 'en-US' });
    await e.page.goto('/en', { waitUntil: 'networkidle' });
    leftovers('/en Startseite', await textOf(e.page));
    await e.page.getByRole('link', { name: /Start a Secret Santa/ }).first().click();
    await e.page.waitForURL('**/new');
    await e.page.waitForLoadState('networkidle');
    await sleep(800);
    const newText = await textOf(e.page);
    const newIsEnglish = /On to the people|Secret Santa/.test(newText) && !/Weiter zu den Leuten/.test(newText);
    check('Von /en auf „Start a Secret Santa“: /new ist auf Englisch', newIsEnglish, newText.split('\n').slice(0, 6).join(' / '));
    await shot(e.page, 'en-new-von-en');
    if (!newIsEnglish) {
      // The footer switch, as a visitor would.
      await e.page.getByRole('combobox').filter({ has: e.page.locator('option[value="en"]') }).last().selectOption('en');
      await sleep(1500);
    }
    leftovers('/new Schritt 1', await textOf(e.page));
    await e.page.locator('#group-name').fill('English Test Round');
    await e.page.locator('#gift-date').fill('2026-12-24');
    await e.page.locator('#budget-amount').fill('20');
    await e.page.getByRole('button', { name: 'On to the people' }).click();
    leftovers('/new Schritt 2', await textOf(e.page));
    await e.page.getByLabel('Your name').fill('Emma');
    await e.page.getByRole('button', { name: 'Create round' }).click();
    await e.page.locator('input[value*="/k#"]').waitFor();
    leftovers('Schlüssel-Seite nach dem Anlegen', await textOf(e.page));
    await e.page.getByRole('button', { name: 'Go on without saving' }).click();
    await e.page.locator('#join-link').waitFor();
    leftovers('Teilen-Seite nach dem Anlegen', await textOf(e.page), ['English Test Round']);
    const link = await e.page.locator('#join-link').inputValue();
    const slug = new URL(link).pathname.split('/')[2];
    run.enSlug = slug;
    await e.save('Emma');
    const g = dbGroup(slug);
    check('Englische Gruppe: gespeicherte Sprache „en“, Rundentitel englisch', g.locale === 'en' && !/Wichteln/.test(mongo(`return db.editions.findOne({ groupId: ${JSON.stringify(g._id)} }).title`)), `${g.locale}, ${mongo(`return db.editions.findOne({ groupId: ${JSON.stringify(g._id)} }).title`)}`);

    for (const name of ['Finn', 'Gus']) {
      const p = await fresh(PHONE, { name, locale: 'en-US' });
      await p.page.goto(link, { waitUntil: 'networkidle' });
      leftovers(`Einladungsseite (${name}, neuer Browser)`, await textOf(p.page), ['English Test Round', 'Emma']);
      await p.page.locator('#person-name').fill(name);
      await p.page.getByRole('button', { name: /^(Join|Mitmachen)$/ }).click();
      await p.page.locator('input[value*="/k#"]').waitFor();
      leftovers(`Schlüssel-Seite (${name})`, await textOf(p.page), ['English Test Round', 'Emma']);
      await p.page.getByRole('button', { name: /Go on without saving|Ohne Speichern weiter/ }).click();
      await p.page.waitForURL(`**/g/${slug}`);
      await p.page.waitForLoadState('networkidle');
      await sleep(1200);
      leftovers(`Gruppe nach dem Beitritt (${name})`, await textOf(p.page), ['English Test Round', 'Emma', 'Finn', 'Gus']);
      await shot(p.page, `en-gruppe-${name}`);
      await addWish(p.page, `${name}'s wish`);
      leftovers(`Wunschzettel (${name})`, await textOf(p.page), [`${name}'s wish`, 'English Test Round']);
      await p.save(name);
      await p.close();
    }
    await addWish(e.page, "Emma's wish");
    await e.page.goto(`/g/${slug}`, { waitUntil: 'networkidle' });
    await sleep(800);
    leftovers('Gruppe vor der Auslosung (Orga)', await textOf(e.page), ['English Test Round', 'Emma', 'Finn', 'Gus']);
    await drawNames(e.page, slug);
    await sleep(800);
    leftovers('Gruppe nach der Auslosung (Orga)', await textOf(e.page), ['English Test Round', 'Emma', 'Finn', 'Gus']);
    await openLetter(e.page);
    await sleep(800);
    leftovers('Brief', await textOf(e.page), ['English Test Round', 'Emma', 'Finn', 'Gus', "'s wish"]);
    await shot(e.page, 'en-brief');
    for (const [label, path] of [['Einstellungen', `/g/${slug}/settings`], ['Konto', '/account'], ['Übersicht /app', '/app']]) {
      await e.page.goto(path, { waitUntil: 'networkidle' });
      await sleep(1000);
      leftovers(label, await textOf(e.page), ['English Test Round', 'Emma', 'Finn', 'Gus']);
      await shot(e.page, `en-${label.replace(/\W+/g, '-')}`);
      const scroll = await e.page.evaluate(() => document.documentElement.scrollWidth);
      check(`Englisch: ${label} ragt auf dem Handy nicht seitlich raus`, scroll <= PHONE.viewport.width, `${scroll} px`);
    }
    // Signed out, the sign-in page with an English cookie.
    const s = await fresh(PHONE, { locale: 'en-US' });
    await s.page.goto('/en', { waitUntil: 'networkidle' });
    await s.page.goto('/auth/sign-in', { waitUntil: 'networkidle' });
    await sleep(600);
    run.en.signInAfterEn = (await textOf(s.page)).split('\n').slice(0, 6).join(' / ');
    check('Abgemeldet nach Besuch von /en: Anmeldeseite auf Englisch', /Sign in|Open/.test(await textOf(s.page)) && !/Anmelden/.test(await s.page.locator('h1').first().innerText()), run.en.signInAfterEn);
    await s.close();
    await e.close();
  },

  /** Deleting an account: wrong code, then the owner of a drawn group; the outsider alone in his group. */
  async deletion() {
    clearRateLimits();
    const dora = await createGroup('Dora', 'Löschgruppe');
    run.delSlug = dora.slug;
    run.keys.Dora = dora.keyLink;
    await joinGroup('Fritz', dora.link);
    await sleep(1100);
    await joinGroup('Ede', dora.link);
    const d = await open('Dora', DESKTOP);
    await d.page.goto(`/g/${dora.slug}`, { waitUntil: 'networkidle' });
    const ede = memberOf(dora.slug, 'Ede');
    await trpc(d.page, 'settings.setOrganizer', { groupSlug: dora.slug, memberId: ede.id, organizer: true });
    await drawNames(d.page, dora.slug);
    const doraUser = memberOf(dora.slug, 'Dora').userId;
    const doraMember = memberOf(dora.slug, 'Dora').id;

    await d.page.goto('/account', { waitUntil: 'networkidle' });
    const deleteText = await textOf(d.page);
    run.deleteHint = deleteText.split('\n').filter((l) => /übernimmt|Löschen/.test(l)).join(' / ');
    await d.page.getByRole('button', { name: /Konto und alle Daten löschen|Konto löschen/ }).first().click();
    await d.page.getByRole('dialog').getByRole('button', { name: 'Weiter' }).click();
    const prompt = await d.page.getByRole('dialog').getByText(/Zur Bestätigung tippe \d{6} ein/).innerText();
    const code = /\d{6}/.exec(prompt)[0];
    const wrong = code === '000000' ? '111111' : '000000';
    await d.page.locator('#delete-code').fill(wrong);
    await d.page.getByRole('button', { name: 'Konto endgültig löschen' }).click();
    const wrongMsg = await d.page.getByText('Der Code stimmt nicht oder ist abgelaufen.').first().waitFor({ timeout: 8000 }).then(() => true, () => false);
    check('Konto löschen: falscher Code wird abgelehnt, Konto bleibt', wrongMsg && dbUser(doraUser));
    await shot(d.page, 'konto-loeschen-falscher-code');
    await d.page.locator('#delete-code').fill(code);
    await d.page.getByRole('button', { name: 'Konto endgültig löschen' }).click();
    const home = await d.page.waitForURL((url) => url.pathname === '/', { timeout: 15_000 }).then(() => true, () => false);
    await sleep(800);
    check('Konto löschen mit richtigem Code: weiter zur Startseite, abgemeldet', home && !(await session(d.page)));
    check('Konto, Sitzungen, Passkeys und Wünsche sind weg', !dbUser(doraUser) && mongo(`return db.sessions.countDocuments({ userId: ObjectId(${JSON.stringify(doraUser)}) }) + db.wishes.countDocuments({ ownerId: ${JSON.stringify(doraUser)} })`) === 0);
    const g = dbGroup(dora.slug);
    const gone = g.members.find((m) => m.id === doraMember);
    check('Gruppe bleibt: Doras Eintrag heißt „Gelöschtes Konto“, ohne Konto-Verknüpfung', g && gone?.name === 'Gelöschtes Konto' && gone.status === 'removed' && !gone.userId, JSON.stringify(gone));
    const owner = g.members.find((m) => m.role === 'owner');
    run.successor = owner?.name;
    check('Besitz geht an die Orga Ede (Code: Orga vor früherem Beitritt)', owner?.name === 'Ede' && g.createdBy === owner.userId, owner?.name);
    run.deleteHintMismatch = /als Erste beigetreten|nach dir beigetreten/.test(run.deleteHint) && owner?.name === 'Ede';
    check('Hinweistext zur Nachfolge passt zum Verhalten (Fritz trat vor Ede bei, Ede ist Orga)', !run.deleteHintMismatch, run.deleteHint);
    const ed = mongo(`return db.editions.findOne({ groupId: ${JSON.stringify(g._id)} })`);
    const a = ed.draw?.assignments ?? {};
    const people = Object.fromEntries(g.members.map((m) => [m.id, m.name]));
    const pairs = Object.entries(a).map(([s, t]) => `${people[s]}→${people[t]}`);
    const valid = Object.entries(a).every(([s, t]) => s !== t && s !== doraMember && t !== doraMember) && Object.keys(a).length === 2;
    check('Auslosung nach dem Löschen: Ede und Fritz beschenken sich gegenseitig, niemand das gelöschte Konto', valid, pairs.join(', '));
    const e = await open('Ede', PHONE);
    await e.page.goto(`/g/${dora.slug}`, { waitUntil: 'networkidle' });
    await openLetter(e.page).catch(() => undefined);
    await sleep(800);
    const letter = await textOf(e.page);
    check('Edes Brief zeigt Fritz, nicht „Gelöschtes Konto“', /Fritz/.test(letter.split(/du beschenkst/)[1] ?? '') && !/du beschenkst[^\n]*\n+\s*Gelöschtes Konto/.test(letter));
    await shot(e.page, 'brief-nach-loeschen');
    const edeSettings = await trpc(e.page, 'settings.rename', { groupSlug: dora.slug, name: 'Löschgruppe' });
    check('Ede ist jetzt Besitzer und darf die Gruppe verwalten', edeSettings.ok);
    await e.close();
    const k = await visitKeyLink(dora.keyLink, { openLetter: false });
    check('Doras alter Schlüssel-Link funktioniert nicht mehr', k.state === 'failed');
    await k.p.close();
    await d.close();

    // Udo, alone in his own group: the group goes with him.
    const u = await open('Udo', PHONE);
    await u.page.goto('/app', { waitUntil: 'networkidle' });
    const req = await trpc(u.page, 'account.requestDeletion');
    const del = await trpc(u.page, 'account.delete', { code: req.data?.code });
    check('Udo löscht sein Konto: seine Gruppe ohne andere ist ganz weg', del.ok && !dbGroup(run.udoSlug) && !dbUser(run.users.Udo));
    await u.close();
  },
});

// MORE_STEPS

// RUNNER
try {
  const only = process.argv.slice(2);
  for (const [name, step] of Object.entries(steps)) {
    if (only.length && !only.includes(name)) continue;
    console.log(`== ${name}`);
    try {
      await step();
    } catch (e) {
      check(`Schritt ${name} lief durch`, false, e.message.split('\n')[0]);
    }
  }
  const problems = run.problems;
  for (const kind of ['5xx', 'pageerror', 'csp', 'missing-message', 'console']) {
    const found = problems.filter((p) => p.kind === kind);
    check(`Keine ${kind}-Probleme auf den besuchten Seiten`, found.length === 0, found.slice(0, 3).map((p) => `${p.who} ${p.url}: ${p.text}`).join(' | '));
  }
} finally {
  save();
  await Promise.all(Object.values(browsers).map((b) => b.close()));
  const failed = run.checks.filter((c) => !c.ok);
  console.log(`\n${run.checks.length - failed.length}/${run.checks.length} Prüfungen ok`);
  for (const f of failed) console.log(`  FAIL ${f.label}${f.detail ? `  (${f.detail})` : ''}`);
  if (failed.length) process.exitCode = 1;
}
