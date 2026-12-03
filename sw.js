// [F29] - Service Worker | Dipende da: F28 | Status: STABLE | Last modified: 2026-12-03
// Versione: 3 (incrementare ad ogni deploy importante)
// Responsabilità: Caching offline, invalidazione cache stale, notifica aggiornamenti

// [225] Invalida le risorse della versione precedente dopo il deploy prestazioni.
const CACHE_VERSION = '3';
const CACHE_NAME = `raffaella-pisani-v${CACHE_VERSION}`;
const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  '/manifest.json',
  '/assets/icons/icon-192x192.png',
  '/assets/icons/icon-512x512.png'
];

// [F29.1] Installazione e precache | Dipende da: F29
self.addEventListener('install', event => {
  console.log(`[SW] Installing Service Worker v${CACHE_VERSION}`);
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log(`[SW] Caching assets in ${CACHE_NAME}`);
        return cache.addAll(ASSETS_TO_CACHE);
      })
      .then(() => {
        console.log(`[SW] Skipping waiting — activating immediately`);
        return self.skipWaiting();
      })
  );
});

// [F29.2] Attivazione e pulizia cache | Dipende da: F29
self.addEventListener('activate', event => {
  console.log(`[SW] Activating Service Worker v${CACHE_VERSION}`);
  event.waitUntil(
    caches.keys().then(keys => {
      console.log(`[SW] Found caches: ${keys.join(', ')}`);
      return Promise.all(
        keys
          .filter(key => !key.includes(`v${CACHE_VERSION}`))
          .map(key => {
            console.log(`[SW] Deleting old cache: ${key}`);
            return caches.delete(key);
          })
      );
    })
    .then(() => {
      console.log(`[SW] Claiming all clients`);
      return self.clients.claim();
    })
    .then(() => {
      console.log(`[SW] Notifying all clients of update`);
      return self.clients.matchAll();
    })
    .then(clients => {
      clients.forEach(client => {
        client.postMessage({
          type: 'SW_UPDATED',
          version: CACHE_VERSION,
          message: 'Aggiornamento disponibile — Ricarica la pagina per vedere le novità'
        });
      });
    })
  );
});

// [F29.3] Fetch network-first e fallback cache | Dipende da: F29
self.addEventListener('fetch', event => {
  // Skip non-GET requests
  if (event.request.method !== 'GET') return;
  
  const url = new URL(event.request.url);
  
  // Skip cross-origin requests
  if (url.origin !== location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then(response => {
        // Clone the response
        const clone = response.clone();
        
        // Cache successful responses (200-299)
        if (response.status >= 200 && response.status < 300) {
          caches.open(CACHE_NAME).then(cache => {
            cache.put(event.request, clone);
          });
        }
        
        return response;
      })
      .catch(() => {
        // Fallback to cache on network error
        return caches.match(event.request)
          .then(cached => cached || new Response('Offline — contenuto non disponibile', { status: 503 }));
      })
  );
});

// [F29.4] Gestione messaggi client | Dipende da: F29
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    console.log(`[SW] Received SKIP_WAITING message`);
    self.skipWaiting();
  }
});
