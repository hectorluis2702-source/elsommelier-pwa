const CACHE_PREFIX = 'elsommelier-rd-';
const CACHE_NAME = `${CACHE_PREFIX}v2`;
const STATIC_ASSETS = ['/', '/index.html', '/manifest.json'];
const FONT_URL = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,600;1,300;1,400&family=DM+Sans:wght@300;400;500&family=DM+Mono:wght@300;400&display=swap';

// ─── INSTALL ───
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(STATIC_ASSETS);
    // A third-party font must not prevent the offline shell from installing.
    try { await cache.add(new Request(FONT_URL, { mode: 'no-cors' })); } catch (_) {}
    await self.skipWaiting();
  })());
});

// ─── ACTIVATE ───
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys
      .filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
      .map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// ─── FETCH ───
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // API calls: network-first, no cache. Do not mistake the Vercel-hosted
  // frontend for its remote API just because both use .vercel.app.
  if (url.pathname.startsWith('/api/') || url.hostname === 'elsommelier-backend.vercel.app') {
    event.respondWith(
      fetch(event.request).catch(() =>
        new Response(JSON.stringify({ error: 'Sin conexión. El Maestro no está disponible offline.' }), {
          headers: { 'Content-Type': 'application/json' }, status: 503
        })
      )
    );
    return;
  }

  if (event.request.method !== 'GET') return;
  // The Atlas has its own service worker, shell and cache namespace.
  if (url.origin === self.location.origin && (url.pathname === '/atlas' || url.pathname.startsWith('/atlas/'))) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(event.request);
    if (cached) return cached;
    try {
      const response = await fetch(event.request);
      if (response && response.status === 200) {
        try { await cache.put(event.request, response.clone()); } catch (_) {}
      }
      return response;
    } catch (_) {
      if (event.request.mode === 'navigate') {
        return (await cache.match('/index.html')) || Response.error();
      }
      return Response.error();
    }
  })());
});
