/* Service Worker for Αγιορείτικο Προσκύνημα (GitHub Pages Root) */
const SHELL_PREFIX = 'athos-shell-';
const SHELL_CACHE = 'athos-shell-v23';
const MEDIA_CACHE = 'athos-media-v1';
const MAX_MEDIA_ENTRIES = 80;
const PACK_PREFIX = 'athos-pilgrim-pack-';
const LEGACY_PACK_CACHE = 'athos-pilgrim-pack-v1';
const NET_TIMEOUT_MS = 6500;
let activePackScope = 'guest';
let packJobSeq = 0;

function normalizePackScope(scope) {
    return String(scope || 'guest').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'guest';
}

function packCacheName(scope) {
    return `${PACK_PREFIX}${normalizePackScope(scope)}-v1`;
}

// Strict per-account pack cache lookup (F-35: NEVER cross-reads another UID's pack cache)
async function matchAnyPackCache(reqOrUrl, opts) {
    try {
        const scopedName = packCacheName(activePackScope);
        const scopedHit = await caches.match(reqOrUrl, { ...(opts || {}), cacheName: scopedName });
        if (scopedHit) return scopedHit;
        if (activePackScope === 'guest') {
            return await caches.match(reqOrUrl, { ...(opts || {}), cacheName: LEGACY_PACK_CACHE });
        }
    } catch (e) {}
    return null;
}

const CORE_PRECACHE_SET = new Set([
    './',
    './index.html',
    './css/style.css',
    './js/site.js',
    './js/athos_icons.js',
    './js/athos_account.js',
    './js/athos_core_sync.js',
    './js/athos_live.js',
    './data/eortologio-gr.js',
    './manifest.webmanifest'
]);

const PRECACHE_URLS = [
    './',
    './index.html',
    './css/style.css',
    './js/site.js',
    './js/athos_icons.js',
    './js/athos_account.js',
    './js/athos_core_sync.js',
    './js/athos_live.js',
    './js/athos_calendar.js',
    './js/athos_hub.js',
    './js/athos_growth.js',
    './js/athos_workspace.js',
    './js/athos_qr.js',
    './js/athos_location.js',
    './js/athos_companion.js',
    './js/athos_parish_gospel.js',
    './js/athos_analogion.js',
    './js/athos_guide.js',
    './js/media_data.js',
    './js/vendor/suncalc.js',
    './data/eortologio-gr.js',
    './data/synaxari-full.js',
    './data/athos_places.js',
    './data/monasteries.json',
    './data/relationships.js',
    './data/relationships.json',
    './data/trails.js',
    './data/trails.json',
    './data/foma_trails.js',
    './data/foma_trails.json',
    './data/sources.json',
    './data/search-index.js',
    './data/news.js',
    './imerologio/index.html',
    './imerologio/anagnosmata/index.html',
    './imerologio/nisteies/index.html',
    './mones/index.html',
    './proskynitari/index.html',
    './topothesia/index.html',
    './akolouthies/index.html',
    './analogio/index.html',
    './odigos/index.html',
    './evangelio/index.html',
    './anagnostirio/index.html',
    './anazitisi/index.html',
    './ora-athonos/index.html',
    './piges/index.html',
    './aporrito/index.html',
    './en/index.html',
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
    'en.wikipedia.org',
    'www.googleapis.com',
    'firestore.googleapis.com',
    'identitytoolkit.googleapis.com',
]);

function normalizeNavRequest(reqUrl) {
    const u = new URL(reqUrl);
    if (u.pathname.endsWith('/')) u.pathname += 'index.html';
    return u.origin + u.pathname;
}

function offlineFallbackHtml(requestedPath) {
    const safePath = String(requestedPath || '').replace(/[<>&"']/g, '');
    return new Response(
        `<!doctype html><html lang="el"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">`
        + `<title>Εκτός σύνδεσης — Αγιορείτικο Προσκύνημα</title>`
        + `<style>body{background:#17130f;color:#f2e8d4;font-family:Georgia,serif;padding:2rem;line-height:1.6}main{max-width:620px;margin:6vh auto;border:1px solid #d4b36c;border-radius:8px;padding:1.5rem}h1{color:#e0ca92;margin-top:0}a{color:#d4b36c}li{margin:0.4rem 0}</style></head>`
        + `<body><main><h1>Δεν υπάρχει σύνδεση στο διαδίκτυο</h1>`
        + `<p>Η σελίδα <code>${safePath}</code> δεν βρίσκεται αποθηκευμένη στην τοπική μνήμη εκτός σύνδεσης.</p>`
        + `<p>Μπορείτε να μεταβείτε στις διαθέσιμες αποθηκευμένες ενότητες:</p><ul>`
        + `<li><a href="/index.html">Αρχική σελίδα</a></li>`
        + `<li><a href="/imerologio/index.html">Εκκλησιαστικό Ημερολόγιο</a></li>`
        + `<li><a href="/mones/index.html">Ιερές Μονές &amp; Επικοινωνία</a></li>`
        + `<li><a href="/proskynitari/index.html">Προσκυνητάρι &amp; Αποθήκευση εκτός σύνδεσης</a></li>`
        + `<li><a href="/topothesia/index.html">Τοποθεσία &amp; Κατάλογος Άθωνα</a></li>`
        + `</ul></main></body></html>`,
        { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
}

async function fetchWithTimeout(req, ms) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms || NET_TIMEOUT_MS);
    try {
        return await fetch(req, { signal: ctrl.signal });
    } finally {
        clearTimeout(timer);
    }
}

async function putBoundedMedia(req, res) {
    try {
        const cache = await caches.open(MEDIA_CACHE);
        await cache.put(req, res);
        const keys = await cache.keys();
        if (keys.length > MAX_MEDIA_ENTRIES) {
            const excess = keys.length - MAX_MEDIA_ENTRIES;
            await Promise.all(keys.slice(0, excess).map((k) => cache.delete(k)));
        }
    } catch (e) {}
}

self.addEventListener('install', (event) => {
    const coreUrls = PRECACHE_URLS.filter((u) => CORE_PRECACHE_SET.has(u));
    const optionalUrls = PRECACHE_URLS.filter((u) => !CORE_PRECACHE_SET.has(u));
    event.waitUntil(
        caches.open(SHELL_CACHE).then(async (cache) => {
            // Mandatory core shell resources MUST succeed so broken builds cannot activate (F-36)
            await cache.addAll(coreUrls);
            await Promise.allSettled(optionalUrls.map((u) => cache.add(u).catch(() => null)));
        })
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(
                keys.map((k) => (k.startsWith(SHELL_PREFIX) && k !== SHELL_CACHE ? caches.delete(k) : null))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);

    if (NO_CACHE_HOSTS.has(url.hostname)) return;
    if (url.origin !== self.location.origin) return;

    // Do not buffer huge streaming video/audio blobs inside Service Worker runtime caches
    if (/\.(mp4|webm|mov|avi|mp3|ogg|wav)$/i.test(url.pathname)) return;

    // Navigation requests: network-first with bounded timeout; check SHELL_CACHE before older PACK_CACHE
    if (req.mode === 'navigate' || req.headers.get('X-Athos-Nav') === '1' || (req.headers.get('accept') || '').includes('text/html')) {
        event.respondWith(
            fetchWithTimeout(req, NET_TIMEOUT_MS)
                .then((res) => {
                    if (res && res.ok) {
                        const copy = res.clone();
                        const normUrl = normalizeNavRequest(req.url);
                        event.waitUntil(caches.open(SHELL_CACHE).then((c) => c.put(normUrl, copy)).catch(() => {}));
                    }
                    return res;
                })
                .catch(async () => {
                    const normUrl = normalizeNavRequest(req.url);
                    const shellHit = await caches.match(normUrl, { cacheName: SHELL_CACHE, ignoreSearch: true })
                        || await caches.match(req, { cacheName: SHELL_CACHE, ignoreSearch: true });
                    if (shellHit) return shellHit;
                    const packHit = await matchAnyPackCache(normUrl, { ignoreSearch: true })
                        || await matchAnyPackCache(req, { ignoreSearch: true });
                    return packHit || offlineFallbackHtml(url.pathname);
                })
        );
        return;
    }

    const isImageAsset = /\.(jpg|jpeg|png|webp|avif|gif|ico)$/i.test(url.pathname);

    // Static same-origin JS/CSS/JSON/images: network-first; images bounded in MEDIA_CACHE, code/data in SHELL_CACHE
    event.respondWith(
        fetchWithTimeout(req, isImageAsset ? 15000 : NET_TIMEOUT_MS)
            .then((res) => {
                if (res && res.ok) {
                    const copy = res.clone();
                    if (isImageAsset) {
                        event.waitUntil(putBoundedMedia(req, copy));
                    } else {
                        event.waitUntil(caches.open(SHELL_CACHE).then((c) => c.put(req, copy)).catch(() => {}));
                    }
                }
                return res;
            })
            .catch(async () => {
                const shellHit = await caches.match(req, { cacheName: SHELL_CACHE });
                if (shellHit) return shellHit;
                if (isImageAsset) {
                    const mediaHit = await caches.match(req, { cacheName: MEDIA_CACHE });
                    if (mediaHit) return mediaHit;
                }
                const packHit = await matchAnyPackCache(req);
                return packHit || new Response('', { status: 504, statusText: 'Offline' });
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

    if (data.type === 'SET_PACK_SCOPE') {
        const nextScope = normalizePackScope(data.scope);
        if (nextScope !== activePackScope) {
            packJobSeq++; // Abort any in-flight pack build belonging to prior account (F-05)
            activePackScope = nextScope;
        }
        return;
    }

    if (data.type === 'CACHE_PACK' && Array.isArray(data.urls)) {
        const cleanUrls = [];
        const seen = new Set();
        for (const raw of data.urls) {
            if (typeof raw !== 'string') continue;
            try {
                const parsed = new URL(raw, self.location.origin);
                if (parsed.origin !== self.location.origin) continue;
                const href = parsed.href;
                if (!seen.has(href)) { seen.add(href); cleanUrls.push(href); }
            } catch (e) {}
            if (cleanUrls.length >= 80) break;
        }
        const capScope = normalizePackScope(data.scope);
        activePackScope = capScope;
        const myJob = ++packJobSeq;
        const targetCacheName = packCacheName(capScope);
        event.waitUntil((async () => {
            try {
                const cache = await caches.open(targetCacheName);
                let okCount = 0;
                const failed = [];
                let cancelled = false;
                for (const u of cleanUrls) {
                    if (myJob !== packJobSeq) {
                        cancelled = true;
                        break;
                    }
                    try {
                        const r = await fetch(u, { cache: 'reload' });
                        if (myJob !== packJobSeq) {
                            cancelled = true;
                            break;
                        }
                        if (r && r.ok) {
                            await cache.put(u, r);
                            okCount++;
                        } else {
                            failed.push(u);
                        }
                    } catch (e) {
                        failed.push(u);
                    }
                }
                if (port) {
                    port.postMessage({
                        ok: !cancelled && okCount === cleanUrls.length && cleanUrls.length > 0,
                        cancelled,
                        partial: !cancelled && okCount > 0 && failed.length > 0,
                        count: cancelled ? 0 : okCount,
                        total: cleanUrls.length,
                        failed
                    });
                }
            } catch (err) {
                if (port) port.postMessage({ ok: false, partial: false, count: 0, total: cleanUrls.length, failed: cleanUrls });
            }
        })());
        return;
    }

    if (data.type === 'CLEAR_PACK') {
        const capScope = normalizePackScope(data.scope);
        packJobSeq++; // Abort any running CACHE_PACK immediately (F-05)
        const targetCacheName = packCacheName(capScope);
        event.waitUntil(
            Promise.all([
                caches.delete(targetCacheName).catch(() => false),
                capScope === 'guest' ? caches.delete(LEGACY_PACK_CACHE).catch(() => false) : Promise.resolve(false)
            ])
                .then(([okScoped, okLegacy]) => caches.has(targetCacheName).catch(() => false).then((stillThere) => {
                    if (port) port.postMessage({ ok: Boolean(okScoped || okLegacy || !stillThere) });
                }))
                .catch(() => { if (port) port.postMessage({ ok: false }); })
        );
    }
});
