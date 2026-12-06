// Runs after `next build` (pnpm build): swaps 'unsafe-inline' in the CSP's script-src for the SHA-256 of every inline
// script the build emits, so an injected inline script can't run. The hashes only exist once the build is done
// (Turbopack's per-page bootstrap lists that build's chunks), so this patches .next/routes-manifest.json, the only place
// the next.config.js headers end up. Fails the build when a page holds a script it can't account for.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
// Next's own builders, so the bootstrap text matches what _document.js renders byte for byte.
const { getTurbopackChunkGroupBootstrap } = require('next/dist/server/get-page-files');
const { htmlEscapeJsonString } = require('next/dist/shared/lib/htmlescape');

const NEXT_DIR = '.next';
const MANIFEST = join(NEXT_DIR, 'routes-manifest.json');
const FALLBACK = "script-src 'self' 'unsafe-inline'";
const INLINE_SCRIPT = /<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g;

const fail = (message) => {
  console.error(`csp-hashes: ${message}`);
  process.exit(1);
};
const sha256 = (text) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`;
const filesUnder = (dir, name) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && name(entry.name))
    .map((entry) => join(entry.parentPath, entry.name));

// Turbopack's bootstrap for every page, from the per-page build manifests.
const manifests = filesUnder(join(NEXT_DIR, 'server', 'pages'), (name) => name === 'build-manifest.json').map((file) =>
  JSON.parse(readFileSync(file, 'utf8'))
);
const params = Object.assign({}, ...manifests.map((m) => m.pagesChunkGroupBootstrapParams ?? {}));
const chunkLoadingGlobal = manifests.find((m) => m.chunkLoadingGlobal)?.chunkLoadingGlobal;
if (!chunkLoadingGlobal) fail('no Turbopack bootstrap in the build manifests (not a Turbopack production build?)');
const bootstraps = new Set(
  Object.keys(params)
    .filter((page) => page !== '/_app')
    .map((page) => getTurbopackChunkGroupBootstrap(params, chunkLoadingGlobal, ['/_app', page]))
    .filter(Boolean)
    .map((text) => sha256(htmlEscapeJsonString(text)))
);

// Every other inline script, from the prerendered pages: the theme and language scripts in _document.tsx. A bootstrap
// found here must already be one computed above, else the computation is off and dynamic pages would break.
const own = new Set();
for (const file of filesUnder(join(NEXT_DIR, 'server'), (name) => name.endsWith('.html'))) {
  for (const [, attrs, body] of readFileSync(file, 'utf8').matchAll(INLINE_SCRIPT)) {
    if (/type="application\/(ld\+)?json"/.test(attrs)) continue;
    const hash = sha256(body);
    if (body.includes(`globalThis[${JSON.stringify(chunkLoadingGlobal)}]`)) {
      if (!bootstraps.has(hash)) fail(`${file}: Turbopack bootstrap doesn't match the one computed from the manifests`);
    } else own.add(hash);
  }
}
if (own.size === 0) fail('no inline scripts of our own found in the prerendered pages');

const routes = JSON.parse(readFileSync(MANIFEST, 'utf8'));
const csp = routes.headers.flatMap((rule) => rule.headers).find((header) => header.key === 'Content-Security-Policy');
if (!csp?.value.includes(FALLBACK)) fail(`expected "${FALLBACK}" in the CSP of ${MANIFEST}`);
const hashes = [...own, ...bootstraps].sort();
csp.value = csp.value.replace(FALLBACK, `script-src 'self' ${hashes.join(' ')}`);
writeFileSync(MANIFEST, JSON.stringify(routes));
console.log(`csp-hashes: script-src allows ${own.size} own and ${bootstraps.size} Turbopack inline scripts, no 'unsafe-inline'`);
