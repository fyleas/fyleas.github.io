/* ===== Το Προσκυνητάρι μου: Προσωπικός Χώρος, Συλλογές, Προσωπικό Ημερολόγιο, Checkpoints & Προαιρετικός Συγχρονισμός Firebase (Spark) ===== */
(function () {
    'use strict';

    const ctx = window.AthosContext;
    const lib = window.AthosLibrary;
    if (!ctx) return;

    const FIREBASE_SDK_VER = '13.4.0';
    const FIREBASE_CONFIG = {
        apiKey: 'AIzaSyDvFx5F65wVWs0eZKKDcvpDpau-4EiVYZI',
        authDomain: 'fyleas4.firebaseapp.com',
        projectId: 'fyleas4',
        storageBucket: 'fyleas4.firebasestorage.app',
        messagingSenderId: '606362130887',
        appId: '1:606362130887:web:c9db2f26a7c59665b421e2'
    };

    const KEYS = {
        prefs: 'athos-workspace-prefs-v1',
        feasts: 'athos-personal-feasts-v1',
        collections: 'athos-personal-collections-v1',
        reading: 'athos-reading-checkpoints-v1',
        tripsHistory: 'athos-trips-history-v1',
        sessionHint: 'athos-firebase-session-hint',
        deviceMode: 'athos-firebase-device-mode',
        syncConsent: 'athos-firebase-sync-consent'
    };

    const FIXED_SLOTS = ['preferences', 'bookmarks', 'follows', 'collections', 'reading', 'trips'];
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

    function safeReadJSON(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (e) {
            return fallback;
        }
    }

    function readPrefs() {
        const def = {
            calendar: ctx.getCal() || 'old',
            fontScale: 'normal',
            trackCheckpoints: false,
            homeOrder: ['clocks', 'calendars', 'spotlight', 'feasts', 'weather'],
            syncCategories: {
                preferences: true,
                bookmarks: true,
                follows: true,
                collections: true,
                reading: false,
                trips: false
            }
        };
        const saved = safeReadJSON(KEYS.prefs, null);
        if (!saved || typeof saved !== 'object') return def;
        return {
            calendar: ['old', 'new', 'both'].includes(saved.calendar) ? saved.calendar : def.calendar,
            fontScale: saved.fontScale === 'large' ? 'large' : 'normal',
            trackCheckpoints: Boolean(saved.trackCheckpoints),
            homeOrder: Array.isArray(saved.homeOrder) && saved.homeOrder.length ? saved.homeOrder : def.homeOrder,
            syncCategories: { ...def.syncCategories, ...(saved.syncCategories || {}) }
        };
    }

    function savePrefs(p) {
        const res = ctx.safeStorageSet(KEYS.prefs, JSON.stringify(p));
        applyGlobalPrefs(p);
        return res;
    }

    function applyGlobalPrefs(prefs) {
        const p = prefs || readPrefs();
        document.documentElement.classList.toggle('pref-large-font', p.fontScale === 'large');
        // Optional home section visibility / pinning without breaking anonymous layout
        const homeSection = qs('#today-athos .wrap');
        if (homeSection && Array.isArray(p.homeOrder)) {
            const slots = {
                clocks: qs('#today-athos .clocks-grid'),
                calendars: qs('#today-athos .dual-cal-grid'),
                spotlight: qs('#seasonalSpotlight')?.closest('.dual-cal-grid'),
                feasts: qs('#feastsCountdown'),
                weather: qs('#today-athos .weather-strip')
            };
            Object.entries(slots).forEach(([k, node]) => {
                if (node) node.hidden = !p.homeOrder.includes(k);
            });
        }
    }

    // ===== Reading & Audio Opt-In Checkpoints =====
    function readCheckpoints() {
        const d = safeReadJSON(KEYS.reading, null);
        return d && typeof d === 'object' ? d : { lastReading: null, lastAudio: null };
    }

    function writeCheckpoints(next) {
        ctx.safeStorageSet(KEYS.reading, JSON.stringify(next));
    }

    function initCheckpointsTracker() {
        const prefs = readPrefs();
        if (!prefs.trackCheckpoints) return;

        // Track clicked reading details cleanly (opt-in only)
        const readBox = qs('#readingsContainer');
        if (readBox) {
            readBox.addEventListener('toggle', (e) => {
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

        // Track audio checkpoint (debounced 5s, opt-in only)
        const audio = qs('#bgMusic') || qs('audio');
        if (audio) {
            let lastSavedSec = -1;
            const saveAudioPos = () => {
                if (!Number.isFinite(audio.currentTime) || audio.currentTime < 3) return;
                const sec = Math.floor(audio.currentTime);
                if (Math.abs(sec - lastSavedSec) < 5) return;
                lastSavedSec = sec;
                const cur = readCheckpoints();
                cur.lastAudio = {
                    title: 'Ἐξομολογεῖσθε τῷ Κυρίῳ (Ψαλμὸς ρλε΄)',
                    url: 'ymnologia/index.html',
                    seconds: sec,
                    duration: Number.isFinite(audio.duration) ? Math.floor(audio.duration) : 0
                };
                writeCheckpoints(cur);
            };
            audio.addEventListener('timeupdate', saveAudioPos);
            audio.addEventListener('pause', saveAudioPos);

            // Resume button when user visits ymnologia/ with saved timestamp
            if (window.location.pathname.includes('ymnologia')) {
                const cp = readCheckpoints().lastAudio;
                const card = qs('.reading-card');
                if (cp && cp.seconds > 5 && card && !qs('#resumeAudioBtn')) {
                    const m = Math.floor(cp.seconds / 60);
                    const s = String(cp.seconds % 60).padStart(2, '0');
                    const btn = createEl('button', 'control-btn', `Συνέχιση ακρόασης (${m}:${s}) ▶`);
                    btn.type = 'button';
                    btn.id = 'resumeAudioBtn';
                    btn.style.marginTop = '0.6rem';
                    btn.addEventListener('click', () => {
                        audio.currentTime = cp.seconds;
                        audio.play().catch(() => {});
                    });
                    card.append(btn);
                }
            }
        }
    }

    // ===== Header Account Pill (no network call unless hint exists) =====
    function injectHeaderAccountPill() {
        const controls = qs('.nav-controls');
        if (!controls || qs('#navWorkspaceLink')) return;
        const a = createEl('a', 'control-btn nav-workspace-btn', 'Προσκυνητάρι μου');
        a.id = 'navWorkspaceLink';
        a.href = relToRoot('proskynitari/index.html');
        if (localStorage.getItem(KEYS.sessionHint) === '1') {
            a.textContent = 'Προσκυνητάρι μου ●';
        }
        controls.prepend(a);
    }

    // ===== Personal Feasts (Calendar Helper) =====
    function readPersonalFeasts() {
        const arr = safeReadJSON(KEYS.feasts, []);
        return Array.isArray(arr) ? arr : [];
    }

    function savePersonalFeasts(arr) {
        return ctx.safeStorageSet(KEYS.feasts, JSON.stringify(arr.slice(0, 40)));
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

    // ===== Personal Collections (Folders) =====
    function readCollections() {
        const arr = safeReadJSON(KEYS.collections, null);
        if (Array.isArray(arr) && arr.length) return arr;
        return [
            { id: 'col-saints', name: 'Αγαπημένοι βίοι Αγίων & Εορτές', itemIds: [] },
            { id: 'col-patristic', name: 'Πατερικά & Βιβλικά αναγνώσματα', itemIds: [] },
            { id: 'col-athos', name: 'Μονές, Ύμνοι & Συνταγές', itemIds: [] }
        ];
    }

    function saveCollections(arr) {
        return ctx.safeStorageSet(KEYS.collections, JSON.stringify(arr.slice(0, 12)));
    }

    // ===== Lazy Firebase Manager (Spark Free Plan, Explicit Opt-In) =====
    let fbHandles = null;
    async function loadFirebaseSdk() {
        if (fbHandles) return fbHandles;
        const base = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VER}`;
        const [appMod, authMod, fsMod] = await Promise.all([
            import(`${base}/firebase-app.js`),
            import(`${base}/firebase-auth.js`),
            import(`${base}/firebase-firestore.js`)
        ]);
        const app = appMod.getApps?.().length ? appMod.getApps()[0] : appMod.initializeApp(FIREBASE_CONFIG);
        const auth = authMod.getAuth(app);
        const db = fsMod.getFirestore(app);
        fbHandles = { app, auth, db, authMod, fsMod };
        return fbHandles;
    }

    // ===== Main Workspace Dashboard (/proskynitari/) =====
    function initWorkspacePage() {
        const app = qs('#workspaceApp');
        if (!app) return;

        const authStatusEl = qs('#wsAuthStatus');
        const syncStatusEl = qs('#wsSyncStatus');
        const loginBtn = qs('#wsLoginBtn');
        const logoutBtn = qs('#wsLogoutBtn');
        const syncNowBtn = qs('#wsSyncNowBtn');
        const sharedDevCb = qs('#wsSharedDevice');
        const syncConsentCb = qs('#wsSyncConsent');
        const mergePreviewBox = qs('#wsMergePreview');
        const delCloudBtn = qs('#wsDeleteCloudBtn');
        const delAccBtn = qs('#wsDeleteAccountBtn');
        const exportAllBtn = qs('#wsExportAllBtn');
        const importAllBtn = qs('#wsImportAllBtn');
        const importAllFile = qs('#wsImportAllFile');

        let currentUser = null;

        function setSyncBadge(txt) {
            if (syncStatusEl) syncStatusEl.textContent = txt;
        }

        function localSnapshotForUpload() {
            const prefs = readPrefs();
            const bm = lib ? lib.read().map((x) => ({
                id: x.id, type: x.type, title: x.title, url: x.url || '',
                civilDate: x.civilDate || '', calendar: x.calendar || '', source: x.source || ''
                // Note: personal freeform notes kept strictly local unless explicit JSON backup!
            })).slice(0, 100) : [];
            const monis = safeReadJSON('athos-followed-monasteries-v1', []);
            const feasts = readPersonalFeasts().slice(0, 40);
            const cols = readCollections().slice(0, 12);
            const cp = readCheckpoints();
            const trip = safeReadJSON('athos-pilgrimage-plan-v1', null);
            const tripHist = safeReadJSON(KEYS.tripsHistory, []);
            return {
                preferences: { calendar: prefs.calendar, fontScale: prefs.fontScale, trackCheckpoints: prefs.trackCheckpoints, homeOrder: prefs.homeOrder, syncCategories: prefs.syncCategories },
                bookmarks: { items: bm },
                follows: { monasteries: monis, feasts },
                collections: { folders: cols },
                reading: { lastReading: cp.lastReading || null, lastAudio: cp.lastAudio || null },
                trips: { currentTrip: trip ? { arrival: trip.arrival, departure: trip.departure, monis: trip.monis || [] } : null, history: tripHist }
            };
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
            const monCount = safeReadJSON('athos-followed-monasteries-v1', []).length;
            const feastCount = readPersonalFeasts().length;
            const trip = safeReadJSON('athos-pilgrimage-plan-v1', null);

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
                    kicker: 'Προσωπική Συλλογή',
                    title: `${bmCount} Αποθηκευμένα · ${monCount} Μονές · ${feastCount} Εορτές`,
                    body: 'Αποθηκευμένα αναγνώσματα, πατερικές παραπομπές, Μονές και προσωπικές εορτές.',
                    href: 'anagnostirio/index.html',
                    cta: 'Προσωπική Βιβλιοθήκη →'
                },
                {
                    kicker: 'Επόμενο Προσκύνημα',
                    title: trip?.arrival ? `${ctx.formatGreekDate(trip.arrival, false)} – ${ctx.formatGreekDate(trip.departure || trip.arrival, false)}` : 'Χωρίς ενεργό πρόγραμμα',
                    body: trip?.monis?.length ? `Επιλεγμένες Μονές: ${trip.monis.slice(0, 4).join(', ')}` : 'Οργανώστε ημερομηνίες, Μονές και offline πακέτο.',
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
            if (summaryEl) summaryEl.textContent = `${list.length} επιλεγμένες εορτές (αποθηκευμένες τοπικά).`;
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
                    const opt0 = new Option('+ Προσθήκη αποθηκευμένου στοιχείου...', '');
                    sel.append(opt0);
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
                    // Export ONLY public links & titles, NO private user notes!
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

        function renderPrefsUI() {
            const prefs = readPrefs();
            const calSel = qs('#wsPrefCal');
            const fontSel = qs('#wsPrefFont');
            if (calSel) calSel.value = prefs.calendar;
            if (fontSel) fontSel.value = prefs.fontScale;
            document.querySelectorAll('[data-ws-home-sec]').forEach((cb) => {
                cb.checked = prefs.homeOrder.includes(cb.dataset.wsHomeSec);
            });
            document.querySelectorAll('[data-ws-sync-cat]').forEach((cb) => {
                cb.checked = Boolean(prefs.syncCategories[cb.dataset.wsSyncCat]);
            });
        }

        // Firebase Cloud Sync Actions (strict fixed paths + Spark budget)
        async function syncWithFirestore(mode) {
            if (!currentUser) {
                setSyncBadge('Δεν υπάρχει συνδεδεμένος λογαριασμός — παραμένει σε τοπική λειτουργία.');
                return;
            }
            if (localStorage.getItem(KEYS.syncConsent) !== '1') {
                setSyncBadge('Συνδεδεμένος λογαριασμός — ο συγχρονισμός cloud είναι ανενεργός (ενεργοποιήστε το πλαίσιο συγκατάθεσης).');
                return;
            }
            setSyncBadge('Επικοινωνία με Cloud Firestore…');
            try {
                const { db, fsMod } = await loadFirebaseSdk();
                const snap = localSnapshotForUpload();
                const prefs = readPrefs();
                const uid = currentUser.uid;
                const enabledSlots = FIXED_SLOTS.filter((slot) => prefs.syncCategories[slot] !== false);

                if (mode === 'pull' || mode === 'preview') {
                    const cloudData = {};
                    await Promise.all(enabledSlots.map(async (slot) => {
                        const ref = fsMod.doc(db, 'users', uid, 'state', slot);
                        const dSnap = await fsMod.getDoc(ref);
                        if (dSnap.exists()) cloudData[slot] = dSnap.data();
                    }));
                    // Cache per UID locally so account switching stays isolated
                    ctx.safeStorageSet(`athos-uid-${uid}:cloud`, JSON.stringify(cloudData));
                    const foundCount = Object.keys(cloudData).length;
                    if (mode === 'preview' && foundCount > 0 && mergePreviewBox) {
                        mergePreviewBox.hidden = false;
                        mergePreviewBox.textContent = `Βρέθηκαν ${foundCount} συγχρονισμένες κατηγορίες στο cloud για αυτόν τον λογαριασμό. Πατήστε «Συγχρονισμός Τώρα» για ένωση/ενημέρωση ή κρατήστε τα τοπικά σας δεδομένα.`;
                    } else if (foundCount > 0) {
                        // Safe merge: add cloud bookmarks/follows/feasts without erasing local notes
                        if (cloudData.bookmarks?.items && lib) {
                            cloudData.bookmarks.items.forEach((it) => lib.save(it));
                        }
                        if (cloudData.follows?.monasteries) {
                            const curM = safeReadJSON('athos-followed-monasteries-v1', []);
                            ctx.safeStorageSet('athos-followed-monasteries-v1', JSON.stringify(Array.from(new Set([...curM, ...cloudData.follows.monasteries])).slice(0, 26)));
                            window.dispatchEvent(new CustomEvent('athos:follows-updated'));
                        }
                        if (cloudData.follows?.feasts) {
                            const curF = readPersonalFeasts();
                            const seenF = new Set(curF.map((x) => `${x.mmdd}|${x.cal}`));
                            const merged = [...curF, ...cloudData.follows.feasts.filter((x) => !seenF.has(`${x.mmdd}|${x.cal}`))];
                            savePersonalFeasts(merged);
                        }
                        renderDashboardSummary();
                        renderPersonalFeastsUI();
                    }
                    setSyncBadge(`Συγχρονίστηκε ✓ (ανάγνωση ${foundCount} ενοτήτων από Firestore).`);
                    return;
                }

                // Upload enabled fixed slots with bounded revision + serverTimestamp
                let written = 0;
                for (const slot of enabledSlots) {
                    const ref = fsMod.doc(db, 'users', uid, 'state', slot);
                    await fsMod.setDoc(ref, {
                        schemaVersion: 2,
                        revision: 1,
                        updatedAt: fsMod.serverTimestamp(),
                        ...snap[slot]
                    }, { merge: true });
                    written++;
                }
                setSyncBadge(`Συγχρονισμένο ✓ (${written} κατηγορίες ενημερώθηκαν στο Firestore).`);
            } catch (err) {
                const code = err?.code || '';
                if (code === 'permission-denied' || String(err?.message).includes('Missing or insufficient permissions')) {
                    setSyncBadge('Το Cloud Firestore έχει ενεργό προστατευτικό κανόνα deny-all (permission-denied). Δημοσιεύστε το αρχείο firestore.rules στο Firebase Console του fyleas4 για να ενεργοποιηθεί ο συγχρονισμός.');
                } else {
                    setSyncBadge(`Τοπική λειτουργία (ο συγχρονισμός cloud δεν ολοκληρώθηκε: ${code || err?.message || 'offline'}).`);
                }
            }
        }

        function updateAuthUI(user) {
            currentUser = user;
            if (loginBtn) loginBtn.hidden = Boolean(user);
            if (logoutBtn) logoutBtn.hidden = !user;
            if (delCloudBtn) delCloudBtn.hidden = !user;
            if (delAccBtn) delAccBtn.hidden = !user;
            if (user) {
                try { localStorage.setItem(KEYS.sessionHint, '1'); } catch (e) {}
                if (authStatusEl) authStatusEl.textContent = `Συνδεδεμένος λογαριασμός Google: ${user.email || user.uid} (UID: ${user.uid})`;
                syncWithFirestore('preview');
            } else {
                try { localStorage.removeItem(KEYS.sessionHint); } catch (e) {}
                if (mergePreviewBox) mergePreviewBox.hidden = true;
                if (authStatusEl) authStatusEl.textContent = 'Λειτουργία επισκέπτη (Τοπική αποθήκευση στον browser σας — δεν απαιτείται σύνδεση).';
                setSyncBadge('Τοπικά μόνο.');
            }
            injectHeaderAccountPill();
        }

        async function bootAuthObserver() {
            try {
                const { auth, authMod } = await loadFirebaseSdk();
                authMod.onAuthStateChanged(auth, (user) => updateAuthUI(user));
            } catch (e) {
                if (authStatusEl) authStatusEl.textContent = 'Τοπική λειτουργία (το Firebase SDK δεν είναι προσβάσιμο εκτός σύνδεσης).';
            }
        }

        // Event Bindings
        if (loginBtn) {
            loginBtn.addEventListener('click', async () => {
                if (authStatusEl) authStatusEl.textContent = 'Άνοιγμα σύνδεσης Google…';
                try {
                    const { auth, authMod } = await loadFirebaseSdk();
                    const mode = sharedDevCb?.checked ? authMod.browserSessionPersistence : authMod.browserLocalPersistence;
                    await authMod.setPersistence(auth, mode);
                    const provider = new authMod.GoogleAuthProvider();
                    provider.setCustomParameters({ prompt: 'select_account' });
                    await authMod.signInWithPopup(auth, provider);
                } catch (err) {
                    if (authStatusEl) authStatusEl.textContent = `Σφάλμα σύνδεσης Google: ${err?.code || err?.message}`;
                }
            });
        }

        logoutBtn?.addEventListener('click', async () => {
            try {
                const prevUid = currentUser?.uid;
                const { auth, authMod } = await loadFirebaseSdk();
                await authMod.signOut(auth);
                if (prevUid) try { localStorage.removeItem(`athos-uid-${prevUid}:cloud`); } catch (e) {}
                updateAuthUI(null);
            } catch (e) {}
        });

        if (syncConsentCb) {
            syncConsentCb.checked = localStorage.getItem(KEYS.syncConsent) === '1';
            syncConsentCb.addEventListener('change', () => {
                ctx.safeStorageSet(KEYS.syncConsent, syncConsentCb.checked ? '1' : '0');
                setSyncBadge(syncConsentCb.checked ? 'Ο συγχρονισμός cloud ενεργοποιήθηκε (πατήστε «Συγχρονισμός Τώρα»).' : 'Ο συγχρονισμός cloud απενεργοποιήθηκε — τα δεδομένα μένουν τοπικά.');
            });
        }

        syncNowBtn?.addEventListener('click', () => syncWithFirestore('push'));

        delCloudBtn?.addEventListener('click', async () => {
            if (!currentUser) return;
            setSyncBadge('Διαγραφή συγχρονισμένων εγγράφων Firestore…');
            try {
                const { auth, db, authMod, fsMod } = await loadFirebaseSdk();
                await authMod.reauthenticateWithPopup(auth.currentUser, new authMod.GoogleAuthProvider());
                for (const slot of FIXED_SLOTS) {
                    await fsMod.deleteDoc(fsMod.doc(db, 'users', currentUser.uid, 'state', slot));
                }
                setSyncBadge('Όλα τα 6 συγχρονισμένα έγγραφα διαγράφηκαν από το cloud (τα τοπικά δεδομένα παραμένουν).');
            } catch (err) {
                setSyncBadge(`Δεν ολοκληρώθηκε η διαγραφή cloud: ${err?.code || err?.message}`);
            }
        });

        delAccBtn?.addEventListener('click', async () => {
            if (!currentUser) return;
            if (!window.confirm('Οριστική διαγραφή όλων των συγχρονισμένων δεδομένων και του λογαριασμού Firebase Auth;')) return;
            try {
                const { auth, db, authMod, fsMod } = await loadFirebaseSdk();
                await authMod.reauthenticateWithPopup(auth.currentUser, new authMod.GoogleAuthProvider());
                const uid = auth.currentUser.uid;
                for (const slot of FIXED_SLOTS) {
                    await fsMod.deleteDoc(fsMod.doc(db, 'users', uid, 'state', slot)).catch(() => {});
                }
                await authMod.deleteUser(auth.currentUser);
                try { localStorage.removeItem(`athos-uid-${uid}:cloud`); localStorage.removeItem(KEYS.sessionHint); } catch (e) {}
                updateAuthUI(null);
                if (authStatusEl) authStatusEl.textContent = 'Ο λογαριασμός και τα δεδομένα cloud διαγράφηκαν οριστικά.';
            } catch (err) {
                setSyncBadge(`Σφάλμα διαγραφής λογαριασμού: ${err?.code || err?.message}`);
            }
        });

        // Personal Feasts form
        qs('#wsAddFeastBtn')?.addEventListener('click', () => {
            const t = (qs('#wsFeastTitle')?.value || '').trim();
            const dRaw = (qs('#wsFeastMmdd')?.value || '').trim();
            const c = qs('#wsFeastCal')?.value === 'old' ? 'old' : 'new';
            if (!t || !/^\d{2}-\d{2}$/.test(dRaw)) return;
            const cur = readPersonalFeasts();
            cur.unshift({ id: `${dRaw}-${c}`, title: t.slice(0, 90), mmdd: dRaw, cal: c });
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

        // Personal Collections form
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

        // Global Prefs + Home Customization
        qs('#wsTrackCheckpoints')?.addEventListener('change', (e) => {
            const p = readPrefs();
            p.trackCheckpoints = Boolean(e.target.checked);
            savePrefs(p);
            renderResumeUI();
        });
        qs('#wsSavePrefsBtn')?.addEventListener('click', () => {
            const p = readPrefs();
            const calVal = qs('#wsPrefCal')?.value;
            const fontVal = qs('#wsPrefFont')?.value;
            if (calVal) { p.calendar = calVal; ctx.setState({ calendar: calVal }); }
            if (fontVal) p.fontScale = fontVal;
            p.homeOrder = Array.from(document.querySelectorAll('[data-ws-home-sec]:checked')).map((c) => c.dataset.wsHomeSec);
            document.querySelectorAll('[data-ws-sync-cat]').forEach((cb) => {
                p.syncCategories[cb.dataset.wsSyncCat] = cb.checked;
            });
            savePrefs(p);
            setSyncBadge('Οι προτιμήσεις αποθηκεύτηκαν τοπικά στον browser.');
        });

        // Full GDPR JSON Export / Import
        exportAllBtn?.addEventListener('click', () => {
            const payload = {
                schemaVersion: '2.0',
                exportedAt: new Date().toISOString(),
                privacyNotice: 'Εξαγωγή προσωπικών δεδομένων — περιέχει ιδιωτικές σημειώσεις και επιλογές.',
                library: lib ? lib.read() : [],
                followedMonasteries: safeReadJSON('athos-followed-monasteries-v1', []),
                personalFeasts: readPersonalFeasts(),
                collections: readCollections(),
                preferences: readPrefs(),
                checkpoints: readCheckpoints(),
                tripPlan: safeReadJSON('athos-pilgrimage-plan-v1', null)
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
                if (Array.isArray(data.followedMonasteries)) ctx.safeStorageSet('athos-followed-monasteries-v1', JSON.stringify(data.followedMonasteries.slice(0, 26)));
                if (Array.isArray(data.personalFeasts)) savePersonalFeasts(data.personalFeasts);
                if (Array.isArray(data.collections)) saveCollections(data.collections);
                if (data.preferences) savePrefs(data.preferences);
                renderDashboardSummary();
                renderPersonalFeastsUI();
                renderCollectionsUI();
                renderPrefsUI();
                setSyncBadge('Εισήχθησαν επιτυχώς τα δεδομένα από το αντίγραφο JSON.');
            } catch (err) {
                setSyncBadge('Μη έγκυρο αρχείο αντιγράφου JSON.');
            }
            importAllFile.value = '';
        });

        renderDashboardSummary();
        renderPersonalFeastsUI();
        renderCollectionsUI();
        renderResumeUI();
        renderPrefsUI();

        // Lazy boot Firebase auth observer ONLY if signed-in session hint exists (keeps anonymous visits zero-network)
        if (localStorage.getItem(KEYS.sessionHint) === '1') {
            bootAuthObserver();
        }
    }

    applyGlobalPrefs();
    injectHeaderAccountPill();
    initCheckpointsTracker();
    initWorkspacePage();
})();
