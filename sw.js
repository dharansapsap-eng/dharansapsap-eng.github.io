const CACHE_NAME = 'fuel-tracker-v10-cache';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME && k !== 'share').map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Handle Android Web Share Target POST request
  if (event.request.method === 'POST' && url.searchParams.get('shared') === '1') {
    event.respondWith((async () => {
      try {
        const formData = await event.request.formData();
        const cache = await caches.open('share');
        const file = formData.get('file');
        const text = [formData.get('title'), formData.get('text'), formData.get('url')]
          .filter(Boolean)
          .join(' ');
        if (file) {
          await cache.put('file', new Response(file, { headers: { 'Content-Type': file.type || 'image/png' } }));
        }
        if (text) {
          await cache.put('text', new Response(text, { headers: { 'Content-Type': 'text/plain' } }));
        }
      } catch (e) {}
      return Response.redirect('./index.html?shared=1', 303);
    })());
    return;
  }

  // Standard offline-first fetch for GET requests
  if (event.request.method === 'GET') {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        return cached || fetch(event.request).then((resp) => {
          if (resp && resp.status === 200 && resp.type === 'basic') {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return resp;
        }).catch(() => cached);
      })
    );
  }
});
