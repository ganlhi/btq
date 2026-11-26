// Offline support: every file the app loads is kept in a cache. The network is tried first, bypassing the
// browser's own HTTP cache, so an online device always gets the current files; the cache answers when
// the network is unreachable.

const CACHE = 'btq-companion';

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request, { cache: 'no-cache' })
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true })),
  );
});
