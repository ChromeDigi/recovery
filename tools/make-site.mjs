// Makes the folder that gets published, with a service worker that carries a
// new build name every time. The host runs it at every publish, so nobody has
// to remember a version number. It never changes the app's own files.
//   node tools/make-site.mjs <app folder> <output folder>
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const [from = 'app', to = '_site'] = process.argv.slice(2);
const isRoot = path.resolve(from) === process.cwd();

// Made here, so a stray copy in the app folder is ignored.
const MADE = new Set(['sw.js', 'version.json']);
// When the app sits at the top of the repo, these stay out of the public site.
const PRIVATE = new Set(['docs', 'tests', 'test', 'tools', 'api', 'scripts', 'reference', 'package.json',
  'package-lock.json', 'vercel.json', 'netlify.toml', 'firebase.json', 'firestore.rules', 'storage.rules']);
// Published, but not saved on the phone: they need a connection.
const ONLINE_ONLY = /\.(mp4|webm|mov|map)$/i;
// The line that loads update.js. The published copy also says which build the page is from.
const TAG = /<script(?=[^>]*\bsrc=["']?[^"'>]*\bupdate\.js)/i;

const files = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(path.join(from, dir), { withFileTypes: true })) {
    const rel = path.posix.join(dir, entry.name);
    if (path.resolve(from, rel) === path.resolve(to)) continue;
    if (entry.name === 'node_modules' || (entry.name.startsWith('.') && entry.name !== '.well-known')) continue;
    if (isRoot && dir === '' && (PRIVATE.has(entry.name) || /\.md$/i.test(entry.name))) continue;
    if (entry.isDirectory()) walk(rel);
    else if (entry.isFile() && !MADE.has(rel)) files.push(rel);
  }
})('');
files.sort();

const stop = why => { console.error('make-site: ' + why); process.exit(1); };
if (!files.includes('index.html')) stop(`no index.html in "${from}"`);
if (!files.includes('update.js')) stop(`no update.js in "${from}", so phones would never update`);
if (!TAG.test(fs.readFileSync(path.join(from, 'index.html'), 'utf8'))) stop('index.html does not load update.js, so phones would never update');
if (path.resolve(to) === path.resolve(from) || process.cwd().startsWith(path.resolve(to))) stop('the output folder must be a separate one');

const sha = data => createHash('sha256').update(data).digest('hex');
const now = new Date().toISOString();
const build = now.slice(0, 16).replace('T', '.').replace(':', '') + '-'
  + sha(files.map(f => f + sha(fs.readFileSync(path.join(from, f)))).join()).slice(0, 7);
const commit = (process.env.GITHUB_SHA || process.env.VERCEL_GIT_COMMIT_SHA || process.env.COMMIT_REF || 'local').slice(0, 7);

fs.rmSync(to, { recursive: true, force: true });
const sums = {};
let bytes = 0;
for (const f of files) {
  let data = fs.readFileSync(path.join(from, f));
  if (/\.html?$/i.test(f)) data = Buffer.from(data.toString('utf8').replace(TAG, `<script data-build="${build}"`));
  fs.mkdirSync(path.dirname(path.join(to, f)), { recursive: true });
  fs.writeFileSync(path.join(to, f), data);
  if (ONLINE_ONLY.test(f)) continue;
  sums[encodeURI(f).replace(/#/g, '%23').replace(/\?/g, '%3F')] = sha(data);
  bytes += data.length;
}

const SW = String.raw`/* Made by tools/make-site.mjs at every publish. Don't edit.
   This worker takes over as soon as its files are in, but goes on serving the
   version people are using until it is a good moment to switch: at a launch,
   or when the page says so (update.js). Leaving that to the browser's own
   "waiting" step mixes two versions when a page loads at the wrong moment. */
const BUILD = __BUILD__;
const FILES = __FILES__;

/* Apps on the same address (name.github.io/one, name.github.io/two) share
   their storage, so every name starts with this app's own path. */
const SCOPE = new URL(self.registration.scope).pathname;
const PREFIX = 'app:' + SCOPE + ':';
const STATE = PREFIX + 'state', STATE_URL = SCOPE + '__app-state';

/* Which version is being served. Kept in storage: a worker can be stopped
   and started again at any moment. */
let current = null;
async function readCurrent() {
  if (current) return current;
  const r = await (await caches.open(STATE)).match(STATE_URL);
  return current = r ? await r.text() : null;
}
async function useNew() {
  const old = await readCurrent();
  if (old === BUILD) return;
  await (await caches.open(STATE)).put(STATE_URL, new Response(BUILD));
  current = BUILD;
  if (old) await caches.delete(PREFIX + old);
}
const windows = async () => (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
  .filter(c => new URL(c.url).pathname.startsWith(SCOPE));

const sum = async r => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await r.arrayBuffer()))]
  .map(b => b.toString(16).padStart(2, '0')).join('');

/* A file the phone already has is copied over. Only changed ones download. */
async function keep(cache, olds, f) {
  for (const old of olds) {
    const hit = await old.match(f);
    if (hit && await sum(hit.clone()) === FILES[f]) return cache.put(f, hit);
  }
  const r = await fetch(new Request(f, { cache: 'reload' }));
  if (!r.ok) throw new Error(f + ' ' + r.status);
  /* Right after a publish the host can still hand out an old file: stop, and
     the page tries again. A phone never gets half of one version. */
  if (await sum(r.clone()) !== FILES[f]) throw new Error(f + ' is not the new version yet');
  return cache.put(f, new Response(await r.arrayBuffer(),
    { headers: { 'content-type': r.headers.get('content-type') || 'application/octet-stream' } }));
}

self.addEventListener('install', e => e.waitUntil((async () => {
  const names = (await caches.keys()).filter(k => k.startsWith(PREFIX) && k !== STATE);
  const olds = await Promise.all(names.map(k => caches.open(k)));
  const cache = await caches.open(PREFIX + BUILD);
  const todo = Object.keys(FILES);
  const next = async () => { while (todo.length) await keep(cache, olds, todo.shift()); };
  await Promise.all([next(), next(), next(), next(), next(), next()]);
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  const serving = await readCurrent();
  if (!serving || !(await caches.has(PREFIX + serving))) await useNew();
  const wanted = new Set([STATE, PREFIX + BUILD, PREFIX + await readCurrent()]);
  for (const k of await caches.keys()) if (k.startsWith(PREFIX) && !wanted.has(k)) await caches.delete(k);
  /* The first version of this app (Dec 29, 2026) kept its files under this name. */
  await caches.delete('recovery-v1');
  await self.clients.claim();
})()));

/* Another app on this address can clear every saved file. Put back what is
   missing, or the app would stop opening offline until the next publish. */
let filling = null;
const refill = () => filling || (filling = (async () => {
  if ((await readCurrent() || BUILD) !== BUILD) return;
  await useNew();
  const cache = await caches.open(PREFIX + BUILD);
  if (!(await (await caches.open(STATE)).match(STATE_URL))) await (await caches.open(STATE)).put(STATE_URL, new Response(BUILD));
  for (const f of Object.keys(FILES)) if (!(await cache.match(f))) await keep(cache, [], f);
})().catch(() => {}).finally(() => { filling = null; }));

self.addEventListener('message', e => {
  const type = e.data && e.data.type;
  if (type === 'newest?') e.waitUntil(refill());
  if (type === 'newest?' && e.source) e.source.postMessage({ type: 'newest', build: BUILD });
  if (type === 'use-new') e.waitUntil(useNew().then(async () => {
    if (e.ports[0]) e.ports[0].postMessage('done');
    for (const c of await windows()) c.postMessage({ type: 'newest', build: BUILD });
  }));
});

/* The app's own files come from the phone. Everything else (server calls,
   databases, videos, version.json) goes to the network and is never kept. */
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url), p = url.pathname;
  if (req.method !== 'GET' || url.origin !== location.origin || !p.startsWith(SCOPE) || req.headers.has('range')) return;
  if (p === SCOPE + 'version.json') return;
  e.respondWith((async () => {
    const page = req.mode === 'navigate';
    /* A launch, with the app open nowhere else: the best moment to switch. */
    if (page && await readCurrent() !== BUILD) {
      const mine = [e.clientId, e.resultingClientId, e.replacesClientId];
      if (!(await windows()).some(c => !mine.includes(c.id))) await useNew();
    }
    const cache = await caches.open(PREFIX + (await readCurrent() || BUILD));
    for (const x of page ? [p, p + 'index.html', p + '.html'] : [p]) {
      const hit = await cache.match(x);
      if (hit) return hit;
    }
    try { return await fetch(req); }
    catch (err) { const home = page && await cache.match('index.html'); if (home) return home; throw err; }
  })());
});
`;

fs.writeFileSync(path.join(to, 'sw.js'), SW
  .replace('__BUILD__', () => JSON.stringify(build))
  .replace('__FILES__', () => JSON.stringify(sums, null, 1)));
fs.writeFileSync(path.join(to, 'version.json'), JSON.stringify({ build, commit, date: now }) + '\n');

const mb = bytes / 1048576;
console.log(`make-site: build ${build}, ${files.length} files, ${mb.toFixed(1)} MB saved on the phone`);
if (mb > 50) console.warn('make-site: WARNING, over 50 MB. Shrink pictures, or add big files to ONLINE_ONLY.');
