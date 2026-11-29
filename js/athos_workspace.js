/* ===== Το Προσκυνητάρι μου: Απομονωμένος Προσωπικός Χώρος, Διαμόρφωση Αρχικής, Προσωπικό Ημερολόγιο & Αυτόματος Συγχρονισμός Firebase (Spark) ===== */
(function () {
    'use strict';

    const ctx = window.AthosContext;
    const lib = window.AthosLibrary;
    const acc = window.AthosAccount;
    if (!ctx || !acc) return;

    const KEYS = {
        prefs: 'athos-workspace-prefs-v1',
        profile: 'athos-profile-v1',
        feasts: 'athos-personal-feasts-v1',
        familyFeasts: 'athos-family-feasts-v1',
        collections: 'athos-personal-collections-v1',
        reading: 'athos-reading-checkpoints-v1',
        tripsHistory: 'athos-trips-history-v1',
        myMap: 'athos-my-map-v1',
        myMapNotes: 'athos-my-map-notes-v1',
        favChurches: 'athos-fav-churches-v1',
        favRecipes: 'athos-fav-recipes-v1',
        gpxTracks: 'athos-gpx-tracks-v1',
        revs: 'athos-ws-revs-v1',
        tombstones: 'athos-ws-tombstones-v1',
        syncConsent: 'athos-firebase-sync-consent',
        events: 'athos-personal-events-v1',
        eventNotes: 'athos-personal-event-notes-v1'
    };

    const CURATED_LOCALITIES = [
        { id: 'thessaloniki', name: 'Θεσσαλονίκη', region: 'Κεντρική Μακεδονία', country: 'Ελλάδα', lat: 40.6401, lon: 22.9444, tz: 'Europe/Athens', source: 'preset' },
        { id: 'athens', name: 'Αθήνα', region: 'Αττική', country: 'Ελλάδα', lat: 37.9838, lon: 23.7275, tz: 'Europe/Athens', source: 'preset' },
        { id: 'ouranoupoli', name: 'Ουρανούπολη', region: 'Χαλκιδική', country: 'Ελλάδα', lat: 40.3261, lon: 23.9806, tz: 'Europe/Athens', source: 'preset' },
        { id: 'karyes', name: 'Καρυές (Άγιον Όρος)', region: 'Άγιον Όρος', country: 'Ελλάδα', lat: 40.2572, lon: 24.2450, tz: 'Europe/Athens', source: 'preset' },
        { id: 'dublin', name: 'Δουβλίνο', region: 'Leinster', country: 'Ιρλανδία', lat: 53.3498, lon: -6.2603, tz: 'Europe/Dublin', source: 'preset' },
        { id: 'london', name: 'Λονδίνο', region: 'Αγγλία', country: 'Ηνωμένο Βασίλειο', lat: 51.5074, lon: -0.1278, tz: 'Europe/London', source: 'preset' },
        { id: 'munich', name: 'Μόναχο', region: 'Βαυαρία', country: 'Γερμανία', lat: 48.1351, lon: 11.5820, tz: 'Europe/Berlin', source: 'preset' },
        { id: 'newyork', name: 'Νέα Υόρκη', region: 'Νέα Υόρκη', country: 'ΗΠΑ', lat: 40.7128, lon: -74.0060, tz: 'America/New_York', source: 'preset' }
    ];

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
            simpleMode: false,
            layers: { feasts: true, fasting: true, personalCal: true },
            homeOrder: [...DEFAULT_HOME_ORDER],
            syncCategories: {
                preferences: true,
                bookmarks: true,
                follows: true,
                collections: true,
                profile: false,
                calendar: false,
                reading: false,
                trips: false
            }
        };
    }

    function readProfile() {
        const def = { firstName: '', locality: null, interests: [], confirmedFeast: null };
        const saved = readScopedJSON(KEYS.profile, null);
        if (!saved || typeof saved !== 'object') return def;
        return {
            firstName: typeof saved.firstName === 'string' ? saved.firstName.trim().slice(0, 32) : '',
            locality: saved.locality && Number.isFinite(saved.locality.lat) && Number.isFinite(saved.locality.lon)
                ? {
                    id: String(saved.locality.id || 'city').slice(0, 48),
                    name: String(saved.locality.name || '').slice(0, 60),
                    region: String(saved.locality.region || '').slice(0, 60),
                    country: String(saved.locality.country || '').slice(0, 60),
                    lat: Number(saved.locality.lat),
                    lon: Number(saved.locality.lon),
                    tz: String(saved.locality.tz || 'Europe/Athens').slice(0, 48),
                    source: String(saved.locality.source || 'preset').slice(0, 24)
                }
                : null,
            interests: Array.isArray(saved.interests) ? saved.interests.slice(0, 12) : [],
            confirmedFeast: saved.confirmedFeast && saved.confirmedFeast.title ? saved.confirmedFeast : null
        };
    }

    function saveProfile(nextProf, syncDirty) {
        const clean = {
            firstName: String(nextProf?.firstName || '').trim().slice(0, 32),
            locality: nextProf?.locality || null,
            interests: Array.isArray(nextProf?.interests) ? nextProf.interests.slice(0, 12) : [],
            confirmedFeast: nextProf?.confirmedFeast || null
        };
        const prefs = readPrefs();
        const allowCloud = syncDirty !== false && prefs.syncCategories?.profile === true;
        const res = acc.writeKey(KEYS.profile, clean, allowCloud ? 'preferences' : null);
        window.dispatchEvent(new CustomEvent('athos:profile-updated', { detail: clean }));
        return { ...res, profile: clean };
    }

    function renderHomePersonalSummary() {
        const host = qs('#homePersonalSummary');
        if (!host) return;
        const prof = readProfile();
        const cp = readCheckpoints();
        const trip = window.AthosPlan ? window.AthosPlan.getPlan() : readScopedJSON('athos-pilgrimage-plan-v1', null);
        const todayK = ctx.athensDateKey(new Date());
        const nextOccs = window.AthosPersonalCalendar ? window.AthosPersonalCalendar.getOccurrencesInRange(todayK, ctx.shiftCivilKey(todayK, 14)) : [];
        const hasTrip = Boolean(trip && (trip.placeIds?.length || trip.arrival));
        const hasAny = Boolean(prof.firstName || prof.locality || prof.confirmedFeast || cp.lastReading || cp.lastAudio || hasTrip || nextOccs.length);
        if (!hasAny) {
            host.hidden = true;
            return;
        }
        host.hidden = false;
        host.replaceChildren();
        const title = prof.firstName ? `Το Προσκυνητάρι του/της ${prof.firstName}` : 'Σήμερα για εμένα';
        host.append(createEl('span', 'hub-card-kicker', title));
        const grid = createEl('div', 'hub-grid');
        grid.style.marginTop = '0.5rem';

        if (prof.confirmedFeast) {
            const c = createEl('article', 'hub-card');
            c.append(createEl('span', 'hub-card-kicker', 'Η Προσωπική μου Εορτή'));
            c.append(createEl('h3', '', prof.confirmedFeast.title));
            if (prof.confirmedFeast.mmdd && prof.confirmedFeast.cal) {
                const nxt = computeNextFeastDate({ mmdd: prof.confirmedFeast.mmdd, cal: prof.confirmedFeast.cal });
                c.append(createEl('p', 'muted-sub', `${ctx.formatGreekDate(nxt.civil, false)} · ${nxt.daysAway === 0 ? 'Σήμερα' : `Σε ${nxt.daysAway} ημέρες`}`));
            }
            const aCard = createEl('a', 'control-btn mini-save-btn', 'Κάρτα Εορτής →');
            aCard.href = relToRoot(`kartes/index.html?title=${encodeURIComponent(prof.confirmedFeast.title)}`);
            c.append(aCard);
            grid.append(c);
        }

        if (nextOccs.length) {
            const ev = nextOccs[0];
            const c = createEl('article', 'hub-card');
            c.append(createEl('span', 'hub-card-kicker', `Επόμενο Γεγονός (${ev.occurrenceDate === todayK ? 'Σήμερα' : ctx.formatGreekDate(ev.occurrenceDate, false)})`));
            c.append(createEl('h3', '', `${ev.startTime ? ev.startTime + ' · ' : ''}${ev.title}`));
            const aCal = createEl('a', 'hub-card-link', 'Το Ημερολόγιό μου →');
            aCal.href = relToRoot('proskynitari/index.html#wsPersonalCalApp');
            c.append(aCal);
            grid.append(c);
        }

        if (prof.locality) {
            const c = createEl('article', 'hub-card');
            c.append(createEl('span', 'hub-card-kicker', `Ο Τόπος μου: ${prof.locality.name}`));
            try {
                const locT = new Intl.DateTimeFormat('el-GR', { timeZone: prof.locality.tz, hour: '2-digit', minute: '2-digit' }).format(new Date());
                const athT = new Intl.DateTimeFormat('el-GR', { timeZone: 'Europe/Athens', hour: '2-digit', minute: '2-digit' }).format(new Date());
                c.append(createEl('h3', '', `Τοπική ώρα ${locT} · Άθωνας ${athT}`));
            } catch (e) {}
            const aLoc = createEl('a', 'hub-card-link', 'Ναοί & Καιρός Τόπου →');
            aLoc.href = relToRoot('topothesia/index.html');
            c.append(aLoc);
            grid.append(c);
        }

        if (cp.lastReading || cp.lastAudio) {
            const c = createEl('article', 'hub-card');
            c.append(createEl('span', 'hub-card-kicker', 'Συνέχιση Μελέτης'));
            const item = cp.lastReading || cp.lastAudio;
            c.append(createEl('h3', '', item.title));
            const aR = createEl('a', 'hub-card-link', 'Συνέχιση →');
            aR.href = relToRoot(item.url);
            c.append(aR);
            grid.append(c);
        }

        if (hasTrip) {
            const c = createEl('article', 'hub-card');
            let stageLbl = 'Ενεργό Προσκύνημα';
            let stageSub = `${trip.placeIds?.length || 0} επιλεγμένες Μονές`;
            if (trip.arrival) {
                const daysToTrip = ctx.diffCivilDays(todayK, trip.arrival);
                if (daysToTrip > 6) stageLbl = `Προετοιμασία Προσκυνήματος (σε ${daysToTrip} ημέρες)`;
                else if (daysToTrip >= 0) { stageLbl = 'Άμεσο Προσκύνημα (εντός πρόγνωσης 7 ημ.)'; stageSub += ` · Έτοιμο για καιρό & offline πακέτο`; }
                else if (trip.departure && todayK <= trip.departure) stageLbl = 'Κατά τη διάρκεια Προσκυνήματος';
            }
            c.append(createEl('span', 'hub-card-kicker', stageLbl));
            c.append(createEl('h3', '', stageSub));
            const aT = createEl('a', 'hub-card-link', 'Σχεδιαστής →');
            aT.href = relToRoot('proskynima/index.html');
            c.append(aT);
            grid.append(c);
        }
        host.append(grid);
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
            simpleMode: Boolean(saved.simpleMode),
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
        if (newsHost && visibleSet.has('news')) {
            try {
                let payload = window.ATHOS_NEWS || null;
                if (!payload) {
                    const r = await fetch(relToRoot('data/news.json'));
                    if (r.ok) payload = await r.json();
                }
                if (!payload || !Array.isArray(payload.items)) throw new Error('news-unavailable');
                const followedSet = new Set(readScopedJSON('athos-followed-monasteries-v1', []));
                const readSet = new Set(readScopedJSON('athos-news-read-v1', []));
                const prof = readProfile();
                const interests = new Set(prof.interests || []);

                const scored = payload.items.map((n, origIdx) => {
                    let score = 0;
                    const reasons = [];
                    if (n.monasteryId && followedSet.has(n.monasteryId)) {
                        score += 50;
                        reasons.push('Μονή που ακολουθείτε');
                    }
                    if (interests.has('agion-oros') && /Αγιορ|Μον/i.test(n.topic || '')) score += 10;
                    if (!readSet.has(n.id)) score += 5;
                    return { item: n, score, reason: reasons[0] || n.sourceName || 'Επικαιρότητα', origIdx };
                }).sort((a, b) => (b.score - a.score) || (a.origIdx - b.origIdx));

                const picked = scored.slice(0, 3);
                newsHost.replaceChildren();
                if (!picked.length) {
                    newsHost.append(createEl('p', 'live-note', 'Δείτε όλα τα εκκλησιαστικά νέα στη σελίδα Επικαιρότητας.'));
                } else {
                    picked.forEach(({ item: n, reason }) => {
                        const c = createEl('article', 'hub-card');
                        c.append(createEl('span', 'hub-card-kicker', `${reason}${!readSet.has(n.id) ? ' · Νέο' : ''}`));
                        const h3 = document.createElement('h3');
                        const a = createEl('a', '', n.title);
                        a.href = n.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
                        h3.append(a);
                        c.append(h3);
                        newsHost.append(c);
                    });
                }
            } catch (e) {
                if (!newsHost.childNodes.length) {
                    newsHost.replaceChildren(createEl('p', 'live-note', 'Δείτε τις τελευταίες ειδήσεις στη σελίδα Επικαιρότητας.'));
                }
            }
        }
    }

    function applyGlobalPrefs(prefs) {
        const p = prefs || readPrefs();
        const root = document.documentElement;
        root.classList.toggle('pref-large-font', p.fontScale === 'large');
        root.classList.toggle('pref-xlarge-font', p.fontScale === 'xlarge');
        root.classList.toggle('pref-simple-mode', Boolean(p.simpleMode));
        root.classList.toggle('theme-parchment', p.theme === 'parchment-light');
        root.classList.toggle('theme-contrast', p.theme === 'high-contrast');

        const simpleBar = qs('#homeSimpleBar');
        if (simpleBar) simpleBar.hidden = !p.simpleMode;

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
            const mapMarks = readScopedJSON(KEYS.myMap, { visited: [], want: [] });
            const favChurches = readScopedJSON(KEYS.favChurches, []);
            const favRecipes = readScopedJSON(KEYS.favRecipes, []);
            const newsRead = readScopedJSON('athos-news-read-v1', []);
            const prof = readProfile();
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

            const prefPayload = {
                calendar: prefs.calendar,
                fontScale: prefs.fontScale,
                theme: prefs.theme,
                language: prefs.language,
                timezone: prefs.timezone,
                layers: prefs.layers,
                trackCheckpoints: prefs.trackCheckpoints,
                simpleMode: Boolean(prefs.simpleMode),
                homeOrder: prefs.homeOrder,
                syncCategories: prefs.syncCategories
            };
            if (prefs.syncCategories?.profile === true) {
                prefPayload.profile = {
                    firstName: prof.firstName,
                    locality: prof.locality,
                    interests: prof.interests,
                    confirmedFeast: prof.confirmedFeast
                };
            }

            return {
                preferences: prefPayload,
                bookmarks: { items: bm },
                follows: {
                    monasteries: monis.slice(0, 26),
                    feasts,
                    mapMarks: {
                        visited: Array.isArray(mapMarks?.visited) ? mapMarks.visited.slice(0, 35) : [],
                        want: Array.isArray(mapMarks?.want) ? mapMarks.want.slice(0, 35) : []
                    },
                    churches: Array.isArray(favChurches) ? favChurches.slice(0, 20) : [],
                    recipes: Array.isArray(favRecipes) ? favRecipes.slice(0, 30) : [],
                    newsRead: Array.isArray(newsRead) ? newsRead.slice(-120) : []
                },
                collections: { folders: cols },
                reading: { lastReading: cp.lastReading || null, lastAudio: cp.lastAudio || null },
                trips: {
                    currentTrip: trip && (trip.arrival || (trip.placeIds && trip.placeIds.length) || (trip.monis && trip.monis.length) || (trip.checks && trip.checks.length))
                        ? {
                            arrival: trip.arrival || '',
                            departure: trip.departure || '',
                            checks: Array.isArray(trip.checks) ? trip.checks.slice(0, 20) : [],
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
                    simpleMode: typeof cp.simpleMode === 'boolean' ? cp.simpleMode : curP.simpleMode,
                    homeOrder: Array.isArray(cp.homeOrder) && cp.homeOrder.length ? cp.homeOrder : curP.homeOrder,
                    syncCategories: { ...curP.syncCategories, ...(cp.syncCategories || {}) }
                };
                savePrefs(merged, false);
                if (cp.profile && prefs.syncCategories?.profile === true) {
                    saveProfile(cp.profile, false);
                }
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
                if (cloudData.follows.mapMarks && typeof cloudData.follows.mapMarks === 'object') {
                    const curMM = readScopedJSON(KEYS.myMap, { visited: [], want: [] });
                    acc.writeKey(KEYS.myMap, {
                        visited: Array.from(new Set([...(curMM.visited || []), ...(cloudData.follows.mapMarks.visited || [])])).slice(0, 35),
                        want: Array.from(new Set([...(curMM.want || []), ...(cloudData.follows.mapMarks.want || [])])).slice(0, 35)
                    });
                }
                if (Array.isArray(cloudData.follows.churches)) {
                    const curCh = readScopedJSON(KEYS.favChurches, []);
                    const seenC = new Set(curCh.map((x) => x.id));
                    acc.writeKey(KEYS.favChurches, [...curCh, ...cloudData.follows.churches.filter((c) => c && c.id && !seenC.has(c.id))].slice(0, 20));
                }
                if (Array.isArray(cloudData.follows.recipes)) {
                    const curRc = readScopedJSON(KEYS.favRecipes, []);
                    acc.writeKey(KEYS.favRecipes, Array.from(new Set([...curRc, ...cloudData.follows.recipes])).slice(0, 30));
                }
                if (Array.isArray(cloudData.follows.newsRead)) {
                    const curNr = readScopedJSON('athos-news-read-v1', []);
                    acc.writeKey('athos-news-read-v1', Array.from(new Set([...curNr, ...cloudData.follows.newsRead])).slice(-120));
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
                        checks: Array.from(new Set([...(curPlan.checks || []), ...(ct.checks || [])])),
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

                // Push ('push' or debounced 'auto' for dirty slots only!) — Fail-closed CAS + mutation generation guard
                const dirty = acc.readDirtySlots();
                const slotsToWrite = mode === 'auto'
                    ? enabledSlots.filter((s) => dirty.includes(s))
                    : enabledSlots;

                if (!slotsToWrite.length) {
                    setSyncBadge('Συγχρονισμένο ✓ (καμία εκκρεμής αλλαγή).');
                    return;
                }

                const capGens = typeof acc.getSlotGens === 'function' ? acc.getSlotGens() : {};
                let remoteDocs = {};
                const nextRevs = { ...readRevs() };
                let written = 0;

                if (typeof fsMod.runTransaction === 'function') {
                    await fsMod.runTransaction(db, async (tx) => {
                        remoteDocs = {};
                        for (const slot of slotsToWrite) {
                            const ref = fsMod.doc(db, 'users', capUid, 'state', slot);
                            const sSnap = await tx.get(ref);
                            if (sSnap.exists()) remoteDocs[slot] = sSnap.data();
                        }
                        if (acc.isStale(capUid, capEpoch)) throw new Error('stale-epoch');

                        const ahead = slotsToWrite.filter((s) => (Number(remoteDocs[s]?.revision) || 0) > (localRevs[s] || 0));
                        if (ahead.length) applyCloudSnapshot(remoteDocs, ahead);

                        const snap = localSnapshotForUpload();
                        slotsToWrite.forEach((slot) => {
                            const ref = fsMod.doc(db, 'users', capUid, 'state', slot);
                            const baseRev = Math.max(Number(nextRevs[slot]) || 0, Number(remoteDocs[slot]?.revision) || 0);
                            nextRevs[slot] = baseRev + 1;
                            tx.set(ref, { schemaVersion: 2, revision: nextRevs[slot], updatedAt: fsMod.serverTimestamp(), ...snap[slot] });
                            written++;
                        });
                    });
                } else {
                    // Fail-closed pre-read when mock SDK lacks runTransaction
                    await Promise.all(slotsToWrite.map(async (slot) => {
                        const ref = fsMod.doc(db, 'users', capUid, 'state', slot);
                        const existingSnap = await fsMod.getDoc(ref);
                        if (existingSnap.exists()) remoteDocs[slot] = existingSnap.data();
                    }));
                    if (acc.isStale(capUid, capEpoch)) return;

                    const aheadSlots = slotsToWrite.filter((s) => (Number(remoteDocs[s]?.revision) || 0) > (localRevs[s] || 0));
                    if (aheadSlots.length) applyCloudSnapshot(remoteDocs, aheadSlots);

                    const snap = localSnapshotForUpload();
                    const batch = typeof fsMod.writeBatch === 'function' ? fsMod.writeBatch(db) : null;
                    slotsToWrite.forEach((slot) => {
                        const ref = fsMod.doc(db, 'users', capUid, 'state', slot);
                        const baseRev = Math.max(Number(nextRevs[slot]) || 0, Number(remoteDocs[slot]?.revision) || 0);
                        nextRevs[slot] = baseRev + 1;
                        const payload = { schemaVersion: 2, revision: nextRevs[slot], updatedAt: fsMod.serverTimestamp(), ...snap[slot] };
                        if (batch) batch.set(ref, payload);
                        written++;
                    });
                    if (batch && written > 0) await batch.commit();
                    else {
                        for (const slot of slotsToWrite) {
                            const ref = fsMod.doc(db, 'users', capUid, 'state', slot);
                            await fsMod.setDoc(ref, { schemaVersion: 2, revision: nextRevs[slot], updatedAt: fsMod.serverTimestamp(), ...snap[slot] });
                        }
                    }
                }
                if (acc.isStale(capUid, capEpoch)) return;

                saveRevs(nextRevs);
                slotsToWrite.forEach((s) => {
                    if (typeof acc.clearDirtySlotIfGen === 'function') acc.clearDirtySlotIfGen(s, capGens[s]);
                    else acc.clearDirtySlot(s);
                });

                // Selectively clear tombstones ONLY for slots that committed cleanly
                const curTombs = readScopedJSON(KEYS.tombstones, {});
                const cleanTombs = curTombs && typeof curTombs === 'object' ? { ...curTombs } : {};
                if (slotsToWrite.includes('bookmarks')) delete cleanTombs.bookmarkIds;
                if (slotsToWrite.includes('follows')) delete cleanTombs.feastKeys;
                if (slotsToWrite.includes('collections')) delete cleanTombs.colIds;
                if (slotsToWrite.includes('calendar')) delete cleanTombs.eventIds;
                acc.writeKey(KEYS.tombstones, cleanTombs);

                if (mergePreviewBox) mergePreviewBox.hidden = true;
                setSyncBadge(`Συγχρονισμένο ✓ (${written} ενότητες).`);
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

        function renderProfileAndFamilyUI() {
            const prof = readProfile();
            const nameIn = qs('#wsProfFirstName');
            const nameDayBox = qs('#wsProfNamedayBox');
            const cityOut = qs('#wsProfCityStatus');
            const presetSel = qs('#wsProfCityPreset');
            const visitOut = qs('#wsProfVisitSummary');
            const famList = qs('#wsFamilyFeastsList');

            if (nameIn && nameIn.value !== prof.firstName) nameIn.value = prof.firstName;
            document.querySelectorAll('[data-ws-interest]').forEach((cb) => {
                cb.checked = prof.interests.includes(cb.dataset.wsInterest);
            });

            if (cityOut) {
                if (prof.locality) {
                    let locTime = '';
                    try {
                        locTime = ` · Τοπική ώρα: ${new Intl.DateTimeFormat('el-GR', { timeZone: prof.locality.tz, hour: '2-digit', minute: '2-digit' }).format(new Date())} (${prof.locality.tz})`;
                    } catch (e) {}
                    cityOut.textContent = `Επιλεγμένη πόλη: ${prof.locality.name}${prof.locality.country ? `, ${prof.locality.country}` : ''}${locTime}`;
                } else {
                    cityOut.textContent = 'Δεν έχει επιλεγεί πόλη κατοικίας (προαιρετικό — χρησιμοποιείται προεπιλογή Καρυές Άθωνα).';
                }
            }
            if (presetSel && prof.locality?.source === 'preset') {
                presetSel.value = prof.locality.id;
            }

            if (nameDayBox) {
                nameDayBox.replaceChildren();
                if (prof.confirmedFeast) {
                    const c = createEl('div', 'hub-card');
                    c.append(createEl('span', 'hub-card-kicker', 'Η Επιβεβαιωμένη Προσωπική μου Εορτή'));
                    c.append(createEl('h3', '', prof.confirmedFeast.title));
                    const nextOcc = prof.confirmedFeast.mmdd
                        ? computeNextFeastDate({ mmdd: prof.confirmedFeast.mmdd, cal: prof.confirmedFeast.cal })
                        : null;
                    if (nextOcc) {
                        c.append(createEl('p', 'fast-main', `${ctx.formatGreekDate(nextOcc.civil, true)} (${prof.confirmedFeast.cal === 'old' ? 'Παλαιό Ιουλιανό' : 'Νέο Ημερολόγιο'}) · ${nextOcc.daysAway === 0 ? 'Σήμερα!' : `Σε ${nextOcc.daysAway} ημέρες`}`));
                    }
                    const row = createEl('div', 'hero-cta-row');
                    row.style.justifyContent = 'flex-start';
                    row.style.marginTop = '0.45rem';
                    const aSyn = createEl('a', 'control-btn mini-save-btn', 'Συναξάρι Ημέρας →');
                    aSyn.href = relToRoot(`synaxari/index.html${nextOcc ? `?date=${nextOcc.civil}&calendar=${prof.confirmedFeast.cal}` : ''}`);
                    const aCard = createEl('a', 'control-btn mini-save-btn', 'Δημιουργία Κάρτας Εορτής →');
                    aCard.href = relToRoot(`kartes/index.html?title=${encodeURIComponent(prof.confirmedFeast.title)}`);
                    const aChurches = createEl('a', 'control-btn mini-save-btn', 'Κοντινοί Ναοί →');
                    aChurches.href = relToRoot('topothesia/index.html#churchSearchBtn');
                    const clearF = createEl('button', 'control-btn mini-save-btn', 'Αλλαγή / Εκκαθάριση');
                    clearF.type = 'button';
                    clearF.addEventListener('click', () => {
                        const p = readProfile();
                        p.confirmedFeast = null;
                        saveProfile(p);
                        renderProfileAndFamilyUI();
                    });
                    row.append(aSyn, aCard, aChurches, clearF);
                    c.append(row);
                    nameDayBox.append(c);
                } else if (prof.firstName && window.AthosNamedays) {
                    const cands = window.AthosNamedays.resolveCandidates(prof.firstName).slice(0, 6);
                    if (cands.length) {
                        nameDayBox.append(createEl('p', 'live-note', `Προτεινόμενοι Άγιοι για «${prof.firstName}» (επιβεβαιώστε μόνο όποιον επιθυμείτε — δεν επιλέγεται αυτόματα):`));
                        const row = createEl('div', 'hero-cta-row');
                        row.style.justifyContent = 'flex-start';
                        row.style.marginTop = '0.45rem';
                        cands.forEach((cd) => {
                            const b = createEl('button', 'control-btn mini-save-btn', `Επιλογή: ${(cd.names || [])[0]} (${cd.calParam === 'old' ? 'Παλ.' : 'Νέο'} ${ctx.formatGreekDate(cd.civilKey, false)})`);
                            b.type = 'button';
                            b.addEventListener('click', () => {
                                const p = readProfile();
                                p.confirmedFeast = {
                                    title: (cd.allNames || cd.names || [])[0] || cd.names[0],
                                    cal: cd.calParam === 'old' ? 'old' : 'new',
                                    kind: cd.kind || 'fixed',
                                    mmdd: cd.mmdd || cd.civilKey.slice(5, 10),
                                    ruleId: cd.ruleId || ''
                                };
                                saveProfile(p);
                                renderProfileAndFamilyUI();
                            });
                            row.append(b);
                        });
                        nameDayBox.append(row);
                    } else {
                        nameDayBox.append(createEl('p', 'live-note', 'Δεν βρέθηκε αυτόματη αντιστοίχιση ονόματος — προσθέστε εορτή παρακάτω εάν θέλετε.'));
                    }
                }
            }

            if (visitOut) {
                const mm = readScopedJSON(KEYS.myMap, { visited: [], want: [] });
                const monVisited = (mm.visited || []).filter((id) => String(id).startsWith('moni-')).length;
                const favCh = readScopedJSON(KEYS.favChurches, []).length;
                const favRec = readScopedJSON(KEYS.favRecipes, []).length;
                visitOut.textContent = `Το Αγιορείτικο Οδοιπορικό μου: ${monVisited} / 20 Ιερές Μονές Επισκέφθηκα · ${mm.want?.length || 0} Προγραμματίζω · ${favCh} Αγαπημένοι Ναοί · ${favRec} Αγαπημένες Συνταγές.`;
            }

            if (famList) {
                const fam = readScopedJSON(KEYS.familyFeasts, []);
                famList.replaceChildren();
                if (!Array.isArray(fam) || !fam.length) {
                    famList.append(createEl('p', 'live-note', 'Δεν έχετε καταχωρίσει εορτές οικείων/φίλων (παραμένουν αυστηρά τοπικά — δεν ανεβαίνουν στο cloud).'));
                } else {
                    fam.forEach((ff, idx) => {
                        const c = createEl('article', 'hub-card');
                        const nxt = computeNextFeastDate({ mmdd: ff.mmdd, cal: ff.cal });
                        c.append(createEl('span', 'hub-card-kicker', `Τοπική Υπενθύμιση · ${ff.cal === 'old' ? 'Παλαιό' : 'Νέο'}`));
                        c.append(createEl('h3', '', ff.label));
                        c.append(createEl('p', 'muted-sub', `${ctx.formatGreekDate(nxt.civil, false)} (Σε ${nxt.daysAway} ημέρες)`));
                        const delB = createEl('button', 'control-btn mini-save-btn', 'Αφαίρεση');
                        delB.type = 'button';
                        delB.addEventListener('click', () => {
                            const nextFam = readScopedJSON(KEYS.familyFeasts, []);
                            nextFam.splice(idx, 1);
                            acc.writeKey(KEYS.familyFeasts, nextFam); // Strictly local!
                            renderProfileAndFamilyUI();
                        });
                        c.append(delB);
                        famList.append(c);
                    });
                }
            }
        }

        function renderMyWeek7Days() {
            const host = qs('#wsWeekTimeline');
            if (!host) return;
            const todayK = ctx.athensDateKey(new Date());
            const endK = ctx.shiftCivilKey(todayK, 6);
            const calPref = readPrefs().calendar === 'new' ? 'new' : 'old';
            const occs = window.AthosPersonalCalendar ? window.AthosPersonalCalendar.getOccurrencesInRange(todayK, endK) : [];
            const pFeasts = readPersonalFeasts();
            const fFeasts = readScopedJSON(KEYS.familyFeasts, []);
            const mealPlan = readScopedJSON('athos-meal-plan-v1', null);
            const mealDays = Array.isArray(mealPlan?.days) ? mealPlan.days : [];
            const followedIds = readScopedJSON('athos-followed-monasteries-v1', []);

            host.replaceChildren();
            const grid = createEl('div', 'hub-grid');
            for (let i = 0; i < 7; i++) {
                const dk = ctx.shiftCivilKey(todayK, i);
                const oldK = ctx.civilToJulianKey(dk);
                const c = createEl('article', 'hub-card week-day-card');
                c.append(createEl('span', 'hub-card-kicker', `${i === 0 ? 'Σήμερα · ' : ''}${ctx.formatGreekDate(dk, false)} · Παλαιό ${ctx.formatGreekDate(oldK, false)}`));
                const ul = document.createElement('ul');

                const dayEvs = occs.filter((o) => o.occurrenceDate === dk);
                dayEvs.forEach((ev) => {
                    ul.append(createEl('li', '', `${ev.startTime ? ev.startTime + ' · ' : ''}${ev.title}`));
                });

                const mmddCivil = dk.slice(5, 10);
                const mmddJul = oldK.slice(5, 10);
                [...pFeasts, ...(Array.isArray(fFeasts) ? fFeasts : [])].forEach((fe) => {
                    const targetMm = fe.cal === 'old' ? mmddJul : mmddCivil;
                    if (fe.mmdd === targetMm) {
                        ul.append(createEl('li', '', `Εορτή: ${fe.title || fe.label} (${fe.cal === 'old' ? 'Παλαιό' : 'Νέο'})`));
                    }
                });

                const mealHit = mealDays.find((m) => Number(m.dayIndex) === i);
                if (mealHit?.title) {
                    ul.append(createEl('li', '', `Γεύμα: ${mealHit.title} (${mealPlan.servings || 4} μερ.)`));
                }

                if (!ul.childNodes.length) {
                    ul.append(createEl('li', 'muted-sub', 'Καμία καταχωρισμένη υποχρέωση ημέρας.'));
                }
                c.append(ul);

                const links = createEl('div', 'icon-toolbar');
                const readA = createEl('a', 'control-btn mini-save-btn', 'Αναγνώσματα →');
                readA.href = relToRoot(`imerologio/anagnosmata/index.html?date=${dk}&calendar=${calPref}`);
                const parA = createEl('a', 'control-btn mini-save-btn', 'Ακολουθίες →');
                parA.href = relToRoot('akolouthies/index.html');
                links.append(readA, parA);
                c.append(links);
                grid.append(c);
            }
            host.append(grid);
            if (Array.isArray(followedIds) && followedIds.length) {
                host.append(createEl('p', 'live-note', `Παρακολουθείτε ${followedIds.length} Ι. Μονές — δείτε τα συγκεντρωμένα νέα τους στον κατάλογο παρακάτω.`));
            }
        }

        function renderAllWorkspacePanels() {
            renderGuestMigrationBox();
            renderProfileAndFamilyUI();
            renderDashboardSummary();
            renderMyWeek7Days();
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

            // Personal Profile (First name, Locality Presets + Explicit Open-Meteo Geocoding, Interests & Local-Only Family Feasts)
            qs('#wsProfSaveBtn')?.addEventListener('click', () => {
                const cur = readProfile();
                cur.firstName = (qs('#wsProfFirstName')?.value || '').trim().slice(0, 32);
                cur.interests = Array.from(document.querySelectorAll('[data-ws-interest]:checked')).map((c) => c.dataset.wsInterest);
                saveProfile(cur);
                renderProfileAndFamilyUI();
                renderHomePersonalSummary();
                setSyncBadge('Το προαιρετικό προφίλ αποθηκεύτηκε.');
            });

            qs('#wsProfCityPreset')?.addEventListener('change', (e) => {
                const hit = CURATED_LOCALITIES.find((c) => c.id === e.target.value);
                const cur = readProfile();
                cur.locality = hit ? { ...hit } : null;
                saveProfile(cur);
                renderProfileAndFamilyUI();
                renderHomePersonalSummary();
            });

            let cityAbort = null;
            qs('#wsCitySearchBtn')?.addEventListener('click', async () => {
                const q = (qs('#wsCityQuery')?.value || '').trim();
                const out = qs('#wsCityResults');
                if (!out || q.length < 2) return;
                if (cityAbort) cityAbort.abort();
                cityAbort = new AbortController();
                out.replaceChildren(createEl('p', 'live-note', `Αναζήτηση πόλης «${q}» (Open-Meteo Geocoding)…`));
                try {
                    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&language=el&format=json`;
                    const res = await fetch(url, { signal: cityAbort.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
                    if (!res.ok) throw new Error(`HTTP ${res.status}`);
                    const data = await res.json();
                    const list = data?.results || [];
                    out.replaceChildren();
                    if (!list.length) {
                        out.append(createEl('p', 'live-note', 'Δεν βρέθηκε πόλη — δοκιμάστε με λατινικούς χαρακτήρες (π.χ. Dublin, Thessaloniki).'));
                        return;
                    }
                    list.forEach((city) => {
                        const btn = createEl('button', 'control-btn mini-save-btn', `${city.name}${city.admin1 ? `, ${city.admin1}` : ''} (${city.country || ''} · ${city.timezone || 'UTC'})`);
                        btn.type = 'button';
                        btn.addEventListener('click', () => {
                            const cur = readProfile();
                            cur.locality = {
                                id: `om-${city.id || Date.now()}`,
                                name: String(city.name || q).slice(0, 60),
                                region: String(city.admin1 || '').slice(0, 60),
                                country: String(city.country || '').slice(0, 60),
                                lat: Number(city.latitude),
                                lon: Number(city.longitude),
                                tz: String(city.timezone || 'Europe/Athens').slice(0, 48),
                                source: 'open-meteo'
                            };
                            saveProfile(cur);
                            out.replaceChildren();
                            renderProfileAndFamilyUI();
                            renderHomePersonalSummary();
                        });
                        out.append(btn, ' ');
                    });
                } catch (err) {
                    if (err?.name === 'AbortError') return;
                    out.replaceChildren(createEl('p', 'live-note', 'Η αναζήτηση πόλης δεν είναι προσωρινά διαθέσιμη.'));
                }
            });

            qs('#wsAddFamilyFeastBtn')?.addEventListener('click', () => {
                const lbl = (qs('#wsFamFeastLabel')?.value || '').trim();
                const mmdd = (qs('#wsFamFeastMmdd')?.value || '').trim();
                const cal = qs('#wsFamFeastCal')?.value === 'old' ? 'old' : 'new';
                if (!lbl || !/^\d{2}-\d{2}$/.test(mmdd)) return;
                const cur = readScopedJSON(KEYS.familyFeasts, []);
                const next = Array.isArray(cur) ? cur : [];
                next.unshift({ id: `fam-${Date.now().toString(36)}`, label: lbl.slice(0, 60), mmdd, cal });
                acc.writeKey(KEYS.familyFeasts, next.slice(0, 40)); // Strictly local ONLY!
                if (qs('#wsFamFeastLabel')) qs('#wsFamFeastLabel').value = '';
                renderProfileAndFamilyUI();
            });

            qs('#wsFamilyFeastsIcsBtn')?.addEventListener('click', () => {
                const fam = readScopedJSON(KEYS.familyFeasts, []);
                exportFeastsIcs((Array.isArray(fam) ? fam : []).map((x) => ({ id: x.id, title: x.label, mmdd: x.mmdd, cal: x.cal })));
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

            const simpleCb = qs('#wsSimpleMode');
            if (simpleCb) {
                simpleCb.checked = Boolean(readPrefs().simpleMode);
                simpleCb.addEventListener('change', () => {
                    const p = readPrefs();
                    p.simpleMode = Boolean(simpleCb.checked);
                    savePrefs(p);
                    setSyncBadge(p.simpleMode ? 'Ενεργοποιήθηκε η Απλή Προβολή (μεγαλύτερα γράμματα & άμεσες συντομεύσεις).' : 'Επαναφορά κανονικής προβολής.');
                });
            }

            // Conditional PWA Install Helper (beforeinstallprompt on Android/Desktop, native guide on iOS, zero fake native button)
            const pwaHost = qs('#pwaInstallBox');
            if (pwaHost) {
                const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
                const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent || '');
                pwaHost.replaceChildren(createEl('h3', 'subsection-heading', 'Εγκατάσταση ως Εφαρμογή Κινητού (PWA)'));
                pwaHost.style.marginTop = '0';
                if (isStandalone) {
                    pwaHost.append(createEl('p', 'fast-main', 'Η εφαρμογή εκτελείται ήδη ως εγκατεστημένη εφαρμογή (Standalone PWA).'));
                } else if (isIos) {
                    pwaHost.append(createEl('p', 'live-note', 'Σε iPhone / iPad (Safari): πατήστε το εικονίδιο Κοινοποίησης (Share ↗) στο κάτω μενού και επιλέξτε «Προσθήκη στην Αφετηρία» (Add to Home Screen).'));
                } else {
                    const pStatus = createEl('p', 'live-note', 'Σε Android (Chrome / Edge): αν ο browser υποστηρίζει εγκατάσταση PWA, θα εμφανιστεί το κουμπί εγκατάστασης ή επιλέξτε «Εγκατάσταση εφαρμογής» από το μενού ⋮ του browser.');
                    const instBtn = createEl('button', 'btn-ecclesiastical', 'Εγκατάσταση Εφαρμογής Κινητού');
                    instBtn.type = 'button';
                    instBtn.hidden = true;
                    instBtn.style.marginTop = '0.5rem';
                    let deferredEvt = null;
                    window.addEventListener('beforeinstallprompt', (ev) => {
                        ev.preventDefault();
                        deferredEvt = ev;
                        instBtn.hidden = false;
                    });
                    instBtn.addEventListener('click', async () => {
                        if (!deferredEvt) return;
                        deferredEvt.prompt();
                        try { await deferredEvt.userChoice; } catch (e) {}
                        deferredEvt = null;
                        instBtn.hidden = true;
                    });
                    pwaHost.append(pStatus, instBtn);
                }
            }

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

            // Account-Scoped Full JSON Export / Import (includes mapMarks, tripsHistory, profile, local notes with size/schema check)
            exportAllBtn?.addEventListener('click', () => {
                const payload = {
                    schemaVersion: '3.1',
                    accountScope: acc.getUid() ? 'google-account' : 'guest',
                    exportedAt: new Date().toISOString(),
                    privacyNotice: 'Πλήρες αντίγραφο ασφαλείας — περιέχει ιδιωτικές σημειώσεις, οικογενειακές εορτές & τοπικές προτιμήσεις.',
                    profile: readProfile(),
                    library: lib ? lib.read() : [],
                    followedMonasteries: readScopedJSON('athos-followed-monasteries-v1', []),
                    mapMarks: readScopedJSON(KEYS.myMap, { visited: [], want: [] }),
                    mapNotes: readScopedJSON(KEYS.myMapNotes, {}),
                    favoriteChurches: readScopedJSON(KEYS.favChurches, []),
                    favoriteRecipes: readScopedJSON(KEYS.favRecipes, []),
                    personalFeasts: readPersonalFeasts(),
                    familyFeasts: readScopedJSON(KEYS.familyFeasts, []),
                    personalEvents: readScopedJSON(KEYS.events, []),
                    personalEventNotes: readScopedJSON(KEYS.eventNotes, {}),
                    collections: readCollections(),
                    preferences: readPrefs(),
                    checkpoints: readCheckpoints(),
                    tripPlan: window.AthosPlan ? window.AthosPlan.getPlan() : readScopedJSON('athos-pilgrimage-plan-v1', null),
                    tripsHistory: readScopedJSON(KEYS.tripsHistory, [])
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
                if (f.size > 2 * 1024 * 1024) {
                    setSyncBadge('Το αρχείο αντιγράφου υπερβαίνει τα 2 MB.');
                    return;
                }
                try {
                    const data = JSON.parse(await f.text());
                    if (!data || typeof data !== 'object') throw new Error('bad');
                    if (data.profile) saveProfile(data.profile, false);
                    if (Array.isArray(data.library) && lib) data.library.forEach((it) => lib.save(it));
                    if (Array.isArray(data.followedMonasteries)) acc.writeKey('athos-followed-monasteries-v1', data.followedMonasteries.slice(0, 26), 'follows');
                    if (data.mapMarks && typeof data.mapMarks === 'object') {
                        acc.writeKey(KEYS.myMap, { visited: (data.mapMarks.visited || []).slice(0, 35), want: (data.mapMarks.want || []).slice(0, 35) }, 'follows');
                    }
                    if (data.mapNotes && typeof data.mapNotes === 'object') acc.writeKey(KEYS.myMapNotes, data.mapNotes);
                    if (Array.isArray(data.favoriteChurches)) acc.writeKey(KEYS.favChurches, data.favoriteChurches.slice(0, 20), 'follows');
                    if (Array.isArray(data.favoriteRecipes)) acc.writeKey(KEYS.favRecipes, data.favoriteRecipes.slice(0, 30), 'follows');
                    if (Array.isArray(data.personalFeasts)) savePersonalFeasts(data.personalFeasts);
                    if (Array.isArray(data.familyFeasts)) acc.writeKey(KEYS.familyFeasts, data.familyFeasts.slice(0, 40));
                    if (Array.isArray(data.personalEvents) && window.AthosPersonalCalendar) {
                        data.personalEvents.forEach((ev) => window.AthosPersonalCalendar.saveEvent(ev));
                    }
                    if (data.personalEventNotes && typeof data.personalEventNotes === 'object') {
                        const curN = readScopedJSON(KEYS.eventNotes, {});
                        acc.writeKey(KEYS.eventNotes, { ...curN, ...data.personalEventNotes });
                    }
                    if (Array.isArray(data.collections)) saveCollections(data.collections);
                    if (data.preferences) savePrefs(data.preferences);
                    if (data.checkpoints && typeof data.checkpoints === 'object') acc.writeKey(KEYS.reading, data.checkpoints, 'reading');
                    if (data.tripPlan && window.AthosPlan) window.AthosPlan.setPlan(data.tripPlan);
                    if (Array.isArray(data.tripsHistory)) acc.writeKey(KEYS.tripsHistory, data.tripsHistory.slice(0, 10), 'trips');
                    renderAllWorkspacePanels();
                    setSyncBadge('Εισήχθησαν επιτυχώς όλα τα δεδομένα από το αντίγραφο JSON ✓');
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

    window.AthosProfile = {
        CURATED_LOCALITIES,
        readProfile,
        saveProfile
    };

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
    renderHomePersonalSummary();
    acc.subscribe(() => { applyGlobalPrefs(readPrefs()); renderHomePersonalSummary(); });
    window.addEventListener('athos:profile-updated', renderHomePersonalSummary);
    window.addEventListener('athos:calendar-updated', renderHomePersonalSummary);
    window.addEventListener('athos:plan-updated', renderHomePersonalSummary);
    window.addEventListener('athos:feasts-updated', renderHomePersonalSummary);
    window.addEventListener('athos:follows-updated', () => applyGlobalPrefs(readPrefs()));
    // ===== Daily Personal Edition («Η Ημέρα μου» — /proskynitari/#wsDailyEditionCard) =====
    function initDailyEdition() {
        const cardBox = qs('#wsDailyEditionCard');
        const grid = qs('#dailyEditionGrid');
        const statusEl = qs('#dailyEditionStatus');
        const readBtn = qs('#dailyReadAloudBtn');
        const stopBtn = qs('#dailyStopAloudBtn');
        const printPubBtn = qs('#dailyPrintPublicBtn');
        const printPrivBtn = qs('#dailyPrintPrivateBtn');
        if (!cardBox || !grid) return;

        let queueMinutes = 5;
        let lastPublicText = '';

        const STUDY_SUGGESTIONS = [
            { title: 'Αποστολικό & Ευαγγελικό Ανάγνωσμα Ημέρας', est: '4 λεπτά (ενδ.)', url: 'imerologio/anagnosmata/index.html' },
            { title: 'Πατριαρχικό Ευαγγέλιο 1904 — Παραβολή Ασώτου (Λουκ. 15)', est: '5 λεπτά (ενδ.)', url: 'evangelio/index.html?q=%CE%9B%CE%BF%CF%85%CE%BA.%2015%3A11' },
            { title: 'Ψαλμός ρλε΄ (Εξομολογείσθε τω Κυρίω) & Ψηφιακό Αναλόγιο', est: '6 λεπτά (ενδ.)', url: 'analogio/index.html' }
        ];

        async function renderDaily() {
            const todayK = ctx.getDate ? ctx.getDate() : ctx.athensDateKey(new Date());
            const cal = (readPrefs().calendar === 'new' || ctx.getCal() === 'new') ? 'new' : 'old';
            const oldK = ctx.civilToJulianKey(todayK);
            const yr = Number(todayK.slice(0, 4));
            const pascha = ctx.orthodoxPaschaCivil(yr);
            const saints = typeof ctx.getGreekEortologioEntries === 'function'
                ? ctx.getGreekEortologioEntries(todayK, cal, ctx.diffCivilDays(pascha, todayK))
                : [];
            const prof = readProfile();

            if (statusEl) {
                statusEl.textContent = `${ctx.formatGreekDate(todayK, true)} · Παλαιό Ιουλιανό: ${ctx.formatGreekDate(oldK, false)}${prof.locality?.name ? ` · Πόλη: ${prof.locality.name}` : ''}.`;
            }

            grid.replaceChildren();

            // 1. Public Card: Liturgical Date, Saints & Fasting
            const litCard = createEl('article', 'hub-card');
            litCard.append(createEl('span', 'hub-card-kicker', `Δημόσια Έκδοση · ${cal === 'old' ? 'Παλαιό (Αγιορείτικο)' : 'Νέο (Ελλάδος)'}`));
            litCard.append(createEl('h3', '', saints.length ? saints.slice(0, 2).join(', ') : 'Εορτολόγιο & Συναξάρι Ημέρας'));
            const fastP = createEl('p', 'muted-sub', 'Ανάκτηση νηστείας ημέρας (OCMA / Orthocal)…');
            litCard.append(fastP);
            const litGo = createEl('a', 'hub-card-link', 'Ημερολόγιο & Συνταγές ημέρας →');
            litGo.href = relToRoot(`syntages/index.html?date=${todayK}&calendar=${cal}`);
            litCard.append(litGo);
            grid.append(litCard);

            // 2. Public Study Queue Card (5 / 10 / 15 min)
            const qCount = queueMinutes >= 15 ? 3 : (queueMinutes >= 10 ? 2 : 1);
            const studyCard = createEl('article', 'hub-card');
            studyCard.append(createEl('span', 'hub-card-kicker', `Πρόταση Μελέτης (${queueMinutes} λεπτά ενδ.)`));
            studyCard.append(createEl('h3', '', `Ουρά ${qCount} Δημόσιων Αναγνωσμάτων`));
            const sUl = createEl('ul', 'saints-list');
            STUDY_SUGGESTIONS.slice(0, qCount).forEach((s) => {
                const li = document.createElement('li');
                const a = createEl('a', '', `${s.title} (${s.est})`);
                a.href = relToRoot(s.url);
                li.append(a);
                sUl.append(li);
            });
            studyCard.append(sUl);
            const cp = readCheckpoints();
            if (cp.lastReading) {
                const cpP = createEl('p', 'live-note', `Συνέχιση από: ${cp.lastReading.title}`);
                cpP.style.marginTop = '0.45rem';
                studyCard.append(cpP);
            }
            grid.append(studyCard);

            // 3. Private Card (Explicitly marked private; hidden in Public Print mode!)
            const privCard = createEl('article', 'hub-card daily-private-card');
            privCard.append(createEl('span', 'hub-card-kicker', 'Ιδιωτικό Πρόγραμμα (Τοπικό — Δεν δημοσιοποιείται)'));
            privCard.append(createEl('h3', '', 'Οι Σημερινές μου Εορτές & Καταχωρίσεις'));
            const privUl = createEl('ul', 'saints-list');
            let privCount = 0;
            if (window.AthosPersonalCalendar) {
                const evs = window.AthosPersonalCalendar.occurrencesBetween(todayK, todayK);
                evs.forEach((ev) => {
                    privCount++;
                    privUl.append(createEl('li', '', `${ev.allDay ? 'Ολοήμερο' : `${ev.startTime || ''}`} · ${ev.title}`));
                });
            }
            const mmddNew = todayK.slice(5, 10);
            const mmddOld = oldK.slice(5, 10);
            readPersonalFeasts().forEach((f) => {
                if ((f.cal === 'old' && f.mmdd === mmddOld) || (f.cal !== 'old' && f.mmdd === mmddNew)) {
                    privCount++;
                    privUl.append(createEl('li', '', `Προσωπική εορτή: ${f.title}`));
                }
            });
            const famList = readScopedJSON(KEYS.familyFeasts, []);
            (Array.isArray(famList) ? famList : []).forEach((fm) => {
                if ((fm.cal === 'old' && fm.mmdd === mmddOld) || (fm.cal !== 'old' && fm.mmdd === mmddNew)) {
                    privCount++;
                    privUl.append(createEl('li', '', `Οικογενειακή υπενθύμιση (τοπική): ${fm.label}`));
                }
            });
            if (!privCount) privUl.append(createEl('li', '', 'Καμία καταχώριση στο προσωπικό σας ημερολόγιο για σήμερα.'));
            privCard.append(privUl);
            grid.append(privCard);

            // 4. Followed Parish ICS & Monasteries News Card
            const comCard = createEl('article', 'hub-card');
            comCard.append(createEl('span', 'hub-card-kicker', 'Ενορίες (.ics) & Μονές που Ακολουθείτε'));
            comCard.append(createEl('h3', '', 'Κοινοτική Επικαιρότητα'));
            const comUl = createEl('ul', 'saints-list');
            const followedIds = new Set(readScopedJSON('athos-followed-monasteries-v1', []));
            const newsItems = (window.ATHOS_NEWS?.items || []).filter((n) => !n.needsReview && (!followedIds.size || followedIds.has(n.monasteryId))).slice(0, 2);
            if (newsItems.length) {
                newsItems.forEach((ni) => {
                    const li = document.createElement('li');
                    const a = createEl('a', '', `${ni.sourceName}: ${ni.title}`);
                    a.href = ni.url;
                    a.target = '_blank';
                    a.rel = 'noopener noreferrer';
                    li.append(a);
                    comUl.append(li);
                });
            } else {
                comUl.append(createEl('li', '', 'Ακολουθήστε Ιερές Μονές ή φορτώστε πρόγραμμα ενορίας (.ics).'));
            }
            comCard.append(comUl);
            const parishGo = createEl('a', 'hub-card-link', 'Ακολουθίες & Ενορίες →');
            parishGo.href = relToRoot('akolouthies/index.html');
            comCard.append(parishGo);
            grid.append(comCard);

            let fastSummary = '';
            if (typeof ctx.fetchDayStatus === 'function') {
                try {
                    const st = await ctx.fetchDayStatus(todayK, cal, null);
                    const inf = ctx.translateFastInfo(st);
                    if (inf) {
                        fastSummary = `${inf.levelDesc} (${inf.exceptionDesc})`;
                        fastP.textContent = `Νηστεία (${inf.provider.toUpperCase()}): ${fastSummary}`;
                    }
                } catch (e) {
                    fastP.textContent = 'Εκτός σύνδεσης — ελέγξτε το τοπικό Νηστειολόγιο.';
                }
            }
            lastPublicText = `${ctx.formatGreekDate(todayK, true)}. Παλαιό ημερολόγιο ${ctx.formatGreekDate(oldK, false)}. Εορτές: ${saints.slice(0, 3).join(', ') || 'κατά το συναξάρι ημέρας'}. ${fastSummary ? `Νηστεία: ${fastSummary}.` : ''}`;
        }

        document.querySelectorAll('[data-daily-queue]').forEach((b) => {
            b.addEventListener('click', () => {
                queueMinutes = Number(b.dataset.dailyQueue) || 5;
                document.querySelectorAll('[data-daily-queue]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
                renderDaily();
            });
        });

        readBtn?.addEventListener('click', () => {
            if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
                if (statusEl) statusEl.textContent = 'Η σύνθεση φωνής δεν υποστηρίζεται σε αυτόν τον browser.';
                return;
            }
            window.speechSynthesis.cancel();
            const utt = new SpeechSynthesisUtterance(lastPublicText || statusEl?.textContent || '');
            utt.lang = 'el-GR';
            utt.rate = 0.95;
            utt.onend = () => { if (stopBtn) stopBtn.hidden = true; };
            if (stopBtn) stopBtn.hidden = false;
            window.speechSynthesis.speak(utt);
        });
        stopBtn?.addEventListener('click', () => {
            if ('speechSynthesis' in window) window.speechSynthesis.cancel();
            if (stopBtn) stopBtn.hidden = true;
        });

        function triggerDailyPrint(includePrivate) {
            document.body.classList.add('athos-daily-printing');
            document.body.classList.toggle('athos-daily-print-public', !includePrivate);
            window.print();
            setTimeout(() => {
                document.body.classList.remove('athos-daily-printing', 'athos-daily-print-public');
            }, 300);
        }
        printPubBtn?.addEventListener('click', () => triggerDailyPrint(false));
        printPrivBtn?.addEventListener('click', () => triggerDailyPrint(true));

        acc.subscribe(renderDaily);
        ctx.subscribe?.(renderDaily);
        window.addEventListener('athos:calendar-updated', renderDaily);
        window.addEventListener('athos:feasts-updated', renderDaily);
        renderDaily();
    }

    // ===== Structured Reading Paths (7 / 15 / 30 days — /anagnostirio/#readingPathsBox) =====
    function initReadingPaths() {
        const box = qs('#readingPathsBox');
        const host = qs('#readingPathSteps');
        const statusEl = qs('#readingPathStatus');
        if (!box || !host) return;

        const PATH_KEY = 'athos-reading-paths-v1';
        let activePath = '7d';

        const mons = window.ATHOS_PLACES?.places?.filter((p) => p.type === 'Μονή') || [];
        const PATHS = {
            '7d': [
                { id: '7d-1', title: '1η Ημ.: Όσιος Αθανάσιος ο Αθωνίτης (Ιδρυτής Μ. Λαύρας)', url: 'mones/moni-01/index.html', desc: 'Η απαρχή του αγιορείτικου κοινοβίου (963).' },
                { id: '7d-2', title: '2η Ημ.: Όσιος Πέτρος ο Αθωνίτης — Ασκητικός βίος', url: 'synaxari/index.html', desc: 'Πενήντα έτη προσευχής στη σπηλιά του Άθωνα.' },
                { id: '7d-3', title: '3η Ημ.: Άγιος Γρηγόριος ο Παλαμάς & Ησυχασμός', url: 'pneumatikos-logos/index.html', desc: 'Η θεολογία του ακτίστου Φωτός και της νοεράς προσευχής.' },
                { id: '7d-4', title: '4η Ημ.: Όσιος Νικόδημος ο Αγιορείτης & Φιλοκαλία', url: 'vivliothiki/index.html', desc: 'Πατερικά κείμενα και αγιορείτικη παράδοση.' },
                { id: '7d-5', title: '5η Ημ.: Όσιος Σιλουανός ο Αθωνίτης', url: 'mones/moni-19/index.html', desc: 'Ταπεινοφροσύνη και αγάπη προς όλους.' },
                { id: '7d-6', title: '6η Ημ.: Άγιος Παΐσιος ο Αγιορείτης — Σκήτη Κουτλουμουσίου', url: 'mones/moni-06/index.html', desc: 'Η παρηγορία της προσευχής στον σύγχρονο κόσμο.' },
                { id: '7d-7', title: '7η Ημ.: Ψαλμός ρλε΄ & Ιστορικός Άτλας Άθωνα', url: 'agion-oros/index.html', desc: 'Χρονολόγιο της Αθωνικής Πολιτείας έως σήμερα.' }
            ],
            '15d': [
                'Λουκ. 18:10', 'Λουκ. 15:11', 'Ματθ. 25:31', 'Ματθ. 6:14', 'Ιωάν. 1:43',
                'Μάρκ. 2:1', 'Μάρκ. 8:34', 'Μάρκ. 9:17', 'Ιωάν. 12:1', 'Ιωάν. 1:1',
                'Ιωάν. 20:19', 'Ιωάν. 4:5', 'Ιωάν. 7:37', 'Λουκ. 10:25', 'Ιωάν. 3:16'
            ].map((q, i) => ({
                id: `15d-${i + 1}`,
                title: `Ημέρα ${i + 1}: Μελέτη Ευαγγελίου — ${q}`,
                url: `evangelio/index.html?q=${encodeURIComponent(q)}`,
                desc: 'Ανάγνωση και ανάλυση λέξεων στο Πατριαρχικό Κείμενο Κωνσταντινουπόλεως 1904.'
            })),
            '30d': [
                ...mons.slice(0, 20).map((m, i) => ({
                    id: `30d-${i + 1}`,
                    title: `Ημέρα ${i + 1}: ${m.name}`,
                    url: `mones/${m.id}/index.html`,
                    desc: m.desc || 'Ιστορία, πανήγυρη και στοιχεία φιλοξενίας.'
                })),
                { id: '30d-21', title: 'Ημέρα 21: Σκήτη Αγίας Άννας', url: 'mones/skiti-01/index.html', desc: 'Η αρχαιότερη σκήτη του Αγίου Όρους.' },
                { id: '30d-22', title: 'Ημέρα 22: Σκήτη Τιμίου Προδρόμου', url: 'mones/skiti-02/index.html', desc: 'Ασκητικό καθίδρυμα της περιοχής Μ. Λαύρας.' },
                { id: '30d-23', title: 'Ημέρα 23: Καυσοκαλύβια', url: 'mones/skiti-03/index.html', desc: 'Άκρα ησυχία στα νοτιοανατολικά του Άθωνα.' },
                { id: '30d-24', title: 'Ημέρα 24: Νέα Σκήτη', url: 'mones/skiti-04/index.html', desc: 'Κοντά στην Ι.Μ. Αγίου Παύλου.' },
                { id: '30d-25', title: 'Ημέρα 25: Βυζαντινή Ώρα & Ιβήρων', url: 'ora-athonos/index.html', desc: 'Αστρονομικό ωρολόγιο Αγίου Όρους.' },
                { id: '30d-26', title: 'Ημέρα 26: Ψηφιακό Αναλόγιο (GOARCH)', url: 'analogio/index.html', desc: 'Βυζαντινοί ύμνοι και μουσικές παραδόσεις.' },
                { id: '30d-27', title: 'Ημέρα 27: Πατερικό Αρχείο Κειμένων (PTA)', url: 'imerologio/anagnosmata/index.html', desc: 'Παραπομπές Πατέρων στα βιβλικά αναγνώσματα.' },
                { id: '30d-28', title: 'Ημέρα 28: Νηστίσιμη Παράδοση & Συνταγές', url: 'syntages/index.html', desc: 'Παραδοσιακά γεύματα ανά βαθμίδα νηστείας.' },
                { id: '30d-29', title: 'Ημέρα 29: Χάρτες & Κιβωτός Φωτογραφιών', url: 'perihgiseis/index.html', desc: 'Ιστορικά κειμήλια και ψηφιακές περιηγήσεις.' },
                { id: '30d-30', title: 'Ημέρα 30: Οδηγός Προσκυνητή & Προετοιμασία', url: 'odigos/index.html', desc: 'Ολοκλήρωση κύκλου μελέτης.' }
            ]
        };

        function readDoneMap() {
            const raw = readScopedJSON(PATH_KEY, {});
            return raw && typeof raw === 'object' ? raw : {};
        }

        function toggleStepDone(id) {
            const map = readDoneMap();
            if (map[id]) delete map[id];
            else map[id] = new Date().toISOString().slice(0, 10);
            acc.writeKey(PATH_KEY, map);
            render();
        }

        function render() {
            const steps = PATHS[activePath] || [];
            const doneMap = readDoneMap();
            const doneCount = steps.filter((s) => Boolean(doneMap[s.id])).length;
            if (statusEl) {
                statusEl.textContent = `Έχετε επισημάνει ${doneCount} από ${steps.length} ενότητες (αποθήκευση τοπικά — χωρίς βαθμολογία).`;
            }
            host.replaceChildren();
            steps.forEach((st) => {
                const done = Boolean(doneMap[st.id]);
                const card = createEl('article', 'hub-card');
                card.append(createEl('span', 'hub-card-kicker', done ? `Ολοκληρώθηκε (${doneMap[st.id]})` : 'Προς ανάγνωση'));
                const h3 = document.createElement('h3');
                const a = createEl('a', '', st.title);
                a.href = relToRoot(st.url);
                h3.append(a);
                card.append(h3);
                card.append(createEl('p', 'muted-sub', st.desc));
                const row = createEl('div', 'hero-cta-row');
                row.style.justifyContent = 'flex-start';
                row.style.marginTop = '0.5rem';
                const btn = createEl('button', 'control-btn', done ? '✓ Διαβάστηκε' : 'Επισήμανση ως διαβασμένο');
                btn.type = 'button';
                btn.setAttribute('aria-pressed', String(done));
                btn.addEventListener('click', () => toggleStepDone(st.id));
                row.append(btn);
                card.append(row);
                host.append(card);
            });
        }

        document.querySelectorAll('[data-study-path]').forEach((b) => {
            b.addEventListener('click', () => {
                activePath = b.dataset.studyPath;
                document.querySelectorAll('[data-study-path]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
                render();
            });
        });

        acc.subscribe(render);
        render();
    }

    initCheckpointsTracker();
    initWorkspacePage();
    initDailyEdition();
    initReadingPaths();
})();
