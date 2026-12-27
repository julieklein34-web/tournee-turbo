// Garde tout le jeu sur le téléphone : il s'ouvre sans connexion. Version et liste sont remplies à la mise en ligne.
const V = 'tournee-__VERSION__', F = [/*__FICHIERS__*/];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(['./', ...F].map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('tournee-') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))); });
