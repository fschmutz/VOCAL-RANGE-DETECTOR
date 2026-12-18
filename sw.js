const CACHE = 'fach-v5';
const SHELL = [
  './',
  './index.html',
  './404.html',
  './css/app.css',
  './css/fonts.css',
  './js/app.js',
  './js/classify.js',
  './js/i18n.js',
  './js/pitch-worklet.js',
  './js/timbre.js',
  './js/version.js',
  './favicon.svg',
  './manifest.webmanifest',
  './fonts/R70BjzAei_CDNLfgZxrW6wrZOF2WX5KZmA.woff2',
  './fonts/R70BjzAei_CDNLfgZxrW6wrZOF2WX5yZmF2a.woff2',
  './fonts/_6_7ED73Uf-2WfU2LzycEbAimC0.woff2',
  './fonts/_6_7ED73Uf-2WfU2LzycEbAsmC0PSQ.woff2',
  './fonts/aFTQ7PxzY382XsXX63LUYJSESKjEXw.woff2',
  './fonts/aFTQ7PxzY382XsXX63LUYJSKSKg.woff2',
  './fonts/aFTQ7PxzY382XsXX63LUYJT2SKjEXw.woff2',
  './fonts/aFTQ7PxzY382XsXX63LUYJTkSKjEXw.woff2'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.pathname.endsWith('/version.json')) {
    event.respondWith(fetch(req, { cache: 'no-store' }).catch(() => caches.match(req)));
    return;
  }
  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok && url.origin === self.location.origin) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => caches.match('./index.html'));
    })
  );
});
