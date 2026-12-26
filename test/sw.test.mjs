import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const root = new URL('../', import.meta.url);
const sw = readFileSync(new URL('sw.js', root), 'utf8');
const shell = new Set([...sw.matchAll(/'\.\/([^']*)'/g)].map((m) => m[1]));
const CACHE = sw.match(/^const CACHE = '([^']+)';$/m)[1];

/** Runs sw.js against stand-ins. `names` are the caches already on the origin. */
function startWorker(names = []) {
  const handlers = {};
  const seen = { added: [], asked: [], skipped: 0, names: new Set(names) };
  const cache = { addAll: async (requests) => { seen.added = requests; }, put: () => {} };
  runInNewContext(sw, {
    self: {
      addEventListener: (type, fn) => { handlers[type] = fn; },
      skipWaiting: () => { seen.skipped++; },
      clients: { claim: () => {} },
      location: { origin: 'https://x.test' }
    },
    caches: {
      open: async () => cache,
      match: async () => undefined,
      keys: async () => [...seen.names],
      delete: async (name) => seen.names.delete(name)
    },
    URL,
    fetch: async (_req, init) => { seen.asked.push(init?.cache); return { ok: false }; },
    Request: class { constructor(url, init) { this.url = url; this.cache = init?.cache; } }
  });
  const run = async (type, event = {}) => {
    let done;
    handlers[type]({ ...event, waitUntil: (p) => { done = p; }, respondWith: (p) => { done = p; } });
    await done;
  };
  return { seen, run };
}

test('every js module is precached by the service worker (offline play)', () => {
  for (const f of readdirSync(new URL('js/', root)).filter((n) => n.endsWith('.js'))) {
    assert.ok(shell.has('js/' + f), `js/${f} is missing from SHELL in sw.js`);
  }
});

test('every precached path exists', () => {
  for (const p of shell) {
    if (p === '') continue;
    assert.doesNotThrow(() => readFileSync(new URL(p, root)), `sw.js precaches missing ${p}`);
  }
});

test('what the service worker stores is never an unchecked copy of the browser cache', async () => {
  const { seen, run } = startWorker();
  await run('install');
  assert.equal(seen.skipped, 1, 'the reload button waits for a build that takes over at once');
  assert.equal(seen.added.length, shell.size);
  for (const r of seen.added) assert.equal(r.cache, 'reload', `${r.url ?? r} may come from the browser cache`);

  await run('fetch', { request: { method: 'GET', url: 'https://x.test/?x=1' } });
  assert.deepEqual(seen.asked, ['no-cache'], 'a page outside SHELL is stored without asking the server');
});

/** Caches of the games on the same origin, and one with fach- inside its name. */
const OTHERS = [
  'flash-v8', 'racc-v5', 'dp-v3', 'arcade-v4', 'my-fach-v1',
  'deonto-flash-2026.09.07.3', 'physique-flash-v3', 'english-flash-v3'
];

test('a new build deletes the old caches of this app and no other', async () => {
  const old = ['fach-v1', 'fach-v5', 'fach-2026.12.25.1'];
  const { seen, run } = startWorker([...OTHERS, ...old, CACHE]);
  await run('activate');
  assert.deepEqual([...seen.names], [...OTHERS, CACHE]);
});

test('every release has its own cache, or the reload button would find nothing new', () => {
  const app = readFileSync(new URL('js/version.js', root), 'utf8').match(/APP_VERSION = '([^']+)'/)[1];
  assert.equal(CACHE, `fach-${app}`);
  assert.equal(JSON.parse(readFileSync(new URL('version.json', root), 'utf8')).version, app);
});
