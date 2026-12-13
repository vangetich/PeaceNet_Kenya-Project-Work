const SHELL_CACHE = 'peacenet-shell-v7';
const STATIC_CACHE = 'peacenet-static-v7';
const DATA_CACHE = 'peacenet-data-v7';
const REPORTS_CACHE = 'peacenet-nerve-reports-v7';
const ACTIVE_CACHES = [SHELL_CACHE, STATIC_CACHE, DATA_CACHE, REPORTS_CACHE];

// Precache static PWA icons and manifest only (never cache dev warmup HTML).
const SHELL_ASSETS = [
  '/manifest.webmanifest',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png',
];

function isSensitiveNoCachePath(pathname) {
  return (
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname.startsWith('/api/auth/') ||
    pathname === '/api/auth' ||
    pathname.startsWith('/api/admin/') ||
    pathname === '/api/admin' ||
    pathname.startsWith('/api/gbv-vault') ||
    pathname.startsWith('/api/audit-logs') ||
    pathname.startsWith('/api/bootstrap') ||
    pathname.startsWith('/api/sms')
  );
}

function isInternalOrBypassPath(pathname, request) {
  if (
    isSensitiveNoCachePath(pathname) ||
    pathname.startsWith('/__aistudio_internal_control_plane') ||
    pathname.startsWith('/_aistudio-iframe.js') ||
    pathname === '/warmup.html' ||
    pathname === '/forbidden.html' ||
    pathname.startsWith('/_next/webpack-hmr') ||
    pathname.startsWith('/__nextjs_')
  ) {
    return true;
  }
  const accept = request.headers.get('accept') || '';
  if (accept.includes('text/event-stream')) {
    return true;
  }
  return false;
}

function isVerifiedNextAppResponse(response) {
  if (!response || !response.ok) return false;
  const poweredBy = response.headers.get('x-powered-by') || '';
  return poweredBy.toLowerCase().includes('next.js');
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        Promise.allSettled(SHELL_ASSETS.map((asset) => cache.add(asset)))
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !ACTIVE_CACHES.includes(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

async function notifyClientsToSync(reason, tag = 'peacenet-field-sync') {
  const allClients = await self.clients.matchAll({
    includeUncontrolled: true,
    type: 'window',
  });
  for (const client of allClients) {
    client.postMessage({
      type: 'PEACENET_TRIGGER_SYNC',
      reason,
      tag,
      timestamp: new Date().toISOString(),
    });
  }
}

self.addEventListener('sync', (event) => {
  if (event.tag === 'peacenet-field-sync' || event.tag === 'peacenet-nerve-sync') {
    event.waitUntil(notifyClientsToSync('background-sync', event.tag));
  }
});

self.addEventListener('message', (event) => {
  if (!event.data || typeof event.data !== 'object') return;
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data.type === 'PEACENET_TRIGGER_MANUAL_SYNC') {
    event.waitUntil(notifyClientsToSync('manual-sw-trigger', 'peacenet-nerve-sync'));
  }
  if (event.data.type === 'PEACENET_PURGE_AUTH_CACHES') {
    event.waitUntil(
      Promise.allSettled([caches.delete(DATA_CACHE), caches.delete(REPORTS_CACHE)])
    );
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (isInternalOrBypassPath(url.pathname, request)) return;

  if (
    url.pathname.startsWith('/api/collisions/') ||
    url.pathname.startsWith('/api/webhooks/sms')
  ) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(REPORTS_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(DATA_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // Network-first for Next.js static chunks; never cache text/html warmup/error pages as JS/CSS.
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const contentType = (response.headers.get('content-type') || '').toLowerCase();
          if (response.ok && !contentType.includes('text/html')) {
            const copy = response.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  if (url.pathname.endsWith('.png') || url.pathname.endsWith('.svg')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      })
    );
    return;
  }

  if (url.pathname.startsWith('/images/')) {
    event.respondWith(
      caches.open(DATA_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          const networkPromise = fetch(request)
            .then((response) => {
              if (response.ok) {
                cache.put(request, response.clone());
              }
              return response;
            })
            .catch(() => cached);
          return cached || networkPromise;
        })
      )
    );
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          // Only cache verified Next.js app responses; never cache nginx warmup/error pages.
          if (isVerifiedNextAppResponse(response)) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put(url.pathname, copy));
          }
          return response;
        })
        .catch(() =>
          caches.match(request).then((cached) => cached || caches.match('/'))
        )
    );
  }
});
