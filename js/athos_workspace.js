/* ===== Το Προσκυνητάρι μου: Απομονωμένος Προσωπικός Χώρος, Διαμόρφωση Αρχικής, Προσωπικό Ημερολόγιο & Αυτόματος Συγχρονισμός Firebase (Spark) ===== */
(function () {
    'use strict';

    const ctx = window.AthosContext;
    const lib = window.AthosLibrary;
    const acc = window.AthosAccount;
    if (!ctx || !acc) return;

    const KEYS = {
        prefs: 'athos-workspace-prefs-v1',
        feasts: 'athos-personal-feasts-v1',
        collections: 'athos-personal-collections-v1',
        reading: 'athos-reading-checkpoints-v1',
        tripsHistory: 'athos-trips-history-v1',
        revs: 'athos-ws-revs-v1',
        tombstones: 'athos-ws-tombstones-v1',
        syncConsent: 'athos-firebase-sync-consent',
        events: 'athos-personal-events-v1',
        eventNotes: 'athos-personal-event-notes-v1'
    };

    const HOME_SECTIONS_META = [
        { id: 'calendars', label: 'Διπλό Εορτολόγιο (Παλαιό & Νέο)' },
        { id: 'personal-cal', label: 'Το Προσωπικό μου Ημερολόγιο' },
        { id: 'clocks', label: 'Βυζαντινό Ρολόι & Ώρα Άθωνα' },
        { id: 'spotlight', label: 'Νηστειολόγιο & Εποχικό Αφιέρωμα' },
        { id: 'feasts', label: 'Προσεχείς Μεγάλες Εορτές' },
        { id: 'monasteries', label: 'Αγαπημένες Ιερές Μονές' },
        { id: 'archive', label: 'Από το Αρχείο & Ομιλίες' },
        { id: 'news', label: 'Αγιορείτικα Νέα' },
        { id: 'weather', label: 'Καιρός Άθωνα' }
    ];

    const DEFAULT_HOME_ORDER = HOME_SECTIONS_META.map((s) => s.id);
    const FIXED_SLOTS = acc.FIXED_SLOTS;
    const qs = (sel) => document.querySelector(sel);

    function createEl(tag, cls, text) {
        const el = document.createElement(tag);
        if (cls) el.className = cls;
        if (text !== undefined) el.textContent = text;
        return el;
    }

    function relToRoot(path) {
        return (document.body?.dataset.siteRoot || './') + path.replace(/^\/+/, '');
    }

    function readScopedJSON(key, fallback) {
        const v = acc.readKey(key, fallback);
        return v === null || v === undefined ? fallback : v;
    }

    function getDefaultPrefs() {
        return {
            calendar: ctx.getCal() || 'old',
            fontScale: 'normal',
            theme: 'byzantine-dark',
            language: 'el',
            timezone: 'Europe/Athens',
            trackCheckpoints: false,
            layers: { feasts: true, fasting: true, personalCal: true },
            homeOrder: [...DEFAULT_HOME_ORDER],
            syncCategories: {
                preferences: true,
                bookmarks: true,
                follows: true,
                collections: true,
                calendar: false,
                reading: false,
                trips: false
            }
        };
    }

    function readPrefs() {
        const def = getDefaultPrefs();
        const saved = readScopedJSON(KEYS.prefs, null);
        if (!saved || typeof saved !== 'object') return def;
        const validIds = new Set(DEFAULT_HOME_ORDER);
        const order = Array.isArray(saved.homeOrder)
            ? saved.homeOrder.filter((id) => validIds.has(id))
            : [...DEFAULT_HOME_ORDER];
        return {
            calendar: ['old', 'new', 'both'].includes(saved.calendar) ? saved.calendar : def.calendar,
            fontScale: ['normal', 'large', 'xlarge'].includes(saved.fontScale) ? saved.fontScale : def.fontScale,
            theme: ['byzantine-dark', 'parchment-light', 'high-contrast'].includes(saved.theme) ? saved.theme : def.theme,
            language: saved.language === 'en' ? 'en' : 'el',
            timezone: saved.timezone === 'local' ? 'local' : 'Europe/Athens',
            trackCheckpoints: Boolean(saved.trackCheckpoints),
            layers: { ...def.layers, ...(saved.layers || {}) },
            homeOrder: Array.from(new Set(order)),
            syncCategories: { ...def.syncCategories, ...(saved.syncCategories || {}) }
        };
    }

    function savePrefs(p, markSync) {
        const res = acc.writeKey(KEYS.prefs, p, markSync === false ? null : 'preferences');
        applyGlobalPrefs(p);
        return res;
    }

    // ===== Home Customization (Hide + True DOM Reorder + Themes + Domain Strip Helpers) =====
    async function populateHomeDynamicStrips(visibleSet) {
        const monHost = qs('#homeMonasteriesList');
        if (monHost && visibleSet.has('monasteries')) {
            const ids = readScopedJSON('athos-followed-monasteries-v1', []);
            const places = window.ATHOS_PLACES?.places || [];
            monHost.replaceChildren();
            if (!Array.isArray(ids) || !ids.length) {
                const emptyA = createEl('p', 'live-note', 'Δεν ακολουθείτε ακόμη κάποια Ιερά Μονή. ');
                const goA = createEl('a', 'hub-card-link', 'Επιλογή από τον Κατάλογο Μονών →');
                goA.href = relToRoot('mones/index.html');
                emptyA.append(goA);
                monHost.append(emptyA);
            } else {
                ids.slice(0, 6).forEach((mid) => {
                    const pl = places.find((x) => x.id === mid);
                    if (!pl) return;
                    const c = createEl('article', 'hub-card');
                    c.append(createEl('span', 'hub-card-kicker', pl.rank || 'Αγαπημένη Μονή'));
                    const h3 = document.createElement('h3');
                    const a = createEl('a', '', pl.name);
                    a.href = relToRoot(pl.url);
                    h3.append(a);
                    c.append(h3);
                    if (pl.tel) c.append(createEl('p', 'muted-sub', `Αρχονταρίκι: ${pl.tel}`));
                    monHost.append(c);
                });
            }
        }

        const newsHost = qs('#homeNewsList');
        if (newsHost && visibleSet.has('news') && !newsHost.dataset.loaded) {
            newsHost.dataset.loaded = '1';
            try {
                let payload = window.ATHOS_NEWS || null;
                if (!payload) {
                    const r = await fetch(relToRoot('data/news.json'));
                    if (r.ok) payload = await r.json();
                }
                const items = (payload?.items || []).slice(0, 3);
                newsHost.replaceChildren();
                if (!items.length) {
                    newsHost.append(createEl('p', 'live-note', 'Δείτε όλα τα εκκλησιαστικά νέα στη σελίδα Επικαιρότητας.'));
                } else {
                    items.forEach((n) => {
                        const c = createEl('article', 'hub-card');
                        c.append(createEl('span', 'hub-card-kicker', n.sourceName || 'Επικαιρότητα'));
                        const h3 = document.createElement('h3');
                        const a = createEl('a', '', n.title);
                        a.href = n.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
                        h3.append(a);
                        c.append(h3);
                        newsHost.append(c);
                    });
                }
            } catch (e) {}
        }
    }

    function applyGlobalPrefs(prefs) {
        const p = prefs || readPrefs();
        const root = document.documentElement;
        root.classList.toggle('pref-large-font', p.fontScale === 'large');
        root.classList.toggle('pref-xlarge-font', p.fontScale === 'xlarge');
        root.classList.toggle('theme-parchment', p.theme === 'parchment-light');
        root.classList.toggle('theme-contrast', p.theme === 'high-contrast');

        // Public calendar layers toggle cleanly
        document.body?.classList.toggle('hide-layer-fasting', p.layers?.fasting === false);

        const host = qs('#homeSectionsHost');
        if (host && Array.isArray(p.homeOrder)) {
            const visibleSet = new Set(p.homeOrder);
            const nodeMap = new Map();
            host.querySelectorAll('[data-home-sec]').forEach((node) => {
                nodeMap.set(node.dataset.homeSec, node);
            });
            // Append enabled modules in exact customized user order
            p.homeOrder.forEach((secId) => {
                const n = nodeMap.get(secId);
                if (n) {
                    n.hidden = false;
                    host.appendChild(n);
                }
            });
            // Append disabled modules at end and hide them cleanly
            nodeMap.forEach((n, secId) => {
                if (!visibleSet.has(secId)) {
                    n.hidden = true;
                    host.appendChild(n);
                }
            });
            populateHomeDynamicStrips(visibleSet);
        }
    }

    // ===== Reading & Audio Opt-In Checkpoints =====
    function readCheckpoints() {
        const d = readScopedJSON(KEYS.reading, null);
        return d && typeof d === 'object' ? d : { lastReading: null, lastAudio: null };
    }

    function writeCheckpoints(next) {
        acc.writeKey(KEYS.reading, next, 'reading');
    }

    function resolveSiteRelUrl(extraQuery) {
        const rootRaw = document.body?.dataset.siteRoot || './';
        const path = window.location.pathname || '';
        const upCount = (rootRaw.match(/\.\.\//g) || []).length;
        const segs = path.replace(/^\/+/, '').split('/');
        const relPath = upCount > 0 ? segs.slice(-upCount - 1).join('/') : (segs[segs.length - 1] || 'index.html');
        const clean = relPath || 'index.html';
        return extraQuery ? `${clean}${extraQuery}` : clean;
    }

    function initCheckpointsTracker() {
        const prefs = readPrefs();
        if (!prefs.trackCheckpoints) return;

        const readBox = qs('#readingsContainer') || qs('#synaxariDayContent');
        if (readBox) {
            readBox.addEventListener('toggle', (e) => {
                if (!readPrefs().trackCheckpoints) return;
                const det = e.target;
                if (det && det.tagName === 'DETAILS' && det.open && !det.classList.contains('pta-citations')) {
                    const title = det.querySelector('summary')?.textContent?.trim();
                    if (!title) return;
                    const cur = readCheckpoints();
                    cur.lastReading = {
                        title: title.slice(0, 140),
                        url: `imerologio/anagnosmata/index.html?date=${ctx.getDate()}&calendar=${ctx.getCal()}`,
                        date: ctx.getDate(),
                        updatedAt: new Date().toISOString().slice(0, 10)
                    };
                    writeCheckpoints(cur);
                }
            }, true);
        }

        const audios = Array.from(document.querySelectorAll('audio'));
        if (audios.length) {
            const primaryAudio = qs('.reading-card audio') || qs('#bgMusic') || audios[0];
            let lastSavedSec = -1;
            const normTrackId = (el) => {
                const raw = el.dataset.trackId || el.getAttribute('src') || 'ymnos-psalm-135';
                return String(raw).split('/').pop().split('?')[0] || 'ymnos-psalm-135';
            };
            const trackTitle = (primaryAudio.dataset.trackTitle
                || qs('.reading-card h2, .reading-card h1')?.textContent?.trim()
                || 'Ἐξομολογεῖσθε τῷ Κυρίῳ (Ψαλμὸς ρλε΄)').slice(0, 140);
            const trackPageUrl = resolveSiteRelUrl('');

            audios.forEach((audioEl) => {
                const tId = normTrackId(audioEl);
                const saveAudioPos = (forceReset) => {
                    if (!readPrefs().trackCheckpoints) return;
                    if (forceReset) {
                        const cur = readCheckpoints();
                        if (cur.lastAudio) {
                            cur.lastAudio = { ...cur.lastAudio, seconds: 0 };
                            writeCheckpoints(cur);
                        }
                        lastSavedSec = 0;
                        return;
                    }
                    if (!Number.isFinite(audioEl.currentTime) || audioEl.currentTime < 3) return;
                    if (Number.isFinite(audioEl.duration) && audioEl.duration > 10 && audioEl.currentTime >= audioEl.duration - 2) return;
                    const sec = Math.floor(audioEl.currentTime);
                    if (Math.abs(sec - lastSavedSec) < 8) return;
                    lastSavedSec = sec;
                    const cur = readCheckpoints();
                    cur.lastAudio = {
                        trackId: tId,
                        title: trackTitle,
                        url: trackPageUrl,
                        seconds: sec,
                        duration: Number.isFinite(audioEl.duration) ? Math.floor(audioEl.duration) : 0
                    };
                    writeCheckpoints(cur);
                };
                audioEl.addEventListener('timeupdate', () => saveAudioPos(false));
                audioEl.addEventListener('pause', () => saveAudioPos(false));
                audioEl.addEventListener('ended', () => saveAudioPos(true));
            });

            const cp = readCheckpoints().lastAudio;
            const hostCard = qs('.reading-card') || primaryAudio.closest('.player-inline-wrap, .planner-card, section .wrap');
            const pTrackId = normTrackId(primaryAudio);
            const matchesTrack = cp && cp.seconds > 5 && (!cp.trackId || cp.trackId === pTrackId || audios.some((a) => normTrackId(a) === cp.trackId));
            if (matchesTrack && hostCard && !qs('#resumeAudioBtn')) {
                const targetAudio = audios.find((a) => normTrackId(a) === cp.trackId) || primaryAudio;
                const m = Math.floor(cp.seconds / 60);
                const s = String(cp.seconds % 60).padStart(2, '0');
                const btn = createEl('button', 'control-btn', `Συνέχιση ακρόασης (${m}:${s}) ▶`);
                btn.type = 'button';
                btn.id = 'resumeAudioBtn';
                btn.style.marginTop = '0.6rem';
                btn.addEventListener('click', () => {
                    const applySeek = () => {
                        const dur = Number.isFinite(targetAudio.duration) && targetAudio.duration > 1 ? targetAudio.duration : (cp.duration || cp.seconds + 5);
                        const targetSec = Math.max(0, Math.min(cp.seconds, dur - 1));
                        try { targetAudio.currentTime = targetSec; } catch (e) {}
                    };
                    if (targetAudio.readyState >= 1) applySeek();
                    else {
                        targetAudio.addEventListener('loadedmetadata', applySeek, { once: true });
                        if (targetAudio.readyState === 0) targetAudio.load();
                    }
                    targetAudio.play().catch(() => {});
                });
                hostCard.append(btn);
            }
        }
    }

    // ===== Personal Feasts =====
    function readPersonalFeasts() {
        const arr = readScopedJSON(KEYS.feasts, []);
        return Array.isArray(arr) ? arr : [];
    }

    function savePersonalFeasts(arr) {
        return acc.writeKey(KEYS.feasts, arr.slice(0, 40), 'follows');
    }

    function computeNextFeastDate(f) {
        const todayK = ctx.athensDateKey(new Date());
        const yr = Number(todayK.slice(0, 4));
        let civil = f.cal === 'old' ? ctx.julianToCivilKey(`${yr}-${f.mmdd}`) : `${yr}-${f.mmdd}`;
        if (!ctx.isValidDateKey(civil) || civil < todayK) {
            civil = f.cal === 'old' ? ctx.julianToCivilKey(`${yr + 1}-${f.mmdd}`) : `${yr + 1}-${f.mmdd}`;
        }
        return { civil, daysAway: ctx.isValidDateKey(civil) ? ctx.diffCivilDays(todayK, civil) : 999 };
    }

    function exportFeastsIcs(feasts) {
        if (!feasts.length) return;
        const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
        const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Agioritiko Proskynima//Personal Feasts//EL', 'CALSCALE:GREGORIAN'];
        feasts.forEach((f) => {
            const nxt = computeNextFeastDate(f);
            if (!ctx.isValidDateKey(nxt.civil)) return;
            const d1 = nxt.civil.replace(/-/g, '');
            const d2 = ctx.shiftCivilKey(nxt.civil, 1).replace(/-/g, '');
            lines.push(
                'BEGIN:VEVENT',
                `UID:athos-personal-${f.id || d1}-${f.cal}@fyleas.github.io`,
                `DTSTAMP:${stamp}`,
                `DTSTART;VALUE=DATE:${d1}`,
                `DTEND;VALUE=DATE:${d2}`,
                `SUMMARY:${String(f.title).replace(/[,;\\]/g, ' ')}`,
                `DESCRIPTION:${f.cal === 'old' ? 'Παλαιό Ιουλιανό (Αγιορείτικο)' : 'Νέο Ημερολόγιο'} — Αγιορείτικο Προσκύνημα`,
                'END:VEVENT'
            );
        });
        lines.push('END:VCALENDAR');
        const blob = new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'oi-eortes-mou.ics';
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    }

    // ===== Personal Collections =====
    function readCollections() {
        const arr = readScopedJSON(KEYS.collections, null);
        if (Array.isArray(arr) && arr.length) return arr;
        return [{ id: 'col-prayers', name: 'Προσευχές & Πατέρες', itemIds: [] }];
    }

    function saveCollections(arr) {
        return acc.writeKey(KEYS.collections, arr.slice(0, 12), 'collections');
    }

    function recordTombstone(field, val) {
        if (!val) return;
        const cur = readScopedJSON(KEYS.tombstones, {});
        const clean = cur && typeof cur === 'object' ? { ...cur } : {};
        const arr = Array.isArray(clean[field]) ? clean[field] : [];
        if (!arr.includes(val)) arr.unshift(val);
        clean[field] = arr.slice(0, 80);
        acc.writeKey(KEYS.tombstones, clean);
    }

    // ===== Workspace Dashboard + Cloud Sync + Account Lifecycle =====
    function initWorkspacePage() {
        const appEl = qs('#workspaceApp');

        const authStatusEl = qs('#wsAuthStatus');
        const syncStatusEl = qs('#wsSyncStatus');
        const loginBtn = qs('#wsLoginBtn');
        const logoutBtn = qs('#wsLogoutBtn');
        const syncNowBtn = qs('#wsSyncNowBtn');
        const sharedDevCb = qs('#wsSharedDevice');
        const syncConsentCb = qs('#wsSyncConsent');
        const mergePreviewBox = qs('#wsMergePreview');
        const guestBox = qs('#wsGuestMigrationBox');
        const delCloudBtn = qs('#wsDeleteCloudBtn');
        const delAccBtn = qs('#wsDeleteAccountBtn');
        const exportAllBtn = qs('#wsExportAllBtn');
        const importAllBtn = qs('#wsImportAllBtn');
        const importAllFile = qs('#wsImportAllFile');

        function setSyncBadge(txt) {
            if (syncStatusEl) syncStatusEl.textContent = txt;
        }

        function readRevs() {
            const d = readScopedJSON(KEYS.revs, {});
            return d && typeof d === 'object' ? d : {};
        }

        function saveRevs(next) {
            acc.writeKey(KEYS.revs, next);
        }

        function localSnapshotForUpload() {
            const prefs = readPrefs();
            const bm = lib ? lib.read().map((x) => ({
                id: x.id, type: x.type, title: x.title, url: x.url || '',
                civilDate: x.civilDate || '', calendar: x.calendar || '', source: x.source || ''
                // Private user `note` kept strictly local unless explicit JSON backup!
            })).slice(0, 100) : [];
            const monis = readScopedJSON('athos-followed-monasteries-v1', []);
            const feasts = readPersonalFeasts().slice(0, 40);
            const cols = readCollections().slice(0, 12);
            const cp = readCheckpoints();
            const trip = window.AthosPlan ? window.AthosPlan.getPlan() : readScopedJSON('athos-pilgrimage-plan-v1', null);
            const tripHist = readScopedJSON(KEYS.tripsHistory, []);
            const rawEvents = window.AthosPersonalCalendar ? window.AthosPersonalCalendar.readRawEvents() : readScopedJSON(KEYS.events, []);
            // Strip localNote before ever building Firestore upload snapshot!
            const safeEvents = (Array.isArray(rawEvents) ? rawEvents : []).slice(0, 150).map((ev) => ({
                id: ev.id,
                title: ev.title,
                date: ev.date,
                endDate: ev.endDate || '',
                allDay: Boolean(ev.allDay),
                startTime: ev.startTime || '',
                endTime: ev.endTime || '',
                tz: ev.tz || 'Europe/Athens',
                category: ev.category || 'custom',
                color: ev.color || '#b99a58',
                recurrence: ev.recurrence || 'none',
                exceptions: Array.isArray(ev.exceptions) ? ev.exceptions.slice(0, 40) : [],
                overrides: ev.overrides && typeof ev.overrides === 'object' ? ev.overrides : {},
                updatedRev: Number(ev.updatedRev) || 1
            }));

            return {
                preferences: {
                    calendar: prefs.calendar,
                    fontScale: prefs.fontScale,
                    theme: prefs.theme,
                    language: prefs.language,
                    timezone: prefs.timezone,
                    layers: prefs.layers,
                    trackCheckpoints: prefs.trackCheckpoints,
                    homeOrder: prefs.homeOrder,
                    syncCategories: prefs.syncCategories
                },
                bookmarks: { items: bm },
                follows: { monasteries: monis.slice(0, 26), feasts },
                collections: { folders: cols },
                reading: { lastReading: cp.lastReading || null, lastAudio: cp.lastAudio || null },
                trips: {
                    currentTrip: trip && (trip.arrival || (trip.placeIds && trip.placeIds.length) || (trip.monis && trip.monis.length))
                        ? {
                            arrival: trip.arrival || '',
                            departure: trip.departure || '',
                            monis: (trip.monis || []).slice(0, 30),
                            placeIds: (trip.placeIds || []).slice(0, 30)
                        }
                        : null,
                    history: Array.isArray(tripHist) ? tripHist.slice(0, 10) : []
                },
                calendar: { events: safeEvents }
            };
        }

        function applyCloudSnapshot(cloudData, enabledSlots) {
            const tombs = readScopedJSON(KEYS.tombstones, {});
            const localRevs = readRevs();
            let applied = 0;

            if (enabledSlots.includes('preferences') && cloudData.preferences) {
                const cp = cloudData.preferences;
                const curP = readPrefs();
                const merged = {
                    ...curP,
                    calendar: ['old', 'new', 'both'].includes(cp.calendar) ? cp.calendar : curP.calendar,
                    fontScale: ['normal', 'large', 'xlarge'].includes(cp.fontScale) ? cp.fontScale : curP.fontScale,
                    theme: ['byzantine-dark', 'parchment-light', 'high-contrast'].includes(cp.theme) ? cp.theme : curP.theme,
                    language: cp.language === 'en' ? 'en' : curP.language,
                    timezone: cp.timezone === 'local' ? 'local' : curP.timezone,
                    layers: cp.layers ? { ...curP.layers, ...cp.layers } : curP.layers,
                    trackCheckpoints: typeof cp.trackCheckpoints === 'boolean' ? cp.trackCheckpoints : curP.trackCheckpoints,
                    homeOrder: Array.isArray(cp.homeOrder) && cp.homeOrder.length ? cp.homeOrder : curP.homeOrder,
                    syncCategories: { ...curP.syncCategories, ...(cp.syncCategories || {}) }
                };
                savePrefs(merged, false);
                localRevs.preferences = Math.max(localRevs.preferences || 0, Number(cp.revision) || 0);
                applied++;
            }

            if (enabledSlots.includes('bookmarks') && Array.isArray(cloudData.bookmarks?.items) && lib) {
                const delBm = new Set(tombs.bookmarkIds || []);
                cloudData.bookmarks.items.forEach((it) => {
                    if (it && it.id && !delBm.has(it.id) && !lib.has(it.id, it.civilDate, it.calendar)) {
                        lib.save(it);
                    }
                });
                acc.clearDirtySlot('bookmarks');
                localRevs.bookmarks = Math.max(localRevs.bookmarks || 0, Number(cloudData.bookmarks.revision) || 0);
                applied++;
            }

            if (enabledSlots.includes('follows') && cloudData.follows) {
                if (Array.isArray(cloudData.follows.monasteries)) {
                    const curM = readScopedJSON('athos-followed-monasteries-v1', []);
                    acc.writeKey('athos-followed-monasteries-v1', Array.from(new Set([...curM, ...cloudData.follows.monasteries])).slice(0, 26));
                    window.dispatchEvent(new CustomEvent('athos:follows-updated'));
                }
                if (Array.isArray(cloudData.follows.feasts)) {
                    const delFeasts = new Set(tombs.feastKeys || []);
                    const curF = readPersonalFeasts();
                    const seenF = new Set(curF.map((x) => `${x.mmdd}|${x.cal}`));
                    const toAdd = cloudData.follows.feasts.filter((x) => x && !seenF.has(`${x.mmdd}|${x.cal}`) && !delFeasts.has(`${x.mmdd}|${x.cal}`));
                    acc.writeKey(KEYS.feasts, [...curF, ...toAdd].slice(0, 40));
                }
                localRevs.follows = Math.max(localRevs.follows || 0, Number(cloudData.follows.revision) || 0);
                applied++;
            }

            if (enabledSlots.includes('collections') && Array.isArray(cloudData.collections?.folders)) {
                const delCols = new Set(tombs.colIds || []);
                const curCols = readCollections();
                const byId = new Map(curCols.map((c) => [c.id, { ...c, itemIds: [...(c.itemIds || [])] }]));
                cloudData.collections.folders.forEach((cf) => {
                    if (!cf || !cf.id || delCols.has(cf.id)) return;
                    if (byId.has(cf.id)) {
                        const existing = byId.get(cf.id);
                        existing.itemIds = Array.from(new Set([...existing.itemIds, ...(cf.itemIds || [])]));
                    } else if (byId.size < 12) {
                        byId.set(cf.id, { id: cf.id, name: String(cf.name || 'Συλλογή').slice(0, 80), itemIds: Array.isArray(cf.itemIds) ? cf.itemIds : [] });
                    }
                });
                acc.writeKey(KEYS.collections, Array.from(byId.values()).slice(0, 12));
                localRevs.collections = Math.max(localRevs.collections || 0, Number(cloudData.collections.revision) || 0);
                applied++;
            }

            if (enabledSlots.includes('calendar') && Array.isArray(cloudData.calendar?.events)) {
                const delEvs = new Set(tombs.eventIds || []);
                const curEvs = readScopedJSON(KEYS.events, []);
                const byId = new Map((Array.isArray(curEvs) ? curEvs : []).map((e) => [e.id, e]));
                cloudData.calendar.events.forEach((ce) => {
                    if (!ce || !ce.id || delEvs.has(ce.id)) return;
                    const loc = byId.get(ce.id);
                    if (!loc || (Number(ce.updatedRev) || 0) >= (Number(loc.updatedRev) || 0)) {
                        byId.set(ce.id, ce);
                    }
                });
                acc.writeKey(KEYS.events, Array.from(byId.values()).slice(0, 150));
                window.dispatchEvent(new CustomEvent('athos:calendar-updated'));
                localRevs.calendar = Math.max(localRevs.calendar || 0, Number(cloudData.calendar.revision) || 0);
                applied++;
            }

            if (enabledSlots.includes('reading') && cloudData.reading) {
                const curR = readCheckpoints();
                const cr = cloudData.reading;
                const nextR = {
                    lastReading: (cr.lastReading && (!curR.lastReading || (cr.lastReading.updatedAt || '') >= (curR.lastReading.updatedAt || '')))
                        ? cr.lastReading
                        : curR.lastReading,
                    lastAudio: (cr.lastAudio && (!curR.lastAudio || (cr.lastAudio.seconds || 0) >= (curR.lastAudio.seconds || 0)))
                        ? cr.lastAudio
                        : curR.lastAudio
                };
                acc.writeKey(KEYS.reading, nextR);
                localRevs.reading = Math.max(localRevs.reading || 0, Number(cr.revision) || 0);
                applied++;
            }

            if (enabledSlots.includes('trips') && cloudData.trips) {
                const ct = cloudData.trips.currentTrip;
                if (ct && window.AthosPlan) {
                    const curPlan = window.AthosPlan.getPlan();
                    const mergedIds = Array.from(new Set([...(curPlan.placeIds || []), ...(ct.placeIds || [])]));
                    const mergedMonis = Array.from(new Set([...(curPlan.monis || []), ...(ct.monis || [])]));
                    window.AthosPlan.setPlan({
                        arrival: curPlan.arrival || ct.arrival || '',
                        departure: curPlan.departure || ct.departure || '',
                        checks: curPlan.checks || [],
                        monis: mergedMonis,
                        placeIds: mergedIds,
                        itinerary: curPlan.itinerary || []
                    });
                    acc.clearDirtySlot('trips');
                }
                if (Array.isArray(cloudData.trips.history)) {
                    const curH = readScopedJSON(KEYS.tripsHistory, []);
                    const seenH = new Set(curH.map((x) => `${x?.arrival || ''}|${x?.departure || ''}`));
                    const nextH = [...curH, ...cloudData.trips.history.filter((x) => x && !seenH.has(`${x.arrival || ''}|${x.departure || ''}`))].slice(0, 10);
                    acc.writeKey(KEYS.tripsHistory, nextH);
                }
                localRevs.trips = Math.max(localRevs.trips || 0, Number(cloudData.trips.revision) || 0);
                applied++;
            }

            saveRevs(localRevs);
            renderAllWorkspacePanels();
            return applied;
        }

        async function syncWithFirestore(mode, guardCtx) {
            const user = acc.getUser();
            if (!user) {
                setSyncBadge('Λειτουργία επισκέπτη — τα δεδομένα τηρούνται τοπικά.');
                return;
            }
            const capUid = guardCtx?.uid || user.uid;
            const capEpoch = guardCtx?.epoch ?? acc.getEpoch();
            if (acc.isStale(capUid, capEpoch)) return;

            if (acc.readRaw(KEYS.syncConsent) !== '1') {
                setSyncBadge('Συνδεδεμένος — ο συγχρονισμός cloud είναι ανενεργός (ενεργοποιήστε το πλαίσιο συγκατάθεσης).');
                return;
            }
            if (navigator.onLine === false) {
                const pending = acc.readDirtySlots().length;
                setSyncBadge(`Εκτός σύνδεσης${pending ? ` — ${pending} αλλαγές σε ουρά για αυτόματο συγχρονισμό` : ''}.`);
                return;
            }

            setSyncBadge(mode === 'auto' ? 'Αυτόματος συγχρονισμός…' : 'Επικοινωνία με Cloud Firestore…');
            try {
                const { db, fsMod } = await acc.loadFirebaseSdk();
                if (acc.isStale(capUid, capEpoch)) return;

                const prefs = readPrefs();
                const enabledSlots = FIXED_SLOTS.filter((slot) => prefs.syncCategories[slot] !== false);
                const localRevs = readRevs();

                if (mode === 'preview' || mode === 'pull') {
                    const cloudData = {};
                    await Promise.all(enabledSlots.map(async (slot) => {
                        const ref = fsMod.doc(db, 'users', capUid, 'state', slot);
                        const dSnap = await fsMod.getDoc(ref);
                        if (dSnap.exists()) cloudData[slot] = dSnap.data();
                    }));
                    if (acc.isStale(capUid, capEpoch)) return;

                    const foundSlots = Object.keys(cloudData);
                    if (mode === 'preview' && mergePreviewBox) {
                        mergePreviewBox.replaceChildren();
                        if (!foundSlots.length) {
                            mergePreviewBox.hidden = true;
                            const pending = acc.readDirtySlots().length;
                            setSyncBadge(pending ? `Συνδεδεμένος (${pending} τοπικές αλλαγές έτοιμες για αποστολή).` : 'Συνδεδεμένος — δεν βρέθηκαν παλαιότερα δεδομένα στο cloud.');
                            return;
                        }
                        const newerSlots = foundSlots.filter((s) => (Number(cloudData[s]?.revision) || 0) > (localRevs[s] || 0));
                        const detailsTxt = `Βρέθηκαν ${foundSlots.length} ενότητες στο cloud (${foundSlots.join(', ')})${newerSlots.length ? ` · νεότερες αναθεωρήσεις: ${newerSlots.join(', ')}` : ''}.`;
                        mergePreviewBox.append(createEl('p', '', detailsTxt));
                        const row = createEl('div', 'hero-cta-row');
                        row.style.justifyContent = 'flex-start';
                        row.style.marginTop = '0.5rem';
                        const pullBtn = createEl('button', 'control-btn', 'Εφαρμογή από Cloud (Συγχώνευση)');
                        pullBtn.type = 'button';
                        pullBtn.addEventListener('click', () => {
                            if (acc.isStale(capUid, capEpoch)) return;
                            const c = applyCloudSnapshot(cloudData, enabledSlots);
                            mergePreviewBox.hidden = true;
                            setSyncBadge(`Συγχωνεύτηκαν επιτυχώς ${c} ενότητες από Firestore ✓`);
                        });
                        const pushNow = createEl('button', 'control-btn', 'Αποστολή Τοπικών στο Cloud');
                        pushNow.type = 'button';
                        pushNow.addEventListener('click', () => syncWithFirestore('push', { uid: capUid, epoch: capEpoch }));
                        const keepBtn = createEl('button', 'control-btn', 'Απόκρυψη');
                        keepBtn.type = 'button';
                        keepBtn.addEventListener('click', () => { mergePreviewBox.hidden = true; });
                        row.append(pullBtn, pushNow, keepBtn);
                        mergePreviewBox.append(row);
                        mergePreviewBox.hidden = false;
                        setSyncBadge(`Προεπισκόπηση cloud έτοιμη (${foundSlots.length} ενότητες).`);
                        return;
                    }

                    const applied = foundSlots.length ? applyCloudSnapshot(cloudData, enabledSlots) : 0;
                    if (mergePreviewBox) mergePreviewBox.hidden = true;
                    setSyncBadge(`Συγχρονισμένο ✓ (${applied} ενότητες).`);
                    return;
                }

                // Push ('push' or debounced 'auto' for dirty slots only!)
                const dirty = acc.readDirtySlots();
                const slotsToWrite = mode === 'auto'
                    ? enabledSlots.filter((s) => dirty.includes(s))
                    : enabledSlots;

                if (!slotsToWrite.length) {
                    setSyncBadge('Συγχρονισμένο ✓ (καμία εκκρεμής αλλαγή).');
                    return;
                }

                // Compare-and-merge if remote revision moved ahead before writing
                const remoteDocs = {};
                await Promise.all(slotsToWrite.map(async (slot) => {
                    const ref = fsMod.doc(db, 'users', capUid, 'state', slot);
                    try {
                        const existingSnap = await fsMod.getDoc(ref);
                        if (existingSnap.exists()) remoteDocs[slot] = existingSnap.data();
                    } catch (e) {}
                }));
                if (acc.isStale(capUid, capEpoch)) return;

                const aheadSlots = slotsToWrite.filter((s) => (Number(remoteDocs[s]?.revision) || 0) > (localRevs[s] || 0));
                if (aheadSlots.length) {
                    applyCloudSnapshot(remoteDocs, aheadSlots);
                }

                const snap = localSnapshotForUpload();
                const nextRevs = { ...readRevs() };
                const batch = typeof fsMod.writeBatch === 'function' ? fsMod.writeBatch(db) : null;
                let written = 0;

                slotsToWrite.forEach((slot) => {
                    const ref = fsMod.doc(db, 'users', capUid, 'state', slot);
                    const baseRev = Math.max(Number(nextRevs[slot]) || 0, Number(remoteDocs[slot]?.revision) || 0);
                    const newRev = baseRev + 1;
                    nextRevs[slot] = newRev;
                    const payload = {
                        schemaVersion: 2,
                        revision: newRev,
                        updatedAt: fsMod.serverTimestamp(),
                        ...snap[slot]
                    };
                    if (batch) batch.set(ref, payload);
                    written++;
                });

                if (batch && written > 0) {
                    await batch.commit();
                } else {
                    for (const slot of slotsToWrite) {
                        const ref = fsMod.doc(db, 'users', capUid, 'state', slot);
                        const baseRev = Math.max(Number(nextRevs[slot]) || 0, Number(remoteDocs[slot]?.revision) || 0);
                        nextRevs[slot] = baseRev + 1;
                        await fsMod.setDoc(ref, { schemaVersion: 2, revision: nextRevs[slot], updatedAt: fsMod.serverTimestamp(), ...snap[slot] });
                    }
                }
                if (acc.isStale(capUid, capEpoch)) return;

                saveRevs(nextRevs);
                slotsToWrite.forEach((s) => acc.clearDirtySlot(s));
                acc.writeKey(KEYS.tombstones, {});
                if (mergePreviewBox) mergePreviewBox.hidden = true;
                setSyncBadge(`Συγχρονισμένο ✓ (${written} ενότητες, αυτόματα).`);
            } catch (err) {
                if (acc.isStale(capUid, capEpoch)) return;
                const code = err?.code || '';
                if (code === 'permission-denied' || String(err?.message).includes('Missing or insufficient permissions')) {
                    setSyncBadge('Πρόσβαση απορρίφθηκε (permission-denied): δημοσιεύστε το ενημερωμένο firestore.rules στο Firebase Console (fyleas4).');
                } else {
                    setSyncBadge(`Σύγκρουση/Σφάλμα συγχρονισμού — τα δεδομένα τηρούνται τοπικά (${code || err?.message || 'offline'}).`);
                }
            }
        }

        acc.registerSyncHandler(syncWithFirestore);

        function renderGuestMigrationBox() {
            if (!guestBox) return;
            guestBox.replaceChildren();
            if (!acc.isSignedIn()) {
                guestBox.hidden = true;
                return;
            }
            const gSum = acc.getGuestSummary();
            if (gSum.totalCount === 0 && !gSum.hasTrip) {
                guestBox.hidden = true;
                return;
            }
            guestBox.hidden = false;
            guestBox.append(createEl('span', 'hub-card-kicker', 'Τοπικά Δεδομένα Επισκέπτη'));
            guestBox.append(createEl('p', 'fast-main', `Βρέθηκαν τοπικά στοιχεία από λειτουργία επισκέπτη (${gSum.bookmarks} αποθηκευμένα, ${gSum.events} καταχωρίσεις ημερολογίου, ${gSum.feasts} εορτές, ${gSum.follows} Μονές${gSum.hasTrip ? ', 1 πρόγραμμα προσκυνήματος' : ''}). Θέλετε να μεταφερθούν στον λογαριασμό σας;`));
            const row = createEl('div', 'hero-cta-row');
            row.style.justifyContent = 'flex-start';
            row.style.marginTop = '0.5rem';
            const impBtn = createEl('button', 'control-btn', 'Εισαγωγή με διπλότυπο έλεγχο ✓');
            impBtn.type = 'button';
            impBtn.addEventListener('click', () => {
                const res = acc.importGuestDataToCurrentAccount(['bookmarks', 'follows', 'collections', 'calendar', 'trips']);
                guestBox.replaceChildren(createEl('p', 'live-note', `Μεταφέρθηκαν ${res.imported} νέα στοιχεία στον λογαριασμό σας (το τοπικό αντίγραφο επισκέπτη διατηρήθηκε).`));
                renderAllWorkspacePanels();
            });
            const skipBtn = createEl('button', 'control-btn', 'Κράτηση ξεχωριστά (Παράλειψη)');
            skipBtn.type = 'button';
            skipBtn.addEventListener('click', () => { guestBox.hidden = true; });
            row.append(impBtn, skipBtn);
            guestBox.append(row);
        }

        function renderDashboardSummary() {
            const box = qs('#wsOverviewGrid');
            if (!box) return;
            const todayK = ctx.athensDateKey(new Date());
            const tomorrowK = ctx.shiftCivilKey(todayK, 1);
            const eo = window.ATHOS_EORTOLOGIO?.fixed || {};
            const todayOld = ctx.civilToJulianKey(todayK);
            const tomorrowOld = ctx.civilToJulianKey(tomorrowK);

            const bmCount = lib ? lib.read().length : 0;
            const monCount = readScopedJSON('athos-followed-monasteries-v1', []).length;
            const feastCount = readPersonalFeasts().length;
            const evCount = readScopedJSON(KEYS.events, []).length;
            const trip = window.AthosPlan ? window.AthosPlan.getPlan() : readScopedJSON('athos-pilgrimage-plan-v1', null);

            box.replaceChildren();
            const cards = [
                {
                    kicker: 'Σήμερα & Αύριο (Παλαιό Αγιορείτικο)',
                    title: ctx.formatGreekDate(todayK, true),
                    body: `Σήμερα (${ctx.formatGreekDate(todayOld, false)} Ιουλ.): ${(eo[todayOld.slice(5, 10)] || ['Ημερήσια ακολουθία'])[0]}. Αύριο: ${(eo[tomorrowOld.slice(5, 10)] || ['Ημερήσια ακολουθία'])[0]}.`,
                    href: `imerologio/index.html?date=${todayK}&calendar=old`,
                    cta: 'Ημερολόγιο →'
                },
                {
                    kicker: 'Προσωπικός Χώρος',
                    title: `${evCount} Γεγονότα · ${bmCount} Αποθηκευμένα · ${monCount} Μονές · ${feastCount} Εορτές`,
                    body: 'Ανεξάρτητο απομονωμένο προφίλ με αυτόματη τοπική αποθήκευση & επιλεκτικό συγχρονισμό.',
                    href: 'anagnostirio/index.html',
                    cta: 'Προσωπική Βιβλιοθήκη →'
                },
                {
                    kicker: 'Επόμενο Προσκύνημα',
                    title: trip?.arrival ? `${ctx.formatGreekDate(trip.arrival, false)} – ${ctx.formatGreekDate(trip.departure || trip.arrival, false)}` : 'Χωρίς ενεργό πρόγραμμα',
                    body: (trip?.monis?.length) ? `Επιλεγμένες Μονές: ${trip.monis.slice(0, 4).join(', ')}` : 'Οργανώστε ημερομηνίες, Μονές και offline πακέτο.',
                    href: 'proskynima/index.html',
                    cta: 'Σχεδιαστής Προσκυνήματος →'
                }
            ];
            cards.forEach((c) => {
                const art = createEl('article', 'hub-card');
                art.append(createEl('span', 'hub-card-kicker', c.kicker), createEl('h3', '', c.title), createEl('p', '', c.body));
                const a = createEl('a', 'hub-card-link', c.cta);
                a.href = relToRoot(c.href);
                art.append(a);
                box.append(art);
            });
        }

        function renderPersonalFeastsUI() {
            const listEl = qs('#wsFeastsList');
            const summaryEl = qs('#wsFeastsSummary');
            if (!listEl) return;
            const list = readPersonalFeasts();
            if (summaryEl) summaryEl.textContent = `${list.length} επιλεγμένες εορτές (αποθηκευμένες στον τρέχοντα χώρο).`;
            listEl.replaceChildren();
            if (!list.length) {
                listEl.append(createEl('p', 'live-note', 'Επιλέξτε εορτές από τα προτεινόμενα ή προσθέστε όνομα Αγίου & ημερομηνία παραπάνω.'));
                return;
            }
            const sorted = list.map((f, idx) => ({ ...f, idx, ...computeNextFeastDate(f) })).sort((a, b) => a.daysAway - b.daysAway);
            sorted.forEach((f) => {
                const card = createEl('article', 'hub-card');
                const daysTxt = f.daysAway === 0 ? 'Σήμερα' : f.daysAway === 1 ? 'Αύριο' : `Σε ${f.daysAway} ημέρες`;
                card.append(createEl('span', 'hub-card-kicker', `${f.cal === 'old' ? 'Παλαιό' : 'Νέο'} · ${daysTxt}`));
                card.append(createEl('h3', '', f.title));
                card.append(createEl('p', 'countdown-date', ctx.formatGreekDate(f.civil, true)));
                const row = createEl('div', 'hero-cta-row');
                row.style.justifyContent = 'flex-start';
                const goA = createEl('a', 'control-btn', 'Ημερολόγιο →');
                goA.href = `${relToRoot('imerologio/index.html')}?date=${f.civil}&calendar=${f.cal}`;
                const delBtn = createEl('button', 'control-btn', 'Αφαίρεση');
                delBtn.type = 'button';
                delBtn.addEventListener('click', () => {
                    const next = readPersonalFeasts();
                    const removed = next[f.idx];
                    if (removed) recordTombstone('feastKeys', `${removed.mmdd}|${removed.cal}`);
                    next.splice(f.idx, 1);
                    savePersonalFeasts(next);
                    renderPersonalFeastsUI();
                    renderDashboardSummary();
                });
                row.append(goA, delBtn);
                card.append(row);
                listEl.append(card);
            });
        }

        function renderCollectionsUI() {
            const box = qs('#wsCollectionsList');
            if (!box) return;
            const cols = readCollections();
            const bmItems = lib ? lib.read() : [];
            box.replaceChildren();
            cols.forEach((col, cIdx) => {
                const card = createEl('article', 'hub-card');
                const matched = bmItems.filter((b) => (col.itemIds || []).includes(b.id));
                card.append(createEl('span', 'hub-card-kicker', `Συλλογή (${matched.length} στοιχεία)`));
                card.append(createEl('h3', '', col.name));

                if (bmItems.length) {
                    const sel = document.createElement('select');
                    sel.className = 'cal-select';
                    sel.style.marginTop = '0.45rem';
                    sel.append(new Option('+ Προσθήκη αποθηκευμένου στοιχείου...', ''));
                    bmItems.slice(0, 30).forEach((b) => {
                        if (!(col.itemIds || []).includes(b.id)) sel.append(new Option(b.title.slice(0, 48), b.id));
                    });
                    sel.addEventListener('change', () => {
                        if (!sel.value) return;
                        const next = readCollections();
                        if (!next[cIdx].itemIds.includes(sel.value)) next[cIdx].itemIds.push(sel.value);
                        saveCollections(next);
                        renderCollectionsUI();
                    });
                    card.append(sel);
                }

                if (matched.length) {
                    const ul = createEl('ul', 'saints-list');
                    ul.style.marginTop = '0.5rem';
                    matched.forEach((it) => {
                        const li = document.createElement('li');
                        const a = createEl('a', '', it.title);
                        a.href = it.url ? (it.url.startsWith('http') ? it.url : relToRoot(it.url)) : relToRoot('anagnostirio/index.html');
                        if (it.url && it.url.startsWith('http')) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
                        li.append(a);
                        ul.append(li);
                    });
                    card.append(ul);
                }

                const act = createEl('div', 'hero-cta-row');
                act.style.justifyContent = 'flex-start';
                act.style.marginTop = '0.5rem';
                const expPublic = createEl('button', 'control-btn', 'Κοινοποίηση δημόσιων συνδέσμων');
                expPublic.type = 'button';
                expPublic.addEventListener('click', async () => {
                    const pubLines = matched.filter((x) => x.url).map((x) => `• ${x.title}: ${new URL(x.url, window.location.origin).href}`);
                    const txt = pubLines.length ? `${col.name}\n${pubLines.join('\n')}` : `${col.name} (χωρίς δημόσιους συνδέσμους)`;
                    try {
                        await navigator.clipboard.writeText(txt);
                        expPublic.textContent = 'Αντιγράφηκε (χωρίς σημειώσεις) ✓';
                    } catch (e) {}
                });
                act.append(expPublic);
                if (cols.length > 1) {
                    const delC = createEl('button', 'control-btn', 'Διαγραφή');
                    delC.type = 'button';
                    delC.addEventListener('click', () => {
                        const next = readCollections();
                        if (next[cIdx]?.id) recordTombstone('colIds', next[cIdx].id);
                        next.splice(cIdx, 1);
                        saveCollections(next);
                        renderCollectionsUI();
                    });
                    act.append(delC);
                }
                card.append(act);
                box.append(card);
            });
        }

        function renderResumeUI() {
            const box = qs('#wsResumeBox');
            const toggle = qs('#wsTrackCheckpoints');
            if (!box) return;
            const prefs = readPrefs();
            if (toggle) toggle.checked = prefs.trackCheckpoints;
            const cp = readCheckpoints();
            box.replaceChildren();
            if (!cp.lastReading && !cp.lastAudio) {
                box.append(createEl('p', 'live-note', prefs.trackCheckpoints
                    ? 'Δεν υπάρχει ακόμη αποθηκευμένη θέση ανάγνωσης ή ακρόασης.'
                    : 'Η καταγραφή θέσης ανάγνωσης είναι απενεργοποιημένη. Ενεργοποιήστε την παραπάνω εφόσον επιθυμείτε συνέχιση μεταξύ συσκευών.'));
                return;
            }
            if (cp.lastReading) {
                const c = createEl('article', 'hub-card');
                c.append(createEl('span', 'hub-card-kicker', `Τελευταίο Ανάγνωσμα · ${cp.lastReading.updatedAt || ''}`));
                c.append(createEl('h3', '', cp.lastReading.title));
                const a = createEl('a', 'hub-card-link', 'Συνέχιση ανάγνωσης →');
                a.href = relToRoot(cp.lastReading.url);
                c.append(a);
                box.append(c);
            }
            if (cp.lastAudio) {
                const c = createEl('article', 'hub-card');
                const m = Math.floor(cp.lastAudio.seconds / 60);
                const s = String(cp.lastAudio.seconds % 60).padStart(2, '0');
                c.append(createEl('span', 'hub-card-kicker', 'Τελευταία Ακρόαση'));
                c.append(createEl('h3', '', `${cp.lastAudio.title} (${m}:${s})`));
                const a = createEl('a', 'hub-card-link', 'Συνέχιση ακρόασης →');
                a.href = relToRoot(cp.lastAudio.url);
                c.append(a);
                box.append(c);
            }
        }

        function renderHomeCustomizer(prefs) {
            const listHost = qs('#wsHomeCustomizer');
            const prevHost = qs('#wsHomePreview');
            if (!listHost) return;
            const p = prefs || readPrefs();
            const enabledSet = new Set(p.homeOrder);
            const fullOrder = [...p.homeOrder, ...DEFAULT_HOME_ORDER.filter((id) => !enabledSet.has(id))];

            listHost.replaceChildren();
            fullOrder.forEach((secId, idx) => {
                const meta = HOME_SECTIONS_META.find((m) => m.id === secId);
                if (!meta) return;
                const row = createEl('div', 'ws-home-row');
                const lbl = createEl('label', 'news-source-chk');
                const cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.dataset.wsHomeSec = secId;
                cb.checked = enabledSet.has(secId);
                cb.addEventListener('change', () => {
                    const cur = readPrefs();
                    const nextOrder = fullOrder.filter((id) => id === secId ? cb.checked : cur.homeOrder.includes(id));
                    cur.homeOrder = nextOrder;
                    savePrefs(cur);
                    renderHomeCustomizer(cur);
                });
                lbl.append(cb, createEl('span', '', meta.label));
                row.append(lbl);

                const btns = createEl('div', 'ws-home-row-btns');
                const upB = createEl('button', 'control-btn mini-save-btn', '↑');
                upB.type = 'button';
                upB.title = 'Μετακίνηση επάνω';
                upB.disabled = idx === 0;
                upB.addEventListener('click', () => {
                    const nextFull = [...fullOrder];
                    [nextFull[idx - 1], nextFull[idx]] = [nextFull[idx], nextFull[idx - 1]];
                    const cur = readPrefs();
                    const curSet = new Set(cur.homeOrder);
                    cur.homeOrder = nextFull.filter((id) => curSet.has(id));
                    savePrefs(cur);
                    renderHomeCustomizer(cur);
                });
                const dnB = createEl('button', 'control-btn mini-save-btn', '↓');
                dnB.type = 'button';
                dnB.title = 'Μετακίνηση κάτω';
                dnB.disabled = idx === fullOrder.length - 1;
                dnB.addEventListener('click', () => {
                    const nextFull = [...fullOrder];
                    [nextFull[idx + 1], nextFull[idx]] = [nextFull[idx], nextFull[idx + 1]];
                    const cur = readPrefs();
                    const curSet = new Set(cur.homeOrder);
                    cur.homeOrder = nextFull.filter((id) => curSet.has(id));
                    savePrefs(cur);
                    renderHomeCustomizer(cur);
                });
                btns.append(upB, dnB);
                row.append(btns);
                listHost.append(row);
            });

            if (prevHost) {
                prevHost.replaceChildren();
                p.homeOrder.forEach((secId, i) => {
                    const meta = HOME_SECTIONS_META.find((m) => m.id === secId);
                    if (meta) prevHost.append(createEl('span', 'ws-preview-pill', `${i + 1}. ${meta.label}`));
                });
            }
        }

        function renderPrefsUI() {
            const prefs = readPrefs();
            if (qs('#wsPrefCal')) qs('#wsPrefCal').value = prefs.calendar;
            if (qs('#wsPrefFont')) qs('#wsPrefFont').value = prefs.fontScale;
            if (qs('#wsPrefTheme')) qs('#wsPrefTheme').value = prefs.theme;
            if (qs('#wsPrefLang')) qs('#wsPrefLang').value = prefs.language;
            if (qs('#wsPrefTz')) qs('#wsPrefTz').value = prefs.timezone;
            renderHomeCustomizer(prefs);
            document.querySelectorAll('[data-ws-sync-cat]').forEach((cb) => {
                cb.checked = Boolean(prefs.syncCategories[cb.dataset.wsSyncCat]);
            });
            if (syncConsentCb) syncConsentCb.checked = acc.readRaw(KEYS.syncConsent) === '1';
            if (sharedDevCb) sharedDevCb.checked = acc.isSharedDevice();
        }

        function renderAllWorkspacePanels() {
            renderGuestMigrationBox();
            renderDashboardSummary();
            renderPersonalFeastsUI();
            renderCollectionsUI();
            renderResumeUI();
            renderPrefsUI();
        }

        function handleAccountState(st) {
            if (!appEl) return;
            const user = st.user;
            if (loginBtn) loginBtn.hidden = Boolean(user);
            if (logoutBtn) logoutBtn.hidden = !user;
            if (delCloudBtn) delCloudBtn.hidden = !user;
            if (delAccBtn) delAccBtn.hidden = !user;

            if (st.authLoading) {
                if (authStatusEl) authStatusEl.textContent = 'Έλεγχος συνδεδεμένου λογαριασμού Google…';
            } else if (user) {
                if (authStatusEl) authStatusEl.textContent = `Συνδεδεμένος λογαριασμός Google: ${user.displayName ? `${user.displayName} · ` : ''}${user.email || user.uid} (UID: ${user.uid})`;
                syncWithFirestore('preview', { uid: user.uid, epoch: st.epoch });
            } else {
                if (mergePreviewBox) mergePreviewBox.hidden = true;
                if (authStatusEl) authStatusEl.textContent = 'Λειτουργία επισκέπτη (Απομονωμένη τοπική αποθήκευση — δεν απαιτείται σύνδεση).';
                setSyncBadge('Τοπικά μόνο.');
            }
            renderAllWorkspacePanels();
        }

        if (appEl) {
            loginBtn?.addEventListener('click', async () => {
                if (authStatusEl) authStatusEl.textContent = 'Άνοιγμα σύνδεσης Google…';
                try {
                    await acc.signInWithGoogle();
                } catch (err) {
                    const code = err?.code || '';
                    if (authStatusEl) {
                        authStatusEl.textContent = code === 'auth/popup-blocked'
                            ? 'Το αναδυόμενο παράθυρο σύνδεσης εμποδίστηκε από τον browser — επιτρέψτε τα popups για αυτόν τον ιστότοπο και δοκιμάστε ξανά.'
                            : `Σφάλμα σύνδεσης Google: ${code || err?.message}`;
                    }
                }
            });

            logoutBtn?.addEventListener('click', () => acc.signOutUser());

            sharedDevCb?.addEventListener('change', () => {
                acc.setSharedDevice(sharedDevCb.checked);
                setSyncBadge(sharedDevCb.checked
                    ? 'Λειτουργία κοινόχρηστης συσκευής: τα στοιχεία της συνεδρίας θα εκκαθαριστούν κατά την έξοδο.'
                    : 'Απενεργοποιήθηκε η λειτουργία κοινόχρηστης συσκευής.');
            });

            syncConsentCb?.addEventListener('change', () => {
                acc.writeKey(KEYS.syncConsent, syncConsentCb.checked ? '1' : '0');
                if (syncConsentCb.checked && acc.isSignedIn()) {
                    setSyncBadge('Ο αυτόματος συγχρονισμός cloud ενεργοποιήθηκε.');
                    syncWithFirestore('preview');
                } else {
                    acc.cancelPendingSync();
                    setSyncBadge('Ο συγχρονισμός cloud απενεργοποιήθηκε — τα δεδομένα μένουν τοπικά.');
                }
            });

            syncNowBtn?.addEventListener('click', () => syncWithFirestore('push'));

            delCloudBtn?.addEventListener('click', async () => {
                const user = acc.getUser();
                if (!user) return;
                setSyncBadge('Διαγραφή συγχρονισμένων εγγράφων Firestore…');
                try {
                    const { auth, db, authMod, fsMod } = await acc.loadFirebaseSdk();
                    await authMod.reauthenticateWithPopup(auth.currentUser, new authMod.GoogleAuthProvider());
                    const batch = fsMod.writeBatch(db);
                    FIXED_SLOTS.forEach((slot) => batch.delete(fsMod.doc(db, 'users', user.uid, 'state', slot)));
                    await batch.commit();
                    acc.writeKey(KEYS.syncConsent, '0');
                    acc.saveDirtySlots([]);
                    if (syncConsentCb) syncConsentCb.checked = false;
                    setSyncBadge('Όλα τα 7 συγχρονισμένα έγγραφα διαγράφηκαν από το cloud (τα τοπικά δεδομένα παραμένουν και ο αυτόματος συγχρονισμός απενεργοποιήθηκε).');
                } catch (err) {
                    setSyncBadge(`Δεν ολοκληρώθηκε η διαγραφή cloud: ${err?.code || err?.message}`);
                }
            });

            delAccBtn?.addEventListener('click', async () => {
                const user = acc.getUser();
                if (!user) return;
                if (!window.confirm('Οριστική διαγραφή όλων των συγχρονισμένων δεδομένων και του λογαριασμού Firebase Auth;')) return;
                const uid = user.uid;
                acc.setDeletingUid(uid);
                try {
                    const { auth, db, authMod, fsMod } = await acc.loadFirebaseSdk();
                    await authMod.reauthenticateWithPopup(auth.currentUser, new authMod.GoogleAuthProvider());
                    const batch = fsMod.writeBatch(db);
                    FIXED_SLOTS.forEach((slot) => batch.delete(fsMod.doc(db, 'users', uid, 'state', slot)));
                    await batch.commit();

                    // Mandatory server read-back verification before deleting Firebase Auth user!
                    for (const slot of FIXED_SLOTS) {
                        const chk = await fsMod.getDoc(fsMod.doc(db, 'users', uid, 'state', slot));
                        if (chk.exists()) {
                            throw new Error(`Το έγγραφο ${slot} δεν διαγράφηκε ακόμη από τον διακομιστή.`);
                        }
                    }

                    await authMod.deleteUser(auth.currentUser);
                    acc.clearScopeStorage(uid);
                    acc.setDeletingUid(null);
                    if (authStatusEl) authStatusEl.textContent = 'Επιβεβαιωμένη οριστική διαγραφή δεδομένων Firestore και λογαριασμού Auth.';
                } catch (err) {
                    acc.setDeletingUid(null);
                    setSyncBadge(`Η διαγραφή δεν ολοκληρώθηκε (${err?.code || err?.message}). Ο λογαριασμός διατηρήθηκε ασφαλώς για νέα προσπάθεια.`);
                }
            });

            // Personal Feasts handlers
            qs('#wsAddFeastBtn')?.addEventListener('click', () => {
                const t = (qs('#wsFeastTitle')?.value || '').trim();
                const dRaw = (qs('#wsFeastMmdd')?.value || '').trim();
                const c = qs('#wsFeastCal')?.value === 'old' ? 'old' : 'new';
                if (!t || !/^\d{2}-\d{2}$/.test(dRaw)) return;
                const cur = readPersonalFeasts();
                cur.unshift({ id: `${dRaw}-${c}-${Date.now().toString(36)}`, title: t.slice(0, 90), mmdd: dRaw, cal: c });
                savePersonalFeasts(cur);
                if (qs('#wsFeastTitle')) qs('#wsFeastTitle').value = '';
                renderPersonalFeastsUI();
                renderDashboardSummary();
            });
            document.querySelectorAll('[data-feast-preset]').forEach((b) => {
                b.addEventListener('click', () => {
                    const cur = readPersonalFeasts();
                    const mmdd = b.dataset.feastMmdd;
                    const cal = b.dataset.feastCal || 'new';
                    if (!cur.some((x) => x.mmdd === mmdd && x.cal === cal)) {
                        cur.push({ id: `${mmdd}-${cal}`, title: b.dataset.feastPreset, mmdd, cal });
                        savePersonalFeasts(cur);
                        renderPersonalFeastsUI();
                        renderDashboardSummary();
                    }
                });
            });
            qs('#wsFeastsIcsBtn')?.addEventListener('click', () => exportFeastsIcs(readPersonalFeasts()));
            qs('#wsFeastsCopyBtn')?.addEventListener('click', async () => {
                const txt = readPersonalFeasts().map((f) => {
                    const n = computeNextFeastDate(f);
                    return `• ${f.title}: ${ctx.formatGreekDate(n.civil, false)} (${f.cal === 'old' ? 'Παλαιό' : 'Νέο'})`;
                }).join('\n');
                if (!txt) return;
                try { await navigator.clipboard.writeText(txt); } catch (e) {}
            });

            // Personal Collections
            qs('#wsAddColBtn')?.addEventListener('click', () => {
                const name = (qs('#wsNewColName')?.value || '').trim();
                if (!name) return;
                const cur = readCollections();
                if (cur.length >= 12) return;
                cur.push({ id: `col-${Date.now()}`, name: name.slice(0, 80), itemIds: [] });
                saveCollections(cur);
                if (qs('#wsNewColName')) qs('#wsNewColName').value = '';
                renderCollectionsUI();
            });

            // Instant Auto-Save Preferences on every change
            qs('#wsTrackCheckpoints')?.addEventListener('change', (e) => {
                const p = readPrefs();
                p.trackCheckpoints = Boolean(e.target.checked);
                savePrefs(p);
                renderResumeUI();
            });

            ['#wsPrefCal', '#wsPrefFont', '#wsPrefTheme', '#wsPrefLang', '#wsPrefTz'].forEach((selId) => {
                qs(selId)?.addEventListener('change', () => {
                    const p = readPrefs();
                    p.calendar = qs('#wsPrefCal')?.value || p.calendar;
                    p.fontScale = qs('#wsPrefFont')?.value || p.fontScale;
                    p.theme = qs('#wsPrefTheme')?.value || p.theme;
                    p.language = qs('#wsPrefLang')?.value || p.language;
                    p.timezone = qs('#wsPrefTz')?.value || p.timezone;
                    ctx.setState({ calendar: p.calendar });
                    savePrefs(p);
                    setSyncBadge('Οι προτιμήσεις αποθηκεύτηκαν.');
                });
            });

            document.querySelectorAll('[data-ws-sync-cat]').forEach((cb) => {
                cb.addEventListener('change', () => {
                    const p = readPrefs();
                    p.syncCategories[cb.dataset.wsSyncCat] = cb.checked;
                    savePrefs(p);
                });
            });

            qs('#wsSavePrefsBtn')?.addEventListener('click', () => {
                const p = readPrefs();
                savePrefs(p);
                setSyncBadge('Όλες οι προτιμήσεις αποθηκεύτηκαν στον τρέχοντα λογαριασμό.');
            });

            qs('#wsResetPrefsBtn')?.addEventListener('click', () => {
                const def = getDefaultPrefs();
                savePrefs(def);
                ctx.setState({ calendar: def.calendar });
                renderPrefsUI();
                setSyncBadge('Επαναφέρθηκαν οι προεπιλογές εμφάνισης (τα δεδομένα σας δεν διαγράφηκαν).');
            });

            // Account-Scoped Full JSON Export / Import
            exportAllBtn?.addEventListener('click', () => {
                const payload = {
                    schemaVersion: '3.0',
                    accountScope: acc.getUid() ? 'google-account' : 'guest',
                    exportedAt: new Date().toISOString(),
                    privacyNotice: 'Εξαγωγή προσωπικών δεδομένων — περιέχει ιδιωτικές σημειώσεις και προσωπικό ημερολόγιο.',
                    library: lib ? lib.read() : [],
                    followedMonasteries: readScopedJSON('athos-followed-monasteries-v1', []),
                    personalFeasts: readPersonalFeasts(),
                    personalEvents: readScopedJSON(KEYS.events, []),
                    personalEventNotes: readScopedJSON(KEYS.eventNotes, {}),
                    collections: readCollections(),
                    preferences: readPrefs(),
                    checkpoints: readCheckpoints(),
                    tripPlan: window.AthosPlan ? window.AthosPlan.getPlan() : readScopedJSON('athos-pilgrimage-plan-v1', null)
                };
                const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = 'proskynitari-backup.json';
                document.body.append(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(a.href), 1500);
            });

            importAllBtn?.addEventListener('click', () => importAllFile?.click());
            importAllFile?.addEventListener('change', async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                    const data = JSON.parse(await f.text());
                    if (Array.isArray(data.library) && lib) data.library.forEach((it) => lib.save(it));
                    if (Array.isArray(data.followedMonasteries)) acc.writeKey('athos-followed-monasteries-v1', data.followedMonasteries.slice(0, 26), 'follows');
                    if (Array.isArray(data.personalFeasts)) savePersonalFeasts(data.personalFeasts);
                    if (Array.isArray(data.personalEvents) && window.AthosPersonalCalendar) {
                        data.personalEvents.forEach((ev) => window.AthosPersonalCalendar.saveEvent(ev));
                    }
                    if (data.personalEventNotes && typeof data.personalEventNotes === 'object') {
                        const curN = readScopedJSON(KEYS.eventNotes, {});
                        acc.writeKey(KEYS.eventNotes, { ...curN, ...data.personalEventNotes });
                    }
                    if (Array.isArray(data.collections)) saveCollections(data.collections);
                    if (data.preferences) savePrefs(data.preferences);
                    renderAllWorkspacePanels();
                    setSyncBadge('Εισήχθησαν επιτυχώς τα δεδομένα από το αντίγραφο JSON.');
                } catch (err) {
                    setSyncBadge('Μη έγκυρο αρχείο αντιγράφου JSON.');
                }
                importAllFile.value = '';
            });

            acc.subscribe(handleAccountState);
            handleAccountState(acc.getState());
        } else {
            acc.subscribe(() => applyGlobalPrefs(readPrefs()));
        }
    }

    window.AthosWorkspace = {
        readPrefs,
        applyGlobalPrefs,
        addPersonalFeast: (item) => {
            if (!item || !item.title || !/^\d{2}-\d{2}$/.test(item.mmdd || '')) return false;
            const cur = readPersonalFeasts();
            const cal = item.cal === 'old' ? 'old' : 'new';
            if (cur.some((x) => x.mmdd === item.mmdd && x.cal === cal)) return false;
            cur.unshift({ id: `${item.mmdd}-${cal}`, title: String(item.title).slice(0, 90), mmdd: item.mmdd, cal });
            savePersonalFeasts(cur);
            window.dispatchEvent(new CustomEvent('athos:feasts-updated'));
            return true;
        },
        hasPersonalFeast: (mmdd, cal) => readPersonalFeasts().some((x) => x.mmdd === mmdd && x.cal === (cal === 'old' ? 'old' : 'new'))
    };

    applyGlobalPrefs();
    initCheckpointsTracker();
    initWorkspacePage();
})();
