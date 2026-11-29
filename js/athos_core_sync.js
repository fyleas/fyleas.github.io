/* ===== AthosCoreSync: Καθολικό Registry Προτιμήσεων, Θέματα Εμφάνισης & Headless Cloud Sync (Firebase Spark) ===== */
(function () {
    'use strict';

    const acc = window.AthosAccount;
    if (!acc) return;

    const KEYS = {
        prefs: 'athos-workspace-prefs-v1',
        profile: 'athos-profile-v1',
        feasts: 'athos-personal-feasts-v1',
        familyFeasts: 'athos-family-feasts-v1',
        collections: 'athos-personal-collections-v1',
        reading: 'athos-reading-checkpoints-v1',
        readingPaths: 'athos-reading-paths-v1',
        tripsHistory: 'athos-trips-history-v1',
        myMap: 'athos-my-map-v1',
        myMapNotes: 'athos-my-map-notes-v1',
        favChurches: 'athos-fav-churches-v1',
        favRecipes: 'athos-fav-recipes-v1',
        mealPlan: 'athos-meal-plan-v1',
        parishFeeds: 'athos-parish-feeds-v1',
        vocab: 'athos-gospel-vocab-v1',
        gpxTracks: 'athos-gpx-tracks-v1',
        revs: 'athos-ws-revs-v1',
        tombstones: 'athos-ws-tombstones-v1',
        syncConsent: 'athos-firebase-sync-consent',
        events: 'athos-personal-events-v1',
        eventNotes: 'athos-personal-event-notes-v1',
        offlinePackMeta: 'athos-offline-pack-v1',
        prefCalendar: 'athos-pref-calendar'
    };

    // Single Source of Truth Schema & Privacy Registry for Personal Keys
    const KEY_REGISTRY = {
        'athos-workspace-prefs-v1': { slot: 'preferences', localOnly: false, schemaVersion: 2, sensitive: false },
        'athos-pref-calendar': { slot: 'preferences', localOnly: false, schemaVersion: 1, sensitive: false },
        'athos-profile-v1': { slot: 'preferences', localOnly: false, schemaVersion: 2, sensitive: true, optInSubKey: 'profile' },
        'athos-library-v2': { slot: 'bookmarks', localOnly: false, schemaVersion: 2, sensitive: false, stripField: 'note' },
        'athos-followed-monasteries-v1': { slot: 'follows', localOnly: false, schemaVersion: 1, sensitive: true },
        'athos-personal-feasts-v1': { slot: 'follows', localOnly: false, schemaVersion: 1, sensitive: true },
        'athos-my-map-v1': { slot: 'follows', localOnly: false, schemaVersion: 1, sensitive: true },
        'athos-fav-churches-v1': { slot: 'follows', localOnly: false, schemaVersion: 1, sensitive: true },
        'athos-fav-recipes-v1': { slot: 'follows', localOnly: false, schemaVersion: 1, sensitive: false },
        'athos-meal-plan-v1': { slot: 'follows', localOnly: false, schemaVersion: 1, sensitive: false },
        'athos-news-read-v1': { slot: 'follows', localOnly: false, schemaVersion: 1, sensitive: false },
        'athos-personal-collections-v1': { slot: 'collections', localOnly: false, schemaVersion: 1, sensitive: false },
        'athos-reading-checkpoints-v1': { slot: 'reading', localOnly: false, schemaVersion: 1, sensitive: false },
        'athos-reading-paths-v1': { slot: 'reading', localOnly: false, schemaVersion: 1, sensitive: false },
        'athos-gospel-vocab-v1': { slot: 'reading', localOnly: false, schemaVersion: 1, sensitive: false },
        'athos-pilgrimage-plan-v1': { slot: 'trips', localOnly: false, schemaVersion: 2, sensitive: true },
        'athos-trips-history-v1': { slot: 'trips', localOnly: false, schemaVersion: 1, sensitive: true },
        'athos-personal-events-v1': { slot: 'calendar', localOnly: false, schemaVersion: 2, sensitive: true, stripField: 'localNote' },
        // Strictly Local-Only by Design (Never uploaded to cloud)
        'athos-family-feasts-v1': { slot: null, localOnly: true, schemaVersion: 1, sensitive: true },
        'athos-my-map-notes-v1': { slot: null, localOnly: true, schemaVersion: 1, sensitive: true },
        'athos-personal-event-notes-v1': { slot: null, localOnly: true, schemaVersion: 1, sensitive: true },
        'athos-gpx-tracks-v1': { slot: null, localOnly: true, schemaVersion: 1, sensitive: true },
        'athos-parish-feeds-v1': { slot: null, localOnly: true, schemaVersion: 1, sensitive: false },
        'athos-offline-pack-v1': { slot: null, localOnly: true, schemaVersion: 1, sensitive: false }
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

    let syncStatusText = 'Τοπικά μόνο.';
    let syncStateCode = 'local'; // local | pending | syncing | synced | conflict | offline | error
    const hydratedSessions = new Map(); // uid -> { epoch, at }
    const HYDRATE_FRESH_MS = 60000;

    function readScopedJSON(key, fallback) {
        const v = acc.readKey(key, fallback);
        return v === null || v === undefined ? fallback : v;
    }

    function emitSyncStatus(text, code) {
        syncStatusText = text;
        syncStateCode = code || syncStateCode;
        window.dispatchEvent(new CustomEvent('athos:sync-status', { detail: { text: syncStatusText, state: syncStateCode } }));
    }

    function getDefaultPrefs() {
        const ctxCal = window.AthosContext?.getCal?.();
        return {
            calendar: ctxCal === 'new' || ctxCal === 'both' ? ctxCal : 'old',
            fontScale: 'normal',
            theme: 'byzantine-dark',
            language: 'el',
            timezone: 'Europe/Athens',
            trackCheckpoints: false,
            simpleMode: false,
            shortcuts: ['imerologio/index.html', 'akolouthies/index.html', 'mones/index.html', 'anagnostirio/index.html'],
            filters: { newsUnreadOnly: false },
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

    function readPrefs() {
        const def = getDefaultPrefs();
        const saved = readScopedJSON(KEYS.prefs, null);
        if (!saved || typeof saved !== 'object') return def;
        const cleanOrder = Array.isArray(saved.homeOrder)
            ? saved.homeOrder.filter((id) => DEFAULT_HOME_ORDER.includes(id))
            : [...DEFAULT_HOME_ORDER];
        return {
            ...def,
            ...saved,
            layers: { ...def.layers, ...(saved.layers || {}) },
            syncCategories: { ...def.syncCategories, ...(saved.syncCategories || {}) },
            homeOrder: cleanOrder.length ? cleanOrder : [...DEFAULT_HOME_ORDER]
        };
    }

    function applyGlobalPrefs(prefs) {
        const p = prefs || readPrefs();
        const html = document.documentElement;
        if (html) {
            html.dataset.theme = p.theme || 'byzantine-dark';
            html.dataset.fontScale = p.fontScale || 'normal';
            html.dataset.simpleMode = p.simpleMode ? 'true' : 'false';
        }
        // Apply homepage section order & visibility when on Home
        const mainEl = document.querySelector('main#main');
        if (mainEl && document.querySelector('[data-home-section]')) {
            const enabled = new Set(p.homeOrder);
            const sections = new Map();
            document.querySelectorAll('[data-home-section]').forEach((sec) => {
                sections.set(sec.dataset.homeSection, sec);
            });
            let anchor = document.querySelector('section.hero');
            p.homeOrder.forEach((id) => {
                const sec = sections.get(id);
                if (!sec) return;
                sec.hidden = false;
                if (anchor && anchor.parentElement === mainEl) {
                    anchor.insertAdjacentElement('afterend', sec);
                    anchor = sec;
                }
            });
            sections.forEach((sec, id) => {
                if (!enabled.has(id)) sec.hidden = true;
            });
        }
    }

    function savePrefs(next, shouldDirty) {
        const clean = { ...getDefaultPrefs(), ...next };
        acc.writeKey(KEYS.prefs, clean, shouldDirty === false ? undefined : 'preferences');
        if (['old', 'new', 'both'].includes(clean.calendar)) {
            acc.writeKey(KEYS.prefCalendar, clean.calendar);
        }
        applyGlobalPrefs(clean);
        return clean;
    }

    function readProfile() {
        const def = { firstName: '', locality: null, interests: [], confirmedFeast: null };
        const saved = readScopedJSON(KEYS.profile, null);
        if (!saved || typeof saved !== 'object') return def;
        return {
            firstName: typeof saved.firstName === 'string' ? saved.firstName.slice(0, 32) : '',
            locality: saved.locality && typeof saved.locality === 'object' && Number.isFinite(Number(saved.locality.lat)) ? saved.locality : null,
            interests: Array.isArray(saved.interests) ? saved.interests.filter((x) => typeof x === 'string').slice(0, 12) : [],
            confirmedFeast: saved.confirmedFeast && saved.confirmedFeast.title ? saved.confirmedFeast : null
        };
    }

    function saveProfile(next, shouldDirty) {
        const clean = {
            firstName: typeof next?.firstName === 'string' ? next.firstName.trim().slice(0, 32) : '',
            locality: next?.locality || null,
            interests: Array.isArray(next?.interests) ? next.interests.slice(0, 12) : [],
            confirmedFeast: next?.confirmedFeast || null
        };
        const prefs = readPrefs();
        const optInProfile = shouldDirty !== false && prefs.syncCategories?.profile === true;
        acc.writeKey(KEYS.profile, clean, optInProfile ? 'preferences' : undefined);
        window.dispatchEvent(new CustomEvent('athos:profile-updated', { detail: clean }));
        return clean;
    }

    function readRevs() {
        const d = readScopedJSON(KEYS.revs, {});
        return d && typeof d === 'object' ? d : {};
    }

    function saveRevs(next) {
        acc.writeKey(KEYS.revs, next);
    }

    function readCollections() {
        const arr = readScopedJSON(KEYS.collections, []);
        return Array.isArray(arr) ? arr : [];
    }

    function readPersonalFeasts() {
        const arr = readScopedJSON(KEYS.feasts, []);
        return Array.isArray(arr) ? arr : [];
    }

    function readCheckpoints() {
        const d = readScopedJSON(KEYS.reading, null);
        return d && typeof d === 'object' ? d : { lastReading: null, lastAudio: null };
    }

    function localSnapshotForUpload() {
        const prefs = readPrefs();
        const lib = window.AthosLibrary;
        const bm = lib ? lib.read().map((x) => ({
            id: x.id, type: x.type, title: x.title, url: x.url || '',
            civilDate: x.civilDate || '', calendar: x.calendar || '', source: x.source || ''
        })).slice(0, 100) : readScopedJSON('athos-library-v2', []).slice(0, 100);
        const monis = readScopedJSON('athos-followed-monasteries-v1', []);
        const feasts = readPersonalFeasts().slice(0, 40);
        const mapMarks = readScopedJSON(KEYS.myMap, { visited: [], want: [] });
        const favChurches = readScopedJSON(KEYS.favChurches, []);
        const favRecipes = readScopedJSON(KEYS.favRecipes, []);
        const mealPlan = readScopedJSON(KEYS.mealPlan, null);
        const newsRead = readScopedJSON('athos-news-read-v1', []);
        const prof = readProfile();
        const cols = readCollections().slice(0, 12);
        const cp = readCheckpoints();
        const rPaths = readScopedJSON(KEYS.readingPaths, {});
        const vocab = readScopedJSON(KEYS.vocab, []);
        const trip = window.AthosPlan ? window.AthosPlan.getPlan() : readScopedJSON('athos-pilgrimage-plan-v1', null);
        const tripHist = readScopedJSON(KEYS.tripsHistory, []);
        const rawEvents = window.AthosPersonalCalendar ? window.AthosPersonalCalendar.readRawEvents() : readScopedJSON(KEYS.events, []);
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
            shortcuts: Array.isArray(prefs.shortcuts) ? prefs.shortcuts.slice(0, 5) : undefined,
            filters: prefs.filters || {},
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
                monasteries: Array.isArray(monis) ? monis.slice(0, 26) : [],
                feasts,
                mapMarks: {
                    visited: Array.isArray(mapMarks?.visited) ? mapMarks.visited.slice(0, 35) : [],
                    want: Array.isArray(mapMarks?.want) ? mapMarks.want.slice(0, 35) : []
                },
                churches: Array.isArray(favChurches) ? favChurches.slice(0, 20) : [],
                recipes: Array.isArray(favRecipes) ? favRecipes.slice(0, 30) : [],
                mealPlan: mealPlan && typeof mealPlan === 'object' ? mealPlan : null,
                newsRead: Array.isArray(newsRead) ? newsRead.slice(-120) : []
            },
            collections: { folders: cols },
            reading: {
                lastReading: cp.lastReading || null,
                lastAudio: cp.lastAudio || null,
                paths: rPaths && typeof rPaths === 'object' ? rPaths : {},
                vocab: Array.isArray(vocab) ? vocab.slice(0, 120) : []
            },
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
        const lib = window.AthosLibrary;
        const prefsBefore = readPrefs();
        let applied = 0;

        if (enabledSlots.includes('preferences') && cloudData.preferences) {
            const cp = cloudData.preferences;
            const curP = readPrefs();
            // Security fix: NEVER allow remote cloud snapshot to silently flip local sensitive consent from false -> true!
            const safeSyncCats = { ...curP.syncCategories };
            if (cp.syncCategories && typeof cp.syncCategories === 'object') {
                Object.keys(safeSyncCats).forEach((k) => {
                    if (safeSyncCats[k] === true && cp.syncCategories[k] === false) {
                        safeSyncCats[k] = false;
                    }
                });
            }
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
                shortcuts: Array.isArray(cp.shortcuts) ? cp.shortcuts.slice(0, 5) : curP.shortcuts,
                filters: cp.filters && typeof cp.filters === 'object' ? { ...(curP.filters || {}), ...cp.filters } : curP.filters,
                homeOrder: Array.isArray(cp.homeOrder) && cp.homeOrder.length ? cp.homeOrder : curP.homeOrder,
                syncCategories: safeSyncCats
            };
            savePrefs(merged, false);
            if (cp.profile && prefsBefore.syncCategories?.profile === true) {
                saveProfile(cp.profile, false);
            }
            localRevs.preferences = Math.max(localRevs.preferences || 0, Number(cp.revision) || 0);
            applied++;
        }

        if (enabledSlots.includes('bookmarks') && Array.isArray(cloudData.bookmarks?.items)) {
            const delBm = new Set(tombs.bookmarkIds || []);
            if (lib) {
                cloudData.bookmarks.items.forEach((it) => {
                    if (it && it.id && !delBm.has(it.id) && !lib.has(it.id, it.civilDate, it.calendar)) {
                        lib.save(it);
                    }
                });
            } else {
                const curBm = readScopedJSON('athos-library-v2', []);
                const seen = new Set(curBm.map((x) => `${x.id}|${x.civilDate || ''}|${x.calendar || ''}`));
                const merged = [...curBm];
                cloudData.bookmarks.items.forEach((it) => {
                    const sig = `${it.id}|${it.civilDate || ''}|${it.calendar || ''}`;
                    if (it && it.id && !delBm.has(it.id) && !seen.has(sig)) {
                        seen.add(sig);
                        merged.push(it);
                    }
                });
                acc.writeKey('athos-library-v2', merged.slice(0, 150));
            }
            localRevs.bookmarks = Math.max(localRevs.bookmarks || 0, Number(cloudData.bookmarks.revision) || 0);
            applied++;
        }

        if (enabledSlots.includes('follows') && cloudData.follows) {
            if (Array.isArray(cloudData.follows.monasteries)) {
                const curM = readScopedJSON('athos-followed-monasteries-v1', []);
                const delM = new Set(tombs.monasteryIds || []);
                const merged = Array.from(new Set([...(Array.isArray(curM) ? curM : []), ...cloudData.follows.monasteries])).filter(id => !delM.has(id)).slice(0, 26);
                acc.writeKey('athos-followed-monasteries-v1', merged);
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
                const delMap = new Set(tombs.mapMarkIds || []);
                acc.writeKey(KEYS.myMap, {
                    visited: Array.from(new Set([...(curMM.visited || []), ...(cloudData.follows.mapMarks.visited || [])])).filter(id => !delMap.has(id)).slice(0, 35),
                    want: Array.from(new Set([...(curMM.want || []), ...(cloudData.follows.mapMarks.want || [])])).filter(id => !delMap.has(id)).slice(0, 35)
                });
            }
            if (Array.isArray(cloudData.follows.churches)) {
                const curCh = readScopedJSON(KEYS.favChurches, []);
                const seenC = new Set((Array.isArray(curCh) ? curCh : []).map((x) => x.id));
                acc.writeKey(KEYS.favChurches, [...(Array.isArray(curCh) ? curCh : []), ...cloudData.follows.churches.filter((c) => c && c.id && !seenC.has(c.id))].slice(0, 20));
            }
            if (Array.isArray(cloudData.follows.recipes)) {
                const curRc = readScopedJSON(KEYS.favRecipes, []);
                const delRc = new Set(tombs.recipeIds || []);
                acc.writeKey(KEYS.favRecipes, Array.from(new Set([...(Array.isArray(curRc) ? curRc : []), ...cloudData.follows.recipes])).filter(id => !delRc.has(id)).slice(0, 30));
            }
            if (cloudData.follows.mealPlan && typeof cloudData.follows.mealPlan === 'object') {
                const curMp = readScopedJSON(KEYS.mealPlan, {});
                const mergedMeal = { ...cloudData.follows.mealPlan, ...(curMp || {}) };
                // Preserve planStartDate: local takes precedence, fall back to cloud
                if (!mergedMeal.planStartDate && cloudData.follows.mealPlan.planStartDate) {
                    mergedMeal.planStartDate = cloudData.follows.mealPlan.planStartDate;
                }
                acc.writeKey(KEYS.mealPlan, mergedMeal);
            }
            if (Array.isArray(cloudData.follows.newsRead)) {
                const curNr = readScopedJSON('athos-news-read-v1', []);
                acc.writeKey('athos-news-read-v1', Array.from(new Set([...(Array.isArray(curNr) ? curNr : []), ...cloudData.follows.newsRead])).slice(-120));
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
                    const ex = byId.get(cf.id);
                    ex.itemIds = Array.from(new Set([...ex.itemIds, ...(cf.itemIds || [])]));
                } else if (byId.size < 12) {
                    byId.set(cf.id, { id: cf.id, name: String(cf.name || 'Συλλογή').slice(0, 80), itemIds: Array.isArray(cf.itemIds) ? cf.itemIds : [] });
                }
            });
            acc.writeKey(KEYS.collections, Array.from(byId.values()).slice(0, 12));
            localRevs.collections = Math.max(localRevs.collections || 0, Number(cloudData.collections.revision) || 0);
            applied++;
        }

        if (enabledSlots.includes('reading') && cloudData.reading) {
            const curCp = readCheckpoints();
            const mergedCp = {
                lastReading: curCp.lastReading || cloudData.reading.lastReading || null,
                lastAudio: curCp.lastAudio || cloudData.reading.lastAudio || null
            };
            acc.writeKey(KEYS.reading, mergedCp);
            if (cloudData.reading.paths && typeof cloudData.reading.paths === 'object') {
                const curPaths = readScopedJSON(KEYS.readingPaths, {});
                acc.writeKey(KEYS.readingPaths, { ...cloudData.reading.paths, ...(curPaths || {}) });
            }
            if (Array.isArray(cloudData.reading.vocab)) {
                const curV = readScopedJSON(KEYS.vocab, []);
                const seenV = new Set((Array.isArray(curV) ? curV : []).map((v) => v.norm || v.word || v));
                const nextV = [...(Array.isArray(curV) ? curV : [])];
                cloudData.reading.vocab.forEach((v) => {
                    const k = v?.norm || v?.word || v;
                    if (k && !seenV.has(k)) { seenV.add(k); nextV.push(v); }
                });
                acc.writeKey(KEYS.vocab, nextV.slice(0, 120));
            }
            localRevs.reading = Math.max(localRevs.reading || 0, Number(cloudData.reading.revision) || 0);
            applied++;
        }

        if (enabledSlots.includes('calendar') && Array.isArray(cloudData.calendar?.events)) {
            const delEvs = new Set(tombs.eventIds || []);
            if (window.AthosPersonalCalendar) {
                const merged = window.AthosPersonalCalendar.mergeRemoteEvents(cloudData.calendar.events, Array.from(delEvs));
                acc.writeKey(KEYS.events, merged);
            } else {
                const curEv = readScopedJSON(KEYS.events, []);
                const byId = new Map((Array.isArray(curEv) ? curEv : []).map((e) => [e.id, e]));
                cloudData.calendar.events.forEach((re) => {
                    if (re && re.id && !delEvs.has(re.id)) {
                        const ex = byId.get(re.id);
                        if (!ex || (Number(re.updatedRev) || 1) >= (Number(ex.updatedRev) || 1)) {
                            byId.set(re.id, re);
                        }
                    }
                });
                acc.writeKey(KEYS.events, Array.from(byId.values()).slice(0, 150));
            }
            localRevs.calendar = Math.max(localRevs.calendar || 0, Number(cloudData.calendar.revision) || 0);
            applied++;
        }

        if (enabledSlots.includes('trips') && cloudData.trips) {
            if (cloudData.trips.currentTrip) {
                const rt = cloudData.trips.currentTrip;
                const localT = window.AthosPlan ? window.AthosPlan.getPlan() : readScopedJSON('athos-pilgrimage-plan-v1', null);
                const mergedTrip = {
                    schemaVersion: 2,
                    arrival: (localT && localT.arrival) || rt.arrival || '',
                    departure: (localT && localT.departure) || rt.departure || '',
                    checks: Array.from(new Set([...(localT?.checks || []), ...(rt.checks || [])])).slice(0, 20),
                    placeIds: Array.from(new Set([...(localT?.placeIds || []), ...(rt.placeIds || rt.monis || [])])).slice(0, 30),
                    monis: Array.from(new Set([...(localT?.monis || []), ...(rt.monis || rt.placeIds || [])])).slice(0, 30)
                };
                if (window.AthosPlan) window.AthosPlan.setPlan(mergedTrip, { silentSync: true });
                else acc.writeKey('athos-pilgrimage-plan-v1', mergedTrip);
            }
            if (Array.isArray(cloudData.trips.history)) {
                const curH = readScopedJSON(KEYS.tripsHistory, []);
                const seenH = new Set((Array.isArray(curH) ? curH : []).map((x) => `${x?.arrival || ''}|${x?.departure || ''}`));
                const nextH = [...(Array.isArray(curH) ? curH : []), ...cloudData.trips.history.filter((x) => x && !seenH.has(`${x.arrival || ''}|${x.departure || ''}`))].slice(0, 10);
                acc.writeKey(KEYS.tripsHistory, nextH);
            }
            localRevs.trips = Math.max(localRevs.trips || 0, Number(cloudData.trips.revision) || 0);
            applied++;
        }

        saveRevs(localRevs);
        window.dispatchEvent(new CustomEvent('athos:library-updated'));
        window.dispatchEvent(new CustomEvent('athos:follows-updated'));
        window.dispatchEvent(new CustomEvent('athos:plan-updated'));
        window.dispatchEvent(new CustomEvent('athos:calendar-updated'));
        window.dispatchEvent(new CustomEvent('athos:feasts-updated'));
        window.dispatchEvent(new CustomEvent('athos:profile-updated'));
        window.dispatchEvent(new CustomEvent('athos:reading-updated'));
        window.dispatchEvent(new CustomEvent('athos:vocab-updated'));
        window.dispatchEvent(new CustomEvent('athos:meal-updated'));
        return applied;
    }

    // Pure server merge helpers (NO side effects inside runTransaction callback!)
    function computePureSlotMerge(slot, remoteDoc, localSlotData) {
        if (!remoteDoc) return localSlotData;
        if (slot === 'bookmarks') {
            const bySig = new Map();
            (remoteDoc.items || []).forEach((it) => { if (it?.id) bySig.set(`${it.id}|${it.civilDate || ''}|${it.calendar || ''}`, it); });
            (localSlotData.items || []).forEach((it) => { if (it?.id) bySig.set(`${it.id}|${it.civilDate || ''}|${it.calendar || ''}`, it); });
            return { items: Array.from(bySig.values()).slice(0, 100) };
        }
        if (slot === 'follows') {
            const delM = new Set((remoteDoc._tombstones?.monasteryIds || []));
            const delMap = new Set((remoteDoc._tombstones?.mapMarkIds || []));
            const delRc = new Set((remoteDoc._tombstones?.recipeIds || []));
            return {
                monasteries: Array.from(new Set([...(remoteDoc.monasteries || []), ...(localSlotData.monasteries || [])])).filter(id => !delM.has(id)).slice(0, 26),
                feasts: localSlotData.feasts || [],
                mapMarks: {
                    visited: Array.from(new Set([...(remoteDoc.mapMarks?.visited || []), ...(localSlotData.mapMarks?.visited || [])])).filter(id => !delMap.has(id)).slice(0, 35),
                    want: Array.from(new Set([...(remoteDoc.mapMarks?.want || []), ...(localSlotData.mapMarks?.want || [])])).filter(id => !delMap.has(id)).slice(0, 35)
                },
                churches: localSlotData.churches || [],
                recipes: Array.from(new Set([...(remoteDoc.recipes || []), ...(localSlotData.recipes || [])])).filter(id => !delRc.has(id)).slice(0, 30),
                mealPlan: localSlotData.mealPlan || remoteDoc.mealPlan || null,
                newsRead: Array.from(new Set([...(remoteDoc.newsRead || []), ...(localSlotData.newsRead || [])])).slice(-120)
            };
        }
        return localSlotData;
    }

    async function syncWithFirestore(mode, guardCtx) {
        const user = acc.getUser();
        if (!user) {
            emitSyncStatus('Λειτουργία επισκέπτη — τα δεδομένα τηρούνται τοπικά.', 'local');
            return { ok: false, reason: 'guest' };
        }
        const capUid = guardCtx?.uid || user.uid;
        const capEpoch = guardCtx?.epoch ?? acc.getEpoch();
        if (acc.isStale(capUid, capEpoch)) return { ok: false, reason: 'stale' };

        if (acc.readRaw(KEYS.syncConsent) !== '1') {
            emitSyncStatus('Συνδεδεμένος — ο συγχρονισμός cloud είναι ανενεργός.', 'local');
            return { ok: false, reason: 'no-consent' };
        }
        if (navigator.onLine === false) {
            const pending = acc.readDirtySlots().length;
            emitSyncStatus(`Εκτός σύνδεσης${pending ? ` — ${pending} εκκρεμείς αλλαγές` : ''}.`, 'offline');
            return { ok: false, reason: 'offline' };
        }

        const prefs = readPrefs();
        const enabledSlots = FIXED_SLOTS.filter((slot) => prefs.syncCategories[slot] !== false);
        const localRevs = readRevs();

        if (mode === 'hydrate') {
            const cache = hydratedSessions.get(capUid);
            if (cache && cache.epoch === capEpoch && (Date.now() - cache.at) < HYDRATE_FRESH_MS) {
                return { ok: true, cached: true };
            }
        }

        emitSyncStatus(mode === 'auto' || mode === 'hydrate' ? 'Συγχρονισμός cloud…' : 'Επικοινωνία με Cloud Firestore…', 'syncing');

        try {
            const sdk = await (acc.loadFirebaseFirestoreSdk ? acc.loadFirebaseFirestoreSdk() : acc.loadFirebaseSdk());
            const { db, fsMod } = sdk;
            if (acc.isStale(capUid, capEpoch) || acc.readRaw(KEYS.syncConsent) !== '1') {
                return { ok: false, reason: 'aborted' };
            }

            if (mode === 'preview' || mode === 'pull' || mode === 'hydrate') {
                const cloudData = {};
                await Promise.all(enabledSlots.map(async (slot) => {
                    const ref = fsMod.doc(db, 'users', capUid, 'state', slot);
                    const dSnap = await fsMod.getDoc(ref);
                    if (dSnap.exists()) cloudData[slot] = dSnap.data();
                }));
                if (acc.isStale(capUid, capEpoch) || acc.readRaw(KEYS.syncConsent) !== '1') {
                    return { ok: false, reason: 'aborted' };
                }

                const foundSlots = Object.keys(cloudData);
                if (mode === 'preview') {
                    emitSyncStatus(
                        foundSlots.length
                            ? `Προεπισκόπηση cloud έτοιμη (${foundSlots.length} ενότητες).`
                            : 'Συνδεδεμένος — δεν βρέθηκαν παλαιότερα δεδομένα στο cloud.',
                        foundSlots.length ? 'pending' : 'synced'
                    );
                    return { ok: true, mode: 'preview', cloudData, foundSlots, enabledSlots };
                }

                let applied = 0;
                if (foundSlots.length) {
                    const targetPullSlots = mode === 'hydrate'
                        ? foundSlots.filter((s) => (Number(cloudData[s]?.revision) || 0) > (localRevs[s] || 0))
                        : foundSlots;
                    if (targetPullSlots.length) applied = applyCloudSnapshot(cloudData, targetPullSlots);
                }
                hydratedSessions.set(capUid, { epoch: capEpoch, at: Date.now() });

                // If dirty local changes also exist after hydrate, push them safely
                if (mode === 'hydrate' && acc.readDirtySlots().length && acc.readRaw(KEYS.syncConsent) === '1') {
                    return syncWithFirestore('auto', { uid: capUid, epoch: capEpoch });
                }

                emitSyncStatus(`Συγχρονισμένο ✓ (${applied ? `${applied} ενημερώσεις` : 'ενημερωμένο'}).`, 'synced');
                return { ok: true, mode, applied };
            }

            // Push ('push' or debounced 'auto') — PURE CAS Transaction with zero retries side effects
            const dirty = acc.readDirtySlots();
            const slotsToWrite = mode === 'auto'
                ? enabledSlots.filter((s) => dirty.includes(s))
                : enabledSlots;

            if (!slotsToWrite.length) {
                emitSyncStatus('Συγχρονισμένο ✓ (καμία εκκρεμής αλλαγή).', 'synced');
                return { ok: true, written: 0 };
            }

            const capGens = typeof acc.getSlotGens === 'function' ? acc.getSlotGens() : {};
            const localSnap = localSnapshotForUpload();
            let txOutcome = { remoteDocs: {}, aheadSlots: [], nextRevs: { ...localRevs }, written: 0 };

            if (typeof fsMod.runTransaction === 'function') {
                await fsMod.runTransaction(db, async (tx) => {
                    const remoteDocs = {};
                    for (const slot of slotsToWrite) {
                        const ref = fsMod.doc(db, 'users', capUid, 'state', slot);
                        const sSnap = await tx.get(ref);
                        if (sSnap.exists()) remoteDocs[slot] = sSnap.data();
                    }
                    if (acc.isStale(capUid, capEpoch) || acc.readRaw(KEYS.syncConsent) !== '1') {
                        throw new Error('stale-or-revoked');
                    }
                    const aheadSlots = slotsToWrite.filter((s) => (Number(remoteDocs[s]?.revision) || 0) > (localRevs[s] || 0));
                    const nextRevs = { ...localRevs };
                    let written = 0;
                    slotsToWrite.forEach((slot) => {
                        const ref = fsMod.doc(db, 'users', capUid, 'state', slot);
                        const baseRev = Math.max(Number(nextRevs[slot]) || 0, Number(remoteDocs[slot]?.revision) || 0);
                        nextRevs[slot] = baseRev + 1;
                        const mergedPayload = aheadSlots.includes(slot)
                            ? computePureSlotMerge(slot, remoteDocs[slot], localSnap[slot])
                            : localSnap[slot];
                        tx.set(ref, { schemaVersion: 2, revision: nextRevs[slot], updatedAt: fsMod.serverTimestamp(), ...mergedPayload });
                        written++;
                    });
                    txOutcome = { remoteDocs, aheadSlots, nextRevs, written };
                });
            } else {
                // Only when runTransaction unavailable (e.g. simple mock SDK)
                const remoteDocs = {};
                await Promise.all(slotsToWrite.map(async (slot) => {
                    const ref = fsMod.doc(db, 'users', capUid, 'state', slot);
                    const existingSnap = await fsMod.getDoc(ref);
                    if (existingSnap.exists()) remoteDocs[slot] = existingSnap.data();
                }));
                if (acc.isStale(capUid, capEpoch) || acc.readRaw(KEYS.syncConsent) !== '1') return { ok: false, reason: 'stale' };
                const aheadSlots = slotsToWrite.filter((s) => (Number(remoteDocs[s]?.revision) || 0) > (localRevs[s] || 0));
                const nextRevs = { ...localRevs };
                const batch = typeof fsMod.writeBatch === 'function' ? fsMod.writeBatch(db) : null;
                let written = 0;
                slotsToWrite.forEach((slot) => {
                    const ref = fsMod.doc(db, 'users', capUid, 'state', slot);
                    const baseRev = Math.max(Number(nextRevs[slot]) || 0, Number(remoteDocs[slot]?.revision) || 0);
                    nextRevs[slot] = baseRev + 1;
                    const payload = { schemaVersion: 2, revision: nextRevs[slot], updatedAt: fsMod.serverTimestamp(), ...localSnap[slot] };
                    if (batch) batch.set(ref, payload);
                    written++;
                });
                if (batch && written > 0) await batch.commit();
                txOutcome = { remoteDocs, aheadSlots, nextRevs, written };
            }

            // ONLY apply side effects AFTER transaction committed cleanly!
            if (acc.isStale(capUid, capEpoch)) return { ok: false, reason: 'stale' };
            if (txOutcome.aheadSlots.length) {
                applyCloudSnapshot(txOutcome.remoteDocs, txOutcome.aheadSlots);
            }
            saveRevs(txOutcome.nextRevs);

            const curTombs = readScopedJSON(KEYS.tombstones, {});
            const cleanTombs = curTombs && typeof curTombs === 'object' ? { ...curTombs } : {};
            slotsToWrite.forEach((s) => {
                const cleared = typeof acc.clearDirtySlotIfGen === 'function'
                    ? acc.clearDirtySlotIfGen(s, capGens[s])
                    : (acc.clearDirtySlot(s), true);
                // Clear tombstones ONLY if exact generation was cleared without newer local edits!
                if (cleared) {
                    if (s === 'bookmarks') delete cleanTombs.bookmarkIds;
                    if (s === 'follows') delete cleanTombs.feastKeys;
                    if (s === 'collections') delete cleanTombs.colIds;
                    if (s === 'calendar') delete cleanTombs.eventIds;
                }
            });
            acc.writeKey(KEYS.tombstones, cleanTombs);
            hydratedSessions.set(capUid, { epoch: capEpoch, at: Date.now() });

            emitSyncStatus(`Συγχρονισμένο ✓ (${txOutcome.written} ενότητες).`, 'synced');
            return { ok: true, written: txOutcome.written };
        } catch (err) {
            if (acc.isStale(capUid, capEpoch)) return { ok: false, reason: 'stale' };
            const code = err?.code || '';
            if (code === 'permission-denied' || String(err?.message).includes('Missing or insufficient permissions')) {
                emitSyncStatus('Πρόσβαση απορρίφθηκε (permission-denied): ελέγξτε firestore.rules.', 'error');
            } else if (err?.message === 'stale-or-revoked') {
                emitSyncStatus('Ο συγχρονισμός ακυρώθηκε (ανάκληση συγκατάθεσης).', 'local');
            } else {
                emitSyncStatus(`Σύγκρουση/Σφάλμα συγχρονισμού (${code || err?.message || 'offline'}).`, 'conflict');
            }
            return { ok: false, error: code || err?.message };
        }
    }

    acc.registerSyncHandler(syncWithFirestore);

    function handleGlobalAccountEvent(st, reason) {
        applyGlobalPrefs(readPrefs());
        if (!st.user) {
            hydratedSessions.clear();
            emitSyncStatus('Δημόσια πρόσβαση — συνδεθείτε για προσωπικές εφαρμογές.', 'local');
            return;
        }
        if (st.authLoading) {
            emitSyncStatus('Ανάκτηση συνεδρίας…', 'syncing');
            return;
        }
        const consented = acc.readRaw(KEYS.syncConsent) === '1';
        if (!consented) {
            emitSyncStatus('Συνδεδεμένος (Τοπικά μόνο — χωρίς συγχρονισμό cloud).', 'local');
            return;
        }
        // Global Headless Hydration when entering/signed-in on any page!
        if (reason === 'auth-signed-in' || reason === 'sign-in' || !hydratedSessions.has(st.uid)) {
            syncWithFirestore('hydrate', { uid: st.uid, epoch: st.epoch });
        }
    }

    acc.subscribe(handleGlobalAccountEvent);
    applyGlobalPrefs(readPrefs());

    if (acc.getUser() && !acc.isAuthLoading() && acc.readRaw(KEYS.syncConsent) === '1') {
        syncWithFirestore('hydrate', { uid: acc.getUid(), epoch: acc.getEpoch() });
    }

    window.AthosCore = {
        KEYS,
        KEY_REGISTRY,
        HOME_SECTIONS_META,
        DEFAULT_HOME_ORDER,
        getDefaultPrefs,
        readPrefs,
        savePrefs,
        applyGlobalPrefs,
        readProfile,
        saveProfile,
        readRevs,
        saveRevs,
        readCollections,
        readPersonalFeasts,
        readCheckpoints,
        localSnapshotForUpload,
        applyCloudSnapshot,
        syncWithFirestore,
        getSyncStatus: () => ({ text: syncStatusText, state: syncStateCode })
    };
})();
