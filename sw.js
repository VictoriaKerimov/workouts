// Keeps the app working without internet. It asks the network first, so an update shows the next time the app opens online.
const CACHE = 'workouts-1';
const FILES = ['./', 'index.html', 'manifest.json', 'css/themes.css', 'css/app.css', 'fonts/nunito-latin.woff2', 'img/app-180.png', 'img/app-512.png',
  ...['activities', 'app', 'body', 'connect', 'custom', 'data', 'dates', 'figure', 'harder', 'history', 'muscles', 'names', 'poses', 'screens', 'search', 'sound', 'store', 'sync', 'themes', 'training', 'upgrade', 'view', 'wishes'].map((f) => `js/${f}.js`)];

self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('workouts-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });

/* The network gets three seconds; after that, or offline, the saved copy is used. */
async function answer(request) {
  const cache = await caches.open(CACHE), saved = await cache.match(request, { ignoreSearch: true });
  const network = fetch(request, { cache: 'no-cache' }).then((r) => { if (r.ok) cache.put(request, r.clone()); return r; });
  if (!saved) return network;
  network.catch(() => {});
  return Promise.race([network.catch(() => saved), new Promise((done) => { setTimeout(() => done(saved), 3000); })]);
}
self.addEventListener('fetch', (e) => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(answer(e.request)); });
