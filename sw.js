const CACHE_NAME = 'kavovy-denik-v5';
const STATIC_ASSETS = [
  './index.html',
  './styles.css?v=14',
  './manifest.json?v=14',
  './js/core.js?v=14',
  './js/prep.js?v=14',
  './js/beans.js?v=14',
  './js/archive.js?v=14',
  './js/community.js?v=14',
  'https://cdn.tailwindcss.com',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
];

const LOCAL_PRECACHE = [
  './index.html',
  './styles.css?v=14',
  './manifest.json?v=14',
  './js/core.js?v=14',
  './js/prep.js?v=14',
  './js/beans.js?v=14',
  './js/archive.js?v=14',
  './js/community.js?v=14'
];

// Install: cache critical app shell assets with no-cache revalidation
self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return Promise.all(
        LOCAL_PRECACHE.map(url =>
          fetch(url, { cache: 'no-cache' })
            .then(resp => (resp && resp.ok ? cache.put(url, resp) : null))
            .catch(() => {})
        )
      );
    })
  );
});

// Activate: clean old caches
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Fetch: network-first for same-origin and CDN, bypass non-GET & Firebase/API calls
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') {
    return;
  }

  const url = new URL(event.request.url);

  // Always bypass Firebase, Google APIs, and Nominatim geocoding
  if (
    url.hostname.includes('firebase') ||
    url.hostname.includes('firebaseio') ||
    url.hostname.includes('googleapis.com') ||
    url.hostname.includes('gstatic.com') ||
    url.hostname.includes('nominatim.openstreetmap.org')
  ) {
    return;
  }

  // Network-first with HTTP revalidation for same-origin requests so updated files load immediately
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(event.request, { cache: 'no-cache' })
        .then(response => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME)
              .then(cache => cache.put(event.request, clone).catch(() => {}))
              .catch(() => {});
          }
          return response;
        })
        .catch(() =>
          caches.match(event.request).then(cached => cached || caches.match('./index.html'))
        )
    );
    return;
  }

  // Network-first for CDN assets (Leaflet, Tailwind)
  event.respondWith(
    fetch(event.request)
      .then(response => {
        if (response && (response.status === 200 || response.type === 'opaque')) {
          const clone = response.clone();
          caches.open(CACHE_NAME)
            .then(cache => cache.put(event.request, clone).catch(() => {}))
            .catch(() => {});
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
