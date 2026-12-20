// Changer VERSION à chaque modification, sinon les téléphones gardent l'ancienne version.
const VERSION = 'hbx-v0.2.0';
const FICHIERS = ['./', 'index.html', 'core.js', 'genetique.js', 'sync.js', 'app.js', 'manifest.json', 'icon.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FICHIERS))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== VERSION).map(n => caches.delete(n))))); self.clients.claim(); });
// Réseau d'abord (fichiers de l'appli revalidés à chaque fois), cache en secours pour jouer hors ligne
self.addEventListener('fetch', e => {
  const local = e.request.method === 'GET' && new URL(e.request.url).origin === self.location.origin;
  if (!local) return; // le script de sauvegarde et les cartes passent sans le cache
  e.respondWith(fetch(new Request(e.request.url, { cache: 'no-cache', credentials: 'same-origin' })).then(r => {
    if (r.status === 200) { const copie = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copie)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
