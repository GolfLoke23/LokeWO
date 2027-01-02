// Network first, cached copy when offline. Also clears the previous app's caches.
const VERSION = 'level-up-v9';
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(['./', 'manifest.webmanifest'])).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(r).then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(r, copy)); } return res; }).catch(() => caches.match(r).then(m => m || caches.match('./'))));
});

// Push notifications
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json() } catch {}
  e.waitUntil((async () => {
    await self.registration.showNotification(d.title || 'Level Up', { body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: d.tag || 'levelup', data: { url: d.url || './' } });
    // The in-app timer already alerts when the app is open, so drop the duplicate.
    if (d.tag === 'rest') { const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }); if (cs.some(c => c.visibilityState === 'visible')) (await self.registration.getNotifications({ tag: 'rest' })).forEach(n => n.close()) }
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { const c = cs[0]; if (c) { if ('navigate' in c) c.navigate(url).catch(() => {}); return c.focus() } return self.clients.openWindow(url) }));
});
