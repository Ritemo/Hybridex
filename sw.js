// Changer VERSION (et le ?v= des scripts dans index.html) à chaque modification,
// sinon les téléphones gardent l'ancienne version.
const VERSION = 'hbx-v3.4.1';
const V = '?v=3.4.1';
const FICHIERS = ['./', 'index.html', 'manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png'].concat(
  ['core.js', 'contenu.js', 'genetique.js', 'croisement.js', 'dessin.js', 'partie.js', 'succes.js', 'carte.js', 'combat.js', 'objectifs.js', 'sync.js', 'musique.js', 'app.js'].map(f => f + V));
// cache: 'reload' : on va chercher les fichiers sur le serveur, jamais dans le cache du navigateur
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: 'reload' }))))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== VERSION).map(n => caches.delete(n))))); self.clients.claim(); });
// Réseau d'abord (fichiers de l'appli revalidés à chaque fois), cache en secours pour jouer hors ligne
self.addEventListener('fetch', e => {
  const local = e.request.method === 'GET' && new URL(e.request.url).origin === self.location.origin;
  if (!local) return; // la carte, les tuiles et le script de sauvegarde passent sans le cache
  e.respondWith(fetch(new Request(e.request.url, { cache: 'no-cache', credentials: 'same-origin' })).then(r => {
    if (r.status === 200) { const copie = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copie)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
// Toucher la notification « œuf prêt » ouvre l'appli
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => l.length ? l[0].focus() : self.clients.openWindow('./')));
});
