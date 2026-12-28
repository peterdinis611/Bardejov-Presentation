/* Bardejov — keep the dusk walk on the square when the signal drops. */
const VERSION = 'bv-dusk-4';
const SHELL = `${VERSION}-shell`;
const STATIC = `${VERSION}-static`;
const MEDIA = `${VERSION}-media`;
const ALL = [SHELL, STATIC, MEDIA];

const LANGS = ['en', 'cs', 'pl', 'hu', 'uk'];
const NAV_TIMEOUT_MS = 2800;
const MEDIA_MAX = 48;
const STATIC_MAX = 40;

const HERO = [
  'square-wide-800',
  'square-800',
  'then-800',
  'basilica-800',
  'radnica-800',
  'walls-800',
  'houses-800',
  'synagogue-800',
  'spa-800',
];

const PRECACHE = [
  './',
  './index.html',
  './404.html',
  './500.html',
  './manifest.webmanifest',
  './icon.svg',
  './icon-180.png',
  ...LANGS.map((id) => `./${id}/`),
  ...HERO.flatMap((name) => [`./assets/${name}.avif`, `./assets/${name}.webp`]),
];

function sameOrigin(url) {
  return url.origin === self.location.origin;
}

function pathOf(url) {
  return url.pathname;
}

function isPage(request, url) {
  return request.mode === 'navigate' || (request.destination === 'document' && sameOrigin(url));
}

function isMedia(url) {
  return /\.(avif|webp|jpe?g|png|gif|mp3|svg)(\?|$)/i.test(pathOf(url));
}

function isStaticAsset(url) {
  const p = pathOf(url);
  return (
    p.includes('/assets/') && /\.(js|css|woff2)(\?|$)/i.test(p)
  ) || /\.(js|css|woff2|webmanifest|json)(\?|$)/i.test(p);
}

function isKeep(url) {
  if (!sameOrigin(url)) return false;
  if (pathOf(url).endsWith('/sw.js')) return false;
  return isStaticAsset(url) || isMedia(url);
}

function langShell(url) {
  const path = url.pathname.replace(/\/+$/, '');
  const m = path.match(/\/(en|cs|pl|hu|uk)(?:\/index\.html)?$/);
  return m ? `./${m[1]}/` : './index.html';
}

function isKnownShell(url) {
  const path = url.pathname.replace(/\/+$/, '') || '/';
  if (path === '/' || path === '' || /\/index\.html$/.test(path)) return true;
  if (/\/(en|cs|pl|hu|uk)(?:\/index\.html)?$/.test(path)) return true;
  if (/\/(404|500)(?:\.html)?$/.test(path)) return true;
  return false;
}

async function putSafe(cache, key, res) {
  try {
    await cache.put(key, res);
  } catch {}
}

async function trimCache(name, max) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  if (keys.length <= max) return;
  await Promise.all(keys.slice(0, keys.length - max).map((k) => cache.delete(k)));
}

async function addAllSettled(cache, urls) {
  /* Bounded concurrency so install stays snappy on weak links. */
  const queue = urls.slice();
  const workers = Array.from({ length: Math.min(6, queue.length) }, async () => {
    while (queue.length) {
      const u = queue.shift();
      try {
        await cache.add(u);
      } catch {}
    }
  });
  await Promise.all(workers);
}

async function matchPage(cache, request, url) {
  const tries = [
    request,
    url.pathname,
    url.pathname.endsWith('/') ? url.pathname.slice(0, -1) : `${url.pathname}/`,
    langShell(url),
    `${String(langShell(url)).replace(/\/$/, '')}/index.html`,
  ];
  for (const key of tries) {
    const hit = await cache.match(key);
    if (hit) return hit;
  }
  if (!isKnownShell(url)) {
    const missing = (await cache.match('./404.html')) || (await cache.match('/404.html'));
    if (missing) return missing;
  }
  return (await cache.match('./index.html')) || (await cache.match('./'));
}

function fromNetwork(request, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  return fetch(request, { signal: ctrl.signal }).finally(() => clearTimeout(timer));
}

async function networkFirstPage(event, request, url) {
  const cache = await caches.open(SHELL);
  try {
    const res = await fromNetwork(request, NAV_TIMEOUT_MS);
    if (res.status === 404) {
      return (await cache.match('./404.html')) || res;
    }
    if (res.status >= 500) {
      return (await cache.match('./500.html')) || res;
    }
    if (res.ok) {
      event.waitUntil(
        Promise.all([
          putSafe(cache, request, res.clone()),
          putSafe(cache, langShell(url), res.clone()),
        ])
      );
    }
    return res;
  } catch {
    return (await matchPage(cache, request, url)) || new Response('Offline', { status: 503 });
  }
}

async function staleWhileRevalidate(event, request, cacheName, max) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  const fetchPromise = fetch(request)
    .then((res) => {
      if (res.ok) {
        event.waitUntil(
          putSafe(cache, request, res.clone()).then(() => (max ? trimCache(cacheName, max) : undefined))
        );
      }
      return res;
    })
    .catch(() => hit);
  return hit || fetchPromise;
}

async function cacheFirst(event, request, cacheName, max) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) {
    event.waitUntil(
      putSafe(cache, request, res.clone()).then(() => (max ? trimCache(cacheName, max) : undefined))
    );
  }
  return res;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => addAllSettled(cache, PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => !ALL.includes(k) && !k.startsWith(`${VERSION}-`)).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.origin && event.origin !== self.location.origin) return;
  const data = event.data;
  if (!data || typeof data !== 'object') return;
  if (data.type === 'SKIP_WAITING') self.skipWaiting();
  if (data.type === 'CLEAR_CACHES') {
    event.waitUntil(caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))));
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  /* Bypass opaque range requests (media scrubbing). */
  if (req.headers.get('range')) return;

  const url = new URL(req.url);
  if (!sameOrigin(url)) return;

  if (isPage(req, url)) {
    event.respondWith(networkFirstPage(event, req, url));
    return;
  }

  if (!isKeep(url)) return;

  if (isMedia(url)) {
    event.respondWith(cacheFirst(event, req, MEDIA, MEDIA_MAX));
    return;
  }

  event.respondWith(staleWhileRevalidate(event, req, STATIC, STATIC_MAX));
});
