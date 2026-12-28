const CACHE_PREFIX = "atlas-sommelier-";
const CACHE_NAME = `${CACHE_PREFIX}v4`;
const SHELL = [
  "./",
  "./index.html",
  "./app.js",
  "./map.css",
  "./atlas.css",
  "./shell.js",
  "./geo.js",
  "./data/limites.js",
  "./vendor/maplibre-contour.min.js",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys
      .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET") return;

  if (url.origin === self.location.origin && url.pathname.startsWith("/atlas/")) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(event.request);
      if (cached) return cached;
      try {
        const response = await fetch(event.request);
        if (response && response.ok) {
          try { await cache.put(event.request, response.clone()); } catch (_) {}
        }
        return response;
      } catch (_) {
        // Only a navigation can fall back to the HTML document; a missing
        // script, style, image or other resource must not receive HTML.
        if (event.request.mode === "navigate") {
          return (await cache.match("./index.html")) || Response.error();
        }
        return Response.error();
      }
    })());
    return;
  }

  // External tiles, terrain and fonts require the network. Do not search
  // caches belonging to other applications sharing this origin.
  event.respondWith(fetch(event.request).catch(() => Response.error()));
});
