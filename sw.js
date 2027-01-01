// Astro Sky App V2 service worker: app shell cache, network first for data
const V = 'astro-v2-51';
const SHELL = ['./', 'index.html', 'js/i18n.js', 'js/fr.js', 'legal/fr/confidentialite.html', 'legal/fr/conditions.html', 'skymap/cat/cat.json', 'js/places.js', 'assets/splash.webp', 'assets/splash.jpg', 'assets/i/day-mode.svg', 'explore/three.module.min.js', 'skymap/vrplanets.js', 'assets/i/explore.svg', 'assets/i/center-on-object.svg', 'assets/i/best-time-star.svg', 'assets/i/discover.svg', 'assets/i/full-moon.svg', 'assets/i/tonight.svg', 'assets/i/night-mode.svg', 'assets/i/tooltip-active.svg', 'assets/i/tooltip-closed.svg', 'assets/i/sunrise.svg', 'assets/i/sunset.svg', 'assets/i/moonrise.svg', 'assets/i/moonset.svg', 'assets/i/constellation-lines.svg', 'assets/i/names-Aa.svg', 'assets/i/grid.svg', 'assets/i/calibrate.svg', 'assets/i/vr-headset.svg', 'assets/i/blocked-members.svg', 'assets/i/children.svg', 'assets/i/cloud-high.svg', 'assets/i/cloud-low.svg', 'assets/i/cloud-mid.svg', 'assets/i/company.svg', 'assets/i/conjunction.svg', 'assets/i/credits.svg', 'assets/i/data-sources.svg', 'assets/i/delete-account.svg', 'assets/i/download-data.svg', 'assets/i/edit-bio.svg', 'assets/i/filter.svg', 'assets/i/forum.svg', 'assets/i/ground.svg', 'assets/i/images.svg', 'assets/i/info.svg', 'assets/i/iss-satellite.svg', 'assets/i/law.svg', 'assets/i/likes.svg', 'assets/i/lunar-partial.svg', 'assets/i/lunar-penumbral.svg', 'assets/i/open-source.svg', 'assets/i/planet-jupiter.svg', 'assets/i/planet-mars.svg', 'assets/i/planet-mercury.svg', 'assets/i/planet-neptune.svg', 'assets/i/planet-saturn.svg', 'assets/i/planet-uranus.svg', 'assets/i/planet-venus.svg', 'assets/i/privacy-shield.svg', 'assets/i/report-clear.svg', 'assets/i/report-cloudy.svg', 'assets/i/report-partly.svg', 'assets/i/safety.svg', 'assets/i/secure-storage.svg', 'assets/i/supermoon.svg', 'assets/i/terms.svg', 'assets/i/view-options.svg', 'assets/i/social-facebook.png', 'assets/i/social-instagram.png', 'assets/i/social-tiktok.png', 'assets/i/social-whatsapp.png', 'assets/i/social-youtube.png', 'css/boards.css', 'css/app.css', 'css/clean.css', 'js/clean.js', 'js/skyopen.js', 'js/iss.js', 'js/vendor/satellite.min.js', 'screens/MyTonight.html', 'assets/lp/view_mru.webp', 'assets/lp/view_rod.webp', 'assets/i/view-options.svg', 'assets/i/iss-satellite.svg', 'skymap/clean.css', 'skymap/learn.js', 'screens/PhotoGuide.html', 'screens/ContestAdmin.html', 'assets/i/clarity-eye.svg', 'assets/i/likes.svg', 'assets/n/night.webp', 'assets/n/p-venus.webp', 'assets/n/p-mars.webp', 'assets/n/p-jupiter.webp', 'assets/n/p-saturn.webp', 'assets/n/p-uranus.webp', 'assets/n/p-mercury.webp', 'assets/n/tree.webp', 'assets/n/moon.webp', 'js/app.js', 'js/sky.js', 'js/ampm.js', 'js/moonphase.js', 'js/nightarc.js', 'js/miniplanets.js', 'js/community.js', 'js/wire.js', 'js/weather2.js', 'js/tonight2.js', 'js/islandmap.js', 'assets/lp/grid.json', 'assets/lp/lp_mru.png', 'assets/lp/lp_rod.png', 'js/astronomy.browser.min.js', 'js/supabase.js', 'manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const keep = r => { if (r && r.ok) { const c = r.clone(); caches.open(V).then(ca => ca.put(e.request, c)); } return r; };
  const net = () => fetch(e.request).then(keep), old = () => caches.match(e.request);
  // pictures: from the phone first (instant), pages: newest version, but never wait more than 1.2 s if a saved one exists
  if (/\.(webp|jpg|jpeg|png|svg|woff2?)$/.test(u.pathname)) return e.respondWith(old().then(r => r || net()));
  if (e.request.mode === 'navigate') return e.respondWith(old().then(o => !o ? net() : Promise.race([net().catch(() => o), new Promise(ok => setTimeout(() => ok(o), 1200))])));
  e.respondWith(net().catch(old));
});

// push notifications: Astro Sky App icon, tap opens the right screen
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (er) { d = { title: 'Astro Sky App', body: e.data ? e.data.text() : '' }; }
  if (/^rem-.*ISS/.test(d.tag || '')) d.url = 'skymap/?iss=1'; // ISS reminder: open the list of passes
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
