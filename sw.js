/* The page registers this worker as sw.js?v=<published version>, so a cache
   purge installs a fresh worker and a fresh cache instead of waiting. */
const VERSION = (() => {
  try {
    return new URL(self.location.href).searchParams.get('v') || 'v10';
  } catch {
    return 'v9';
  }
})();
const CACHE_NAME = 'rolla-shell-' + VERSION;
const ASSET_REF = /\b(src|href)="((?!https?:|\/\/|#|data:|mailto:|tel:)[^"]*?\.(?:js|css))(?:\?[^"]*)?"/gi;

/* Stamp the page's script and stylesheet URLs with this worker's version, so
   every file the page asks for is a URL the caches have never seen. */
function stampAssets(html) {
  return html.replace(ASSET_REF, (match, attr, path) => `${attr}="${path}?v=${VERSION}"`);
}
const APP_SHELL = [
  './index.html',
  './ar.html',
  './menu.html',
  './menu-ar.html',
  './available.html',
  './available-ar.html',
  './photos.html',
  './photos-ar.html',
  './available-ar.html',
  './cart.html',
  './account.html',
  './manifest.webmanifest',
  './js/core/public-locale.js',
  './js/ui/pwa.js',
  './css/tailwind.css',
  './css/rolla.css',
  './css/store.css',
  './assets/brand/android-chrome-192x192.png',
  './assets/brand/android-chrome-512x512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (url.hostname.endsWith('.googleapis.com') || url.hostname === 'firebaseio.com' || url.hostname.endsWith('.firebaseio.com')) return;

  if (request.method !== 'GET') return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then(async (response) => {
          if (response.ok && url.origin === self.location.origin) {
            const type = response.headers.get('content-type') || '';
            if (type.includes('text/html')) {
              const stamped = stampAssets(await response.clone().text());
              const fresh = new Response(stamped, {
                status: response.status,
                statusText: response.statusText,
                headers: response.headers,
              });
              await caches.open(CACHE_NAME).then((cache) => cache.put(request, fresh.clone()));
              return fresh;
            }
            await caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
          }
          return response;
        })
        .catch(async () => (await caches.match(request)) || (await caches.match('./index.html'))),
    );
    return;
  }

  if (
    url.origin === self.location.origin
    && (request.destination === 'script' || request.destination === 'style')
  ) {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then(async (response) => {
          if (response.ok) {
            await caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
          }
          return response;
        })
        .catch(async () => (await caches.match(request)) || Response.error()),
    );
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(request).then(async (cached) => {
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok) {
          await caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
        }
        return response;
      }),
    );
  }
});
