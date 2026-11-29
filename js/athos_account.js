/* ===== AthosAccount: Ενιαία Υπηρεσία Λογαριασμού Google, Απομόνωσης Δεδομένων ανά UID & Ασφαλούς Συγχρονισμού ===== */
(function () {
    'use strict';

    const FIREBASE_SDK_VER = '13.4.0';
    const FIREBASE_CONFIG = {
        apiKey: 'AIzaSyDvFx5F65wVWs0eZKKDcvpDpau-4EiVYZI',
        authDomain: 'fyleas4.firebaseapp.com',
        projectId: 'fyleas4',
        storageBucket: 'fyleas4.firebasestorage.app',
        messagingSenderId: '606362130887',
        appId: '1:606362130887:web:c9db2f26a7c59665b421e2'
    };

    const FIXED_SLOTS = ['preferences', 'bookmarks', 'follows', 'collections', 'reading', 'trips', 'calendar'];
    const SCOPED_BASE_KEYS = [
        'athos-workspace-prefs-v1',
        'athos-library-v2',
        'athos-reader-bookmarks-v1',
        'athos-followed-monasteries-v1',
        'athos-personal-feasts-v1',
        'athos-personal-collections-v1',
        'athos-personal-events-v1',
        'athos-personal-event-notes-v1',
        'athos-reading-checkpoints-v1',
        'athos-pilgrimage-plan-v1',
        'athos-trips-history-v1',
        'athos-my-map-v1',
        'athos-my-map-notes-v1',
        'athos-fav-churches-v1',
        'athos-fav-recipes-v1',
        'athos-gpx-tracks-v1',
        'athos-profile-v1',
        'athos-family-feasts-v1',
        'athos-news-read-v1',
        'athos-pref-calendar',
        'athos-ws-revs-v1',
        'athos-ws-tombstones-v1',
        'athos-firebase-sync-consent',
        'athos-ws-dirty-slots-v1'
    ];

    const SESSION_HINT_KEY = 'athos-firebase-session-hint';
    const SHARED_DEV_KEY = 'athos-firebase-device-mode';

    let currentUser = null;
    let activeScope = 'guest'; // 'guest' or Firebase UID
    let epoch = 0;
    let authLoading = false;
    let sharedDeviceMode = false;
    let sdkPromise = null;
    let authBootPromise = null;
    let syncHandlerFn = null;
    let autoSyncTimer = null;
    let isSyncingNow = false;
    let deletingUid = null;
    const slotGens = {};
    const subscribers = new Set();

    try {
        sharedDeviceMode = sessionStorage.getItem(SHARED_DEV_KEY) === '1' || localStorage.getItem(SHARED_DEV_KEY) === '1';
        authLoading = localStorage.getItem(SESSION_HINT_KEY) === '1' || sessionStorage.getItem(SESSION_HINT_KEY) === '1';
    } catch (e) {}

    function relToRoot(path) {
        return (document.body?.dataset.siteRoot || './') + String(path || '').replace(/^\/+/, '');
    }

    function isSharedDevice() {
        return sharedDeviceMode;
    }

    function setSharedDevice(enabled) {
        sharedDeviceMode = Boolean(enabled);
        try {
            if (sharedDeviceMode) {
                sessionStorage.setItem(SHARED_DEV_KEY, '1');
                localStorage.setItem(SHARED_DEV_KEY, '1');
            } else {
                sessionStorage.removeItem(SHARED_DEV_KEY);
                localStorage.removeItem(SHARED_DEV_KEY);
            }
        } catch (e) {}
    }

    function storageBackendForScope(scope) {
        if (scope && scope !== 'guest' && sharedDeviceMode) {
            return sessionStorage;
        }
        return localStorage;
    }

    function scopedKeyName(baseKey, scopeOverride) {
        const sc = scopeOverride || activeScope || 'guest';
        if (sc === 'guest') return baseKey;
        return `athos-u-${sc}:${baseKey}`;
    }

    function rawRead(baseKey, scopeOverride) {
        const sc = scopeOverride || activeScope || 'guest';
        const k = scopedKeyName(baseKey, sc);
        const backend = storageBackendForScope(sc);
        try {
            return backend.getItem(k);
        } catch (e) {
            return null;
        }
    }

    function readKey(baseKey, fallback) {
        const raw = rawRead(baseKey);
        if (raw === null) return fallback;
        try {
            return JSON.parse(raw);
        } catch (e) {
            return raw;
        }
    }

    function readRaw(baseKey) {
        return rawRead(baseKey);
    }

    function safeSetBackend(backend, k, strVal) {
        try {
            backend.setItem(k, strVal);
            return { ok: true };
        } catch (e) {
            return { ok: false, error: 'Εξαντλήθηκε το τοπικό όριο αποθήκευσης browser.' };
        }
    }

    function writeKey(baseKey, val, dirtySlot) {
        const sc = activeScope || 'guest';
        const k = scopedKeyName(baseKey, sc);
        const backend = storageBackendForScope(sc);
        const strVal = typeof val === 'string' ? val : JSON.stringify(val);
        const res = safeSetBackend(backend, k, strVal);
        if (res.ok && dirtySlot && FIXED_SLOTS.includes(dirtySlot) && sc !== 'guest' && !deletingUid) {
            markDirtySlot(dirtySlot);
            scheduleAutoSync();
        }
        return res;
    }

    function removeKey(baseKey, scopeOverride) {
        const sc = scopeOverride || activeScope || 'guest';
        const k = scopedKeyName(baseKey, sc);
        try { storageBackendForScope(sc).removeItem(k); } catch (e) {}
        try { localStorage.removeItem(k); } catch (e) {}
        try { sessionStorage.removeItem(k); } catch (e) {}
    }

    function clearScopeStorage(uid) {
        if (!uid || uid === 'guest') return;
        SCOPED_BASE_KEYS.forEach((bk) => {
            const k = scopedKeyName(bk, uid);
            try { sessionStorage.removeItem(k); } catch (e) {}
            try { localStorage.removeItem(k); } catch (e) {}
        });
        try { localStorage.removeItem(`athos-uid-${uid}:cloud`); } catch (e) {}
    }

    function readDirtySlots() {
        if (activeScope === 'guest') return [];
        const d = readKey('athos-ws-dirty-slots-v1', []);
        return Array.isArray(d) ? d.filter((s) => FIXED_SLOTS.includes(s)) : [];
    }

    function saveDirtySlots(arr) {
        if (activeScope === 'guest') return;
        const uniq = Array.from(new Set((arr || []).filter((s) => FIXED_SLOTS.includes(s))));
        safeSetBackend(storageBackendForScope(activeScope), scopedKeyName('athos-ws-dirty-slots-v1'), JSON.stringify(uniq));
    }

    function markDirtySlot(slot) {
        if (activeScope === 'guest' || !FIXED_SLOTS.includes(slot)) return;
        slotGens[slot] = (slotGens[slot] || 0) + 1;
        const cur = readDirtySlots();
        if (!cur.includes(slot)) {
            cur.push(slot);
            saveDirtySlots(cur);
        }
    }

    function clearDirtySlot(slot) {
        const cur = readDirtySlots().filter((s) => s !== slot);
        saveDirtySlots(cur);
    }

    function getSlotGens() {
        return { ...slotGens };
    }

    function clearDirtySlotIfGen(slot, expectedGen) {
        const curGen = slotGens[slot] || 0;
        if (curGen === (expectedGen || 0)) {
            clearDirtySlot(slot);
            return true;
        }
        return false;
    }

    function cancelPendingSync() {
        if (autoSyncTimer) {
            clearTimeout(autoSyncTimer);
            autoSyncTimer = null;
        }
    }

    function scheduleAutoSync(delayMs) {
        if (!currentUser || authLoading || deletingUid === currentUser.uid) return;
        const consent = rawRead('athos-firebase-sync-consent') === '1';
        if (!consent) return;
        cancelPendingSync();
        const capUid = currentUser.uid;
        const capEpoch = epoch;
        autoSyncTimer = setTimeout(() => {
            autoSyncTimer = null;
            if (!currentUser || currentUser.uid !== capUid || epoch !== capEpoch || deletingUid === capUid) return;
            if (typeof syncHandlerFn === 'function') {
                syncHandlerFn('auto', { uid: capUid, epoch: capEpoch });
            }
        }, typeof delayMs === 'number' ? delayMs : 1800);
    }

    function getScopeState() {
        return {
            scope: activeScope,
            uid: currentUser?.uid || null,
            user: currentUser,
            epoch,
            authLoading,
            sharedDevice: sharedDeviceMode,
            isSignedIn: Boolean(currentUser)
        };
    }

    function emitAccountChanged(reason) {
        const st = getScopeState();
        updateHeaderAccountUI();
        subscribers.forEach((fn) => {
            try { fn(st, reason); } catch (e) {}
        });
        window.dispatchEvent(new CustomEvent('athos:account-changed', { detail: { ...st, reason } }));
        window.dispatchEvent(new CustomEvent('athos:library-updated'));
        window.dispatchEvent(new CustomEvent('athos:follows-updated'));
        window.dispatchEvent(new CustomEvent('athos:plan-updated'));
        window.dispatchEvent(new CustomEvent('athos:calendar-updated'));
        window.dispatchEvent(new CustomEvent('athos:feasts-updated'));
    }

    function applySessionTransition(user, reason) {
        const nextUid = user?.uid || null;
        const nextScope = nextUid || 'guest';
        const changed = nextScope !== activeScope || authLoading;
        cancelPendingSync();
        epoch++;
        const prevUid = currentUser?.uid || null;

        if (prevUid && (!nextUid || prevUid !== nextUid) && sharedDeviceMode) {
            clearScopeStorage(prevUid);
        }

        currentUser = user || null;
        activeScope = nextScope;
        authLoading = false;

        try {
            if (nextUid) {
                if (sharedDeviceMode) {
                    sessionStorage.setItem(SESSION_HINT_KEY, '1');
                    localStorage.removeItem(SESSION_HINT_KEY);
                } else {
                    localStorage.setItem(SESSION_HINT_KEY, '1');
                }
            } else {
                localStorage.removeItem(SESSION_HINT_KEY);
                sessionStorage.removeItem(SESSION_HINT_KEY);
            }
        } catch (e) {}

        if (changed || reason) {
            emitAccountChanged(reason || (nextUid ? 'sign-in' : 'sign-out'));
        }
    }

    async function loadFirebaseSdk() {
        if (sdkPromise) return sdkPromise;
        sdkPromise = (async () => {
            const base = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VER}`;
            const [appMod, authMod, fsMod] = await Promise.all([
                import(`${base}/firebase-app.js`),
                import(`${base}/firebase-auth.js`),
                import(`${base}/firebase-firestore.js`)
            ]);
            const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(FIREBASE_CONFIG);
            const auth = authMod.getAuth(app);
            const db = fsMod.getFirestore(app);
            return { app, auth, db, appMod, authMod, fsMod };
        })();
        return sdkPromise;
    }

    function bootAuthObserver() {
        if (authBootPromise) return authBootPromise;
        authBootPromise = (async () => {
            try {
                const { auth, authMod } = await loadFirebaseSdk();
                return await new Promise((resolve) => {
                    let resolved = false;
                    authMod.onAuthStateChanged(auth, (user) => {
                        applySessionTransition(user, user ? 'auth-signed-in' : 'auth-guest');
                        if (!resolved) {
                            resolved = true;
                            resolve(user);
                        }
                    });
                });
            } catch (e) {
                authLoading = false;
                emitAccountChanged('sdk-offline');
                return null;
            }
        })();
        return authBootPromise;
    }

    async function signInWithGoogle() {
        const { auth, authMod } = await loadFirebaseSdk();
        const mode = sharedDeviceMode ? authMod.browserSessionPersistence : authMod.browserLocalPersistence;
        await authMod.setPersistence(auth, mode);
        const provider = new authMod.GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        bootAuthObserver();
        return authMod.signInWithPopup(auth, provider);
    }

    async function signOutUser() {
        cancelPendingSync();
        const prevUid = currentUser?.uid || null;
        try {
            const { auth, authMod } = await loadFirebaseSdk();
            await authMod.signOut(auth);
        } catch (e) {}
        if (prevUid && sharedDeviceMode) clearScopeStorage(prevUid);
        applySessionTransition(null, 'explicit-logout');
    }

    function formatShortIdentity(user) {
        if (!user) return '';
        if (user.displayName) return user.displayName.split(/\s+/)[0].slice(0, 18);
        if (user.email) return user.email.split('@')[0].slice(0, 18);
        return 'Λογαριασμός';
    }

    function updateHeaderAccountUI() {
        const controls = document.querySelector('.nav-controls');
        if (!controls) return;

        let linkBtn = document.getElementById('navWorkspaceLink');
        if (!linkBtn) {
            linkBtn = document.createElement('a');
            linkBtn.id = 'navWorkspaceLink';
            linkBtn.className = 'control-btn nav-workspace-btn';
            controls.prepend(linkBtn);
        }
        linkBtn.href = relToRoot('proskynitari/index.html');

        let quickOut = document.getElementById('navQuickLogoutBtn');

        if (authLoading) {
            linkBtn.textContent = 'Προσκυνητάρι…';
            linkBtn.title = 'Έλεγχος σύνδεσης λογαριασμού…';
            if (quickOut) quickOut.hidden = true;
            return;
        }

        if (currentUser) {
            const label = formatShortIdentity(currentUser);
            linkBtn.textContent = `Προσκυνητάρι (${label}) ●`;
            linkBtn.title = `Συνδεδεμένος: ${currentUser.email || currentUser.uid}`;
            if (!quickOut) {
                quickOut = document.createElement('button');
                quickOut.type = 'button';
                quickOut.id = 'navQuickLogoutBtn';
                quickOut.className = 'control-btn nav-workspace-btn';
                quickOut.textContent = 'Έξοδος';
                quickOut.addEventListener('click', () => signOutUser());
                linkBtn.after(quickOut);
            }
            quickOut.hidden = false;
        } else {
            linkBtn.textContent = 'Σύνδεση / Προσκυνητάρι';
            linkBtn.title = 'Προσωπικός χώρος (Επισκέπτης / Google Login)';
            if (quickOut) quickOut.hidden = true;
        }
    }

    function parseJsonSafe(raw, fallback) {
        if (!raw) return fallback;
        try { return JSON.parse(raw); } catch (e) { return fallback; }
    }

    function getGuestSummary() {
        const bm = parseJsonSafe(rawRead('athos-library-v2', 'guest'), []);
        const feats = parseJsonSafe(rawRead('athos-personal-feasts-v1', 'guest'), []);
        const evs = parseJsonSafe(rawRead('athos-personal-events-v1', 'guest'), []);
        const cols = parseJsonSafe(rawRead('athos-personal-collections-v1', 'guest'), []);
        const mons = parseJsonSafe(rawRead('athos-followed-monasteries-v1', 'guest'), []);
        const trip = parseJsonSafe(rawRead('athos-pilgrimage-plan-v1', 'guest'), null);
        return {
            bookmarks: Array.isArray(bm) ? bm.length : 0,
            feasts: Array.isArray(feats) ? feats.length : 0,
            events: Array.isArray(evs) ? evs.length : 0,
            collections: Array.isArray(cols) ? cols.length : 0,
            follows: Array.isArray(mons) ? mons.length : 0,
            hasTrip: Boolean(trip && (trip.arrival || (trip.placeIds && trip.placeIds.length))),
            totalCount: (Array.isArray(bm) ? bm.length : 0)
                + (Array.isArray(feats) ? feats.length : 0)
                + (Array.isArray(evs) ? evs.length : 0)
                + (Array.isArray(mons) ? mons.length : 0)
        };
    }

    function importGuestDataToCurrentAccount(selectedKeys) {
        if (!currentUser || activeScope === 'guest') return { ok: false, imported: 0 };
        const cats = selectedKeys || ['bookmarks', 'follows', 'collections', 'calendar', 'trips'];
        let count = 0;

        if (cats.includes('bookmarks')) {
            const gBm = parseJsonSafe(rawRead('athos-library-v2', 'guest'), []);
            const uBm = readKey('athos-library-v2', []);
            if (Array.isArray(gBm) && gBm.length) {
                const seen = new Set(uBm.map((x) => `${x.id}|${x.civilDate || ''}|${x.calendar || ''}`));
                const merged = [...uBm];
                gBm.forEach((it) => {
                    const sig = `${it.id}|${it.civilDate || ''}|${it.calendar || ''}`;
                    if (!seen.has(sig)) {
                        seen.add(sig);
                        merged.push(it);
                        count++;
                    }
                });
                writeKey('athos-library-v2', merged.slice(0, 150), 'bookmarks');
            }
        }

        if (cats.includes('follows')) {
            const gM = parseJsonSafe(rawRead('athos-followed-monasteries-v1', 'guest'), []);
            const uM = readKey('athos-followed-monasteries-v1', []);
            if (Array.isArray(gM) && gM.length) {
                const mergedM = Array.from(new Set([...uM, ...gM])).slice(0, 26);
                count += Math.max(0, mergedM.length - uM.length);
                writeKey('athos-followed-monasteries-v1', mergedM, 'follows');
            }
            const gF = parseJsonSafe(rawRead('athos-personal-feasts-v1', 'guest'), []);
            const uF = readKey('athos-personal-feasts-v1', []);
            if (Array.isArray(gF) && gF.length) {
                const seenF = new Set(uF.map((x) => `${x.mmdd}|${x.cal}`));
                const nextF = [...uF];
                gF.forEach((f) => {
                    if (!seenF.has(`${f.mmdd}|${f.cal}`)) {
                        seenF.add(`${f.mmdd}|${f.cal}`);
                        nextF.push(f);
                        count++;
                    }
                });
                writeKey('athos-personal-feasts-v1', nextF.slice(0, 40), 'follows');
            }
        }

        if (cats.includes('collections')) {
            const gC = parseJsonSafe(rawRead('athos-personal-collections-v1', 'guest'), []);
            const uC = readKey('athos-personal-collections-v1', []);
            if (Array.isArray(gC) && gC.length) {
                const byId = new Map((Array.isArray(uC) ? uC : []).map((c) => [c.id, { ...c, itemIds: [...(c.itemIds || [])] }]));
                gC.forEach((gc) => {
                    if (!gc?.id) return;
                    if (byId.has(gc.id)) {
                        const ex = byId.get(gc.id);
                        ex.itemIds = Array.from(new Set([...ex.itemIds, ...(gc.itemIds || [])]));
                    } else if (byId.size < 12) {
                        byId.set(gc.id, gc);
                        count++;
                    }
                });
                writeKey('athos-personal-collections-v1', Array.from(byId.values()), 'collections');
            }
        }

        if (cats.includes('calendar')) {
            const gE = parseJsonSafe(rawRead('athos-personal-events-v1', 'guest'), []);
            const uE = readKey('athos-personal-events-v1', []);
            if (Array.isArray(gE) && gE.length) {
                const seenE = new Set((Array.isArray(uE) ? uE : []).map((x) => x.id));
                const nextE = Array.isArray(uE) ? [...uE] : [];
                gE.forEach((ev) => {
                    if (ev?.id && !seenE.has(ev.id)) {
                        seenE.add(ev.id);
                        nextE.push(ev);
                        count++;
                    }
                });
                writeKey('athos-personal-events-v1', nextE.slice(0, 150), 'calendar');
            }
            const gNotes = parseJsonSafe(rawRead('athos-personal-event-notes-v1', 'guest'), {});
            const uNotes = readKey('athos-personal-event-notes-v1', {});
            writeKey('athos-personal-event-notes-v1', { ...gNotes, ...uNotes });
        }

        if (cats.includes('trips')) {
            const gT = parseJsonSafe(rawRead('athos-pilgrimage-plan-v1', 'guest'), null);
            const uT = readKey('athos-pilgrimage-plan-v1', null);
            if (gT && !uT) {
                writeKey('athos-pilgrimage-plan-v1', gT, 'trips');
                count++;
            }
        }

        emitAccountChanged('guest-import');
        return { ok: true, imported: count };
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', updateHeaderAccountUI);
    } else {
        updateHeaderAccountUI();
    }

    // Boot observer silently ONLY when previous session hint exists (anonymous remains zero-network)
    if (authLoading) {
        bootAuthObserver();
    }

    window.addEventListener('online', () => {
        if (currentUser && readDirtySlots().length && rawRead('athos-firebase-sync-consent') === '1') {
            scheduleAutoSync(800);
        }
    });

    window.AthosAccount = {
        FIXED_SLOTS,
        loadFirebaseSdk,
        bootAuthObserver,
        signInWithGoogle,
        signOutUser,
        getScope: () => activeScope,
        getUid: () => currentUser?.uid || null,
        getUser: () => currentUser,
        getEpoch: () => epoch,
        isAuthLoading: () => authLoading,
        isSignedIn: () => Boolean(currentUser),
        isSharedDevice,
        setSharedDevice,
        getState: getScopeState,
        isStale: (capUid, capEpoch) => (capEpoch !== epoch || (currentUser?.uid || null) !== capUid || deletingUid === capUid),
        readKey,
        readRaw,
        writeKey,
        removeKey,
        clearScopeStorage,
        readDirtySlots,
        saveDirtySlots,
        markDirtySlot,
        clearDirtySlot,
        getSlotGens,
        clearDirtySlotIfGen,
        cancelPendingSync,
        scheduleAutoSync,
        registerSyncHandler: (fn) => { syncHandlerFn = fn; },
        setDeletingUid: (uidOrNull) => { deletingUid = uidOrNull; if (uidOrNull) cancelPendingSync(); },
        getGuestSummary,
        importGuestDataToCurrentAccount,
        subscribe: (fn) => { subscribers.add(fn); return () => subscribers.delete(fn); }
    };
    if (window.AthosPageNav) window.AthosPageNav.onMount('account-header', updateHeaderAccountUI);
    else (window.__ATHOS_MOUNTS = window.__ATHOS_MOUNTS || []).push(['account-header', updateHeaderAccountUI]);
})();
