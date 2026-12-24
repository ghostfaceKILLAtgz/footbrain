// Prima la rete, cosi' i dati sono sempre gli ultimi; senza rete vale l'ultima copia letta.
const C = 'footbrain-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(C);
    try {
      const r = await fetch(e.request, u.pathname.includes('/font/') ? {} : {cache: 'no-cache'});
      if (r.ok) await c.put(e.request, r.clone());
      return r;
    } catch (x) { const v = await c.match(e.request, {ignoreSearch: true}); if (v) return v; throw x }
  })());
});
// Avvisi sulle formazioni
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json() } catch {}
  e.waitUntil(self.registration.showNotification(d.t || 'FOOTBRAIN', {body: d.b || 'Ci sono novità.', icon: 'icone/icona-192.png', tag: (d.p || '') + (d.id || d.t || 'formazioni'), data: {id: d.p === 'caldi' ? 'caldi' : /^\w{8}$/.test(d.id) ? d.id : ''}}));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const id = e.notification.data?.id || '';
  e.waitUntil((async () => {
    const [f] = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
    if (f) { await f.focus(); f.postMessage({apri: id}) } else await self.clients.openWindow('./' + (id ? '?apri=' + id : ''));
  })());
});
