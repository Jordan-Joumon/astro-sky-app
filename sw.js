// Astro Sky App V2 service worker: app shell cache, network first for data
const V = 'astro-v2-27';
const SHELL = ['./', 'index.html', 'skymap/cat/cat.json', 'assets/splash.webp', 'assets/splash.jpg', 'assets/ic/day.png', 'assets/ic/night.png', 'assets/ic/tip_active.png', 'assets/ic/tip_passive.png', 'assets/ic/sunrise.png', 'assets/ic/sunset.png', 'assets/ic/moonrise.png', 'assets/ic/moonset.png', 'assets/ic/lines.png', 'assets/ic/names.png', 'assets/ic/grid.png', 'assets/ic/calibrate.png', 'assets/ic/vr.png', 'css/boards.css', 'css/app.css', 'js/app.js', 'js/sky.js', 'js/moonphase.js', 'js/nightarc.js', 'js/miniplanets.js', 'js/community.js', 'js/wire.js', 'js/weather2.js', 'js/tonight2.js', 'js/islandmap.js', 'assets/lp/grid.json', 'assets/lp/lp_mru.png', 'assets/lp/lp_rod.png', 'js/astronomy.browser.min.js', 'js/supabase.js', 'manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const keep = r => { if (r && r.ok) { const c = r.clone(); caches.open(V).then(ca => ca.put(e.request, c)); } return r; };
  const net = () => fetch(e.request).then(keep), old = () => caches.match(e.request);
  // pictures: from the phone first (instant), pages: newest version, but never wait more than 1.2 s if a saved one exists
  if (/\.(webp|jpg|jpeg|png|woff2?)$/.test(u.pathname)) return e.respondWith(old().then(r => r || net()));
  if (e.request.mode === 'navigate') return e.respondWith(old().then(o => !o ? net() : Promise.race([net().catch(() => o), new Promise(ok => setTimeout(() => ok(o), 1200))])));
  e.respondWith(net().catch(old));
});

// push notifications: Astro Sky App icon, tap opens the right screen
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (er) { d = { title: 'Astro Sky App', body: e.data ? e.data.text() : '' }; }
  const url = new URL(d.url || './', self.registration.scope).href;
  e.waitUntil(self.registration.showNotification(d.title || 'Astro Sky App', {
    body: d.body || '', icon: 'icon-192.png', badge: 'assets/ic/badge.png', tag: d.tag || undefined, renotify: !!d.tag, data: { url },
    actions: d.actions || []
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.action === 'later') ? null : (e.notification.data && e.notification.data.url) || self.registration.scope;
  if (!url) return;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    for (const w of ws) if (w.url.startsWith(self.registration.scope)) { w.focus(); return w.navigate ? w.navigate(url) : null; }
    return self.clients.openWindow(url);
  }));
});
self.addEventListener('pushsubscriptionchange', e => { /* the app re-registers on next open (Push.sync) */ });
