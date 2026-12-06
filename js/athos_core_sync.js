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
        syncedIds: 'athos-ws-synced-ids-v1',
        dataGen: 'athos-ws-data-gen-v1',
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
        'athos-offline-pack-v1': { slot: null, localOnly: true, schemaVersion: 1, sensitive: false },
        'athos-study-planner-v1': { slot: null, localOnly: true, schemaVersion: 1, sensitive: false },
        'athos-pantry-v1': { slot: null, localOnly: true, schemaVersion: 1, sensitive: true },
        'athos-feast-checklists-v1': { slot: null, localOnly: true, schemaVersion: 1, sensitive: true },
        'athos-pilgrimage-readiness-v1': { slot: null, localOnly: true, schemaVersion: 1, sensitive: true },
        'athos-analogion-prefs-v1': { slot: null, localOnly: true, schemaVersion: 1, sensitive: false },
        'athos-pilgrim-office-v1': { slot: null, localOnly: true, schemaVersion: 1, sensitive: true },
        'athos-byzantine-notebook-v1': { slot: null, localOnly: true, schemaVersion: 1, sensitive: true },
        // Internal sync metadata keys (strictly local per UID)
        'athos-ws-revs-v1': { slot: null, localOnly: true, schemaVersion: 1, sensitive: false },
        'athos-ws-tombstones-v1': { slot: null, localOnly: true, schemaVersion: 1, sensitive: false },
        'athos-ws-synced-ids-v1': { slot: null, localOnly: true, schemaVersion: 1, sensitive: false },
        'athos-ws-data-gen-v1': { slot: null, localOnly: true, schemaVersion: 1, sensitive: false },
        'athos-firebase-sync-consent': { slot: null, localOnly: true, schemaVersion: 1, sensitive: false },
        'athos-reader-bookmarks-v1': { slot: null, localOnly: true, schemaVersion: 1, sensitive: false }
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
    let cloudOpQueue = Promise.resolve();
    let exclusiveCloudLock = 0;
    let syncOpSeq = 0;
    let consentRevision = 0;
    let lastConsentVal = null;
    let lastSyncCatsSig = null;

    if (typeof acc.registerWritePolicy === 'function') {
        acc.registerWritePolicy({
            registry: KEY_REGISTRY,
            onWrite: (baseKey, val) => {
                if (baseKey === KEYS.syncConsent) {
                    const str = String(val ?? '');
                    if (str !== lastConsentVal) {
                        lastConsentVal = str;
                        consentRevision++;
                    }
                } else if (baseKey === KEYS.prefs && val && typeof val === 'object') {
                    const sig = JSON.stringify(val.syncCategories || {});
                    if (sig !== lastSyncCatsSig) {
                        lastSyncCatsSig = sig;
                        consentRevision++;
                    }
                }
            }
        });
    }

    function enqueueCloudOp(taskFn) {
        const run = cloudOpQueue.then(() => taskFn(), () => taskFn());
        cloudOpQueue = run.catch(() => {});
        return run;
    }

    async function runExclusiveCloudOp(fn) {
        syncOpSeq++;
        acc.cancelPendingSync();
        return enqueueCloudOp(async () => {
            exclusiveCloudLock++;
            try {
                return await fn();
            } finally {
                exclusiveCloudLock = Math.max(0, exclusiveCloudLock - 1);
            }
        });
    }

    function clearScoped(uid) {
        if (uid) hydratedSessions.delete(uid);
        else hydratedSessions.clear();
    }

    function readScopedJSON(key, fallback) {
        const v = acc.readKey(key, fallback);
        return v === null || v === undefined ? fallback : v;
    }

    function emitSyncStatus(text, code) {
        syncStatusText = text;
        syncStateCode = code || syncStateCode;
        window.dispatchEvent(new CustomEvent('athos:sync-status', { detail: { text: syncStatusText, state: syncStateCode } }));
    }

    const DEFAULT_SHORTCUTS = ['imerologio/index.html', 'akolouthies/index.html', 'mones/index.html', 'anagnostirio/index.html'];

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
            shortcuts: [...DEFAULT_SHORTCUTS],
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
        const validIds = new Set(DEFAULT_HOME_ORDER);
        const cleanOrder = Array.isArray(saved.homeOrder)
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
            shortcuts: Array.isArray(saved.shortcuts) && saved.shortcuts.length ? saved.shortcuts.slice(0, 5) : [...DEFAULT_SHORTCUTS],
            filters: { ...def.filters, ...(saved.filters || {}) },
            layers: { ...def.layers, ...(saved.layers || {}) },
            calendarLayers: saved.calendarLayers && typeof saved.calendarLayers === 'object' && !Array.isArray(saved.calendarLayers) ? saved.calendarLayers : undefined,
            homeOrder: cleanOrder.length ? Array.from(new Set(cleanOrder)) : [...DEFAULT_HOME_ORDER],
            syncCategories: { ...def.syncCategories, ...(saved.syncCategories || {}) }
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
        const def = getDefaultPrefs();
        const src = next && typeof next === 'object' ? next : {};
        const clean = {
            ...def,
            ...src,
            calendar: ['old', 'new', 'both'].includes(src.calendar) ? src.calendar : def.calendar,
            fontScale: ['normal', 'large', 'xlarge'].includes(src.fontScale) ? src.fontScale : def.fontScale,
            theme: ['byzantine-dark', 'parchment-light', 'high-contrast'].includes(src.theme) ? src.theme : def.theme,
            language: src.language === 'en' ? 'en' : 'el',
            timezone: src.timezone === 'local' ? 'local' : 'Europe/Athens',
            shortcuts: Array.isArray(src.shortcuts) && src.shortcuts.length ? src.shortcuts.slice(0, 5) : [...DEFAULT_SHORTCUTS],
            layers: { ...def.layers, ...(src.layers || {}) },
            filters: { ...def.filters, ...(src.filters || {}) },
            syncCategories: { ...def.syncCategories, ...(src.syncCategories || {}) }
        };
        const res = acc.writeKey(KEYS.prefs, clean, shouldDirty === false ? undefined : 'preferences');
        if (!res || !res.ok) {
            return { ok: false, error: res?.error || 'Αποτυχία αποθήκευσης προτιμήσεων.' };
        }
        if (['old', 'new', 'both'].includes(clean.calendar)) {
            acc.writeKey(KEYS.prefCalendar, clean.calendar);
        }
        applyGlobalPrefs(clean);
        return { ...res, prefs: clean };
    }

    function sanitizeLocality(loc) {
        if (!loc || typeof loc !== 'object') return null;
        const lat = Number(loc.lat);
        const lon = Number(loc.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
        return {
            id: String(loc.id || 'city').slice(0, 48),
            name: String(loc.name || '').slice(0, 60),
            region: String(loc.region || '').slice(0, 60),
            country: String(loc.country || '').slice(0, 60),
            lat,
            lon,
            tz: String(loc.tz || 'Europe/Athens').slice(0, 48),
            source: String(loc.source || 'preset').slice(0, 24)
        };
    }

    function readProfile() {
        const def = { firstName: '', locality: null, interests: [], confirmedFeast: null };
        const saved = readScopedJSON(KEYS.profile, null);
        if (!saved || typeof saved !== 'object') return def;
        return {
            firstName: typeof saved.firstName === 'string' ? saved.firstName.trim().slice(0, 32) : '',
            locality: sanitizeLocality(saved.locality),
            interests: Array.isArray(saved.interests) ? saved.interests.filter((x) => typeof x === 'string').slice(0, 12) : [],
            confirmedFeast: saved.confirmedFeast && saved.confirmedFeast.title ? saved.confirmedFeast : null
        };
    }

    function saveProfile(next, shouldDirty, opts) {
        if (!opts?.internalRestore && acc.requireAuth && !acc.requireAuth('save-profile')) {
            return { ok: false, error: 'login-required', profile: readProfile() };
        }
        const clean = {
            firstName: typeof next?.firstName === 'string' ? next.firstName.trim().slice(0, 32) : '',
            locality: sanitizeLocality(next?.locality),
            interests: Array.isArray(next?.interests) ? next.interests.filter((x) => typeof x === 'string').slice(0, 12) : [],
            confirmedFeast: next?.confirmedFeast && next.confirmedFeast.title ? next.confirmedFeast : null
        };
        const prefs = readPrefs();
        const optInProfile = shouldDirty !== false && prefs.syncCategories?.profile === true;
        const res = acc.writeKey(KEYS.profile, clean, optInProfile ? 'preferences' : undefined);
        if (!res || !res.ok) {
            return { ok: false, error: res?.error || 'Αποτυχία αποθήκευσης προφίλ.', profile: readProfile() };
        }
        window.dispatchEvent(new CustomEvent('athos:profile-updated', { detail: clean }));
        return { ...res, profile: clean };
    }

    function readRevs() {
        const d = readScopedJSON(KEYS.revs, {});
        return d && typeof d === 'object' ? d : {};
    }

    function saveRevs(next) {
        acc.writeKey(KEYS.revs, next);
    }

    function readSyncedIds() {
        const d = readScopedJSON(KEYS.syncedIds, {});
        return d && typeof d === 'object' && !Array.isArray(d) ? d : {};
    }

    function saveSyncedIds(next) {
        acc.writeKey(KEYS.syncedIds, next && typeof next === 'object' ? next : {});
    }

    function stripUndefinedDeep(val) {
        if (val === undefined) return null;
        if (val === null || typeof val !== 'object') return val;
        if (Array.isArray(val)) return val.filter((v) => v !== undefined).map(stripUndefinedDeep);
        if (Object.getPrototypeOf(val) !== Object.prototype) return val;
        const out = {};
        Object.keys(val).forEach((k) => {
            const v = val[k];
            if (v !== undefined) out[k] = stripUndefinedDeep(v);
        });
        return out;
    }

    const bmSig = (it) => (it && it.id) ? `${it.id}|${it.civilDate || ''}|${it.calendar || ''}` : '';
    const feastLegacySig = (f) => (f && f.mmdd) ? `${f.mmdd}|${f.cal || ''}|${String(f.title || '').trim().toLowerCase().slice(0, 40)}` : '';
    const feastSig = (f) => {
        if (!f || typeof f !== 'object') return '';
        const cid = String(f.id || f.feastId || '').trim();
        if (cid) return `id:${cid.slice(0, 80)}`;
        return feastLegacySig(f);
    };
    const vocabSig = (v) => (v && typeof v === 'object') ? String(v.norm || v.lemma || v.word || '') : String(v || '');

    // Canonical cloud serializers — strictly strip private fields (`note`, `localNote`, etc.) regardless of loaded page modules (Section 10)
    function serializeBookmarkForCloud(x) {
        if (!x || typeof x !== 'object' || !x.id || !x.title) return null;
        return {
            id: String(x.id).slice(0, 80),
            type: String(x.type || 'Σημείωση').slice(0, 40),
            title: String(x.title).slice(0, 140),
            url: typeof x.url === 'string' ? x.url.slice(0, 260) : '',
            civilDate: typeof x.civilDate === 'string' ? x.civilDate.slice(0, 20) : '',
            calendar: typeof x.calendar === 'string' ? x.calendar.slice(0, 12) : '',
            source: typeof x.source === 'string' ? x.source.slice(0, 80) : ''
        };
    }

    function sanitizeTripHistoryItem(h) {
        if (!h || typeof h !== 'object') return null;
        return stripUndefinedDeep({
            id: typeof h.id === 'string' ? h.id.slice(0, 64) : undefined,
            arrival: typeof h.arrival === 'string' ? h.arrival.slice(0, 20) : '',
            departure: typeof h.departure === 'string' ? h.departure.slice(0, 20) : '',
            placeIds: Array.isArray(h.placeIds) ? h.placeIds.slice(0, 30) : (Array.isArray(h.monis) ? h.monis.slice(0, 30) : []),
            monis: Array.isArray(h.monis) ? h.monis.slice(0, 30) : (Array.isArray(h.placeIds) ? h.placeIds.slice(0, 30) : []),
            placeNames: h.placeNames && typeof h.placeNames === 'object' && !Array.isArray(h.placeNames) ? h.placeNames : {},
            completedAt: typeof h.completedAt === 'string' ? h.completedAt.slice(0, 40) : undefined
        });
    }

    function sanitizeReadingPaths(rawPaths) {
        if (!rawPaths || typeof rawPaths !== 'object' || Array.isArray(rawPaths)) return {};
        const out = {};
        Object.keys(rawPaths).slice(0, 20).forEach((pid) => {
            const val = rawPaths[pid];
            const k = String(pid).slice(0, 60);
            if (typeof val === 'string') {
                out[k] = val.slice(0, 40);
            } else if (typeof val === 'boolean') {
                out[k] = val;
            } else if (val && typeof val === 'object' && !Array.isArray(val)) {
                const copy = { ...val };
                delete copy.note;
                delete copy.notes;
                delete copy.localNote;
                delete copy.reflection;
                out[k] = copy;
            }
        });
        return out;
    }

    function sanitizeChurchItemForCloud(c) {
        if (typeof c === 'string') return c.slice(0, 80);
        if (!c || typeof c !== 'object') return null;
        return stripUndefinedDeep({
            id: typeof c.id === 'string' ? c.id.slice(0, 80) : undefined,
            name: typeof c.name === 'string' ? c.name.slice(0, 120) : undefined,
            title: typeof c.title === 'string' ? c.title.slice(0, 120) : undefined,
            locality: typeof c.locality === 'string' ? c.locality.slice(0, 80) : undefined,
            type: typeof c.type === 'string' ? c.type.slice(0, 40) : undefined,
            addedAt: typeof c.addedAt === 'string' ? c.addedAt.slice(0, 40) : undefined
        });
    }

    function sanitizeFeastItemForCloud(f) {
        if (!f || typeof f !== 'object' || !f.mmdd) return null;
        return stripUndefinedDeep({
            id: typeof f.id === 'string' ? f.id.slice(0, 80) : (typeof f.feastId === 'string' ? f.feastId.slice(0, 80) : undefined),
            feastId: typeof f.feastId === 'string' ? f.feastId.slice(0, 80) : undefined,
            title: String(f.title || '').slice(0, 100),
            mmdd: String(f.mmdd).slice(0, 10),
            cal: f.cal === 'old' ? 'old' : 'new'
        });
    }

    function sanitizeMealPlanForCloud(mp) {
        if (!mp || typeof mp !== 'object' || Array.isArray(mp)) return null;
        const clean = {
            servings: Math.max(1, Math.min(10, Number(mp.servings) || 4)),
            planStartDate: typeof mp.planStartDate === 'string' ? mp.planStartDate.slice(0, 10) : '',
            days: (Array.isArray(mp.days) ? mp.days : [])
                .filter((d) => d && typeof d === 'object' && d.date && d.recipeId)
                .map((d) => ({
                    date: String(d.date).slice(0, 10),
                    recipeId: String(d.recipeId).slice(0, 60),
                    title: String(d.title || '').slice(0, 120)
                }))
                .slice(0, 7),
            checkedItems: Array.from(new Set(
                (Array.isArray(mp.checkedItems) ? mp.checkedItems : []).map((s) => String(s).slice(0, 80))
            )).slice(0, 80),
            deletedDates: Array.from(new Set(
                (Array.isArray(mp.deletedDates) ? mp.deletedDates : []).map((s) => String(s).slice(0, 10)).filter(Boolean)
            )).slice(0, 20),
            uncheckedItems: Array.from(new Set(
                (Array.isArray(mp.uncheckedItems) ? mp.uncheckedItems : []).map((s) => String(s).slice(0, 80)).filter(Boolean)
            )).slice(0, 80)
        };
        if (mp.meals && typeof mp.meals === 'object' && !Array.isArray(mp.meals)) {
            const safeMeals = {};
            Object.keys(mp.meals).slice(0, 14).forEach((dk) => {
                const mv = mp.meals[dk];
                if (typeof mv === 'string') safeMeals[dk] = mv.slice(0, 80);
                else if (mv && typeof mv === 'object' && !Array.isArray(mv)) {
                    const copy = { ...mv };
                    delete copy.note;
                    delete copy.localNote;
                    safeMeals[dk] = copy;
                }
            });
            clean.meals = safeMeals;
        }
        return stripUndefinedDeep(clean);
    }

    function sanitizeCalendarEventForCloud(ev) {
        if (!ev || typeof ev !== 'object' || !ev.id) return null;
        const cleanOverrides = {};
        if (ev.overrides && typeof ev.overrides === 'object' && !Array.isArray(ev.overrides)) {
            Object.keys(ev.overrides).slice(0, 20).forEach((dk) => {
                const ov = ev.overrides[dk];
                if (!ov || typeof ov !== 'object' || Array.isArray(ov)) return;
                const safeOv = { ...ov };
                delete safeOv.note;
                delete safeOv.localNote;
                cleanOverrides[String(dk).slice(0, 16)] = safeOv;
            });
        }
        return stripUndefinedDeep({
            id: String(ev.id).slice(0, 80),
            title: String(ev.title || '').slice(0, 140),
            date: String(ev.date || '').slice(0, 16),
            endDate: String(ev.endDate || '').slice(0, 16),
            allDay: Boolean(ev.allDay),
            startTime: String(ev.startTime || '').slice(0, 10),
            endTime: String(ev.endTime || '').slice(0, 10),
            tz: String(ev.tz || 'Europe/Athens').slice(0, 48),
            category: String(ev.category || 'custom').slice(0, 32),
            color: String(ev.color || '#b99a58').slice(0, 24),
            recurrence: String(ev.recurrence || 'none').slice(0, 24),
            exceptions: Array.isArray(ev.exceptions) ? ev.exceptions.slice(0, 40).map((x) => String(x).slice(0, 20)) : [],
            overrides: cleanOverrides,
            updatedRev: Number(ev.updatedRev) || 1,
            ...(ev.fieldRevs && typeof ev.fieldRevs === 'object' ? { fieldRevs: ev.fieldRevs } : {})
        });
    }

    function sanitizeSlotPayloadForCloud(slot, rawPayload, prefsArg) {
        const p = prefsArg || readPrefs();
        const src = rawPayload && typeof rawPayload === 'object' ? rawPayload : {};
        if (slot === 'preferences') {
            const out = {
                calendar: ['old', 'new', 'both'].includes(src.calendar) ? src.calendar : 'old',
                fontScale: ['normal', 'large', 'xlarge'].includes(src.fontScale) ? src.fontScale : 'normal',
                theme: ['byzantine-dark', 'parchment-light', 'high-contrast'].includes(src.theme) ? src.theme : 'byzantine-dark',
                language: src.language === 'en' ? 'en' : 'el',
                timezone: src.timezone === 'local' ? 'local' : 'Europe/Athens',
                layers: src.layers && typeof src.layers === 'object' && !Array.isArray(src.layers) ? src.layers : { feasts: true, fasting: true, personalCal: true },
                trackCheckpoints: Boolean(src.trackCheckpoints),
                simpleMode: Boolean(src.simpleMode),
                filters: src.filters && typeof src.filters === 'object' && !Array.isArray(src.filters) ? src.filters : {},
                homeOrder: Array.isArray(src.homeOrder) && src.homeOrder.length ? src.homeOrder.slice(0, 12) : [...DEFAULT_HOME_ORDER],
                syncCategories: src.syncCategories && typeof src.syncCategories === 'object' && !Array.isArray(src.syncCategories) ? src.syncCategories : getDefaultPrefs().syncCategories,
                shortcuts: Array.isArray(src.shortcuts) ? src.shortcuts.slice(0, 5) : [],
                calendarLayers: src.calendarLayers && typeof src.calendarLayers === 'object' && !Array.isArray(src.calendarLayers) ? src.calendarLayers : {}
            };
            if (p.syncCategories?.profile === true && src.profile && typeof src.profile === 'object') {
                out.profile = {
                    firstName: sanitizeText(src.profile.firstName || '', 40),
                    locality: sanitizeLocality(src.profile.locality),
                    interests: sanitizeInterests(src.profile.interests),
                    confirmedFeast: sanitizeFeast(src.profile.confirmedFeast)
                };
            }
            return stripUndefinedDeep(out);
        }
        if (slot === 'bookmarks') {
            return stripUndefinedDeep({
                items: (Array.isArray(src.items) ? src.items : []).map(serializeBookmarkForCloud).filter(Boolean).slice(0, 100)
            });
        }
        if (slot === 'follows') {
            const safeMeal = sanitizeMealPlanForCloud(src.mealPlan);
            return stripUndefinedDeep({
                monasteries: Array.isArray(src.monasteries) ? src.monasteries.filter((x) => typeof x === 'string' && x).slice(0, 26) : [],
                feasts: (Array.isArray(src.feasts) ? src.feasts : []).map(sanitizeFeastItemForCloud).filter(Boolean).slice(0, 40),
                mapMarks: {
                    visited: Array.isArray(src.mapMarks?.visited) ? src.mapMarks.visited.filter((x) => typeof x === 'string' && x).slice(0, 35) : [],
                    want: Array.isArray(src.mapMarks?.want) ? src.mapMarks.want.filter((x) => typeof x === 'string' && x).slice(0, 35) : []
                },
                churches: (Array.isArray(src.churches) ? src.churches : []).map(sanitizeChurchItemForCloud).filter(Boolean).slice(0, 20),
                recipes: Array.isArray(src.recipes) ? src.recipes.filter((x) => typeof x === 'string' && x).slice(0, 30) : [],
                ...(safeMeal ? { mealPlan: safeMeal } : {}),
                newsRead: Array.isArray(src.newsRead) ? src.newsRead.filter((x) => typeof x === 'string' && x).slice(-120) : []
            });
        }
        if (slot === 'collections') {
            return stripUndefinedDeep({
                folders: (Array.isArray(src.folders) ? src.folders : [])
                    .filter((c) => c && typeof c === 'object' && c.id)
                    .map((c) => ({
                        id: String(c.id).slice(0, 80),
                        name: String(c.name || 'Συλλογή').slice(0, 80),
                        itemIds: Array.isArray(c.itemIds) ? c.itemIds.map((x) => String(x).slice(0, 120)).slice(0, 100) : []
                    }))
                    .slice(0, 12)
            });
        }
        if (slot === 'reading') {
            const cleanVocab = (Array.isArray(src.vocab) ? src.vocab : []).slice(0, 120).map((v) => {
                if (typeof v === 'string') return v.slice(0, 120);
                if (!v || typeof v !== 'object') return null;
                const copy = { ...v };
                delete copy.note;
                delete copy.localNote;
                return copy;
            }).filter(Boolean);
            return stripUndefinedDeep({
                lastReading: src.lastReading && typeof src.lastReading === 'object' ? { ...src.lastReading, note: undefined } : (src.lastReading || null),
                lastAudio: src.lastAudio && typeof src.lastAudio === 'object' ? { ...src.lastAudio, note: undefined } : (src.lastAudio || null),
                paths: sanitizeReadingPaths(src.paths),
                vocab: cleanVocab
            });
        }
        if (slot === 'trips') {
            return stripUndefinedDeep({
                currentTrip: src.currentTrip ? sanitizeTripForCloud(src.currentTrip) : null,
                history: (Array.isArray(src.history) ? src.history : []).map(sanitizeTripHistoryItem).filter(Boolean).slice(0, 10)
            });
        }
        if (slot === 'calendar') {
            return stripUndefinedDeep({
                events: (Array.isArray(src.events) ? src.events : []).map(sanitizeCalendarEventForCloud).filter(Boolean).slice(0, 150)
            });
        }
        return stripUndefinedDeep(src);
    }

    function readDataGen() {
        return Number(acc.readKey(KEYS.dataGen, 0)) || 0;
    }

    function writeDataGen(n) {
        acc.writeKey(KEYS.dataGen, Math.max(0, Number(n) || 0));
    }

    function serializeKeyForCloud(baseKey, rawVal, prefsArg) {
        const reg = KEY_REGISTRY[baseKey];
        if (!reg || reg.localOnly) return null;
        if (reg.optInSubKey) {
            const p = prefsArg || readPrefs();
            if (p.syncCategories?.[reg.optInSubKey] !== true) return null;
        }
        if (baseKey === 'athos-library-v2') {
            return (Array.isArray(rawVal) ? rawVal : []).map(serializeBookmarkForCloud).filter(Boolean).slice(0, 100);
        }
        if (baseKey === 'athos-trips-history-v1') {
            return (Array.isArray(rawVal) ? rawVal : []).map(sanitizeTripHistoryItem).filter(Boolean).slice(0, 10);
        }
        if (reg.stripField) {
            if (Array.isArray(rawVal)) {
                return rawVal.map((item) => {
                    if (!item || typeof item !== 'object') return item;
                    const copy = { ...item };
                    delete copy[reg.stripField];
                    return copy;
                });
            }
            if (rawVal && typeof rawVal === 'object') {
                const copy = { ...rawVal };
                delete copy[reg.stripField];
                return copy;
            }
        }
        return rawVal;
    }

    function itinKey(it) {
        if (!it || typeof it !== 'object') return '';
        if (typeof it.id === 'string' && it.id) return `id:${it.id}`;
        const pid = typeof it.placeId === 'string' ? it.placeId : '';
        const dt = typeof it.date === 'string' ? it.date : '';
        const dy = (it.day !== undefined && it.day !== null && it.day !== '') ? String(it.day) : '';
        return `${pid}|${dt}|${dy}`;
    }

    function mergeMealPlanDocs(remoteMp, localMp, localWins) {
        const r = remoteMp && typeof remoteMp === 'object' && !Array.isArray(remoteMp) ? remoteMp : null;
        const l = localMp && typeof localMp === 'object' && !Array.isArray(localMp) ? localMp : null;
        if (!r && !l) return null;
        const winner = localWins ? (l || r) : (r || l);
        const loser = localWins ? r : l;
        const merged = { ...(loser || {}), ...(winner || {}) };
        if (r?.meals && typeof r.meals === 'object' && l?.meals && typeof l.meals === 'object') {
            merged.meals = localWins ? { ...r.meals, ...l.meals } : { ...l.meals, ...r.meals };
        }
        if (!merged.planStartDate && r?.planStartDate) {
            merged.planStartDate = r.planStartDate;
        }
        const winnerDeleted = new Set(Array.isArray(winner?.deletedDates) ? winner.deletedDates.map((d) => String(d).slice(0, 10)) : []);
        const loserDeleted = new Set(Array.isArray(loser?.deletedDates) ? loser.deletedDates.map((d) => String(d).slice(0, 10)) : []);
        const winnerActiveDates = new Set((Array.isArray(winner?.days) ? winner.days : []).map((d) => String(d?.date || '').slice(0, 10)).filter(Boolean));
        const loserActiveDates = new Set((Array.isArray(loser?.days) ? loser.days : []).map((d) => String(d?.date || '').slice(0, 10)).filter(Boolean));
        const effectiveDeletedDates = new Set();
        winnerDeleted.forEach((dk) => { if (dk && !winnerActiveDates.has(dk)) effectiveDeletedDates.add(dk); });
        loserDeleted.forEach((dk) => { if (dk && !winnerActiveDates.has(dk) && !loserActiveDates.has(dk)) effectiveDeletedDates.add(dk); });

        const byDate = new Map();
        const addDays = (arr) => {
            if (!Array.isArray(arr)) return;
            arr.forEach((d) => {
                if (!d || typeof d !== 'object' || !d.recipeId || !d.date) return;
                const dk = String(d.date).slice(0, 10);
                if (effectiveDeletedDates.has(dk)) return;
                byDate.set(dk, {
                    date: dk,
                    recipeId: String(d.recipeId).slice(0, 60),
                    title: String(d.title || '').slice(0, 120)
                });
            });
        };
        addDays(loser?.days);
        addDays(winner?.days);
        if (byDate.size || Array.isArray(winner?.days) || Array.isArray(loser?.days)) {
            let sorted = Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
            const anchorStart = merged.planStartDate || '';
            if (sorted.length > 7 && anchorStart) {
                const futureOrActive = sorted.filter((d) => d.date >= anchorStart);
                if (futureOrActive.length) sorted = futureOrActive;
            }
            merged.days = sorted.slice(0, 7);
        }
        merged.deletedDates = Array.from(effectiveDeletedDates).slice(-20);

        const wChecked = new Set(Array.isArray(winner?.checkedItems) ? winner.checkedItems.map((s) => String(s).slice(0, 80)) : []);
        const lChecked = new Set(Array.isArray(loser?.checkedItems) ? loser.checkedItems.map((s) => String(s).slice(0, 80)) : []);
        const wUnchecked = new Set(Array.isArray(winner?.uncheckedItems) ? winner.uncheckedItems.map((s) => String(s).slice(0, 80)) : []);
        const lUnchecked = new Set(Array.isArray(loser?.uncheckedItems) ? loser.uncheckedItems.map((s) => String(s).slice(0, 80)) : []);
        const finalChecked = [];
        wChecked.forEach((item) => { if (!finalChecked.includes(item)) finalChecked.push(item); });
        lChecked.forEach((item) => { if (!wUnchecked.has(item) && !finalChecked.includes(item)) finalChecked.push(item); });
        merged.checkedItems = finalChecked.slice(0, 80);
        merged.uncheckedItems = Array.from(new Set([
            ...Array.from(wUnchecked),
            ...Array.from(lUnchecked).filter((item) => !wChecked.has(item))
        ])).slice(0, 80);
        return merged;
    }

    function mergeCalendarEventsPair(first, second) {
        const wRev = Number(first?.updatedRev) || 1;
        const sRev = Number(second?.updatedRev) || 1;
        const winner = sRev >= wRev ? second : first;
        const loser = winner === second ? first : second;
        const pickGroup = (groupKey) => {
            const wf = Number(winner?.fieldRevs?.[groupKey]) || 0;
            const lf = Number(loser?.fieldRevs?.[groupKey]) || 0;
            if (wf === 0 && lf === 0) return winner;
            return lf > wf ? loser : winner;
        };
        const titleSrc = pickGroup('title');
        const dateSrc = pickGroup('date');
        const timeSrc = pickGroup('time');
        const metaSrc = pickGroup('meta');
        const mergedFieldRevs = {
            title: Math.max(Number(winner?.fieldRevs?.title) || 0, Number(loser?.fieldRevs?.title) || 0) || Math.max(wRev, sRev),
            date: Math.max(Number(winner?.fieldRevs?.date) || 0, Number(loser?.fieldRevs?.date) || 0) || Math.max(wRev, sRev),
            time: Math.max(Number(winner?.fieldRevs?.time) || 0, Number(loser?.fieldRevs?.time) || 0) || Math.max(wRev, sRev),
            meta: Math.max(Number(winner?.fieldRevs?.meta) || 0, Number(loser?.fieldRevs?.meta) || 0) || Math.max(wRev, sRev)
        };
        const mergedExceptions = Array.from(new Set([
            ...(Array.isArray(winner?.exceptions) ? winner.exceptions : []),
            ...(Array.isArray(loser?.exceptions) ? loser.exceptions : [])
        ])).slice(0, 40);
        const wOv = winner?.overrides && typeof winner.overrides === 'object' && !Array.isArray(winner.overrides) ? winner.overrides : {};
        const lOv = loser?.overrides && typeof loser.overrides === 'object' && !Array.isArray(loser.overrides) ? loser.overrides : {};
        const mergedOverrides = {};
        Object.keys({ ...lOv, ...wOv }).slice(0, 20).forEach((dk) => {
            mergedOverrides[dk] = Object.prototype.hasOwnProperty.call(wOv, dk) ? wOv[dk] : lOv[dk];
        });
        return {
            ...winner,
            title: titleSrc.title,
            date: dateSrc.date,
            endDate: dateSrc.endDate || '',
            allDay: timeSrc.allDay,
            startTime: timeSrc.startTime || '',
            endTime: timeSrc.endTime || '',
            tz: timeSrc.tz || winner.tz || 'Europe/Athens',
            category: metaSrc.category,
            color: metaSrc.color,
            recurrence: metaSrc.recurrence,
            updatedRev: Math.max(wRev, sRev),
            fieldRevs: mergedFieldRevs,
            exceptions: mergedExceptions,
            overrides: mergedOverrides
        };
    }

    function sanitizeItineraryItem(it) {
        if (!it || typeof it !== 'object') return null;
        const item = {};
        if (typeof it.id === 'string' && it.id) item.id = it.id.slice(0, 64);
        if (typeof it.placeId === 'string' && it.placeId) item.placeId = it.placeId.slice(0, 80);
        if (typeof it.date === 'string' && it.date) item.date = it.date.slice(0, 20);
        if (it.day !== undefined && it.day !== null && it.day !== '') item.day = Number(it.day) || String(it.day).slice(0, 24);
        if (typeof it.label === 'string' && it.label) item.label = it.label.slice(0, 120);
        else if (typeof it.name === 'string' && it.name) item.label = it.name.slice(0, 120);
        // Strip private `note` and return null if item lacks both placeId and date
        return (item.placeId || item.date) ? item : null;
    }

    function sanitizeTripItinerary(list) {
        if (!Array.isArray(list)) return [];
        const out = [];
        for (const it of list) {
            const clean = sanitizeItineraryItem(it);
            if (clean) {
                out.push(clean);
                if (out.length >= 30) break;
            }
        }
        return out;
    }

    function hasTripContent(trip) {
        return Boolean(trip && (
            trip.arrival
            || trip.departure
            || (Array.isArray(trip.placeIds) && trip.placeIds.length)
            || (Array.isArray(trip.monis) && trip.monis.length)
            || (Array.isArray(trip.checks) && trip.checks.length)
            || (Array.isArray(trip.itinerary) && trip.itinerary.length)
        ));
    }

    function sanitizeTripForCloud(trip) {
        if (!hasTripContent(trip)) return null;
        return {
            arrival: trip.arrival || '',
            departure: trip.departure || '',
            checks: Array.isArray(trip.checks) ? trip.checks.slice(0, 20) : [],
            monis: Array.isArray(trip.monis) ? trip.monis.slice(0, 30) : [],
            placeIds: Array.isArray(trip.placeIds) ? trip.placeIds.slice(0, 30) : [],
            itinerary: sanitizeTripItinerary(trip.itinerary),
            placeNames: trip.placeNames && typeof trip.placeNames === 'object' && !Array.isArray(trip.placeNames) ? trip.placeNames : {}
        };
    }

    function mergeListThreeWay(remoteArr, localArr, getSig, tombSet, prevSyncedSet, maxLen, opts) {
        const isDeleted = opts?.isDeleted || ((item, sig) => tombSet.has(sig));
        const localWinsOnTie = Boolean(opts?.localWinsOnTie);
        const rList = Array.isArray(remoteArr) ? remoteArr : [];
        const lList = Array.isArray(localArr) ? localArr : [];

        const keptRemote = [];
        const remoteSigs = new Set();
        rList.forEach((item) => {
            const sig = getSig(item);
            if (!sig || isDeleted(item, sig)) return;
            if (!remoteSigs.has(sig)) {
                remoteSigs.add(sig);
                keptRemote.push(item);
            }
        });

        const keptLocal = [];
        lList.forEach((item) => {
            const sig = getSig(item);
            if (!sig || isDeleted(item, sig)) return;
            // Drop local item if it was previously synced and is now absent from remote (deleted on another device)
            if (prevSyncedSet.has(sig) && !remoteSigs.has(sig)) return;
            keptLocal.push(item);
        });

        const bySig = new Map();
        const orderedFirst = localWinsOnTie ? keptRemote : keptLocal;
        const orderedSecond = localWinsOnTie ? keptLocal : keptRemote;
        orderedFirst.forEach((item) => {
            const sig = getSig(item);
            if (sig) bySig.set(sig, item);
        });
        orderedSecond.forEach((item) => {
            const sig = getSig(item);
            if (!sig) return;
            if (opts?.mergePair && bySig.has(sig)) {
                bySig.set(sig, opts.mergePair(bySig.get(sig), item));
            } else {
                bySig.set(sig, item);
            }
        });
        const merged = Array.from(bySig.values());
        return typeof maxLen === 'number' ? merged.slice(0, maxLen) : merged;
    }

    function extractSyncedIdsFromSlots(slotDataMap, prevSyncedIds) {
        const next = prevSyncedIds && typeof prevSyncedIds === 'object' && !Array.isArray(prevSyncedIds)
            ? { ...prevSyncedIds }
            : {};
        if (!slotDataMap || typeof slotDataMap !== 'object') return next;
        if (slotDataMap.bookmarks && Array.isArray(slotDataMap.bookmarks.items)) {
            next.bookmarks = Array.from(new Set(slotDataMap.bookmarks.items.map(bmSig).filter(Boolean)));
        }
        if (slotDataMap.follows && typeof slotDataMap.follows === 'object') {
            const fl = slotDataMap.follows;
            if (Array.isArray(fl.monasteries)) next.monasteries = Array.from(new Set(fl.monasteries.filter(Boolean)));
            if (Array.isArray(fl.feasts)) next.feasts = Array.from(new Set(fl.feasts.map(feastSig).filter(Boolean)));
            if (fl.mapMarks && typeof fl.mapMarks === 'object') {
                if (Array.isArray(fl.mapMarks.visited)) next.mapMarksVisited = Array.from(new Set(fl.mapMarks.visited.filter(Boolean)));
                if (Array.isArray(fl.mapMarks.want)) next.mapMarksWant = Array.from(new Set(fl.mapMarks.want.filter(Boolean)));
            }
            if (Array.isArray(fl.churches)) next.churches = Array.from(new Set(fl.churches.map((c) => c?.id).filter(Boolean)));
            if (Array.isArray(fl.recipes)) next.recipes = Array.from(new Set(fl.recipes.filter(Boolean)));
        }
        if (slotDataMap.collections && Array.isArray(slotDataMap.collections.folders)) {
            next.collections = Array.from(new Set(slotDataMap.collections.folders.map((c) => c?.id).filter(Boolean)));
        }
        if (slotDataMap.reading && typeof slotDataMap.reading === 'object') {
            if (Array.isArray(slotDataMap.reading.vocab)) {
                next.vocab = Array.from(new Set(slotDataMap.reading.vocab.map(vocabSig).filter(Boolean)));
            }
        }
        if (slotDataMap.trips && slotDataMap.trips.currentTrip) {
            const ct = slotDataMap.trips.currentTrip;
            const tpIds = Array.isArray(ct.placeIds) && ct.placeIds.length ? ct.placeIds : (Array.isArray(ct.monis) ? ct.monis : []);
            next.tripPlaces = Array.from(new Set(tpIds.map((x) => String(x || '')).filter(Boolean)));
        }
        if (slotDataMap.calendar && Array.isArray(slotDataMap.calendar.events)) {
            next.events = Array.from(new Set(slotDataMap.calendar.events.map((e) => e?.id).filter(Boolean)));
        }
        return next;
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
        const rawBookmarks = lib ? lib.read() : readScopedJSON('athos-library-v2', []);
        const bm = serializeKeyForCloud('athos-library-v2', rawBookmarks, prefs) || [];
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
        const tripHistRaw = readScopedJSON(KEYS.tripsHistory, []);
        const tripHist = serializeKeyForCloud(KEYS.tripsHistory, tripHistRaw, prefs) || [];
        const rawEvents = window.AthosPersonalCalendar ? window.AthosPersonalCalendar.readRawEvents() : readScopedJSON(KEYS.events, []);
        const eventsClean = serializeKeyForCloud(KEYS.events, rawEvents, prefs) || [];
        const safeEvents = (Array.isArray(eventsClean) ? eventsClean : []).slice(0, 150).map((ev) => ({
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
            updatedRev: Number(ev.updatedRev) || 1,
            ...(ev.fieldRevs && typeof ev.fieldRevs === 'object' ? { fieldRevs: ev.fieldRevs } : {})
        }));

        const prefPayload = {
            calendar: ['old', 'new', 'both'].includes(prefs.calendar) ? prefs.calendar : 'old',
            fontScale: ['normal', 'large', 'xlarge'].includes(prefs.fontScale) ? prefs.fontScale : 'normal',
            theme: ['byzantine-dark', 'parchment-light', 'high-contrast'].includes(prefs.theme) ? prefs.theme : 'byzantine-dark',
            language: prefs.language === 'en' ? 'en' : 'el',
            timezone: prefs.timezone === 'local' ? 'local' : 'Europe/Athens',
            layers: prefs.layers && typeof prefs.layers === 'object' && !Array.isArray(prefs.layers) ? prefs.layers : { feasts: true, fasting: true, personalCal: true },
            trackCheckpoints: Boolean(prefs.trackCheckpoints),
            simpleMode: Boolean(prefs.simpleMode),
            filters: prefs.filters && typeof prefs.filters === 'object' && !Array.isArray(prefs.filters) ? prefs.filters : {},
            homeOrder: Array.isArray(prefs.homeOrder) && prefs.homeOrder.length ? prefs.homeOrder.slice(0, 12) : [...DEFAULT_HOME_ORDER],
            syncCategories: prefs.syncCategories && typeof prefs.syncCategories === 'object' ? prefs.syncCategories : getDefaultPrefs().syncCategories,
            shortcuts: Array.isArray(prefs.shortcuts) ? prefs.shortcuts.slice(0, 5) : [],
            calendarLayers: prefs.calendarLayers && typeof prefs.calendarLayers === 'object' && !Array.isArray(prefs.calendarLayers) ? prefs.calendarLayers : {}
        };
        if (prefs.syncCategories?.profile === true) {
            prefPayload.profile = {
                firstName: prof.firstName || '',
                locality: prof.locality || null,
                interests: Array.isArray(prof.interests) ? prof.interests : [],
                confirmedFeast: prof.confirmedFeast || null
            };
        }

        const safeMealPlan = mealPlan && typeof mealPlan === 'object' && !Array.isArray(mealPlan) ? mealPlan : null;

        return {
            preferences: sanitizeSlotPayloadForCloud('preferences', prefPayload, prefs),
            bookmarks: sanitizeSlotPayloadForCloud('bookmarks', { items: bm }, prefs),
            follows: sanitizeSlotPayloadForCloud('follows', {
                monasteries: Array.isArray(monis) ? monis.slice(0, 26) : [],
                feasts,
                mapMarks: {
                    visited: Array.isArray(mapMarks?.visited) ? mapMarks.visited.slice(0, 35) : [],
                    want: Array.isArray(mapMarks?.want) ? mapMarks.want.slice(0, 35) : []
                },
                churches: Array.isArray(favChurches) ? favChurches.slice(0, 20) : [],
                recipes: Array.isArray(favRecipes) ? favRecipes.slice(0, 30) : [],
                ...(safeMealPlan ? { mealPlan: safeMealPlan } : {}),
                newsRead: Array.isArray(newsRead) ? newsRead.slice(-120) : []
            }, prefs),
            collections: sanitizeSlotPayloadForCloud('collections', { folders: cols }, prefs),
            reading: sanitizeSlotPayloadForCloud('reading', {
                lastReading: cp.lastReading || null,
                lastAudio: cp.lastAudio || null,
                paths: rPaths && typeof rPaths === 'object' ? rPaths : {},
                vocab: Array.isArray(vocab) ? vocab.slice(0, 120) : []
            }, prefs),
            trips: sanitizeSlotPayloadForCloud('trips', {
                currentTrip: sanitizeTripForCloud(trip),
                history: Array.isArray(tripHist) ? tripHist.slice(0, 10) : []
            }, prefs),
            calendar: sanitizeSlotPayloadForCloud('calendar', { events: safeEvents }, prefs)
        };
    }

    function applyCloudSnapshot(cloudData, enabledSlots) {
        const tombs = readScopedJSON(KEYS.tombstones, {});
        const prevSyncedIds = readSyncedIds();
        const dirtySlots = acc.readDirtySlots();
        const localRevs = readRevs();
        const lib = window.AthosLibrary;
        const prefsBefore = readPrefs();
        let applied = 0;

        if (enabledSlots.includes('preferences') && cloudData.preferences) {
            const cp = cloudData.preferences;
            const curP = readPrefs();
            const prefsDirty = dirtySlots.includes('preferences');
            // Security fix: NEVER allow remote cloud snapshot to silently flip local sensitive consent from false -> true!
            const safeSyncCats = { ...curP.syncCategories };
            if (!prefsDirty && cp.syncCategories && typeof cp.syncCategories === 'object') {
                Object.keys(safeSyncCats).forEach((k) => {
                    if (safeSyncCats[k] === true && cp.syncCategories[k] === false) {
                        safeSyncCats[k] = false;
                    }
                });
            }
            const mergedCalLayers = (curP.calendarLayers || (cp.calendarLayers && typeof cp.calendarLayers === 'object'))
                ? {
                    ...(cp.calendarLayers && typeof cp.calendarLayers === 'object' && !Array.isArray(cp.calendarLayers) ? cp.calendarLayers : {}),
                    ...(curP.calendarLayers && typeof curP.calendarLayers === 'object' && !Array.isArray(curP.calendarLayers) ? curP.calendarLayers : {})
                }
                : undefined;
            const merged = prefsDirty
                ? {
                    ...curP,
                    layers: cp.layers && typeof cp.layers === 'object' ? { ...cp.layers, ...(curP.layers || {}) } : curP.layers,
                    ...(mergedCalLayers ? { calendarLayers: mergedCalLayers } : {}),
                    filters: cp.filters && typeof cp.filters === 'object' ? { ...cp.filters, ...(curP.filters || {}) } : curP.filters,
                    syncCategories: safeSyncCats
                }
                : {
                    ...curP,
                    calendar: ['old', 'new', 'both'].includes(cp.calendar) ? cp.calendar : curP.calendar,
                    fontScale: ['normal', 'large', 'xlarge'].includes(cp.fontScale) ? cp.fontScale : curP.fontScale,
                    theme: ['byzantine-dark', 'parchment-light', 'high-contrast'].includes(cp.theme) ? cp.theme : curP.theme,
                    language: ['el', 'en'].includes(cp.language) ? cp.language : curP.language,
                    timezone: ['Europe/Athens', 'local'].includes(cp.timezone) ? cp.timezone : curP.timezone,
                    layers: cp.layers && typeof cp.layers === 'object' ? { ...curP.layers, ...cp.layers } : curP.layers,
                    ...(mergedCalLayers ? { calendarLayers: mergedCalLayers } : {}),
                    trackCheckpoints: typeof cp.trackCheckpoints === 'boolean' ? cp.trackCheckpoints : curP.trackCheckpoints,
                    simpleMode: typeof cp.simpleMode === 'boolean' ? cp.simpleMode : curP.simpleMode,
                    shortcuts: Array.isArray(cp.shortcuts) ? cp.shortcuts.slice(0, 5) : curP.shortcuts,
                    filters: cp.filters && typeof cp.filters === 'object' ? { ...(curP.filters || {}), ...cp.filters } : curP.filters,
                    homeOrder: Array.isArray(cp.homeOrder) && cp.homeOrder.length ? cp.homeOrder : curP.homeOrder,
                    syncCategories: safeSyncCats
                };
            savePrefs(merged, false);
            if (!prefsDirty && cp.profile && prefsBefore.syncCategories?.profile === true) {
                saveProfile(cp.profile, false, { internalRestore: true });
            }
            localRevs.preferences = Number(cp.revision) || 0;
            applied++;
        }

        if (enabledSlots.includes('bookmarks') && Array.isArray(cloudData.bookmarks?.items)) {
            const delBm = new Set(tombs.bookmarkIds || []);
            const prevBm = new Set(prevSyncedIds.bookmarks || []);
            const curBm = lib ? lib.read() : readScopedJSON('athos-library-v2', []);
            const mergedBm = mergeListThreeWay(
                cloudData.bookmarks.items,
                curBm,
                bmSig,
                delBm,
                prevBm,
                100,
                {
                    isDeleted: (it, sig) => !it?.id || delBm.has(sig) || delBm.has(it.id),
                    mergePair: (localIt, remoteIt) => ({ ...remoteIt, ...(localIt?.note ? { note: localIt.note } : {}) })
                }
            );
            acc.writeKey('athos-library-v2', mergedBm);
            localRevs.bookmarks = Math.max(localRevs.bookmarks || 0, Number(cloudData.bookmarks.revision) || 0);
            applied++;
        }

        if (enabledSlots.includes('follows') && cloudData.follows) {
            const fl = cloudData.follows;
            const followsDirty = dirtySlots.includes('follows');
            if (Array.isArray(fl.monasteries)) {
                const curM = readScopedJSON('athos-followed-monasteries-v1', []);
                const delM = new Set(tombs.monasteryIds || []);
                const prevM = new Set(prevSyncedIds.monasteries || []);
                const mergedM = mergeListThreeWay(fl.monasteries, curM, (x) => String(x || ''), delM, prevM, 26);
                acc.writeKey('athos-followed-monasteries-v1', mergedM);
                window.dispatchEvent(new CustomEvent('athos:follows-updated'));
            }
            if (Array.isArray(fl.feasts)) {
                const delF = new Set(tombs.feastKeys || []);
                const prevF = new Set(prevSyncedIds.feasts || []);
                const curF = readPersonalFeasts();
                const mergedF = mergeListThreeWay(fl.feasts, curF, feastSig, delF, prevF, 40, {
                    isDeleted: (item, sig) => !item || delF.has(sig) || (item.id && delF.has(`id:${item.id}`)) || (item.feastId && delF.has(`id:${item.feastId}`)) || delF.has(feastLegacySig(item)) || delF.has(`${item.mmdd || ''}|${item.cal || ''}`)
                });
                acc.writeKey(KEYS.feasts, mergedF);
            }
            if (fl.mapMarks && typeof fl.mapMarks === 'object') {
                const curMM = readScopedJSON(KEYS.myMap, { visited: [], want: [] });
                const delMap = new Set(tombs.mapMarkIds || []);
                const prevV = new Set(prevSyncedIds.mapMarksVisited || []);
                const prevW = new Set(prevSyncedIds.mapMarksWant || []);
                acc.writeKey(KEYS.myMap, {
                    visited: mergeListThreeWay(fl.mapMarks.visited, curMM.visited, (x) => String(x || ''), delMap, prevV, 35),
                    want: mergeListThreeWay(fl.mapMarks.want, curMM.want, (x) => String(x || ''), delMap, prevW, 35)
                });
            }
            if (Array.isArray(fl.churches)) {
                const curCh = readScopedJSON(KEYS.favChurches, []);
                const delCh = new Set(tombs.churchIds || []);
                const prevCh = new Set(prevSyncedIds.churches || []);
                const mergedCh = mergeListThreeWay(fl.churches, curCh, (c) => c?.id || '', delCh, prevCh, 20);
                acc.writeKey(KEYS.favChurches, mergedCh);
            }
            if (Array.isArray(fl.recipes)) {
                const curRc = readScopedJSON(KEYS.favRecipes, []);
                const delRc = new Set(tombs.recipeIds || []);
                const prevRc = new Set(prevSyncedIds.recipes || []);
                const mergedRc = mergeListThreeWay(fl.recipes, curRc, (x) => String(x || ''), delRc, prevRc, 30);
                acc.writeKey(KEYS.favRecipes, mergedRc);
            }
            if (fl.mealPlan && typeof fl.mealPlan === 'object' && !Array.isArray(fl.mealPlan)) {
                const curMp = readScopedJSON(KEYS.mealPlan, {});
                const safeCurMp = curMp && typeof curMp === 'object' && !Array.isArray(curMp) ? curMp : {};
                const mergedMeal = mergeMealPlanDocs(fl.mealPlan, safeCurMp, followsDirty);
                if (mergedMeal) acc.writeKey(KEYS.mealPlan, mergedMeal);
            }
            if (Array.isArray(fl.newsRead)) {
                const curNr = readScopedJSON('athos-news-read-v1', []);
                acc.writeKey('athos-news-read-v1', Array.from(new Set([...(Array.isArray(curNr) ? curNr : []), ...fl.newsRead])).slice(-120));
            }
            localRevs.follows = Math.max(localRevs.follows || 0, Number(fl.revision) || 0);
            applied++;
        }

        if (enabledSlots.includes('collections') && Array.isArray(cloudData.collections?.folders)) {
            const delCols = new Set(tombs.colIds || []);
            const prevCols = new Set(prevSyncedIds.collections || []);
            const colsDirty = dirtySlots.includes('collections');
            const curCols = readCollections();
            const mergedCols = mergeListThreeWay(
                cloudData.collections.folders,
                curCols,
                (c) => c?.id || '',
                delCols,
                prevCols,
                12,
                {
                    localWinsOnTie: colsDirty,
                    mergePair: (first, second) => {
                        const itemIds = colsDirty
                            ? Array.from(new Set([...(first.itemIds || []), ...(second.itemIds || [])]))
                            : Array.from(new Set(Array.isArray(second.itemIds) ? second.itemIds : (first.itemIds || [])));
                        return {
                            id: second.id || first.id,
                            name: String((colsDirty ? (second.name || first.name) : (second.name || first.name)) || 'Συλλογή').slice(0, 80),
                            itemIds
                        };
                    }
                }
            ).map((cf) => ({
                id: cf.id,
                name: String(cf.name || 'Συλλογή').slice(0, 80),
                itemIds: Array.isArray(cf.itemIds) ? cf.itemIds : []
            }));
            acc.writeKey(KEYS.collections, mergedCols);
            localRevs.collections = Math.max(localRevs.collections || 0, Number(cloudData.collections.revision) || 0);
            applied++;
        }

        if (enabledSlots.includes('reading') && cloudData.reading) {
            const rr = cloudData.reading;
            const readingDirty = dirtySlots.includes('reading');
            const curCp = readCheckpoints();
            const mergedCp = readingDirty
                ? {
                    lastReading: curCp.lastReading || rr.lastReading || null,
                    lastAudio: curCp.lastAudio || rr.lastAudio || null
                }
                : {
                    lastReading: rr.lastReading || curCp.lastReading || null,
                    lastAudio: rr.lastAudio || curCp.lastAudio || null
                };
            acc.writeKey(KEYS.reading, mergedCp);
            if (rr.paths && typeof rr.paths === 'object') {
                const curPaths = readScopedJSON(KEYS.readingPaths, {});
                const safeCurPaths = curPaths && typeof curPaths === 'object' && !Array.isArray(curPaths) ? curPaths : {};
                acc.writeKey(KEYS.readingPaths, readingDirty ? { ...rr.paths, ...safeCurPaths } : { ...safeCurPaths, ...rr.paths });
            }
            if (Array.isArray(rr.vocab)) {
                const curV = readScopedJSON(KEYS.vocab, []);
                const delV = new Set(tombs.vocabIds || []);
                const prevV = new Set(prevSyncedIds.vocab || []);
                const mergedV = mergeListThreeWay(rr.vocab, curV, vocabSig, delV, prevV, 120);
                acc.writeKey(KEYS.vocab, mergedV);
            }
            localRevs.reading = Math.max(localRevs.reading || 0, Number(rr.revision) || 0);
            applied++;
        }

        if (enabledSlots.includes('calendar') && Array.isArray(cloudData.calendar?.events)) {
            const delEvs = new Set(tombs.eventIds || []);
            const prevEvs = new Set(prevSyncedIds.events || []);
            const curEv = readScopedJSON(KEYS.events, []);
            const calDirty = dirtySlots.includes('calendar');
            const mergedEvs = mergeListThreeWay(
                cloudData.calendar.events,
                curEv,
                (e) => e?.id || '',
                delEvs,
                prevEvs,
                150,
                {
                    localWinsOnTie: calDirty,
                    mergePair: mergeCalendarEventsPair
                }
            );
            acc.writeKey(KEYS.events, mergedEvs);
            localRevs.calendar = Math.max(localRevs.calendar || 0, Number(cloudData.calendar.revision) || 0);
            applied++;
        }

        if (enabledSlots.includes('trips') && cloudData.trips) {
            const tripsDirty = dirtySlots.includes('trips');
            const delTripPlaces = new Set(tombs.tripPlaceIds || []);
            const prevTripPlaces = new Set(prevSynced.tripPlaces || []);
            if (cloudData.trips.currentTrip) {
                const rt = cloudData.trips.currentTrip;
                const localT = window.AthosPlan ? window.AthosPlan.getPlan() : readScopedJSON('athos-pilgrimage-plan-v1', null);
                const mergedPlaceIds = mergeListThreeWay(
                    rt.placeIds || rt.monis || [],
                    localT?.placeIds || localT?.monis || [],
                    (id) => String(id || ''),
                    delTripPlaces,
                    prevTripPlaces,
                    30,
                    { localWinsOnTie: tripsDirty }
                );
                const allowedPlaceSet = new Set(mergedPlaceIds);
                const itinMap = new Map();
                const remoteItin = sanitizeTripItinerary(rt.itinerary).filter((it) => !it.placeId || allowedPlaceSet.has(it.placeId));
                const localItin = (Array.isArray(localT?.itinerary) ? localT.itinerary : []).filter((it) => !it?.placeId || allowedPlaceSet.has(it.placeId));
                if (tripsDirty) {
                    remoteItin.forEach((it) => {
                        const k = itinKey(it);
                        if (k) itinMap.set(k, it);
                    });
                    localItin.forEach((it) => {
                        const clean = sanitizeItineraryItem(it);
                        const k = clean ? itinKey(clean) : '';
                        if (clean && k) itinMap.set(k, it.note ? { ...clean, note: it.note } : clean);
                    });
                } else {
                    localItin.forEach((it) => {
                        const clean = sanitizeItineraryItem(it);
                        const k = clean ? itinKey(clean) : '';
                        if (clean && k) itinMap.set(k, it.note ? { ...clean, note: it.note } : clean);
                    });
                    remoteItin.forEach((it) => {
                        const k = itinKey(it);
                        if (!k) return;
                        const existingLocal = itinMap.get(k);
                        itinMap.set(k, existingLocal?.note ? { ...it, note: existingLocal.note } : it);
                    });
                }
                const mergedTrip = {
                    schemaVersion: 2,
                    arrival: tripsDirty ? ((localT && localT.arrival) || rt.arrival || '') : (rt.arrival || (localT && localT.arrival) || ''),
                    departure: tripsDirty ? ((localT && localT.departure) || rt.departure || '') : (rt.departure || (localT && localT.departure) || ''),
                    checks: tripsDirty
                        ? Array.from(new Set([...(localT?.checks || []), ...(rt.checks || [])])).slice(0, 20)
                        : (Array.isArray(rt.checks) ? rt.checks.slice(0, 20) : (localT?.checks || [])),
                    placeIds: mergedPlaceIds,
                    monis: mergedPlaceIds,
                    itinerary: Array.from(itinMap.values()).slice(0, 30),
                    placeNames: {
                        ...(rt.placeNames && typeof rt.placeNames === 'object' && !Array.isArray(rt.placeNames) ? rt.placeNames : {}),
                        ...(localT?.placeNames && typeof localT.placeNames === 'object' && !Array.isArray(localT.placeNames) ? localT.placeNames : {})
                    }
                };
                // Write directly WITHOUT marking 'trips' dirty!
                acc.writeKey('athos-pilgrimage-plan-v1', mergedTrip);
            } else if (cloudData.trips.currentTrip === null && !tripsDirty) {
                acc.removeKey('athos-pilgrimage-plan-v1');
            }
            if (Array.isArray(cloudData.trips.history)) {
                const curH = readScopedJSON(KEYS.tripsHistory, []);
                const seenH = new Set((Array.isArray(curH) ? curH : []).map((x) => `${x?.arrival || ''}|${x?.departure || ''}`));
                const nextH = [...(Array.isArray(curH) ? curH : []), ...cloudData.trips.history.filter((x) => x && !seenH.has(`${x.arrival || ''}|${x.departure || ''}`))].slice(0, 10);
                acc.writeKey(KEYS.tripsHistory, nextH);
            }
            localRevs.trips = Number(cloudData.trips.revision) || 0;
            applied++;
        }

        const enabledCloudData = {};
        enabledSlots.forEach((s) => { if (cloudData[s]) enabledCloudData[s] = cloudData[s]; });
        saveSyncedIds(extractSyncedIdsFromSlots(enabledCloudData, prevSyncedIds));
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
    function computePureSlotMerge(slot, remoteDoc, localSlotData, mergeCtx) {
        if (!remoteDoc) return localSlotData;
        const ctx = mergeCtx && typeof mergeCtx === 'object' ? mergeCtx : {};
        const tombs = ctx.tombs && typeof ctx.tombs === 'object' ? ctx.tombs : {};
        const prevSynced = ctx.prevSyncedIds && typeof ctx.prevSyncedIds === 'object' ? ctx.prevSyncedIds : {};
        const dirtySlots = Array.isArray(ctx.localDirtySlots) ? ctx.localDirtySlots : [];
        const localIsDirty = dirtySlots.includes(slot);
        const local = localSlotData && typeof localSlotData === 'object' ? localSlotData : {};

        if (slot === 'preferences') {
            const safeSyncCats = { ...(local.syncCategories || {}) };
            if (!localIsDirty && remoteDoc.syncCategories && typeof remoteDoc.syncCategories === 'object') {
                Object.keys(safeSyncCats).forEach((k) => {
                    if (safeSyncCats[k] === true && remoteDoc.syncCategories[k] === false) safeSyncCats[k] = false;
                });
            }
            const mergedLayers = {
                ...(remoteDoc.layers && typeof remoteDoc.layers === 'object' ? remoteDoc.layers : {}),
                ...(local.layers && typeof local.layers === 'object' ? local.layers : {})
            };
            const mergedFilters = {
                ...(remoteDoc.filters && typeof remoteDoc.filters === 'object' ? remoteDoc.filters : {}),
                ...(local.filters && typeof local.filters === 'object' ? local.filters : {})
            };
            const mergedCalLayers = {
                ...(remoteDoc.calendarLayers && typeof remoteDoc.calendarLayers === 'object' && !Array.isArray(remoteDoc.calendarLayers) ? remoteDoc.calendarLayers : {}),
                ...(local.calendarLayers && typeof local.calendarLayers === 'object' && !Array.isArray(local.calendarLayers) ? local.calendarLayers : {})
            };
            const base = localIsDirty ? { ...remoteDoc, ...local } : { ...local, ...remoteDoc };
            const out = {
                calendar: ['old', 'new', 'both'].includes(base.calendar) ? base.calendar : (local.calendar || 'old'),
                fontScale: ['normal', 'large', 'xlarge'].includes(base.fontScale) ? base.fontScale : (local.fontScale || 'normal'),
                theme: ['byzantine-dark', 'parchment-light', 'high-contrast'].includes(base.theme) ? base.theme : (local.theme || 'byzantine-dark'),
                language: base.language === 'en' ? 'en' : 'el',
                timezone: base.timezone === 'local' ? 'local' : 'Europe/Athens',
                layers: mergedLayers,
                trackCheckpoints: Boolean(base.trackCheckpoints),
                simpleMode: Boolean(base.simpleMode),
                filters: localIsDirty ? mergedFilters : { ...mergedFilters, ...(remoteDoc.filters || {}) },
                homeOrder: Array.isArray(base.homeOrder) && base.homeOrder.length ? base.homeOrder.slice(0, 12) : [...DEFAULT_HOME_ORDER],
                syncCategories: safeSyncCats,
                shortcuts: Array.isArray(base.shortcuts) ? base.shortcuts.slice(0, 5) : [],
                calendarLayers: mergedCalLayers
            };
            if (local.profile && out.syncCategories?.profile === true) {
                out.profile = remoteDoc.profile && typeof remoteDoc.profile === 'object'
                    ? (localIsDirty ? { ...remoteDoc.profile, ...local.profile } : { ...local.profile, ...remoteDoc.profile })
                    : local.profile;
            } else if (remoteDoc.profile && out.syncCategories?.profile === true) {
                out.profile = remoteDoc.profile;
            }
            return sanitizeSlotPayloadForCloud('preferences', out, { syncCategories: safeSyncCats });
        }

        if (slot === 'bookmarks') {
            const delBm = new Set(tombs.bookmarkIds || []);
            const prevBm = new Set(prevSynced.bookmarks || []);
            const items = mergeListThreeWay(
                remoteDoc.items,
                local.items,
                bmSig,
                delBm,
                prevBm,
                100,
                {
                    localWinsOnTie: localIsDirty,
                    isDeleted: (it, sig) => !it?.id || delBm.has(sig) || delBm.has(it.id)
                }
            );
            return sanitizeSlotPayloadForCloud('bookmarks', { items });
        }

        if (slot === 'follows') {
            const delM = new Set(tombs.monasteryIds || []);
            const delF = new Set(tombs.feastKeys || []);
            const delMap = new Set(tombs.mapMarkIds || []);
            const delCh = new Set(tombs.churchIds || []);
            const delRc = new Set(tombs.recipeIds || []);
            const prevM = new Set(prevSynced.monasteries || []);
            const prevF = new Set(prevSynced.feasts || []);
            const prevV = new Set(prevSynced.mapMarksVisited || []);
            const prevW = new Set(prevSynced.mapMarksWant || []);
            const prevCh = new Set(prevSynced.churches || []);
            const prevRc = new Set(prevSynced.recipes || []);

            const mergedMealPlan = mergeMealPlanDocs(remoteDoc.mealPlan, local.mealPlan, localIsDirty);

            return sanitizeSlotPayloadForCloud('follows', {
                monasteries: mergeListThreeWay(remoteDoc.monasteries, local.monasteries, (x) => String(x || ''), delM, prevM, 26),
                feasts: mergeListThreeWay(remoteDoc.feasts, local.feasts, feastSig, delF, prevF, 40, {
                    localWinsOnTie: localIsDirty,
                    isDeleted: (item, sig) => !item || delF.has(sig) || (item.id && delF.has(`id:${item.id}`)) || (item.feastId && delF.has(`id:${item.feastId}`)) || delF.has(feastLegacySig(item)) || delF.has(`${item.mmdd || ''}|${item.cal || ''}`)
                }),
                mapMarks: {
                    visited: mergeListThreeWay(remoteDoc.mapMarks?.visited, local.mapMarks?.visited, (x) => String(x || ''), delMap, prevV, 35),
                    want: mergeListThreeWay(remoteDoc.mapMarks?.want, local.mapMarks?.want, (x) => String(x || ''), delMap, prevW, 35)
                },
                churches: mergeListThreeWay(remoteDoc.churches, local.churches, (c) => c?.id || '', delCh, prevCh, 20, { localWinsOnTie: localIsDirty }),
                recipes: mergeListThreeWay(remoteDoc.recipes, local.recipes, (x) => String(x || ''), delRc, prevRc, 30),
                ...(mergedMealPlan ? { mealPlan: mergedMealPlan } : {}),
                newsRead: Array.from(new Set([...(remoteDoc.newsRead || []), ...(local.newsRead || [])])).slice(-120)
            });
        }

        if (slot === 'collections') {
            const delCols = new Set(tombs.colIds || []);
            const prevCols = new Set(prevSynced.collections || []);
            const folders = mergeListThreeWay(
                remoteDoc.folders,
                local.folders,
                (c) => c?.id || '',
                delCols,
                prevCols,
                12,
                {
                    localWinsOnTie: localIsDirty,
                    mergePair: (first, second) => ({
                        id: second.id || first.id,
                        name: String(second.name || first.name || 'Συλλογή').slice(0, 80),
                        itemIds: Array.from(new Set([...(first.itemIds || []), ...(second.itemIds || [])]))
                    })
                }
            ).map((cf) => ({
                id: cf.id,
                name: String(cf.name || 'Συλλογή').slice(0, 80),
                itemIds: Array.isArray(cf.itemIds) ? cf.itemIds : []
            }));
            return sanitizeSlotPayloadForCloud('collections', { folders });
        }

        if (slot === 'reading') {
            const delV = new Set(tombs.vocabIds || []);
            const prevV = new Set(prevSynced.vocab || []);
            const rPaths = remoteDoc.paths && typeof remoteDoc.paths === 'object' && !Array.isArray(remoteDoc.paths) ? remoteDoc.paths : {};
            const lPaths = local.paths && typeof local.paths === 'object' && !Array.isArray(local.paths) ? local.paths : {};
            return sanitizeSlotPayloadForCloud('reading', {
                lastReading: localIsDirty ? (local.lastReading || remoteDoc.lastReading || null) : (remoteDoc.lastReading || local.lastReading || null),
                lastAudio: localIsDirty ? (local.lastAudio || remoteDoc.lastAudio || null) : (remoteDoc.lastAudio || local.lastAudio || null),
                paths: localIsDirty ? { ...rPaths, ...lPaths } : { ...lPaths, ...rPaths },
                vocab: mergeListThreeWay(remoteDoc.vocab, local.vocab, vocabSig, delV, prevV, 120, { localWinsOnTie: localIsDirty })
            });
        }

        if (slot === 'trips') {
            const rt = remoteDoc.currentTrip ? sanitizeTripForCloud(remoteDoc.currentTrip) : null;
            const lt = local.currentTrip ? sanitizeTripForCloud(local.currentTrip) : null;
            const delTripPlaces = new Set(tombs.tripPlaceIds || []);
            const prevTripPlaces = new Set(prevSynced.tripPlaces || []);
            let mergedTrip = null;
            if (rt && lt) {
                const mergedPlaceIds = mergeListThreeWay(
                    rt.placeIds || rt.monis || [],
                    lt.placeIds || lt.monis || [],
                    (id) => String(id || ''),
                    delTripPlaces,
                    prevTripPlaces,
                    30,
                    { localWinsOnTie: localIsDirty }
                );
                const allowedSet = new Set(mergedPlaceIds);
                const itinMap = new Map();
                const rItin = sanitizeTripItinerary(rt.itinerary).filter((it) => !it.placeId || allowedSet.has(it.placeId));
                const lItin = sanitizeTripItinerary(lt.itinerary).filter((it) => !it.placeId || allowedSet.has(it.placeId));
                (localIsDirty ? rItin : lItin).forEach((it) => {
                    const k = itinKey(it);
                    if (k) itinMap.set(k, it);
                });
                (localIsDirty ? lItin : rItin).forEach((it) => {
                    const k = itinKey(it);
                    if (k) itinMap.set(k, it);
                });
                mergedTrip = sanitizeTripForCloud({
                    arrival: localIsDirty ? (lt.arrival || rt.arrival || '') : (rt.arrival || lt.arrival || ''),
                    departure: localIsDirty ? (lt.departure || rt.departure || '') : (rt.departure || lt.departure || ''),
                    checks: Array.from(new Set([...(rt.checks || []), ...(lt.checks || [])])).slice(0, 20),
                    placeIds: mergedPlaceIds,
                    monis: mergedPlaceIds,
                    itinerary: Array.from(itinMap.values()).slice(0, 30),
                    placeNames: {
                        ...(rt.placeNames && typeof rt.placeNames === 'object' && !Array.isArray(rt.placeNames) ? rt.placeNames : {}),
                        ...(lt.placeNames && typeof lt.placeNames === 'object' && !Array.isArray(lt.placeNames) ? lt.placeNames : {})
                    }
                });
            } else if (rt && !lt) {
                mergedTrip = localIsDirty ? null : sanitizeTripForCloud(rt);
            } else if (lt && !rt) {
                mergedTrip = localIsDirty ? sanitizeTripForCloud(lt) : null;
            }
            const histMap = new Map();
            (Array.isArray(remoteDoc.history) ? remoteDoc.history : []).forEach((x) => {
                if (x) histMap.set(`${x.arrival || ''}|${x.departure || ''}`, x);
            });
            (Array.isArray(local.history) ? local.history : []).forEach((x) => {
                if (x) histMap.set(`${x.arrival || ''}|${x.departure || ''}`, x);
            });
            return stripUndefinedDeep({
                currentTrip: mergedTrip,
                history: Array.from(histMap.values()).slice(0, 10)
            });
        }

        if (slot === 'calendar') {
            const delEvs = new Set(tombs.eventIds || []);
            const prevEvs = new Set(prevSynced.events || []);
            const events = mergeListThreeWay(
                remoteDoc.events,
                local.events,
                (e) => e?.id || '',
                delEvs,
                prevEvs,
                150,
                {
                    localWinsOnTie: localIsDirty,
                    mergePair: mergeCalendarEventsPair
                }
            );
            return { events };
        }

        return localSlotData;
    }

    async function syncWithFirestore(mode, guardCtx) {
        if (exclusiveCloudLock > 0) {
            return { ok: false, reason: 'locked' };
        }
        const user = acc.getUser();
        if (!user) {
            emitSyncStatus('Λειτουργία επισκέπτη — τα δεδομένα τηρούνται τοπικά.', 'local');
            return { ok: false, reason: 'guest' };
        }
        const capUid = guardCtx?.uid || user.uid;
        const capEpoch = guardCtx?.epoch ?? acc.getEpoch();
        const capSyncSeq = syncOpSeq;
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

        if (mode === 'hydrate') {
            const cache = hydratedSessions.get(capUid);
            if (cache && cache.epoch === capEpoch && (Date.now() - cache.at) < HYDRATE_FRESH_MS) {
                return { ok: true, cached: true };
            }
        }

        emitSyncStatus(mode === 'auto' || mode === 'hydrate' ? 'Συγχρονισμός cloud…' : 'Επικοινωνία με Cloud Firestore…', 'syncing');

        return enqueueCloudOp(async () => {
            const isAborted = (capConsentRev) => (
                exclusiveCloudLock > 0
                || acc.isStale(capUid, capEpoch)
                || syncOpSeq !== capSyncSeq
                || (capConsentRev !== undefined && consentRevision !== capConsentRev)
                || acc.readRaw(KEYS.syncConsent) !== '1'
            );
            if (isAborted()) {
                return { ok: false, reason: 'aborted' };
            }
            const runSyncPass = async (passMode) => {
                // Re-read consent, enabled categories, local revisions, and generation INSIDE queued op!
                const capConsentRev = consentRevision;
                if (isAborted(capConsentRev)) {
                    return { ok: false, reason: 'aborted' };
                }
                const prefs = readPrefs();
                const enabledSlots = FIXED_SLOTS.filter((slot) => prefs.syncCategories[slot] !== false);
                let localRevs = readRevs();
                const localGen = readDataGen();
                const capGensStart = typeof acc.getSlotGens === 'function' ? acc.getSlotGens() : {};

                const sdk = await (acc.loadFirebaseFirestoreSdk ? acc.loadFirebaseFirestoreSdk() : acc.loadFirebaseSdk());
                const { db, fsMod } = sdk;
                if (isAborted(capConsentRev)) {
                    return { ok: false, reason: 'aborted' };
                }

                const controlRef = fsMod.doc(db, 'users', capUid, 'state', 'control');

                if (passMode === 'preview' || passMode === 'pull' || passMode === 'hydrate') {
                    const cloudData = {};
                    let controlData = null;
                    await Promise.all([
                        ...enabledSlots.map(async (slot) => {
                            const ref = fsMod.doc(db, 'users', capUid, 'state', slot);
                            const dSnap = await fsMod.getDoc(ref);
                            if (dSnap.exists()) cloudData[slot] = dSnap.data();
                        }),
                        fsMod.getDoc(controlRef).then((cSnap) => {
                            if (cSnap && cSnap.exists()) controlData = cSnap.data();
                        }).catch(() => {})
                    ]);
                    if (isAborted(capConsentRev)) {
                        return { ok: false, reason: 'aborted' };
                    }

                    const foundSlots = Object.keys(cloudData);
                    const serverGen = controlData ? (Number(controlData.dataGeneration) || 0) : 0;
                    const serverDeletedAt = controlData?.deletedAt || null;

                    if (serverGen > localGen) {
                        if (serverDeletedAt && foundSlots.length === 0) {
                            if (passMode === 'preview') {
                                emitSyncStatus('Τα δεδομένα cloud διαγράφηκαν από άλλη συσκευή.', 'local');
                                return { ok: true, mode: 'preview', cloudData, foundSlots, enabledSlots, cloudWiped: true, dataGeneration: serverGen };
                            }
                            writeDataGen(serverGen);
                            saveRevs({});
                            saveSyncedIds({});
                            acc.writeKey(KEYS.syncConsent, '0');
                            acc.cancelPendingSync();
                            hydratedSessions.set(capUid, { epoch: capEpoch, at: Date.now() });
                            emitSyncStatus('Τα δεδομένα cloud διαγράφηκαν από άλλη συσκευή — τα τοπικά δεδομένα διατηρήθηκαν τοπικά.', 'local');
                            return { ok: false, reason: 'cloud-wiped', dataGeneration: serverGen };
                        }
                        // Server has newer lifecycle data: adopt new generation and reset stale pre-wipe sync baseline
                        writeDataGen(serverGen);
                        saveRevs({});
                        saveSyncedIds({});
                        localRevs = {};
                    }

                    if (passMode === 'preview') {
                        emitSyncStatus(
                            foundSlots.length
                                ? `Προεπισκόπηση cloud έτοιμη (${foundSlots.length} ενότητες).`
                                : 'Συνδεδεμένος — δεν βρέθηκαν παλαιότερα δεδομένα στο cloud.',
                            foundSlots.length ? 'pending' : 'synced'
                        );
                        return { ok: true, mode: 'preview', cloudData, foundSlots, enabledSlots };
                    }

                    let applied = 0;
                    const nowGens = typeof acc.getSlotGens === 'function' ? acc.getSlotGens() : {};
                    if (foundSlots.length) {
                        const candidateSlots = passMode === 'hydrate'
                            ? foundSlots.filter((s) => (Number(cloudData[s]?.revision) || 0) !== (localRevs[s] || 0))
                            : foundSlots;
                        const targetPullSlots = candidateSlots.filter((s) => (nowGens[s] || 0) === (capGensStart[s] || 0));
                        if (targetPullSlots.length) applied = applyCloudSnapshot(cloudData, targetPullSlots);
                    }
                    hydratedSessions.set(capUid, { epoch: capEpoch, at: Date.now() });

                    // Run follow-up auto push INSIDE the same queued lock so there is zero deadlock or overlap
                    if (passMode === 'hydrate' && acc.readDirtySlots().length && !isAborted(capConsentRev)) {
                        return runSyncPass('auto');
                    }

                    emitSyncStatus(`Συγχρονισμένο ✓ (${applied ? `${applied} ενημερώσεις` : 'ενημερωμένο'}).`, 'synced');
                    return { ok: true, mode: passMode, applied };
                }

                // Push ('push' or debounced 'auto') — PURE CAS Transaction with zero retries side effects
                const dirty = acc.readDirtySlots();
                const slotsToWrite = passMode === 'auto'
                    ? enabledSlots.filter((s) => dirty.includes(s))
                    : enabledSlots;

                if (!slotsToWrite.length) {
                    emitSyncStatus('Συγχρονισμένο ✓ (καμία εκκρεμής αλλαγή).', 'synced');
                    return { ok: true, written: 0 };
                }

                const capGens = typeof acc.getSlotGens === 'function' ? acc.getSlotGens() : {};
                const localSnap = localSnapshotForUpload();
                const mergeCtx = {
                    tombs: readScopedJSON(KEYS.tombstones, {}),
                    prevSyncedIds: readSyncedIds(),
                    localDirtySlots: [...dirty]
                };
                let txOutcome = { remoteDocs: {}, mergedDocs: {}, aheadSlots: [], nextRevs: { ...localRevs }, written: 0, serverGen: localGen, wipedDetected: false };

                const buildWipedErr = (sGen) => {
                    const err = new Error('cloud-wiped');
                    err.code = 'cloud-wiped';
                    err.serverGen = sGen;
                    return err;
                };

                if (typeof fsMod.runTransaction === 'function') {
                    await fsMod.runTransaction(db, async (tx) => {
                        const remoteDocs = {};
                        let controlData = null;
                        const cSnap = await tx.get(controlRef);
                        if (cSnap && cSnap.exists()) controlData = cSnap.data();
                        for (const slot of slotsToWrite) {
                            const ref = fsMod.doc(db, 'users', capUid, 'state', slot);
                            const sSnap = await tx.get(ref);
                            if (sSnap.exists()) remoteDocs[slot] = sSnap.data();
                        }
                        if (isAborted(capConsentRev)) {
                            throw new Error('stale-or-revoked');
                        }
                        const serverGen = controlData ? (Number(controlData.dataGeneration) || 0) : 0;
                        const serverDeletedAt = controlData?.deletedAt || null;
                        if (serverGen > localGen && serverDeletedAt && Object.keys(remoteDocs).length === 0) {
                            throw buildWipedErr(serverGen);
                        }
                        if (controlData && serverDeletedAt && serverGen >= localGen) {
                            tx.set(controlRef, {
                                schemaVersion: 2,
                                revision: (Number(controlData.revision) || serverGen) + 1,
                                dataGeneration: serverGen + 1,
                                deletedAt: null,
                                consentChangedAt: new Date().toISOString(),
                                updatedAt: fsMod.serverTimestamp()
                            });
                        }
                        const aheadSlots = slotsToWrite.filter((s) => {
                            const rRev = Number(remoteDocs[s]?.revision) || 0;
                            return rRev > 0 && rRev !== (localRevs[s] || 0);
                        });
                        const nextRevs = { ...localRevs };
                        const mergedDocs = {};
                        let written = 0;
                        slotsToWrite.forEach((slot) => {
                            const ref = fsMod.doc(db, 'users', capUid, 'state', slot);
                            const serverRev = Number(remoteDocs[slot]?.revision) || 0;
                            nextRevs[slot] = serverRev + 1;
                            const rawMerged = aheadSlots.includes(slot)
                                ? computePureSlotMerge(slot, remoteDocs[slot], localSnap[slot], mergeCtx)
                                : localSnap[slot];
                            const mergedPayload = sanitizeSlotPayloadForCloud(slot, rawMerged, prefs);
                            mergedDocs[slot] = { ...mergedPayload, revision: nextRevs[slot] };
                            tx.set(ref, { schemaVersion: 2, revision: nextRevs[slot], updatedAt: fsMod.serverTimestamp(), ...mergedPayload });
                            written++;
                        });
                        const nextGenOut = (controlData && serverDeletedAt && serverGen >= localGen) ? (serverGen + 1) : serverGen;
                        txOutcome = { remoteDocs, mergedDocs, aheadSlots, nextRevs, written, serverGen: nextGenOut };
                    });
                } else {
                    // Only when runTransaction unavailable (e.g. simple mock SDK)
                    const remoteDocs = {};
                    let controlData = null;
                    await Promise.all([
                        ...slotsToWrite.map(async (slot) => {
                            const ref = fsMod.doc(db, 'users', capUid, 'state', slot);
                            const existingSnap = await fsMod.getDoc(ref);
                            if (existingSnap.exists()) remoteDocs[slot] = existingSnap.data();
                        }),
                        fsMod.getDoc(controlRef).then((cSnap) => {
                            if (cSnap && cSnap.exists()) controlData = cSnap.data();
                        }).catch(() => {})
                    ]);
                    if (isAborted(capConsentRev)) return { ok: false, reason: 'stale' };
                    const serverGen = controlData ? (Number(controlData.dataGeneration) || 0) : 0;
                    const serverDeletedAt = controlData?.deletedAt || null;
                    if (serverGen > localGen && serverDeletedAt && Object.keys(remoteDocs).length === 0) {
                        throw buildWipedErr(serverGen);
                    }
                    const aheadSlots = slotsToWrite.filter((s) => {
                        const rRev = Number(remoteDocs[s]?.revision) || 0;
                        return rRev > 0 && rRev !== (localRevs[s] || 0);
                    });
                    const nextRevs = { ...localRevs };
                    const mergedDocs = {};
                    const batch = typeof fsMod.writeBatch === 'function' ? fsMod.writeBatch(db) : null;
                    let written = 0;
                    if (batch && controlData && serverDeletedAt && serverGen >= localGen) {
                        batch.set(controlRef, {
                            schemaVersion: 2,
                            revision: (Number(controlData.revision) || serverGen) + 1,
                            dataGeneration: serverGen + 1,
                            deletedAt: null,
                            consentChangedAt: new Date().toISOString(),
                            updatedAt: fsMod.serverTimestamp()
                        });
                    }
                    slotsToWrite.forEach((slot) => {
                        const ref = fsMod.doc(db, 'users', capUid, 'state', slot);
                        const serverRev = Number(remoteDocs[slot]?.revision) || 0;
                        nextRevs[slot] = serverRev + 1;
                        const rawMerged = aheadSlots.includes(slot)
                            ? computePureSlotMerge(slot, remoteDocs[slot], localSnap[slot], mergeCtx)
                            : localSnap[slot];
                        const mergedPayload = sanitizeSlotPayloadForCloud(slot, rawMerged, prefs);
                        mergedDocs[slot] = { ...mergedPayload, revision: nextRevs[slot] };
                        const payload = { schemaVersion: 2, revision: nextRevs[slot], updatedAt: fsMod.serverTimestamp(), ...mergedPayload };
                        if (batch) batch.set(ref, payload);
                        written++;
                    });
                    if (batch && written > 0) await batch.commit();
                    const nextGenOut = (controlData && serverDeletedAt && serverGen >= localGen) ? (serverGen + 1) : serverGen;
                    txOutcome = { remoteDocs, mergedDocs, aheadSlots, nextRevs, written, serverGen: nextGenOut };
                }

                // ONLY apply side effects AFTER transaction committed cleanly!
                if (acc.isStale(capUid, capEpoch) || syncOpSeq !== capSyncSeq || exclusiveCloudLock > 0 || consentRevision !== capConsentRev) {
                    return { ok: false, reason: 'stale' };
                }
                if (txOutcome.serverGen > localGen) writeDataGen(txOutcome.serverGen);
                if (txOutcome.aheadSlots.length) {
                    const nowGensAfterTx = typeof acc.getSlotGens === 'function' ? acc.getSlotGens() : {};
                    const safeAheadSlots = txOutcome.aheadSlots.filter((s) => (nowGensAfterTx[s] || 0) === (capGens[s] || 0));
                    if (safeAheadSlots.length) {
                        applyCloudSnapshot(txOutcome.mergedDocs, safeAheadSlots);
                    }
                }
                saveRevs(txOutcome.nextRevs);
                saveSyncedIds(extractSyncedIdsFromSlots(txOutcome.mergedDocs, mergeCtx.prevSyncedIds));

                const curTombs = readScopedJSON(KEYS.tombstones, {});
                const cleanTombs = curTombs && typeof curTombs === 'object' ? { ...curTombs } : {};
                slotsToWrite.forEach((s) => {
                    const cleared = typeof acc.clearDirtySlotIfGen === 'function'
                        ? acc.clearDirtySlotIfGen(s, capGens[s])
                        : (acc.clearDirtySlot(s), true);
                    // Clear tombstones ONLY if exact generation was cleared without newer local edits!
                    if (cleared) {
                        if (s === 'bookmarks') delete cleanTombs.bookmarkIds;
                        if (s === 'follows') {
                            delete cleanTombs.monasteryIds;
                            delete cleanTombs.feastKeys;
                            delete cleanTombs.mapMarkIds;
                            delete cleanTombs.churchIds;
                            delete cleanTombs.recipeIds;
                        }
                        if (s === 'collections') delete cleanTombs.colIds;
                        if (s === 'reading') delete cleanTombs.vocabIds;
                        if (s === 'trips') delete cleanTombs.tripPlaceIds;
                        if (s === 'calendar') delete cleanTombs.eventIds;
                    }
                });
                acc.writeKey(KEYS.tombstones, cleanTombs);
                hydratedSessions.set(capUid, { epoch: capEpoch, at: Date.now() });

                emitSyncStatus(`Συγχρονισμένο ✓ (${txOutcome.written} ενότητες).`, 'synced');
                return { ok: true, written: txOutcome.written };
            };

            try {
                return await runSyncPass(mode);
            } catch (err) {
                if (acc.isStale(capUid, capEpoch)) return { ok: false, reason: 'stale' };
                const code = err?.code || '';
                if (code === 'cloud-wiped' || err?.message === 'cloud-wiped') {
                    const wipeGen = Number(err?.serverGen) || (readDataGen() + 1);
                    writeDataGen(wipeGen);
                    saveRevs({});
                    saveSyncedIds({});
                    acc.writeKey(KEYS.syncConsent, '0');
                    acc.cancelPendingSync();
                    emitSyncStatus('Τα δεδομένα cloud διαγράφηκαν από άλλη συσκευή — απενεργοποιήθηκε η αυτόματη μεταφόρτωση.', 'local');
                    return { ok: false, reason: 'cloud-wiped', dataGeneration: wipeGen };
                }
                if (code === 'permission-denied' || String(err?.message).includes('Missing or insufficient permissions')) {
                    emitSyncStatus('Πρόσβαση απορρίφθηκε (permission-denied): ελέγξτε firestore.rules.', 'error');
                } else if (err?.message === 'stale-or-revoked') {
                    emitSyncStatus('Ο συγχρονισμός ακυρώθηκε (ανάκληση συγκατάθεσης).', 'local');
                } else {
                    emitSyncStatus(`Σύγκρουση/Σφάλμα συγχρονισμού (${code || err?.message || 'offline'}).`, 'conflict');
                }
                return { ok: false, error: code || err?.message };
            }
        });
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
        if (reason === 'auth-signed-in' || reason === 'sign-in') {
            hydratedSessions.delete(st.uid);
        }
        if (reason === 'auth-signed-in' || reason === 'sign-in' || !hydratedSessions.has(st.uid)) {
            syncWithFirestore('hydrate', { uid: st.uid, epoch: st.epoch });
        }
    }

    acc.subscribe(handleGlobalAccountEvent);
    window.addEventListener('athos:scope-cleared', (ev) => clearScoped(ev?.detail?.uid));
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
        readSyncedIds,
        saveSyncedIds,
        readDataGen,
        writeDataGen,
        readCollections,
        readPersonalFeasts,
        readCheckpoints,
        clearScoped,
        feastSig,
        feastLegacySig,
        computePureSlotMerge,
        sanitizeSlotPayloadForCloud,
        serializeBookmarkForCloud,
        serializeKeyForCloud,
        sanitizeTripHistoryItem,
        localSnapshotForUpload,
        applyCloudSnapshot,
        syncWithFirestore,
        runExclusiveCloudOp,
        getSyncStatus: () => ({ text: syncStatusText, state: syncStateCode })
    };
})();
