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
        'athos-meal-plan-v1',
        'athos-parish-feeds-v1',
        'athos-gospel-vocab-v1',
        'athos-reading-paths-v1',
        'athos-offline-pack-v1',
        'athos-gpx-tracks-v1',
        'athos-profile-v1',
        'athos-family-feasts-v1',
        'athos-news-read-v1',
        'athos-pref-calendar',
        'athos-ws-revs-v1',
        'athos-ws-tombstones-v1',
        'athos-ws-synced-ids-v1',
        'athos-ws-data-gen-v1',
        'athos-firebase-sync-consent',
        'athos-ws-dirty-slots-v1',
        'athos-study-planner-v1',
        'athos-pantry-v1',
        'athos-feast-checklists-v1',
        'athos-pilgrimage-readiness-v1',
        'athos-analogion-prefs-v1',
        'athos-pilgrim-office-v1',
        'athos-byzantine-notebook-v1'
    ];

    // Keys that may be written without Google sign-in (device accessibility & public UI preference only)
    const GUEST_ALLOWED_KEYS = new Set([
        'athos-pref-calendar',
        'athos-workspace-prefs-v1',
        'athos-parish-feeds-v1',
        'athos-offline-pack-v1',
        'athos-analogion-prefs-v1'
    ]);

    const SESSION_HINT_KEY = 'athos-firebase-session-hint';
    const SHARED_DEV_KEY = 'athos-firebase-device-mode';

    let currentUser = null;
    let activeScope = 'guest'; // 'guest' or Firebase UID
    let epoch = 0;
    let authLoading = false;
    let authStatus = 'guest'; // guest | restoring | signed-in | offline-unverified | error
    let authErrorMessage = '';
    let sharedDeviceMode = false;
    let authSdkPromise = null;
    let fsSdkPromise = null;
    let authBootPromise = null;
    let syncHandlerFn = null;
    let autoSyncTimer = null;
    let deletingUid = null;
    let writePolicy = null;
    const slotGens = {};
    const subscribers = new Set();

    try {
        sharedDeviceMode = sessionStorage.getItem(SHARED_DEV_KEY) === '1' || localStorage.getItem(SHARED_DEV_KEY) === '1';
        authLoading = localStorage.getItem(SESSION_HINT_KEY) === '1' || sessionStorage.getItem(SESSION_HINT_KEY) === '1';
        if (authLoading) authStatus = 'restoring';
    } catch (e) {}

    function relToRoot(path) {
        return (document.body?.dataset.siteRoot || './') + String(path || '').replace(/^\/+/, '');
    }

    function isSharedDevice() {
        return sharedDeviceMode;
    }

    function applySharedDeviceTransition(nextMode, prevMode, fromCrossTab) {
        const migrated = [];
        if (nextMode !== prevMode && activeScope && activeScope !== 'guest') {
            const oldBackend = prevMode ? sessionStorage : localStorage;
            const newBackend = nextMode ? sessionStorage : localStorage;
            try {
                [...SCOPED_BASE_KEYS, 'athos-ws-dirty-slots-v1'].forEach((bk) => {
                    const k = scopedKeyName(bk, activeScope);
                    const v = oldBackend.getItem(k);
                    if (v !== null) {
                        newBackend.setItem(k, v);
                        migrated.push({ k, v });
                    }
                });
                migrated.forEach(({ k }) => {
                    try { oldBackend.removeItem(k); } catch (e) {}
                });
            } catch (err) {
                // Rollback partial migration if destination storage fails (Section 14)
                migrated.forEach(({ k }) => {
                    try { newBackend.removeItem(k); } catch (e) {}
                });
                return { ok: false, error: 'Αδυναμία μεταφοράς δεδομένων συνεδρίας (περιορισμός αποθήκευσης browser).' };
            }
        }
        sharedDeviceMode = nextMode;
        if (!fromCrossTab) {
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
        emitAccountChanged(fromCrossTab ? 'cross-tab-device-mode' : 'device-mode');
        return { ok: true, mode: sharedDeviceMode };
    }

    function setSharedDevice(enabled, opts) {
        const nextMode = Boolean(enabled);
        const prevMode = sharedDeviceMode;
        const fromCrossTab = Boolean(opts?.fromCrossTab);
        if (currentUser && !fromCrossTab && nextMode !== prevMode) {
            const capUid = currentUser.uid;
            const capEpoch = epoch;
            const authLoader = window.AthosAccount?.loadFirebaseAuthSdk || loadFirebaseAuthSdk;
            const persistencePromise = authLoader()
                .then(({ auth, authMod }) => authMod.setPersistence(
                    auth,
                    nextMode ? authMod.browserSessionPersistence : authMod.browserLocalPersistence
                ).then(() => ({ auth, authMod })))
                .then(({ auth, authMod }) => {
                    if (capEpoch !== epoch || currentUser?.uid !== capUid) return false;
                    const res = applySharedDeviceTransition(nextMode, sharedDeviceMode, false);
                    if (!res.ok) {
                        authMod.setPersistence(
                            auth,
                            prevMode ? authMod.browserSessionPersistence : authMod.browserLocalPersistence
                        ).catch(() => {});
                        emitAccountChanged('device-mode-error');
                        return false;
                    }
                    return true;
                })
                .catch((err) => {
                    try {
                        window.dispatchEvent(new CustomEvent('athos:device-mode-error', {
                            detail: { message: err?.message || 'persistence-failed' }
                        }));
                    } catch (e) {}
                    emitAccountChanged('device-mode-error');
                    return false;
                });
            return { ok: true, pending: true, mode: prevMode, persistencePromise };
        }
        const res = applySharedDeviceTransition(nextMode, prevMode, fromCrossTab);
        if (!res.ok) return res;
        return { ok: true, mode: sharedDeviceMode, persistencePromise: Promise.resolve(true) };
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
        if ((activeScope || 'guest') === 'guest' && !GUEST_ALLOWED_KEYS.has(baseKey)) {
            return fallback;
        }
        const raw = rawRead(baseKey);
        if (raw === null) return fallback;
        try {
            return JSON.parse(raw);
        } catch (e) {
            return raw;
        }
    }

    function readRaw(baseKey) {
        if ((activeScope || 'guest') === 'guest' && !GUEST_ALLOWED_KEYS.has(baseKey)) {
            return null;
        }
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

    function registerWritePolicy(policy) {
        writePolicy = policy && typeof policy === 'object' ? policy : null;
    }

    function writeKey(baseKey, val, dirtySlot, scopeOverride) {
        const sc = scopeOverride || activeScope || 'guest';
        // Central auth guard: block ALL personal writes for unauthenticated guest
        if (sc === 'guest' && !GUEST_ALLOWED_KEYS.has(baseKey)) {
            return { ok: false, error: 'login-required' };
        }
        if (deletingUid && sc === deletingUid && !scopeOverride) {
            return { ok: false, error: 'account-deleting' };
        }
        let effectiveDirtySlot = dirtySlot;
        if (writePolicy?.registry && (!scopeOverride || scopeOverride === activeScope)) {
            const reg = writePolicy.registry[baseKey];
            const isInternalSystem = baseKey === 'athos-offline-pack-v1' || baseKey.startsWith('athos-live-v1:');
            if (!reg && !isInternalSystem && !GUEST_ALLOWED_KEYS.has(baseKey)) {
                return { ok: false, error: 'unregistered-key' };
            }
            if (reg?.localOnly) {
                effectiveDirtySlot = null;
            } else if (reg?.slot && effectiveDirtySlot !== undefined && effectiveDirtySlot !== null && effectiveDirtySlot !== reg.slot) {
                return { ok: false, error: 'invalid-slot' };
            }
        }
        const k = scopedKeyName(baseKey, sc);
        const backend = storageBackendForScope(sc);
        const strVal = typeof val === 'string' ? val : JSON.stringify(val);
        const res = safeSetBackend(backend, k, strVal);
        if (res.ok && typeof writePolicy?.onWrite === 'function') {
            try { writePolicy.onWrite(baseKey, val, effectiveDirtySlot, sc); } catch (e) {}
        }
        if (res.ok && effectiveDirtySlot && FIXED_SLOTS.includes(effectiveDirtySlot) && sc !== 'guest' && !deletingUid && sc === activeScope) {
            markDirtySlot(effectiveDirtySlot);
            scheduleAutoSync();
        }
        return res;
    }

    function removeKey(baseKey, scopeOverride) {
        const sc = scopeOverride || activeScope || 'guest';
        if (sc === 'guest' && !GUEST_ALLOWED_KEYS.has(baseKey) && !scopeOverride) return;
        if (deletingUid && sc === deletingUid && !scopeOverride) return;
        const k = scopedKeyName(baseKey, sc);
        try { storageBackendForScope(sc).removeItem(k); } catch (e) {}
        try { localStorage.removeItem(k); } catch (e) {}
        try { sessionStorage.removeItem(k); } catch (e) {}
    }

    async function purgeScopeOfflineData(scope) {
        if (!scope || scope === 'guest') return true;
        let idbOk = true;
        try {
            if ('indexedDB' in window) {
                idbOk = await new Promise((resolve) => {
                    try {
                        const req = window.indexedDB.open('athos-offline-v1', 1);
                        req.onerror = () => resolve(false);
                        req.onblocked = () => resolve(false);
                        req.onsuccess = () => {
                            const db = req.result;
                            try {
                                if (!db.objectStoreNames.contains('packs')) {
                                    db.close();
                                    resolve(true);
                                    return;
                                }
                                const tx = db.transaction('packs', 'readwrite');
                                tx.objectStore('packs').delete(`pack-${scope}`);
                                tx.oncomplete = () => { try { db.close(); } catch (e) {} resolve(true); };
                                tx.onerror = () => { try { db.close(); } catch (e) {} resolve(false); };
                                tx.onabort = () => { try { db.close(); } catch (e) {} resolve(false); };
                            } catch (e) {
                                try { db.close(); } catch (err) {}
                                resolve(false);
                            }
                        };
                    } catch (e) {
                        resolve(false);
                    }
                });
            }
        } catch (e) {
            idbOk = false;
        }
        let cacheOk = true;
        if ('caches' in window) {
            const safeScope = String(scope || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
            if (safeScope) {
                try { await caches.delete(`athos-pilgrim-pack-${safeScope}-v1`); } catch (e) { cacheOk = false; }
            }
            if (sharedDeviceMode) {
                try { await caches.delete('athos-pilgrim-pack-v1'); } catch (e) { cacheOk = false; }
            }
        }
        return idbOk && cacheOk;
    }

    function clearScopeStorage(uid) {
        if (!uid || uid === 'guest') return Promise.resolve(true);
        SCOPED_BASE_KEYS.forEach((bk) => {
            const k = scopedKeyName(bk, uid);
            try { sessionStorage.removeItem(k); } catch (e) {}
            try { localStorage.removeItem(k); } catch (e) {}
        });
        try { localStorage.removeItem(`athos-uid-${uid}:cloud`); } catch (e) {}
        if (uid === activeScope) resetSlotGens();
        const purgePromise = purgeScopeOfflineData(uid);
        try { window.dispatchEvent(new CustomEvent('athos:scope-cleared', { detail: { uid } })); } catch (e) {}
        return purgePromise;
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

    function resetSlotGens() {
        Object.keys(slotGens).forEach((k) => { delete slotGens[k]; });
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
            status: authStatus,
            errorMessage: authErrorMessage,
            sharedDevice: sharedDeviceMode,
            isSignedIn: Boolean(currentUser)
        };
    }

    function emitAccountChanged(reason) {
        const st = getScopeState();
        updateHeaderAccountUI();
        try {
            if ('serviceWorker' in navigator && navigator.serviceWorker?.controller) {
                navigator.serviceWorker.controller.postMessage({ type: 'SET_PACK_SCOPE', scope: activeScope });
            }
        } catch (e) {}
        subscribers.forEach((fn) => {
            try { fn(st, reason); } catch (e) {}
        });
        window.dispatchEvent(new CustomEvent('athos:account-changed', { detail: { ...st, reason } }));
        window.dispatchEvent(new CustomEvent('athos:library-updated'));
        window.dispatchEvent(new CustomEvent('athos:follows-updated'));
        window.dispatchEvent(new CustomEvent('athos:plan-updated'));
        window.dispatchEvent(new CustomEvent('athos:calendar-updated'));
        window.dispatchEvent(new CustomEvent('athos:feasts-updated'));
        window.dispatchEvent(new CustomEvent('athos:profile-updated'));
        window.dispatchEvent(new CustomEvent('athos:reading-updated'));
        window.dispatchEvent(new CustomEvent('athos:vocab-updated'));
        window.dispatchEvent(new CustomEvent('athos:meal-updated'));
    }

    function applySessionTransition(user, reason) {
        const nextUid = user?.uid || null;
        const nextScope = nextUid || 'guest';
        const changed = nextScope !== activeScope || authLoading || authStatus !== (nextUid ? 'signed-in' : 'guest');
        cancelPendingSync();
        epoch++;
        const prevUid = currentUser?.uid || null;

        if (prevUid && (!nextUid || prevUid !== nextUid) && sharedDeviceMode) {
            clearScopeStorage(prevUid);
        }

        if (nextScope !== activeScope) {
            resetSlotGens();
        }

        currentUser = user || null;
        activeScope = nextScope;
        authLoading = false;
        authErrorMessage = '';
        authStatus = nextUid ? 'signed-in' : 'guest';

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

    async function loadFirebaseAuthSdk() {
        if (authSdkPromise) return authSdkPromise;
        authSdkPromise = (async () => {
            try {
                const base = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VER}`;
                const [appMod, authMod] = await Promise.all([
                    import(`${base}/firebase-app.js`),
                    import(`${base}/firebase-auth.js`)
                ]);
                const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(FIREBASE_CONFIG);
                const auth = authMod.getAuth(app);
                return { app, auth, appMod, authMod };
            } catch (err) {
                authSdkPromise = null;
                throw err;
            }
        })();
        return authSdkPromise;
    }

    async function loadFirebaseFirestoreSdk() {
        if (fsSdkPromise) return fsSdkPromise;
        fsSdkPromise = (async () => {
            try {
                const authRes = await loadFirebaseAuthSdk();
                const base = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VER}`;
                const fsMod = await import(`${base}/firebase-firestore.js`);
                const db = fsMod.getFirestore(authRes.app);
                return { ...authRes, db, fsMod };
            } catch (err) {
                fsSdkPromise = null;
                throw err;
            }
        })();
        return fsSdkPromise;
    }

    function bootAuthObserver() {
        if (authBootPromise) return authBootPromise;
        authStatus = 'restoring';
        authLoading = true;
        updateHeaderAccountUI();
        authBootPromise = (async () => {
            try {
                const { auth, authMod } = await loadFirebaseAuthSdk();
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
                authBootPromise = null; // Allow retry later!
                authLoading = false;
                authStatus = navigator.onLine === false ? 'offline-unverified' : 'error';
                authErrorMessage = e?.code || e?.message || 'Αδυναμία φόρτωσης ελέγχου σύνδεσης.';
                emitAccountChanged(authStatus);
                return null;
            }
        })();
        return authBootPromise;
    }

    async function signInWithGoogle() {
        const { auth, authMod } = await loadFirebaseAuthSdk();
        const mode = sharedDeviceMode ? authMod.browserSessionPersistence : authMod.browserLocalPersistence;
        await authMod.setPersistence(auth, mode);
        const provider = new authMod.GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        bootAuthObserver();
        const cred = await authMod.signInWithPopup(auth, provider);
        return cred;
    }

    async function registerWithEmail(email, password, displayName) {
        const cleanEmail = String(email || '').trim();
        const cleanPass = String(password || '');
        if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            const err = new Error('Παρακαλούμε εισάγετε έγκυρη διεύθυνση email.');
            err.code = 'auth/invalid-email';
            throw err;
        }
        if (cleanPass.length < 6) {
            const err = new Error('Ο κωδικός πρόσβασης πρέπει να έχει τουλάχιστον 6 χαρακτήρες.');
            err.code = 'auth/weak-password';
            throw err;
        }
        const { auth, authMod } = await loadFirebaseAuthSdk();
        const mode = sharedDeviceMode ? authMod.browserSessionPersistence : authMod.browserLocalPersistence;
        await authMod.setPersistence(auth, mode);
        bootAuthObserver();
        const cred = await authMod.createUserWithEmailAndPassword(auth, cleanEmail, cleanPass);
        const cleanName = String(displayName || '').trim().slice(0, 48);
        if (cleanName && cred?.user && typeof authMod.updateProfile === 'function') {
            try { await authMod.updateProfile(cred.user, { displayName: cleanName }); } catch (e) {}
            applySessionTransition(cred.user, 'auth-signed-in');
        }
        return cred;
    }

    async function signInWithEmail(email, password) {
        const cleanEmail = String(email || '').trim();
        const cleanPass = String(password || '');
        if (!cleanEmail || !cleanPass) {
            const err = new Error('Συμπληρώστε email και κωδικό πρόσβασης.');
            err.code = 'auth/missing-credentials';
            throw err;
        }
        const { auth, authMod } = await loadFirebaseAuthSdk();
        const mode = sharedDeviceMode ? authMod.browserSessionPersistence : authMod.browserLocalPersistence;
        await authMod.setPersistence(auth, mode);
        bootAuthObserver();
        return authMod.signInWithEmailAndPassword(auth, cleanEmail, cleanPass);
    }

    async function sendPasswordReset(email) {
        const cleanEmail = String(email || '').trim();
        if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            const err = new Error('Εισάγετε πρώτα το email του λογαριασμού σας.');
            err.code = 'auth/invalid-email';
            throw err;
        }
        const { auth, authMod } = await loadFirebaseAuthSdk();
        return authMod.sendPasswordResetEmail(auth, cleanEmail);
    }

    function promptPasswordDialog(emailLabel) {
        return new Promise((resolve, reject) => {
            const dlg = document.createElement('dialog');
            dlg.className = 'athos-bottom-sheet auth-modal-dialog';
            dlg.innerHTML = `<div class="athos-sheet-head"><h3>Επιβεβαίωση Κωδικού</h3><button type="button" class="icon-btn" id="reauthCloseBtn" aria-label="Κλείσιμο">✕</button></div>`;
            const body = document.createElement('div');
            body.style.paddingTop = '0.5rem';
            const info = document.createElement('p');
            info.className = 'live-note';
            info.textContent = `Για λόγους ασφαλείας, πληκτρολογήστε τον κωδικό σας για ${emailLabel || 'τον λογαριασμό'}:`;
            const pwIn = document.createElement('input');
            pwIn.type = 'password';
            pwIn.autocomplete = 'current-password';
            pwIn.placeholder = 'Προσωπικός κωδικός πρόσβασης';
            pwIn.style.width = '100%';
            pwIn.style.marginTop = '0.65rem';
            const row = document.createElement('div');
            row.className = 'hero-cta-row';
            row.style.justifyContent = 'flex-start';
            row.style.marginTop = '0.85rem';
            const okBtn = document.createElement('button');
            okBtn.type = 'button';
            okBtn.className = 'btn-ecclesiastical';
            okBtn.textContent = 'Επιβεβαίωση';
            const cancelBtn = document.createElement('button');
            cancelBtn.type = 'button';
            cancelBtn.className = 'control-btn';
            cancelBtn.textContent = 'Ακύρωση';
            row.append(okBtn, cancelBtn);
            body.append(info, pwIn, row);
            dlg.append(body);
            document.body.append(dlg);
            let done = false;
            const finish = (val, isErr) => {
                if (done) return;
                done = true;
                if (dlg.open) dlg.close();
                dlg.remove();
                if (isErr) reject(new Error('auth/cancelled'));
                else resolve(val);
            };
            okBtn.addEventListener('click', () => finish(pwIn.value, false));
            pwIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') finish(pwIn.value, false); });
            cancelBtn.addEventListener('click', () => finish('', true));
            dlg.querySelector('#reauthCloseBtn')?.addEventListener('click', () => finish('', true));
            dlg.addEventListener('cancel', (e) => { e.preventDefault(); finish('', true); });
            if (typeof dlg.showModal === 'function') dlg.showModal();
            else dlg.setAttribute('open', '');
            pwIn.focus();
        });
    }

    async function reauthenticateCurrentUser() {
        const { auth, authMod } = await loadFirebaseAuthSdk();
        const user = auth?.currentUser || currentUser;
        if (!user) throw new Error('not-signed-in');
        const hasGoogle = Array.isArray(user.providerData)
            && user.providerData.some((p) => p?.providerId === 'google.com');
        if (hasGoogle || !user.email) {
            return authMod.reauthenticateWithPopup(user, new authMod.GoogleAuthProvider());
        }
        const pwd = await promptPasswordDialog(user.email);
        if (!pwd) throw new Error('auth/cancelled');
        const cred = authMod.EmailAuthProvider.credential(user.email, pwd);
        return authMod.reauthenticateWithCredential(user, cred);
    }

    async function signOutUser(opts) {
        cancelPendingSync();
        const prevUid = currentUser?.uid || null;
        try {
            localStorage.removeItem(SESSION_HINT_KEY);
            sessionStorage.removeItem(SESSION_HINT_KEY);
        } catch (e) {}
        if (!opts?.forceLocal) {
            const { auth, authMod } = await loadFirebaseAuthSdk();
            await authMod.signOut(auth); // Do NOT swallow network/SDK errors!
        } else {
            // Even on forceLocal, attempt background Firebase Auth signOut so persistence does not auto-restore on reload
            loadFirebaseAuthSdk().then(({ auth, authMod }) => authMod.signOut(auth)).catch(() => {});
        }
        if (prevUid && sharedDeviceMode) await clearScopeStorage(prevUid);
        applySessionTransition(null, opts?.forceLocal ? 'local-session-cleared' : 'explicit-logout');
    }

    function formatShortIdentity(user) {
        if (!user) return '';
        if (user.displayName) return user.displayName.split(/\s+/)[0].slice(0, 16);
        if (user.email) return user.email.split('@')[0].slice(0, 14);
        return 'Λογαριασμός';
    }

    function friendlyAuthError(err) {
        const code = err?.code || '';
        if (code === 'auth/popup-blocked') return 'Επιτρέψτε τα popups για τη σύνδεση Google.';
        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return 'Η σύνδεση ακυρώθηκε.';
        if (code === 'auth/email-already-in-use') return 'Υπάρχει ήδη λογαριασμός με αυτό το email. Δοκιμάστε «Σύνδεση με Email».';
        if (code === 'auth/invalid-email') return 'Μη έγκυρη διεύθυνση email.';
        if (code === 'auth/weak-password') return 'Ο κωδικός πρέπει να έχει τουλάχιστον 6 χαρακτήρες.';
        if (code === 'auth/user-not-found' || code === 'auth/wrong-password' || code === 'auth/invalid-credential') return 'Λανθασμένο email ή κωδικός πρόσβασης.';
        if (code === 'auth/too-many-requests') return 'Πολλές αποτυχημένες προσπάθειες. Δοκιμάστε ξανά σε λίγο.';
        if (code === 'auth/operation-not-allowed') return 'Η σύνδεση με email/κωδικό δεν έχει ενεργοποιηθεί ακόμη στο Firebase Auth.';
        if (code === 'auth/missing-credentials') return err?.message || 'Συμπληρώστε email και κωδικό.';
        if (code === 'auth/unauthorized-domain') return 'Μη εξουσιοδοτημένος τομέας (unauthorized-domain).';
        if (code === 'auth/network-request-failed') return 'Εκτός σύνδεσης ή πρόβλημα δικτύου.';
        return `Σφάλμα σύνδεσης (${code || err?.message || 'άγνωστο'}).`;
    }

    function openAuthModal(initialTab) {
        const existing = document.getElementById('athosAuthDialog');
        if (existing) existing.remove();

        const dlg = document.createElement('dialog');
        dlg.id = 'athosAuthDialog';
        dlg.className = 'athos-bottom-sheet auth-modal-dialog';

        let activeTab = initialTab === 'register' ? 'register' : 'login';

        const head = document.createElement('div');
        head.className = 'athos-sheet-head';
        const hTitle = document.createElement('h3');
        hTitle.textContent = 'Είσοδος & Εγγραφή Λογαριασμού';
        const closeB = document.createElement('button');
        closeB.type = 'button';
        closeB.className = 'icon-btn';
        closeB.textContent = '✕';
        closeB.setAttribute('aria-label', 'Κλείσιμο');
        head.append(hTitle, closeB);

        const body = document.createElement('div');
        body.style.paddingTop = '0.45rem';

        const gBtn = document.createElement('button');
        gBtn.type = 'button';
        gBtn.className = 'btn-ecclesiastical';
        gBtn.style.width = '100%';
        gBtn.textContent = 'Σύνδεση με Λογαριασμό Google';

        const sep = document.createElement('p');
        sep.className = 'muted-sub';
        sep.style.textAlign = 'center';
        sep.style.margin = '0.7rem 0 0.55rem';
        sep.textContent = '— ή με προσωπικό email & κωδικό —';

        const tabBar = document.createElement('div');
        tabBar.className = 'cal-toolbar';
        tabBar.style.justifyContent = 'center';
        tabBar.style.marginBottom = '0.75rem';
        const tabLoginBtn = document.createElement('button');
        tabLoginBtn.type = 'button';
        tabLoginBtn.className = 'control-btn';
        tabLoginBtn.textContent = 'Σύνδεση';
        const tabRegBtn = document.createElement('button');
        tabRegBtn.type = 'button';
        tabRegBtn.className = 'control-btn';
        tabRegBtn.textContent = 'Νέα Εγγραφή';
        tabBar.append(tabLoginBtn, tabRegBtn);

        const form = document.createElement('form');
        form.style.display = 'flex';
        form.style.flexDirection = 'column';
        form.style.gap = '0.55rem';

        const nameIn = document.createElement('input');
        nameIn.type = 'text';
        nameIn.placeholder = 'Όνομα εμφάνισης (προαιρετικό, π.χ. Γεώργιος)';
        nameIn.maxLength = 48;

        const emailIn = document.createElement('input');
        emailIn.type = 'email';
        emailIn.placeholder = 'Διεύθυνση email (οποιοσδήποτε πάροχος)';
        emailIn.required = true;
        emailIn.autocomplete = 'email';

        const passIn = document.createElement('input');
        passIn.type = 'password';
        passIn.placeholder = 'Κωδικός πρόσβασης (τουλάχιστον 6 χαρακτήρες)';
        passIn.required = true;
        passIn.minLength = 6;

        const pass2In = document.createElement('input');
        pass2In.type = 'password';
        pass2In.placeholder = 'Επιβεβαίωση κωδικού πρόσβασης';
        pass2In.minLength = 6;

        const submitBtn = document.createElement('button');
        submitBtn.type = 'submit';
        submitBtn.className = 'btn-ecclesiastical secondary';

        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'control-btn';
        resetBtn.textContent = 'Επαναφορά κωδικού (Email)';

        const statusMsg = document.createElement('p');
        statusMsg.className = 'live-note';
        statusMsg.setAttribute('role', 'status');

        form.append(nameIn, emailIn, passIn, pass2In, submitBtn, resetBtn, statusMsg);
        body.append(gBtn, sep, tabBar, form);
        dlg.append(head, body);
        document.body.append(dlg);

        function syncTab() {
            const isReg = activeTab === 'register';
            tabLoginBtn.setAttribute('aria-pressed', isReg ? 'false' : 'true');
            tabRegBtn.setAttribute('aria-pressed', isReg ? 'true' : 'false');
            nameIn.hidden = !isReg;
            pass2In.hidden = !isReg;
            pass2In.required = isReg;
            resetBtn.hidden = isReg;
            passIn.autocomplete = isReg ? 'new-password' : 'current-password';
            submitBtn.textContent = isReg ? 'Δημιουργία Λογαριασμού & Είσοδος' : 'Είσοδος με Email';
            statusMsg.textContent = '';
        }
        syncTab();

        tabLoginBtn.addEventListener('click', () => { activeTab = 'login'; syncTab(); });
        tabRegBtn.addEventListener('click', () => { activeTab = 'register'; syncTab(); });

        const closeDlg = () => {
            if (dlg.open) dlg.close();
            dlg.remove();
        };
        closeB.addEventListener('click', closeDlg);
        dlg.addEventListener('cancel', (e) => { e.preventDefault(); closeDlg(); });
        dlg.addEventListener('click', (e) => { if (e.target === dlg) closeDlg(); });

        gBtn.addEventListener('click', async () => {
            statusMsg.textContent = 'Άνοιγμα σύνδεσης Google…';
            try {
                await signInWithGoogle();
                closeDlg();
            } catch (err) {
                statusMsg.textContent = friendlyAuthError(err);
            }
        });

        resetBtn.addEventListener('click', async () => {
            statusMsg.textContent = 'Αποστολή email επαναφοράς…';
            try {
                await sendPasswordReset(emailIn.value);
                statusMsg.textContent = 'Εστάλη σύνδεσμος επαναφοράς κωδικού στο email σας (ελέγξτε και την ανεπιθύμητη αλληλογραφία).';
            } catch (err) {
                statusMsg.textContent = friendlyAuthError(err);
            }
        });

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (activeTab === 'register') {
                if (passIn.value !== pass2In.value) {
                    statusMsg.textContent = 'Οι δύο κωδικοί δεν ταιριάζουν.';
                    return;
                }
                statusMsg.textContent = 'Δημιουργία λογαριασμού…';
                try {
                    await registerWithEmail(emailIn.value, passIn.value, nameIn.value);
                    closeDlg();
                } catch (err) {
                    statusMsg.textContent = friendlyAuthError(err);
                }
            } else {
                statusMsg.textContent = 'Έλεγχος στοιχείων…';
                try {
                    await signInWithEmail(emailIn.value, passIn.value);
                    closeDlg();
                } catch (err) {
                    statusMsg.textContent = friendlyAuthError(err);
                }
            }
        });

        if (typeof dlg.showModal === 'function') dlg.showModal();
        else dlg.setAttribute('open', '');
    }

    function closeAccountMenu(restoreFocus) {
        const btn = document.getElementById('navAccountMenuBtn');
        const menu = document.getElementById('navAccountMenu');
        if (menu && !menu.hidden) {
            menu.hidden = true;
            if (btn) btn.setAttribute('aria-expanded', 'false');
            if (restoreFocus && btn) btn.focus();
        }
    }

    function updateHeaderAccountUI() {
        const controls = document.querySelector('.nav-controls');
        if (!controls) return;

        // Keep static workspace anchor updated as progressive enhancement fallback, hide in favor of integrated account menu button
        const staticLink = document.getElementById('navWorkspaceLink');
        if (staticLink) {
            staticLink.href = relToRoot('proskynitari/index.html');
            staticLink.hidden = true;
        }

        let wrap = document.getElementById('navAccountWrap');
        if (!wrap) {
            wrap = document.createElement('div');
            wrap.id = 'navAccountWrap';
            wrap.className = 'nav-account-wrap';

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.id = 'navAccountMenuBtn';
            btn.className = 'control-btn nav-workspace-btn';
            btn.setAttribute('aria-haspopup', 'menu');
            btn.setAttribute('aria-expanded', 'false');
            btn.setAttribute('aria-controls', 'navAccountMenu');

            const menu = document.createElement('div');
            menu.id = 'navAccountMenu';
            menu.className = 'account-popover';
            menu.setAttribute('role', 'menu');
            menu.hidden = true;

            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const open = menu.hidden;
                menu.hidden = !open;
                btn.setAttribute('aria-expanded', open ? 'true' : 'false');
            });

            document.addEventListener('click', (e) => {
                if (!wrap.contains(e.target)) closeAccountMenu(false);
            });
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') closeAccountMenu(true);
            });

            wrap.append(btn, menu);
            controls.prepend(wrap);
        }

        const btn = document.getElementById('navAccountMenuBtn');
        const menu = document.getElementById('navAccountMenu');
        if (!btn || !menu) return;

        // Set concise button icon + label (NO raw email/UID in tooltip/title!)
        const Ico = window.AthosIcons;
        let btnText = 'Σύνδεση';
        let btnTitle = 'Είσοδος στον λογαριασμό σας ή τοπική χρήση';
        if (authStatus === 'restoring') {
            btnText = 'Λογαριασμός…';
            btnTitle = 'Έλεγχος συνεδρίας';
        } else if (currentUser) {
            btnText = `${formatShortIdentity(currentUser)} ●`;
            btnTitle = 'Μενού λογαριασμού & συγχρονισμού';
        } else if (authStatus === 'offline-unverified') {
            btnText = 'Εκτός σύνδεσης';
            btnTitle = 'Αδύνατη η επαλήθευση εκτός δικτύου';
        } else if (authStatus === 'error') {
            btnText = 'Λογαριασμός !';
            btnTitle = 'Απαιτείται νέα δοκιμή σύνδεσης';
        }

        if (Ico) {
            Ico.setIconElement(btn, 'user', { size: 17, visibleText: btnText, label: btnTitle });
        } else {
            btn.textContent = btnText;
        }
        btn.title = btnTitle;

        menu.replaceChildren();
        const statusP = document.createElement('p');
        statusP.className = 'account-menu-status';
        const syncInf = window.AthosCore?.getSyncStatus?.();
        if (authStatus === 'restoring') {
            statusP.textContent = 'Ανάκτηση συνεδρίας Google…';
        } else if (currentUser) {
            statusP.textContent = `Συνδεδεμένος: ${formatShortIdentity(currentUser)} · ${syncInf?.text || 'Τοπικά'}`;
        } else if (authStatus === 'offline-unverified' || authStatus === 'error') {
            statusP.textContent = authErrorMessage || 'Μη επαληθευμένη συνεδρία (εκτός σύνδεσης).';
        } else {
            statusP.textContent = 'Επισκέπτης (Τοπική αποθήκευση)';
        }
        menu.append(statusP);

        const msgLine = document.createElement('p');
        msgLine.className = 'account-menu-feedback';
        msgLine.hidden = true;
        menu.append(msgLine);

        function addMenuLink(path, text) {
            const a = document.createElement('a');
            a.className = 'account-menu-item';
            a.setAttribute('role', 'menuitem');
            a.href = relToRoot(path);
            a.textContent = text;
            a.addEventListener('click', () => closeAccountMenu(false));
            menu.append(a);
        }

        function addMenuAction(text, onClick, isDanger) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = isDanger ? 'account-menu-item account-menu-danger' : 'account-menu-item';
            b.setAttribute('role', 'menuitem');
            b.textContent = text;
            b.addEventListener('click', onClick);
            menu.append(b);
        }

        if (!currentUser) {
            addMenuAction('Σύνδεση με Google', async () => {
                msgLine.hidden = false;
                msgLine.textContent = 'Άνοιγμα σύνδεσης Google…';
                try {
                    await signInWithGoogle();
                    closeAccountMenu(false);
                } catch (err) {
                    msgLine.textContent = friendlyAuthError(err);
                }
            });
            addMenuAction('Σύνδεση / Εγγραφή με Email', () => {
                closeAccountMenu(false);
                openAuthModal('login');
            });
            if (authStatus === 'offline-unverified' || authStatus === 'error') {
                addMenuAction('Επανάληψη ελέγχου συνεδρίας', () => { bootAuthObserver(); });
            }
            addMenuLink('aporrito/index.html', 'Πολιτική Απορρήτου');
        } else {
            addMenuLink('proskynitari/index.html#byzantineNotebookApp', 'Βυζαντινό Σημειωματάριο');
            addMenuLink('proskynitari/index.html#wsProfileApp', 'Το προφίλ μου');
            addMenuLink('proskynitari/index.html#wsPersonalCalApp', 'Το ημερολόγιό μου');
            addMenuLink('anagnostirio/index.html', 'Τα αποθηκευμένα μου');
            addMenuLink('proskynima/index.html', 'Τα προσκυνήματά μου');
            addMenuLink('anagnostirio/index.html#readingPathsBox', 'Η μελέτη μου');
            addMenuLink('proskynitari/index.html#wsHomeCustomizer', 'Ρυθμίσεις & εξατομίκευση');
            addMenuLink('proskynitari/index.html#privacy', 'Συγχρονισμός συσκευών & GDPR');
            if (rawRead('athos-firebase-sync-consent') === '1' && typeof syncHandlerFn === 'function') {
                addMenuAction('Συγχρονισμός τώρα', async () => {
                    msgLine.hidden = false;
                    msgLine.textContent = 'Συγχρονισμός με Cloud…';
                    await syncHandlerFn('push', { uid: currentUser?.uid, epoch });
                    const latest = window.AthosCore?.getSyncStatus?.();
                    msgLine.textContent = latest?.text || 'Ολοκληρώθηκε.';
                });
            }
            addMenuAction('Αποσύνδεση', async () => {
                try {
                    await signOutUser();
                    closeAccountMenu(false);
                } catch (err) {
                    msgLine.hidden = false;
                    msgLine.textContent = `Αποτυχία αποσύνδεσης δικτύου (${err?.code || 'offline'}).`;
                    addMenuAction('Εκκαθάριση μόνο τοπικής συνεδρίας', async () => {
                        try {
                            await signOutUser({ forceLocal: true });
                            closeAccountMenu(false);
                        } catch (e2) {
                            msgLine.hidden = false;
                            msgLine.textContent = e2?.message || 'Αποτυχία εκκαθάρισης τοπικής συνεδρίας.';
                        }
                    }, true);
                }
            }, true);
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
            const rawGBm = parseJsonSafe(rawRead('athos-library-v2', 'guest'), []);
            const gBm = Array.isArray(rawGBm) ? rawGBm : [];
            const rawUBm = readKey('athos-library-v2', []);
            const uBm = Array.isArray(rawUBm) ? rawUBm : [];
            if (gBm.length) {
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
                writeKey('athos-library-v2', merged.slice(0, 100), 'bookmarks');
            }
        }

        if (cats.includes('follows')) {
            const rawGM = parseJsonSafe(rawRead('athos-followed-monasteries-v1', 'guest'), []);
            const gM = Array.isArray(rawGM) ? rawGM : [];
            const rawUM = readKey('athos-followed-monasteries-v1', []);
            const uM = Array.isArray(rawUM) ? rawUM : [];
            if (gM.length) {
                const mergedM = Array.from(new Set([...uM, ...gM])).slice(0, 26);
                count += Math.max(0, mergedM.length - uM.length);
                writeKey('athos-followed-monasteries-v1', mergedM, 'follows');
            }
            const rawGF = parseJsonSafe(rawRead('athos-personal-feasts-v1', 'guest'), []);
            const gF = Array.isArray(rawGF) ? rawGF : [];
            const rawUF = readKey('athos-personal-feasts-v1', []);
            const uF = Array.isArray(rawUF) ? rawUF : [];
            if (gF.length) {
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
        if (authStatus === 'offline-unverified' || authStatus === 'error') {
            bootAuthObserver();
        }
        if (currentUser && readDirtySlots().length && rawRead('athos-firebase-sync-consent') === '1') {
            scheduleAutoSync(800);
        }
    });

    window.addEventListener('athos:sync-status', updateHeaderAccountUI);

    // Cross-tab synchronization of session hint & scoped edits (F-32: dispatch only the matching event)
    const STORAGE_EVENT_MAP = {
        'athos-library-v2': 'athos:library-updated',
        'athos-reader-bookmarks-v1': 'athos:library-updated',
        'athos-followed-monasteries-v1': 'athos:follows-updated',
        'athos-personal-feasts-v1': 'athos:feasts-updated',
        'athos-family-feasts-v1': 'athos:feasts-updated',
        'athos-news-read-v1': 'athos:follows-updated',
        'athos-my-map-v1': 'athos:follows-updated',
        'athos-my-map-notes-v1': 'athos:follows-updated',
        'athos-fav-churches-v1': 'athos:follows-updated',
        'athos-fav-recipes-v1': 'athos:meal-updated',
        'athos-meal-plan-v1': 'athos:meal-updated',
        'athos-pantry-v1': 'athos:meal-updated',
        'athos-pilgrimage-plan-v1': 'athos:plan-updated',
        'athos-trips-history-v1': 'athos:plan-updated',
        'athos-pilgrimage-readiness-v1': 'athos:plan-updated',
        'athos-pilgrim-office-v1': 'athos:plan-updated',
        'athos-personal-events-v1': 'athos:calendar-updated',
        'athos-personal-event-notes-v1': 'athos:calendar-updated',
        'athos-feast-checklists-v1': 'athos:calendar-updated',
        'athos-personal-collections-v1': 'athos:profile-updated',
        'athos-workspace-prefs-v1': 'athos:profile-updated',
        'athos-profile-v1': 'athos:profile-updated',
        'athos-pref-calendar': 'athos:profile-updated',
        'athos-reading-checkpoints-v1': 'athos:reading-updated',
        'athos-reading-paths-v1': 'athos:reading-updated',
        'athos-study-planner-v1': 'athos:reading-updated',
        'athos-analogion-prefs-v1': 'athos:reading-updated',
        'athos-gospel-vocab-v1': 'athos:vocab-updated',
        'athos-byzantine-notebook-v1': 'athos:notebook-updated'
    };

    const IGNORED_STORAGE_EVENTS = new Set([
        'athos-ws-revs-v1',
        'athos-ws-tombstones-v1',
        'athos-ws-synced-ids-v1',
        'athos-ws-data-gen-v1',
        'athos-ws-dirty-slots-v1',
        'athos-firebase-sync-consent',
        'athos-offline-pack-v1',
        'athos-live-v1:'
    ]);

    window.addEventListener('storage', (e) => {
        if (!e || !e.key) return;
        if (e.key === SESSION_HINT_KEY) {
            if (e.newValue === '1' && !currentUser) bootAuthObserver();
            else if (!e.newValue && currentUser) applySessionTransition(null, 'cross-tab-logout');
            return;
        }
        if (e.key === SHARED_DEV_KEY) {
            setSharedDevice(e.newValue === '1', { fromCrossTab: true });
            return;
        }
        if (e.key.startsWith('athos-')) {
            const isGuest = !activeScope || activeScope === 'guest';
            const expectedPrefix = isGuest ? '' : `athos-u-${activeScope}:`;
            const matchesActiveScope = isGuest
                ? !e.key.startsWith('athos-u-')
                : e.key.startsWith(expectedPrefix);
            if (!matchesActiveScope) return;
            const matchedBase = Object.keys(STORAGE_EVENT_MAP).find((bk) => e.key === bk || e.key === expectedPrefix + bk);
            if (matchedBase) {
                if (matchedBase === 'athos-workspace-prefs-v1' || matchedBase === 'athos-profile-v1') {
                    updateHeaderAccountUI();
                }
                window.dispatchEvent(new CustomEvent(STORAGE_EVENT_MAP[matchedBase], { detail: { key: e.key, source: 'cross-tab' } }));
                return;
            }
            const isIgnored = Array.from(IGNORED_STORAGE_EVENTS).some((bk) => e.key === bk || e.key.startsWith(bk) || e.key === expectedPrefix + bk);
            if (!isIgnored) {
                updateHeaderAccountUI();
            }
        }
    });

    function requireAuth(actionLabel) {
        if (currentUser && !deletingUid && activeScope === currentUser.uid) return true;
        window.dispatchEvent(new CustomEvent('athos:auth-required', {
            detail: { action: actionLabel || 'personal' }
        }));
        return false;
    }

    window.AthosAccount = {
        FIXED_SLOTS,
        SCOPED_BASE_KEYS,
        loadFirebaseAuthSdk,
        loadFirebaseFirestoreSdk,
        loadFirebaseSdk: loadFirebaseFirestoreSdk,
        bootAuthObserver,
        signInWithGoogle,
        registerWithEmail,
        signInWithEmail,
        sendPasswordReset,
        reauthenticateCurrentUser,
        openAuthModal,
        signOutUser,
        getScope: () => activeScope,
        getStatus: () => authStatus,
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
        resetSlotGens,
        clearDirtySlotIfGen,
        cancelPendingSync,
        scheduleAutoSync,
        registerWritePolicy,
        registerSyncHandler: (fn) => { syncHandlerFn = fn; },
        setDeletingUid: (uidOrNull) => { deletingUid = uidOrNull; if (uidOrNull) cancelPendingSync(); },
        getGuestSummary,
        importGuestDataToCurrentAccount,
        requireAuth,
        subscribe: (fn) => { subscribers.add(fn); return () => subscribers.delete(fn); }
    };
    if (window.AthosPageNav) window.AthosPageNav.onMount('account-header', updateHeaderAccountUI);
    else (window.__ATHOS_MOUNTS = window.__ATHOS_MOUNTS || []).push(['account-header', updateHeaderAccountUI]);
})();
