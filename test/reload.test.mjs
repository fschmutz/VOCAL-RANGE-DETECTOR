import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { reloadLatest } from '../js/reload.js';

/** A registration whose update() finds a new worker, already in `state`, or none. */
function registration(state, slot = 'installing') {
  const seen = { updates: 0, unregistered: 0 };
  const heard = [];
  const worker = state && { state, addEventListener: (_type, fn) => heard.push(fn) };
  return {
    seen,
    installing: null,
    waiting: null,
    async update() { seen.updates++; if (worker) this[slot] = worker; },
    async unregister() { seen.unregistered++; },
    becomes(next) { worker.state = next; heard.forEach((fn) => fn()); }
  };
}
const later = () => new Promise((done) => setImmediate(done));

test('the reload button waits until the new build is stored, then loads it', async () => {
  for (const [slot, end] of [['installing', 'activated'], ['waiting', 'activated'], ['installing', 'redundant']]) {
    const reg = registration('installing', slot);
    let reloads = 0;
    const pressed = reloadLatest({ getRegistration: async () => reg }, { reload: () => { reloads++; } });
    await later();
    for (const step of ['installed', 'activating']) { reg.becomes(step); await later(); }
    assert.deepEqual([reg.seen.updates, reloads], [1, 0], 'the page was loaded before the new files were there');
    reg.becomes(end);
    await later();
    assert.equal(reloads, 1, `${end}: the page waits for the time limit`);
    await pressed;
    assert.equal(reg.seen.unregistered, 0, 'without its worker the page comes from the browser cache');
  }
});

test('the reload button always loads the page: nothing new, no network, no service worker', async () => {
  const offline = { ...registration(), update: async () => { throw new TypeError('Failed to fetch'); } };
  const cases = {
    'nothing new': { getRegistration: async () => registration() },
    'already active': { getRegistration: async () => registration('activated') },
    'no network': { getRegistration: async () => offline },
    'no worker yet': { getRegistration: async () => undefined },
    'service workers blocked': { getRegistration: async () => { throw new Error('SecurityError'); } },
    'service workers unknown': null
  };
  for (const [name, workers] of Object.entries(cases)) {
    let reloads = 0;
    await reloadLatest(workers, { reload: () => { reloads++; } });
    assert.equal(reloads, 1, name);
  }
  assert.equal(offline.seen.unregistered, 0, 'offline, the stored game must open again');
});

test('the reload button does not wait for a server that stopped answering', { timeout: 5000 }, async () => {
  const never = new Promise(() => {});
  const stuck = {
    'sw.js': { ...registration(), update: () => never },
    'a file of the new build': registration('installing')
  };
  for (const [name, reg] of Object.entries(stuck)) {
    let reloads = 0;
    await reloadLatest({ getRegistration: async () => reg }, { reload: () => { reloads++; } }, 20);
    assert.equal(reloads, 1, name);
  }
});

test('both buttons use it, and no page script touches the workers or caches of the site', () => {
  const js = new URL('../js/', import.meta.url);
  const source = (name) => readFileSync(new URL(name, js), 'utf8');
  assert.match(source('app.js'), /function pressReload\(\) \{[^}]*\n  return reloadLatest\(\);\n\}/);
  for (const id of ['reloadBtn', 'reloadFoot']) {
    assert.ok(source('app.js').includes(`el.${id}.addEventListener('click', pressReload);`), id);
  }
  for (const name of readdirSync(js)) {
    assert.doesNotMatch(source(name), /getRegistrations|\.unregister\(|\bcaches\b/, `js/${name}: the other games share them`);
  }
});
