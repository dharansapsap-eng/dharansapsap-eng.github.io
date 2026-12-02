const CACHE = 'fuel-tracker-v9-share';
const ASSETS = ['./', './index.html', './manifest.json'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS)).catch(() => {})
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE && k !== 'share').map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;

  if (e.request.method === 'POST' && url.searchParams.get('shared') === '1') {
    e.respondWith((async () => {
      try {
        const fd = await e.request.formData();
        const c = await caches.open('share');
        const file = fd.get('receipt');
        const text = [fd.get('title'), fd.get('text'), fd.get('url')].filter(Boolean).join(' ');
        if (file && file.size > 0) {
          await c.put('file', new Response(file, { headers: { 'Content-Type': file.type || 'image/png' } }));
        }
        if (text) {
          await c.put('text', new Response(text, { headers: { 'Content-Type': 'text/plain' } }));
        }
      } catch (err) {}
      return Response.redirect('./index.html?shared=1', 303);
    })());
    return;
  }

  if (e.request.method !== 'GET') return;

  if (e.request.mode === 'navigate' || url.pathname.endsWith('index.html') || url.pathname === '/') {
    e.respondWith(
      fetch(e.request, { cache: 'no-store' })
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  e.respondWith(
    caches.match(e.request).then((cached) => cached || fetch(e.request))
  );
});