/* Service Worker for Αγιορείτικο Προσκύνημα (GitHub Pages Root) */
const SHELL_CACHE = 'athos-shell-v1';
const PACK_CACHE = 'athos-pilgrim-pack-v1';

const PRECACHE_URLS = [
    './',
    './index.html',
    './css/style.css',
    './js/site.js',
    './js/athos_live.js',
    './js/athos_hub.js',
    './js/athos_growth.js',
    './js/athos_workspace.js',
    './js/athos_qr.js',
    './js/athos_location.js',
    './js/vendor/suncalc.js',
    './data/eortologio-gr.js',
    './data/athos_places.js',
    './data/monasteries.json',
    './data/relationships.json',
    './data/sources.json',
    './imerologio/index.html',
    './imerologio/anagnosmata/index.html',
    './imerologio/nisteies/index.html',
    './mones/index.html',
    './proskynima/index.html',
    './proskynitari/index.html',
    './topothesia/index.html',
    './anagnostirio/index.html',
    './anazitisi/index.html',
    './manifest.webmanifest',
];

const NO_CACHE_HOSTS = new Set([
    'api.open-meteo.com',
    'marine-api.open-meteo.com',
    'api.crossref.org',
    'api.openalex.org',
    'www.synaxarion.gr',
    'overpass-api.de',
    'tile.openstreetmap.org',
    'el.wikipedia.org',
]);

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(SHELL_CACHE)
            .then((cache) => cache.addAll(PRECACHE_URLS).catch(() => null))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    const keep = new Set([SHELL_CACHE, PACK_CACHE]);
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.map((k) => (keep.has(k) ? null : caches.delete(k)))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);

    // Never cache live weather, marine, bibliographic APIs, or third-party widgets
    if (NO_CACHE_HOSTS.has(url.hostname)) return;

    // Cross-origin liturgical APIs: network first, fallback only if handled by app
    if (url.origin !== self.location.origin) return;

    // Navigation requests: network-first with cached HTML fallback
    if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
        event.respondWith(
            fetch(req)
                .then((res) => {
                    if (res && res.ok) {
                        const copy = res.clone();
                        caches.open(SHELL_CACHE).then((c) => c.put(req, copy)).catch(() => {});
                    }
                    return res;
                })
                .catch(async () => {
                    const packHit = await caches.match(req, { cacheName: PACK_CACHE, ignoreSearch: true });
                    if (packHit) return packHit;
                    const shellHit = await caches.match(req, { cacheName: SHELL_CACHE, ignoreSearch: true });
                    return shellHit || caches.match('./index.html', { cacheName: SHELL_CACHE });
                })
        );
        return;
    }

    // Same-origin static assets & datasets: cache-first / stale-while-revalidate
    event.respondWith(
        caches.match(req, { ignoreSearch: true }).then((cached) => {
            const netFetch = fetch(req).then((res) => {
                if (res && res.ok) {
                    const copy = res.clone();
                    caches.open(SHELL_CACHE).then((c) => c.put(req, copy)).catch(() => {});
                }
                return res;
            }).catch(() => cached);
            return cached || netFetch;
        })
    );
});

self.addEventListener('message', (event) => {
    const data = event.data || {};
    const port = event.ports && event.ports[0];

    if (data.type === 'SKIP_WAITING') {
        self.skipWaiting();
        return;
    }

    if (data.type === 'CACHE_PACK' && Array.isArray(data.urls)) {
        const cleanUrls = data.urls
            .filter((u) => typeof u === 'string' && u.startsWith(self.location.origin))
            .slice(0, 45);
        event.waitUntil((async () => {
            try {
                const cache = await caches.open(PACK_CACHE);
                let okCount = 0;
                for (const u of cleanUrls) {
                    try {
                        const r = await fetch(u, { cache: 'reload' });
                        if (r && r.ok) {
                            await cache.put(u, r);
                            okCount++;
                        }
                    } catch (e) {}
                }
                if (port) port.postMessage({ ok: true, count: okCount });
            } catch (err) {
                if (port) port.postMessage({ ok: false, count: 0 });
            }
        })());
        return;
    }

    if (data.type === 'CLEAR_PACK') {
        event.waitUntil(
            caches.delete(PACK_CACHE).then((ok) => {
                if (port) port.postMessage({ ok });
            })
        );
    }
});
