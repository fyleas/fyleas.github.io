/* ===== Το Προσκυνητάρι μου: Απομονωμένος Προσωπικός Χώρος, Διαμόρφωση Αρχικής, Προσωπικό Ημερολόγιο & Αυτόματος Συγχρονισμός Firebase (Spark) ===== */
(function () {
    'use strict';

    const ctx = window.AthosContext;
    const lib = window.AthosLibrary;
    const acc = window.AthosAccount;
    const core = window.AthosCore;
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
        eventNotes: 'athos-personal-event-notes-v1',
        byzantineNotebook: 'athos-byzantine-notebook-v1'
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

    function haversineKm(lat1, lon1, lat2, lon2) {
        var R = 6371, dLat = (lat2 - lat1) * Math.PI / 180, dLon = (lon2 - lon1) * Math.PI / 180;
        var a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
        return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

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

    let wsAbort = null;
    let wsCityAbort = null;
    const wsUnsubs = [];

    function cleanupWorkspace() {
        if (wsAbort) {
            wsAbort.abort();
            wsAbort = null;
        }
        if (wsCityAbort) {
            try { wsCityAbort.abort(); } catch (e) {}
            wsCityAbort = null;
        }
        while (wsUnsubs.length) {
            const unsub = wsUnsubs.pop();
            try { if (typeof unsub === 'function') unsub(); } catch (e) {}
        }
    }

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

    const CURATED_SHORTCUTS = [
        { url: 'imerologio/index.html', label: 'Εορτολόγιο' },
        { url: 'akolouthies/index.html', label: 'Εκκλ. Ακολουθίες' },
        { url: 'mones/index.html', label: 'Ιερές Μονές' },
        { url: 'anagnostirio/index.html', label: 'Αναγνωστήριο' },
        { url: 'imerologio/anagnosmata/index.html', label: 'Αναγνώσματα' },
        { url: 'proskynima/index.html', label: 'Προσκύνημα' },
        { url: 'topothesia/index.html', label: 'Ναοί & Τοποθεσία' },
        { url: 'syntages/index.html', label: 'Νηστίσιμες Συνταγές' },
        { url: 'index.html', label: 'Αρχική' }
    ];
    const DEFAULT_SHORTCUTS = ['imerologio/index.html', 'akolouthies/index.html', 'mones/index.html', 'anagnostirio/index.html'];

    function getDefaultPrefs() {
        return core?.getDefaultPrefs ? core.getDefaultPrefs() : {
            calendar: ctx.getCal() || 'old',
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
                preferences: true, bookmarks: true, follows: true, collections: true,
                profile: false, calendar: false, reading: false, trips: false
            }
        };
    }

    function readProfile() {
        if (core?.readProfile) return core.readProfile();
        return { firstName: '', locality: null, interests: [], confirmedFeast: null };
    }

    function saveProfile(nextProf, syncDirty) {
        if (core?.saveProfile) return core.saveProfile(nextProf, syncDirty);
        return { ok: false, error: 'core-unavailable', profile: readProfile() };
    }

    function renderHomePersonalSummary() {
        const host = qs('#homePersonalSummary');
        if (!host) return;
        // Require sign-in (and finished auth restoration) for personalized home summary; clear children on auth loss
        if (!acc.isSignedIn() || acc.isAuthLoading?.()) {
            host.replaceChildren();
            host.hidden = true;
            return;
        }
        const prof = readProfile();
        const cp = readCheckpoints();
        const prefs = readPrefs();
        const trip = window.AthosPlan ? window.AthosPlan.getPlan() : readScopedJSON('athos-pilgrimage-plan-v1', null);
        const todayK = ctx.athensDateKey(new Date());
        const nextOccs = window.AthosPersonalCalendar ? window.AthosPersonalCalendar.getOccurrencesInRange(todayK, ctx.shiftCivilKey(todayK, 14)) : [];
        const hasTrip = Boolean(trip && (trip.placeIds?.length || trip.arrival));
        const allPlaces = window.ATHOS_PLACES?.places || [];
        const mapState = readScopedJSON(KEYS.myMap, { visited: [], want: [] }) || { visited: [], want: [] };
        const visitedSet = new Set(Array.isArray(mapState.visited) ? mapState.visited : []);

        host.hidden = false;
        host.replaceChildren();
        const title = prof.firstName ? `Το Προσκυνητάρι του/της ${prof.firstName}` : 'Το Προσκυνητάρι μου · Γρήγορες Ενέργειες';
        host.append(createEl('span', 'hub-card-kicker', title));
        const grid = createEl('div', 'hub-grid');
        grid.style.marginTop = '0.5rem';

        if (prof.confirmedFeast) {
            const c = createEl('article', 'hub-card');
            c.append(createEl('span', 'hub-card-kicker', 'Η Ονομαστική μου Εορτή'));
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

        const INTEREST_ROUTES = [
            { keys: ['psalms', 'ψαλτική', 'ύμνοι', 'psalm'], title: 'Ψηφιακό Αναλόγιο (Ύμνοι & Τυπικό)', href: 'analogio/index.html', kicker: 'Βάσει ενδιαφέροντος · Ψαλτική' },
            { keys: ['patristics', 'πατερικά', 'ευαγγέλιο'], title: 'Ευαγγέλιο 1904 & Πατέρες', href: 'evangelio/index.html', kicker: 'Βάσει ενδιαφέροντος · Πατερικά' },
            { keys: ['fasting', 'νηστεία', 'συνταγές'], title: 'Νηστειολόγιο & Αγιορείτικες Συνταγές', href: 'syntages/index.html', kicker: 'Βάσει ενδιαφέροντος · Νηστεία' },
            { keys: ['pilgrimage', 'προσκύνημα', 'monasteries'], title: 'Σχεδιαστής Προσκυνήματος & Μονοπάτια', href: 'proskynima/index.html', kicker: 'Βάσει ενδιαφέροντος · Προσκύνημα' }
        ];
        const profInterests = new Set((prof.interests || []).map((x) => String(x || '').toLowerCase()));
        const matchedInterest = INTEREST_ROUTES.find((r) => r.keys.some((k) => profInterests.has(k)));
        if (matchedInterest) {
            const c = createEl('article', 'hub-card');
            c.append(createEl('span', 'hub-card-kicker', matchedInterest.kicker));
            c.append(createEl('h3', '', matchedInterest.title));
            const aInt = createEl('a', 'hub-card-link', 'Άνοιγμα →');
            aInt.href = relToRoot(matchedInterest.href);
            c.append(aInt);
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

        // Action-First Card 1: «Οι Επισκέψεις μου» (inline toggle updating athos-my-map-v1.visited)
        {
            const followedIds = readScopedJSON('athos-followed-monasteries-v1', []);
            const seedIds = Array.from(new Set([
                ...(Array.isArray(followedIds) ? followedIds : []),
                ...(Array.isArray(trip?.placeIds) ? trip.placeIds : []),
                'moni-01', 'moni-02', 'moni-03', 'moni-04', 'moni-05'
            ])).slice(0, 5);
            const fallbackNames = {
                'moni-01': 'Μεγίστη Λαύρα',
                'moni-02': 'Μονή Βατοπαιδίου',
                'moni-03': 'Μονή Ιβήρων',
                'moni-04': 'Μονή Χιλανδαρίου',
                'moni-05': 'Μονή Διονυσίου'
            };
            const visitCard = createEl('article', 'hub-card');
            visitCard.id = 'homeVisitsCard';
            const visCountInSeed = seedIds.filter((id) => visitedSet.has(id)).length;
            visitCard.append(createEl('span', 'hub-card-kicker', `Οι Επισκέψεις μου · ${visCountInSeed}/${seedIds.length} (Σύνολο: ${visitedSet.size})`));
            const ul = createEl('div', 'ws-layer-row');
            ul.style.flexDirection = 'column';
            ul.style.alignItems = 'flex-start';
            ul.style.gap = '0.25rem';
            seedIds.forEach((pid) => {
                const pl = allPlaces.find((x) => x.id === pid);
                const lbl = createEl('label', 'layer-check');
                const cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.dataset.visitPlaceId = pid;
                cb.checked = visitedSet.has(pid);
                cb.addEventListener('change', () => {
                    if (!acc.requireAuth('save-visit')) {
                        cb.checked = !cb.checked;
                        return;
                    }
                    const curMap = readScopedJSON(KEYS.myMap, { visited: [], want: [] }) || { visited: [], want: [] };
                    const vSet = new Set(Array.isArray(curMap.visited) ? curMap.visited : []);
                    if (cb.checked) vSet.add(pid);
                    else vSet.delete(pid);
                    const res = acc.writeKey(KEYS.myMap, { visited: Array.from(vSet).slice(0, 35), want: Array.isArray(curMap.want) ? curMap.want.slice(0, 35) : [] }, 'follows');
                    if (!res || !res.ok) {
                        cb.checked = !cb.checked;
                        return;
                    }
                    window.dispatchEvent(new CustomEvent('athos:follows-updated'));
                    renderHomePersonalSummary();
                });
                lbl.append(cb, ' ', pl?.name || fallbackNames[pid] || pid);
                ul.append(lbl);
            });
            visitCard.append(ul);
            const mapA = createEl('a', 'hub-card-link', 'Χάρτης & Ναοί →');
            mapA.href = relToRoot('topothesia/index.html');
            visitCard.append(mapA);
            grid.append(visitCard);
        }

        // Action-First Card 2: «Οι Συντομεύσεις μου» (persisted prefs.shortcuts + inline selector)
        {
            const scCard = createEl('article', 'hub-card');
            scCard.id = 'homeShortcutsCard';
            const pinned = Array.isArray(prefs.shortcuts) && prefs.shortcuts.length ? prefs.shortcuts : [...DEFAULT_SHORTCUTS];
            scCard.append(createEl('span', 'hub-card-kicker', 'Οι Συντομεύσεις μου'));
            const linksRow = createEl('div', 'hero-cta-row');
            linksRow.style.justifyContent = 'flex-start';
            linksRow.style.gap = '0.35rem';
            pinned.slice(0, 5).forEach((u) => {
                const meta = CURATED_SHORTCUTS.find((x) => x.url === u);
                if (!meta) return;
                const a = createEl('a', 'control-btn mini-save-btn', meta.label);
                a.href = relToRoot(meta.url);
                linksRow.append(a);
            });
            const editBtn = createEl('button', 'control-btn mini-save-btn', 'Προσαρμογή');
            editBtn.type = 'button';
            const picker = createEl('div', 'ws-layer-row');
            picker.hidden = true;
            picker.style.marginTop = '0.45rem';
            CURATED_SHORTCUTS.filter((x) => x.url !== 'index.html').forEach((sc) => {
                const lbl = createEl('label', 'layer-check');
                const cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.dataset.shortcutUrl = sc.url;
                cb.checked = pinned.includes(sc.url);
                cb.addEventListener('change', () => {
                    const curP = readPrefs();
                    const nextSet = new Set(Array.isArray(curP.shortcuts) ? curP.shortcuts : []);
                    if (cb.checked) {
                        if (nextSet.size >= 5) { cb.checked = false; return; }
                        nextSet.add(sc.url);
                    } else if (nextSet.size > 1) {
                        nextSet.delete(sc.url);
                    } else {
                        cb.checked = true;
                        return;
                    }
                    curP.shortcuts = Array.from(nextSet).slice(0, 5);
                    savePrefs(curP);
                    renderHomePersonalSummary();
                });
                lbl.append(cb, ' ', sc.label);
                picker.append(lbl);
            });
            editBtn.addEventListener('click', () => {
                picker.hidden = !picker.hidden;
                editBtn.setAttribute('aria-expanded', String(!picker.hidden));
            });
            scCard.append(linksRow, editBtn, picker);
            grid.append(scCard);
        }

        // Action-First Card 3: «Η Μελέτη μου» (athos-reading-paths-v1 progress + next step link)
        {
            const studyCard = createEl('article', 'hub-card');
            studyCard.id = 'homeStudyCard';
            const rPaths = readScopedJSON('athos-reading-paths-v1', {});
            const doneMap = rPaths && typeof rPaths === 'object' ? rPaths : {};
            const sevenSteps = [
                { id: '7d-1', title: '1η Ημ.: Όσιος Αθανάσιος ο Αθωνίτης', url: 'mones/moni-01/index.html' },
                { id: '7d-2', title: '2η Ημ.: Όσιος Πέτρος ο Αθωνίτης', url: 'synaxari/index.html' },
                { id: '7d-3', title: '3η Ημ.: Άγιος Γρηγόριος ο Παλαμάς', url: 'pneumatikos-logos/index.html' },
                { id: '7d-4', title: '4η Ημ.: Όσιος Νικόδημος & Φιλοκαλία', url: 'vivliothiki/index.html' },
                { id: '7d-5', title: '5η Ημ.: Όσιος Σιλουανός ο Αθωνίτης', url: 'mones/moni-19/index.html' },
                { id: '7d-6', title: '6η Ημ.: Άγιος Παΐσιος ο Αγιορείτης', url: 'mones/moni-06/index.html' },
                { id: '7d-7', title: '7η Ημ.: Ψαλμός ρλε΄ & Ιστορικός Άτλας', url: 'agion-oros/index.html' }
            ];
            const done7 = sevenSteps.filter((s) => Boolean(doneMap[s.id])).length;
            const nextStep = sevenSteps.find((s) => !doneMap[s.id]) || sevenSteps[0];
            studyCard.append(createEl('span', 'hub-card-kicker', `Η Μελέτη μου · Κύκλος 7 ημ. (${done7}/7)`));
            studyCard.append(createEl('h3', '', done7 >= 7 ? 'Ολοκληρώθηκε ο 7ήμερος κύκλος!' : `Επόμενο: ${nextStep.title}`));
            const row = createEl('div', 'hero-cta-row');
            row.style.justifyContent = 'flex-start';
            const goNext = createEl('a', 'control-btn mini-save-btn', done7 >= 7 ? 'Αναγνωστήριο →' : 'Άνοιγμα επόμενου →');
            goNext.href = relToRoot(done7 >= 7 ? 'anagnostirio/index.html#readingPathsBox' : nextStep.url);
            const allPathsA = createEl('a', 'hub-card-link', 'Όλοι οι Κύκλοι →');
            allPathsA.href = relToRoot('anagnostirio/index.html#readingPathsBox');
            row.append(goNext, allPathsA);
            studyCard.append(row);
            grid.append(studyCard);
        }

        // Feature 1: «Πρωινός Κανόνας» — Morning Routine Card (liturgical season detection)
        {
            var yr = Number(todayK.slice(0, 4));
            var pascha = ctx.orthodoxPaschaCivil(yr);
            var diffFromPascha = ctx.diffCivilDays(pascha, todayK);
            var seasonLabel = '';
            var seasonContent = '';
            var calDateKey = prefs.calendar === 'new' ? todayK : ctx.civilToJulianKey(todayK);
            var mmCal = Number(calDateKey.slice(5, 7));
            var ddCal = Number(calDateKey.slice(8, 10));

            if (diffFromPascha >= -48 && diffFromPascha <= -9) {
                seasonLabel = 'Μεγάλη Τεσσαρακοστή';
                seasonContent = 'Ευχή Αγίου Εφραίμ · Ημερήσιο Κάθισμα Ψαλτηρίου';
            } else if (diffFromPascha >= -8 && diffFromPascha <= -1) {
                seasonLabel = 'Αγία και Μεγάλη Εβδομάδα';
                seasonContent = 'Ακολουθίες Μεγάλης Εβδομάδας · Αναγνώσματα ημέρας';
            } else if (diffFromPascha >= 0 && diffFromPascha <= 38) {
                seasonLabel = 'Πεντηκοστάριο';
                seasonContent = 'Χριστός Ανέστη · Αναγνώσματα ημέρας';
            } else if (diffFromPascha >= 39 && diffFromPascha <= 49) {
                seasonLabel = 'Περίοδος Αναλήψεως & Πεντηκοστής';
                seasonContent = 'Πεντηκοστάριο · Αναγνώσματα ημέρας';
            } else if ((mmCal === 11 && ddCal >= 15) || (mmCal === 12 && ddCal <= 24)) {
                seasonLabel = 'Νηστεία Χριστουγέννων';
                seasonContent = 'Άγιος ημέρας · Απόστολος & Ευαγγέλιο · Νηστεία';
            } else if (mmCal === 8 && ddCal >= 1 && ddCal <= 14) {
                seasonLabel = 'Νηστεία Δεκαπενταυγούστου';
                seasonContent = 'Άγιος ημέρας · Απόστολος & Ευαγγέλιο · Νηστεία';
            } else {
                seasonLabel = 'Τακτική Περίοδος';
                seasonContent = 'Άγιος ημέρας · Απόστολος & Ευαγγέλιο';
            }

            var morningCard = createEl('article', 'hub-card');
            morningCard.append(createEl('span', 'hub-card-kicker', 'Πρωινός Κανόνας · ' + seasonLabel));
            morningCard.append(createEl('h3', '', seasonContent));
            var morningLink = createEl('a', 'hub-card-link', 'Αναγνώσματα Ημέρας →');
            morningLink.href = relToRoot('imerologio/anagnosmata/index.html?date=' + todayK + '&calendar=' + (prefs.calendar === 'new' ? 'new' : 'old'));
            morningCard.append(morningLink);
            grid.append(morningCard);
        }

        // Feature 2: «Family Feast Chain» — Upcoming family feasts within 14 days
        {
            var famFeasts = readScopedJSON(KEYS.familyFeasts, []);
            if (Array.isArray(famFeasts) && famFeasts.length) {
                var upcomingFam = [];
                for (var fi = 0; fi < famFeasts.length; fi++) {
                    var ff = famFeasts[fi];
                    if (!ff.mmdd) continue;
                    var nxtFam = computeNextFeastDate({ mmdd: ff.mmdd, cal: ff.cal || 'new' });
                    if (nxtFam.daysAway >= 0 && nxtFam.daysAway <= 14) {
                        upcomingFam.push({ label: ff.label, daysAway: nxtFam.daysAway, civil: nxtFam.civil });
                    }
                }
                if (upcomingFam.length) {
                    upcomingFam.sort(function(a, b) { return a.daysAway - b.daysAway; });
                    var famCard = createEl('article', 'hub-card');
                    famCard.append(createEl('span', 'hub-card-kicker', 'Εβδομαδιαίες Οικογενειακές Εορτές'));
                    var nextFamItem = upcomingFam[0];
                    var famDaysTxt = nextFamItem.daysAway === 0 ? 'Σήμερα' : nextFamItem.daysAway === 1 ? 'Αύριο' : 'Σε ' + nextFamItem.daysAway + ' ημέρες';
                    famCard.append(createEl('h3', '', nextFamItem.label + ' (' + famDaysTxt + ')'));
                    if (upcomingFam.length > 1) {
                        famCard.append(createEl('p', 'muted-sub', 'Ακόμη ' + (upcomingFam.length - 1) + ' εορτές τις επόμενες 14 ημέρες'));
                    }
                    var famLink = createEl('a', 'hub-card-link', 'Κάρτα Εορτής →');
                    famLink.href = relToRoot('kartes/index.html?title=' + encodeURIComponent(nextFamItem.label));
                    famCard.append(famLink);
                    grid.append(famCard);
                }
            }
        }

        // Feature 3: «Pilgrimage Countdown» — Days remaining, monasteries selected, planner link
        if (hasTrip && trip.arrival) {
            var daysToTrip = ctx.diffCivilDays(todayK, trip.arrival);
            var tripStage = 'none';
            if (daysToTrip > 0) tripStage = 'preparing';
            else if (daysToTrip === 0 || (trip.departure && todayK <= trip.departure)) tripStage = 'active';

            if (tripStage !== 'none' && daysToTrip > 0) {
                var countdownCard = createEl('article', 'hub-card');
                var monCount = trip.placeIds ? trip.placeIds.length : 0;
                countdownCard.append(createEl('span', 'hub-card-kicker', 'Αντίστροφη Μέτρηση Προσκυνήματος'));
                countdownCard.append(createEl('h3', '', daysToTrip + ' ημέρες απομένουν'));
                countdownCard.append(createEl('p', 'muted-sub', monCount + ' επιλεγμένες Ιερές Μονές'));
                var countdownLink = createEl('a', 'hub-card-link', 'Σχεδιαστής Προσκυνήματος →');
                countdownLink.href = relToRoot('proskynima/index.html');
                countdownCard.append(countdownLink);
                grid.append(countdownCard);
            }
        }

        // Feature 4: «Πνευματικό Ημερολόγιο» (Journey Breadcrumbs)
        {
            const libList = window.AthosLibrary?.list?.() || readScopedJSON('athos-library-v2', []);
            const bookmarksCount = Array.isArray(libList) ? libList.length : 0;
            const pathsObj = readScopedJSON('athos-reading-paths-v1', {});
            const pathsDone = pathsObj && typeof pathsObj === 'object' ? Object.keys(pathsObj).length : 0;
            const vocabList = readScopedJSON('athos-gospel-vocab-v1', []);
            const vocabCount = Array.isArray(vocabList) ? vocabList.length : 0;
            const visitedList = readScopedJSON(KEYS.myMap, { visited: [] })?.visited || [];
            const visitedCount = Array.isArray(visitedList) ? visitedList.length : 0;

            if (bookmarksCount > 0 || pathsDone > 0 || vocabCount > 0 || visitedCount > 0) {
                const journeyCard = createEl('article', 'hub-card');
                journeyCard.id = 'homeJourneyCard';
                journeyCard.append(createEl('span', 'hub-card-kicker', 'Η Πνευματική μου Πορεία'));
                journeyCard.append(createEl('p', 'muted-sub', `${bookmarksCount} αποθηκευμένα · ${pathsDone} ενότητες μελέτης · ${vocabCount} λέξεις Ευαγγελίου · ${visitedCount}/20 Μονές`));
                const journeyLink = createEl('a', 'hub-card-link', 'Το Προσκυνητάρι μου →');
                journeyLink.href = relToRoot('proskynitari/index.html');
                journeyCard.append(journeyLink);
                grid.append(journeyCard);
            }
        }

        host.append(grid);
    }

    function readPrefs() {
        return core?.readPrefs ? core.readPrefs() : getDefaultPrefs();
    }

    function savePrefs(p, markSync) {
        if (core?.savePrefs) return core.savePrefs(p, markSync);
        const res = acc.writeKey(KEYS.prefs, p, markSync === false ? null : 'preferences');
        if (!res || !res.ok) return { ok: false, error: res?.error || 'Αποτυχία αποθήκευσης προτιμήσεων.' };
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
        if (!acc.isSignedIn()) return { ok: false, error: 'login-required' };
        return acc.writeKey(KEYS.reading, next, 'reading');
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
        let capUid = acc.getUid();
        let capEpoch = acc.getEpoch();
        let lastSavedSec = -1;

        const readBox = qs('#readingsContainer') || qs('#synaxariDayContent') || qs('#evangelioApp') || qs('.reading-card');
        if (readBox && !readBox.dataset.cpBound) {
            readBox.dataset.cpBound = '1';
            wsUnsubs.push(() => { delete readBox.dataset.cpBound; });
            readBox.addEventListener('toggle', (e) => {
                if (!readPrefs().trackCheckpoints || acc.isStale(capUid, capEpoch)) return;
                const det = e.target;
                if (det && det.tagName === 'DETAILS' && det.open && !det.classList.contains('pta-citations')) {
                    const title = det.querySelector('summary')?.textContent?.trim();
                    if (!title) return;
                    const baseRel = resolveSiteRelUrl(window.location.search || '');
                    const anchor = det.id ? `#${det.id}` : '';
                    const cur = readCheckpoints();
                    cur.lastReading = {
                        title: title.slice(0, 140),
                        url: `${baseRel}${anchor}`,
                        date: ctx.getDate(),
                        updatedAt: new Date().toISOString().slice(0, 10)
                    };
                    writeCheckpoints(cur);
                }
            }, { capture: true, signal: wsAbort?.signal });
        }

        const audios = Array.from(document.querySelectorAll('audio'));
        if (!audios.length) return;
        const primaryAudio = qs('.reading-card audio') || qs('#bgMusic') || audios[0];
        const normTrackId = (el) => {
            const raw = el.dataset.trackId || el.getAttribute('src') || 'ymnos-psalm-135';
            return String(raw).split('/').pop().split('?')[0] || 'ymnos-psalm-135';
        };
        const defaultTrackTitle = (primaryAudio.dataset.trackTitle
            || qs('.reading-card h2, .reading-card h1')?.textContent?.trim()
            || 'Ἐξομολογεῖσθε τῷ Κυρίῳ (Ψαλμὸς ρλε΄)').slice(0, 140);
        const trackPageUrl = resolveSiteRelUrl(window.location.search || '');
        const lastSavedByTrack = new Map();

        audios.forEach((audioEl) => {
            if (audioEl.dataset.cpAudioBound) return;
            audioEl.dataset.cpAudioBound = '1';
            wsUnsubs.push(() => { delete audioEl.dataset.cpAudioBound; });
            const tId = normTrackId(audioEl);
            const elTrackTitle = (audioEl.dataset.trackTitle
                || audioEl.closest('.reading-card, .hub-card, article')?.querySelector('h2, h3, h1')?.textContent?.trim()
                || defaultTrackTitle).slice(0, 140);
            const saveAudioPos = (forceReset) => {
                if (!readPrefs().trackCheckpoints || acc.isStale(capUid, capEpoch)) return;
                if (forceReset) {
                    const cur = readCheckpoints();
                    if (cur.lastAudio && (!cur.lastAudio.trackId || cur.lastAudio.trackId === tId)) {
                        cur.lastAudio = { ...cur.lastAudio, seconds: 0 };
                        writeCheckpoints(cur);
                    }
                    lastSavedByTrack.set(tId, 0);
                    return;
                }
                if (!Number.isFinite(audioEl.currentTime) || audioEl.currentTime < 3) return;
                if (Number.isFinite(audioEl.duration) && audioEl.duration > 10 && audioEl.currentTime >= audioEl.duration - 2) return;
                const sec = Math.floor(audioEl.currentTime);
                const prevSec = lastSavedByTrack.get(tId) || 0;
                if (Math.abs(sec - prevSec) < 8) return;
                lastSavedByTrack.set(tId, sec);
                const cur = readCheckpoints();
                cur.lastAudio = {
                    trackId: tId,
                    title: elTrackTitle,
                    url: trackPageUrl,
                    seconds: sec,
                    duration: Number.isFinite(audioEl.duration) ? Math.floor(audioEl.duration) : 0
                };
                writeCheckpoints(cur);
            };
            audioEl.addEventListener('timeupdate', () => saveAudioPos(false), { signal: wsAbort?.signal });
            audioEl.addEventListener('pause', () => saveAudioPos(false), { signal: wsAbort?.signal });
            audioEl.addEventListener('ended', () => saveAudioPos(true), { signal: wsAbort?.signal });
        });

        function renderResumeAudioBtn() {
            const oldBtn = qs('#resumeAudioBtn');
            if (oldBtn) oldBtn.remove();
            if (!readPrefs().trackCheckpoints) return;
            const cp = readCheckpoints().lastAudio;
            const hostCard = qs('.reading-card') || primaryAudio.closest('.player-inline-wrap, .planner-card, section .wrap');
            const pTrackId = normTrackId(primaryAudio);
            const matchesTrack = cp && cp.seconds > 5 && (!cp.trackId || cp.trackId === pTrackId || audios.some((a) => normTrackId(a) === cp.trackId));
            if (matchesTrack && hostCard) {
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

        renderResumeAudioBtn();
        wsUnsubs.push(acc.subscribe(() => {
            capUid = acc.getUid();
            capEpoch = acc.getEpoch();
            lastSavedSec = -1;
            renderResumeAudioBtn();
        }));
    }

    // ===== Personal Feasts =====
    function readPersonalFeasts() {
        const arr = readScopedJSON(KEYS.feasts, []);
        return Array.isArray(arr) ? arr : [];
    }

    function savePersonalFeasts(arr) {
        if (!acc.requireAuth('save-feasts')) return { ok: false, error: 'login-required' };
        const res = acc.writeKey(KEYS.feasts, arr.slice(0, 40), 'follows');
        if (!res || !res.ok) return { ok: false, error: res?.error || 'Αποτυχία αποθήκευσης εορτών.' };
        return res;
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

    function buildAnnualEcclesiasticalIcs(entries, yearsSpan) {
        const list = Array.isArray(entries) ? entries : [];
        if (!list.length) return '';
        const span = Math.max(1, Math.min(3, Number(yearsSpan) || 2));
        const todayK = ctx.athensDateKey(new Date());
        const baseYr = Number(todayK.slice(0, 4)) || new Date().getFullYear();
        const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
        const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Agioritiko Proskynima//Annual Ecclesiastical//EL', 'CALSCALE:GREGORIAN'];
        const seenUid = new Set();

        for (let yOff = 0; yOff < span; yOff++) {
            const yr = baseYr + yOff;
            list.forEach((f) => {
                if (!f || !f.mmdd) return;
                const cal = f.cal === 'old' ? 'old' : 'new';
                const civil = cal === 'old' ? ctx.julianToCivilKey(`${yr}-${f.mmdd}`) : `${yr}-${f.mmdd}`;
                if (!ctx.isValidDateKey?.(civil) || civil < todayK) return;
                const d1 = civil.replace(/-/g, '');
                const d2 = ctx.shiftCivilKey(civil, 1).replace(/-/g, '');
                const uid = `athos-annual-${yr}-${String(f.id || d1).replace(/[^a-zA-Z0-9_-]/g, '')}-${cal}@fyleas.github.io`;
                if (seenUid.has(uid)) return;
                seenUid.add(uid);
                lines.push(
                    'BEGIN:VEVENT',
                    `UID:${uid}`,
                    `DTSTAMP:${stamp}`,
                    `DTSTART;VALUE=DATE:${d1}`,
                    `DTEND;VALUE=DATE:${d2}`,
                    `SUMMARY:${String(f.title || '').replace(/[,;\\]/g, ' ')}`,
                    `DESCRIPTION:${cal === 'old' ? 'Παλαιό Ιουλιανό (Αγιορείτικο)' : 'Νέο Ημερολόγιο'} — Ετήσιο Εκκλησιαστικό Ημερολόγιο`,
                    'END:VEVENT'
                );
            });
        }
        lines.push('END:VCALENDAR');
        return seenUid.size ? (lines.join('\r\n') + '\r\n') : '';
    }

    function collectAnnualEcclesiasticalEntries() {
        const out = [];
        const personal = readPersonalFeasts();
        const family = readScopedJSON(KEYS.familyFeasts, []);
        const prof = readProfile();
        const followed = readScopedJSON('athos-followed-monasteries-v1', []);
        const edges = Array.isArray(window.ATHOS_RELATIONSHIPS?.edges) ? window.ATHOS_RELATIONSHIPS.edges : [];
        const places = window.ATHOS_PLACES?.places || [];

        (Array.isArray(personal) ? personal : []).forEach((f) => out.push({ id: f.id, title: f.title, mmdd: f.mmdd, cal: f.cal || 'new' }));
        (Array.isArray(family) ? family : []).forEach((f) => out.push({ id: `fam-${f.id || f.mmdd}`, title: `${f.label || f.title || 'Οικογενειακή εορτή'}`, mmdd: f.mmdd, cal: f.cal || 'new' }));
        if (prof?.confirmedFeast?.mmdd) {
            out.push({ id: 'profile-feast', title: `Ονομαστική Εορτή: ${prof.confirmedFeast.title}`, mmdd: prof.confirmedFeast.mmdd, cal: prof.confirmedFeast.cal || 'new' });
        }
        if (Array.isArray(followed) && followed.length && edges.length) {
            followed.forEach((mid) => {
                const pl = places.find((p) => p.id === mid);
                edges.filter((e) => e.feastJulian && (e.targetId === mid || e.containerMonastery === mid)).forEach((e) => {
                    out.push({
                        id: `mon-${mid}-${e.id}`,
                        title: `Πανήγυρη ${pl ? pl.name : e.targetName}: ${e.saintName}`,
                        mmdd: e.feastJulian,
                        cal: 'old'
                    });
                });
            });
        }
        return out;
    }

    function exportAnnualEcclesiasticalIcs() {
        const icsText = buildAnnualEcclesiasticalIcs(collectAnnualEcclesiasticalEntries(), 2);
        if (!icsText) return false;
        const blob = new Blob([icsText], { type: 'text/calendar;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'etisio-ekklisiastiko-imerologio.ics';
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1500);
        return true;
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
        if (!acc.requireAuth('save-collections')) return { ok: false, error: 'login-required' };
        const res = acc.writeKey(KEYS.collections, arr.slice(0, 12), 'collections');
        if (!res || !res.ok) return { ok: false, error: res?.error || 'Αποτυχία αποθήκευσης συλλογών.' };
        return res;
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

    const BACKUP_RECOGNIZED_KEYS = [
        'profile', 'library', 'followedMonasteries', 'mapMarks', 'mapNotes',
        'favoriteChurches', 'favoriteRecipes', 'mealPlan', 'parishFeeds',
        'readingPaths', 'gospelVocab', 'personalFeasts', 'familyFeasts',
        'personalEvents', 'personalEventNotes', 'collections', 'preferences',
        'checkpoints', 'tripPlan', 'tripsHistory', 'studyPlanner',
        'pantry', 'feastChecklists', 'pilgrimageReadiness',
        'analogionPrefs', 'pilgrimOffice', 'gpxTracks', 'newsRead'
    ];
    const BACKUP_TOUCHED_KEYS = [
        'athos-profile-v1', 'athos-library-v2', 'athos-followed-monasteries-v1',
        KEYS.myMap, KEYS.myMapNotes, KEYS.favChurches, KEYS.favRecipes,
        'athos-meal-plan-v1', 'athos-parish-feeds-v1', 'athos-reading-paths-v1',
        'athos-gospel-vocab-v1', KEYS.feasts, KEYS.familyFeasts, KEYS.events,
        KEYS.eventNotes, KEYS.collections, KEYS.prefs, KEYS.reading,
        'athos-pilgrimage-plan-v1', KEYS.tripsHistory, 'athos-study-planner-v1',
        'athos-pantry-v1', 'athos-feast-checklists-v1', 'athos-pilgrimage-readiness-v1',
        'athos-analogion-prefs-v1', 'athos-pilgrim-office-v1', 'athos-gpx-tracks-v1',
        'athos-news-read-v1'
    ];

    function isPlainObj(v) {
        return Boolean(v && typeof v === 'object' && !Array.isArray(v));
    }

    function applyValidatedBackup(data, capUid, capEpoch) {
        if (!acc.isSignedIn() || acc.isStale(capUid, capEpoch)) {
            return { ok: false, error: 'Ο λογαριασμός άλλαξε κατά την εισαγωγή.' };
        }
        if (!isPlainObj(data)) {
            return { ok: false, error: 'Μη έγκυρη δομή αντιγράφου JSON.' };
        }
        if (data.schemaVersion !== undefined) {
            const verStr = String(data.schemaVersion).trim();
            const major = Number(verStr.split('.')[0]);
            if (!/^\d+(?:\.\d+)?$/.test(verStr) || !Number.isFinite(major) || major < 1 || major > 3) {
                return { ok: false, error: `Μη συμβατή έκδοση αντιγράφου JSON (${verStr || 'άγνωστη'}).` };
            }
        }
        const hasKnownSection = BACKUP_RECOGNIZED_KEYS.some((k) => Object.prototype.hasOwnProperty.call(data, k));
        if (!hasKnownSection) {
            return { ok: false, error: 'Το αρχείο JSON δεν περιέχει αναγνωρισμένα δεδομένα προσκυνηταρίου.' };
        }

        // Snapshot every storage key + dirty slots before any mutation for verified rollback (F-33)
        acc.cancelPendingSync();
        const MISSING = Symbol('missing');
        const snapKeys = new Map();
        BACKUP_TOUCHED_KEYS.forEach((k) => {
            snapKeys.set(k, acc.readKey(k, MISSING));
        });
        const snapDirty = acc.readDirtySlots();
        let importedCount = 0;
        let skippedCount = 0;
        const skippedReasons = [];

        const rollback = () => {
            let rollbackOk = true;
            BACKUP_TOUCHED_KEYS.forEach((k) => {
                const prev = snapKeys.get(k);
                if (prev === MISSING) {
                    acc.removeKey(k);
                } else {
                    const rw = acc.writeKey(k, prev, null);
                    if (!rw || rw.ok === false) rollbackOk = false;
                }
            });
            acc.saveDirtySlots(snapDirty);
            return rollbackOk;
        };

        const ensureWrite = (res) => {
            if (!res || res.ok === false) {
                throw new Error(res?.error || 'Αποτυχία εγγραφής κατά την εισαγωγή αντιγράφου.');
            }
            importedCount++;
        };

        try {
            if (isPlainObj(data.profile)) ensureWrite(saveProfile(data.profile, false));
            const curLib = lib || window.AthosLibrary;
            if (Array.isArray(data.library) && curLib) {
                for (let li = 0; li < data.library.length; li++) {
                    const it = data.library[li];
                    if (li >= 100) {
                        skippedCount++;
                        if (!skippedReasons.includes('όριο 100 σελιδοδεικτών')) skippedReasons.push('όριο 100 σελιδοδεικτών');
                        continue;
                    }
                    if (!isPlainObj(it) || !String(it.title || '').trim()) {
                        skippedCount++;
                        if (!skippedReasons.includes('μη έγκυρος σελιδοδείκτης')) skippedReasons.push('μη έγκυρος σελιδοδείκτης');
                        continue;
                    }
                    const r = curLib.save(it);
                    if (r && r.ok === false) {
                        if (r.error && r.error.includes('όριο των 100')) {
                            skippedCount++;
                            if (!skippedReasons.includes('όριο 100 σελιδοδεικτών')) skippedReasons.push('όριο 100 σελιδοδεικτών');
                        } else {
                            ensureWrite(r);
                        }
                    } else {
                        importedCount++;
                    }
                }
            }
            if (Array.isArray(data.followedMonasteries)) {
                const cleanFollows = Array.from(new Set(
                    data.followedMonasteries.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim().slice(0, 64))
                )).slice(0, 26);
                ensureWrite(acc.writeKey('athos-followed-monasteries-v1', cleanFollows, 'follows'));
            }
            if (isPlainObj(data.mapMarks)) {
                const cleanArr = (arr) => Array.from(new Set((Array.isArray(arr) ? arr : []).filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim().slice(0, 64)))).slice(0, 35);
                ensureWrite(acc.writeKey(KEYS.myMap, { visited: cleanArr(data.mapMarks.visited), want: cleanArr(data.mapMarks.want) }, 'follows'));
            }
            if (isPlainObj(data.mapNotes)) ensureWrite(acc.writeKey(KEYS.myMapNotes, data.mapNotes));
            if (Array.isArray(data.favoriteChurches)) ensureWrite(acc.writeKey(KEYS.favChurches, data.favoriteChurches.filter((c) => isPlainObj(c) || typeof c === 'string').slice(0, 20), 'follows'));
            if (Array.isArray(data.favoriteRecipes)) ensureWrite(acc.writeKey(KEYS.favRecipes, data.favoriteRecipes.filter((x) => typeof x === 'string').slice(0, 30), 'follows'));
            if (isPlainObj(data.mealPlan)) ensureWrite(acc.writeKey('athos-meal-plan-v1', data.mealPlan, 'follows'));
            if (Array.isArray(data.parishFeeds)) ensureWrite(acc.writeKey('athos-parish-feeds-v1', data.parishFeeds.filter((x) => isPlainObj(x)).slice(0, 20)));
            if (isPlainObj(data.readingPaths)) ensureWrite(acc.writeKey('athos-reading-paths-v1', data.readingPaths, 'reading'));
            if (Array.isArray(data.gospelVocab)) ensureWrite(acc.writeKey('athos-gospel-vocab-v1', data.gospelVocab.filter((v) => v !== null && v !== undefined).slice(0, 120), 'reading'));
            if (Array.isArray(data.personalFeasts)) ensureWrite(savePersonalFeasts(data.personalFeasts.filter((f) => isPlainObj(f) && f.mmdd)));
            if (Array.isArray(data.familyFeasts)) ensureWrite(acc.writeKey(KEYS.familyFeasts, data.familyFeasts.filter((f) => isPlainObj(f)).slice(0, 40)));
            if (Array.isArray(data.personalEvents) && window.AthosPersonalCalendar) {
                for (let ei = 0; ei < data.personalEvents.length; ei++) {
                    const ev = data.personalEvents[ei];
                    if (ei >= 150) {
                        skippedCount++;
                        if (!skippedReasons.includes('όριο 150 συμβάντων')) skippedReasons.push('όριο 150 συμβάντων');
                        continue;
                    }
                    if (!isPlainObj(ev)) {
                        skippedCount++;
                        if (!skippedReasons.includes('μη έγκυρο συμβάν')) skippedReasons.push('μη έγκυρο συμβάν');
                        continue;
                    }
                    const r = window.AthosPersonalCalendar.saveEvent(ev);
                    if (r && r.ok === false) {
                        if (r.error && (r.error.includes('όριο των 150') || r.error.includes('τίτλο') || r.error.includes('ώρα λήξης'))) {
                            skippedCount++;
                            if (!skippedReasons.includes(r.error)) skippedReasons.push(r.error);
                        } else {
                            ensureWrite(r);
                        }
                    } else {
                        importedCount++;
                    }
                }
            }
            if (isPlainObj(data.personalEventNotes)) {
                const curN = readScopedJSON(KEYS.eventNotes, {});
                ensureWrite(acc.writeKey(KEYS.eventNotes, { ...curN, ...data.personalEventNotes }));
            }
            if (Array.isArray(data.collections)) ensureWrite(saveCollections(data.collections.filter((c) => isPlainObj(c) && c.id)));
            if (isPlainObj(data.preferences)) {
                const importedPrefs = { ...data.preferences };
                delete importedPrefs.syncCategories;
                ensureWrite(savePrefs({ ...importedPrefs, syncCategories: readPrefs().syncCategories }));
            }
            if (isPlainObj(data.checkpoints)) ensureWrite(acc.writeKey(KEYS.reading, data.checkpoints, 'reading'));
            if (isPlainObj(data.tripPlan) && window.AthosPlan) {
                const r = window.AthosPlan.setPlan(data.tripPlan);
                if (r && r.ok === false) ensureWrite(r);
                else importedCount++;
            }
            if (Array.isArray(data.tripsHistory)) ensureWrite(acc.writeKey(KEYS.tripsHistory, data.tripsHistory.filter((x) => isPlainObj(x)).slice(0, 10), 'trips'));
            if (isPlainObj(data.studyPlanner) && Array.isArray(data.studyPlanner.activeDays)) {
                ensureWrite(acc.writeKey('athos-study-planner-v1', data.studyPlanner, null));
            }
            if (isPlainObj(data.pantry)) {
                ensureWrite(acc.writeKey('athos-pantry-v1', {
                    ingredients: Array.isArray(data.pantry.ingredients) ? data.pantry.ingredients.filter((x) => typeof x === 'string').slice(0, 30) : [],
                    servings: Math.max(1, Math.min(20, Number(data.pantry.servings) || 4)),
                    excluded: Array.isArray(data.pantry.excluded) ? data.pantry.excluded.filter((x) => typeof x === 'string').slice(0, 30) : []
                }, null));
            }
            if (isPlainObj(data.feastChecklists)) ensureWrite(acc.writeKey('athos-feast-checklists-v1', data.feastChecklists, null));
            if (isPlainObj(data.pilgrimageReadiness) && Array.isArray(data.pilgrimageReadiness.tasks)) {
                ensureWrite(acc.writeKey('athos-pilgrimage-readiness-v1', data.pilgrimageReadiness, null));
            }
            if (isPlainObj(data.analogionPrefs)) {
                ensureWrite(acc.writeKey('athos-analogion-prefs-v1', data.analogionPrefs, null));
            }
            if (isPlainObj(data.pilgrimOffice)) {
                ensureWrite(acc.writeKey('athos-pilgrim-office-v1', data.pilgrimOffice, null));
            }
            if (Array.isArray(data.gpxTracks)) {
                ensureWrite(acc.writeKey('athos-gpx-tracks-v1', data.gpxTracks.filter((x) => isPlainObj(x)).slice(0, 20), null));
            }
            if (Array.isArray(data.newsRead)) {
                ensureWrite(acc.writeKey('athos-news-read-v1', data.newsRead.filter((x) => typeof x === 'string').slice(-120), 'follows'));
            }
            return { ok: true, importedCount, skippedCount, skippedReasons };
        } catch (writeErr) {
            const rbOk = rollback();
            return {
                ok: false,
                error: rbOk
                    ? (writeErr?.message || 'Αποτυχία εγγραφής — επαναφέρθηκαν τα προηγούμενα δεδομένα.')
                    : 'Κρίσιμο σφάλμα αποθήκευσης: μερική αποτυχία επαναφοράς (ελέγξτε τη μνήμη browser).',
                rolledBack: rbOk,
                rollbackFailed: !rbOk
            };
        }
    }

    window.AthosBackup = { importPayload: applyValidatedBackup };

    // ===== Workspace Dashboard + Cloud Sync + Account Lifecycle =====
    function initWorkspacePage(signal) {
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

        const core = window.AthosCore;

        function setSyncBadge(txt) {
            if (syncStatusEl) syncStatusEl.textContent = txt;
        }

        function readRevs() {
            return core ? core.readRevs() : readScopedJSON(KEYS.revs, {});
        }

        function saveRevs(next) {
            if (core) core.saveRevs(next);
            else acc.writeKey(KEYS.revs, next);
        }

        function localSnapshotForUpload() {
            return core ? core.localSnapshotForUpload() : {};
        }

        function applyCloudSnapshot(cloudData, enabledSlots) {
            const count = core ? core.applyCloudSnapshot(cloudData, enabledSlots) : 0;
            renderAllWorkspacePanels();
            return count;
        }

        async function syncWithFirestore(mode, guardCtx) {
            if (!core) {
                setSyncBadge('Μη διαθέσιμος πυρήνας συγχρονισμού.');
                return;
            }
            const res = await core.syncWithFirestore(mode, guardCtx);
            const cur = core.getSyncStatus();
            if (cur?.text) setSyncBadge(cur.text);

            if (mode === 'preview' && res?.ok && mergePreviewBox) {
                const { cloudData, foundSlots, enabledSlots } = res;
                mergePreviewBox.replaceChildren();
                if (!foundSlots || !foundSlots.length) {
                    mergePreviewBox.hidden = true;
                    return;
                }
                const localRevs = readRevs();
                const newerSlots = foundSlots.filter((s) => (Number(cloudData[s]?.revision) || 0) > (localRevs[s] || 0));
                const detailsTxt = `Βρέθηκαν ${foundSlots.length} ενότητες στο cloud (${foundSlots.join(', ')})${newerSlots.length ? ` · νεότερες αναθεωρήσεις: ${newerSlots.join(', ')}` : ''}.`;
                mergePreviewBox.append(createEl('p', '', detailsTxt));
                const row = createEl('div', 'hero-cta-row');
                row.style.justifyContent = 'flex-start';
                row.style.marginTop = '0.5rem';
                const pullBtn = createEl('button', 'control-btn', 'Εφαρμογή από Cloud (Συγχώνευση)');
                pullBtn.type = 'button';
                pullBtn.addEventListener('click', () => {
                    const c = applyCloudSnapshot(cloudData, enabledSlots);
                    mergePreviewBox.hidden = true;
                    setSyncBadge(`Συγχωνεύτηκαν επιτυχώς ${c} ενότητες από Firestore ✓`);
                });
                const pushNow = createEl('button', 'control-btn', 'Αποστολή Τοπικών στο Cloud');
                pushNow.type = 'button';
                pushNow.addEventListener('click', () => syncWithFirestore('push', guardCtx));
                const keepBtn = createEl('button', 'control-btn', 'Απόκρυψη');
                keepBtn.type = 'button';
                keepBtn.addEventListener('click', () => { mergePreviewBox.hidden = true; });
                row.append(pullBtn, pushNow, keepBtn);
                mergePreviewBox.append(row);
                mergePreviewBox.hidden = false;
            }
            renderAllWorkspacePanels();
        }

        if (!document.body.dataset.wsSyncEvBound) {
            document.body.dataset.wsSyncEvBound = '1';
            window.addEventListener('athos:sync-status', (ev) => {
                if (qs('#wsSyncStatus') && ev?.detail?.text) qs('#wsSyncStatus').textContent = ev.detail.text;
            });
        }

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
                    next.splice(f.idx, 1);
                    const res = savePersonalFeasts(next);
                    if (!res?.ok) {
                        setSyncBadge(res?.error === 'login-required' ? 'Απαιτείται σύνδεση Google.' : (res?.error || 'Αποτυχία αφαίρεσης.'));
                        return;
                    }
                    if (removed) {
                        const fSig = core.feastSig
                            ? core.feastSig(removed)
                            : (removed.id ? `id:${removed.id}` : `${removed.mmdd || ''}|${removed.cal || ''}|${String(removed.title || '').trim().toLowerCase().slice(0, 40)}`);
                        if (fSig) recordTombstone('feastKeys', fSig);
                    }
                    renderPersonalFeastsUI();
                    renderDashboardSummary();
                });
                row.append(goA, delBtn);
                card.append(row);
                listEl.append(card);
            });
        }

        const colBmSig = (b) => (b && b.id) ? `${b.id}|${b.civilDate || ''}|${b.calendar || ''}` : '';
        const colHasBookmark = (itemIds, b) => {
            const list = Array.isArray(itemIds) ? itemIds : [];
            const exact = colBmSig(b);
            if (exact && list.includes(exact)) return true;
            return Boolean(b && b.id && list.includes(b.id) && !list.some((x) => String(x).startsWith(`${b.id}|`)));
        };

        function renderCollectionsUI() {
            const box = qs('#wsCollectionsList');
            if (!box) return;
            const cols = readCollections();
            const bmItems = lib ? lib.read() : [];
            box.replaceChildren();
            cols.forEach((col, cIdx) => {
                const card = createEl('article', 'hub-card');
                const matched = bmItems.filter((b) => colHasBookmark(col.itemIds, b));
                card.append(createEl('span', 'hub-card-kicker', `Συλλογή (${matched.length} στοιχεία)`));
                card.append(createEl('h3', '', col.name));

                if (bmItems.length) {
                    const sel = document.createElement('select');
                    sel.className = 'cal-select';
                    sel.style.marginTop = '0.45rem';
                    sel.append(new Option('+ Προσθήκη στοιχείου...', ''));
                    bmItems.slice(0, 30).forEach((b) => {
                        if (!colHasBookmark(col.itemIds, b)) {
                            const lbl = b.civilDate ? `${b.title.slice(0, 38)} (${b.civilDate})` : b.title.slice(0, 48);
                            sel.append(new Option(lbl, colBmSig(b)));
                        }
                    });
                    sel.addEventListener('change', () => {
                        if (!sel.value) return;
                        const next = readCollections();
                        if (!next[cIdx].itemIds.includes(sel.value)) next[cIdx].itemIds.push(sel.value);
                        const res = saveCollections(next);
                        if (!res?.ok) {
                            sel.value = '';
                            setSyncBadge(res?.error === 'login-required' ? 'Απαιτείται σύνδεση Google.' : (res?.error || 'Αποτυχία αποθήκευσης συλλογής.'));
                            return;
                        }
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
                        const removedId = next[cIdx]?.id;
                        next.splice(cIdx, 1);
                        const res = saveCollections(next);
                        if (!res?.ok) {
                            setSyncBadge(res?.error === 'login-required' ? 'Απαιτείται σύνδεση Google.' : (res?.error || 'Αποτυχία διαγραφής συλλογής.'));
                            return;
                        }
                        if (removedId) recordTombstone('colIds', removedId);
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
                    ? 'Δεν υπάρχει ακόμη θέση ανάγνωσης ή ακρόασης.'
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
            if (qs('#wsSimpleMode')) qs('#wsSimpleMode').checked = Boolean(prefs.simpleMode);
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
            if (presetSel) {
                presetSel.value = prof.locality?.source === 'preset' ? (prof.locality.id || '') : '';
            }

            if (nameDayBox) {
                nameDayBox.replaceChildren();
                if (prof.confirmedFeast) {
                    const c = createEl('div', 'hub-card');
                    c.append(createEl('span', 'hub-card-kicker', 'Η Επιβεβαιωμένη Ονομαστική μου Εορτή'));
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
                        const res = saveProfile(p);
                        if (!res?.ok) {
                            setSyncBadge(res?.error === 'login-required' ? 'Απαιτείται σύνδεση Google.' : (res?.error || 'Αποτυχία ενημέρωσης.'));
                            return;
                        }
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
                                const res = saveProfile(p);
                                if (!res?.ok) {
                                    setSyncBadge(res?.error === 'login-required' ? 'Απαιτείται σύνδεση Google.' : (res?.error || 'Αποτυχία αποθήκευσης.'));
                                    return;
                                }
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
                            if (!acc.requireAuth('save-family-feast')) {
                                setSyncBadge('Απαιτείται σύνδεση Google για επεξεργασία.');
                                return;
                            }
                            const nextFam = readScopedJSON(KEYS.familyFeasts, []);
                            nextFam.splice(idx, 1);
                            const res = acc.writeKey(KEYS.familyFeasts, nextFam); // Strictly local!
                            if (!res?.ok) {
                                setSyncBadge(res?.error || 'Αποτυχία αποθήκευσης.');
                                return;
                            }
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

                const mealHit = mealDays.find((m) => m.date === dk || (!m.date && Number(m.dayIndex) === i));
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

        function renderByzantineNotebook() {
            const host = qs('#byzantineNotebookApp');
            if (!host) return;
            const NOTEBOOK_CATS = ['Προσευχές & Ονόματα', 'Πνευματικές Σημειώσεις', 'Σημειώσεις Προσκυνήματος', 'Πατερικά Αποσπάσματα'];
            const readNotes = () => {
                const raw = acc.readKey(KEYS.byzantineNotebook, []);
                return Array.isArray(raw) ? raw.filter((x) => x && typeof x === 'object') : [];
            };
            const saveNotes = (arr) => acc.writeKey(KEYS.byzantineNotebook, (arr || []).slice(0, 80), null);

            let activeCat = host.dataset.nbCat || 'Όλα';
            let editId = host.dataset.nbEditId || '';
            let qFilter = host.dataset.nbSearch || '';

            const entries = readNotes();
            const editing = editId ? entries.find((x) => x.id === editId) : null;

            host.replaceChildren();
            const wrap = createEl('div', 'byzantine-notebook-shell');

            const head = createEl('div', 'byzantine-notebook-header');
            head.append(createEl('p', 'hero-kicker', 'Βυζαντινό Σημειωματάριο'));
            const h2 = createEl('h2', 'section-title', 'Προσωπικό Σημειωματάριο');
            h2.style.fontSize = '1.45rem';
            head.append(h2);
            head.append(createEl('p', 'live-note', 'Ιδιωτικό τετράδιο προσευχών, ονομάτων και πνευματικών σημειώσεων — τηρείται αυστηρά στον λογαριασμό σας σε αυτή τη συσκευή.'));
            wrap.append(head);

            // Compose / Edit Manuscript Card
            const form = createEl('form', 'byzantine-notebook-form');
            const topRow = createEl('div', 'bm-form-row');
            const titleIn = document.createElement('input');
            titleIn.type = 'text';
            titleIn.placeholder = 'Τίτλος σημειώματος (π.χ. Ονόματα υπέρ υγείας, Σκέψεις Αγρυπνίας…)';
            titleIn.maxLength = 100;
            titleIn.value = editing ? (editing.title || '') : '';
            titleIn.required = true;

            const catSel = document.createElement('select');
            catSel.className = 'cal-select';
            NOTEBOOK_CATS.forEach((c) => {
                const opt = new Option(c, c);
                if ((editing?.category || NOTEBOOK_CATS[0]) === c) opt.selected = true;
                catSel.append(opt);
            });
            topRow.append(titleIn, catSel);

            const bodyTa = document.createElement('textarea');
            bodyTa.className = 'byzantine-notebook-textarea';
            bodyTa.rows = 5;
            bodyTa.maxLength = 2500;
            bodyTa.placeholder = 'Καταγράψτε εδώ προσευχές, ονόματα μνημονεύσεων, πατερικά λόγια ή προσωπικές εντυπώσεις…';
            bodyTa.value = editing ? (editing.body || '') : '';
            bodyTa.required = true;

            const actRow = createEl('div', 'hero-cta-row');
            actRow.style.justifyContent = 'flex-start';
            const saveBtn = createEl('button', 'btn-ecclesiastical', editing ? 'Ενημέρωση Σημειώματος' : 'Αποθήκευση στο Σημειωματάριο');
            saveBtn.type = 'submit';
            actRow.append(saveBtn);
            if (editing) {
                const cancelEditBtn = createEl('button', 'control-btn', 'Ακύρωση Επεξεργασίας');
                cancelEditBtn.type = 'button';
                cancelEditBtn.addEventListener('click', () => {
                    host.dataset.nbEditId = '';
                    renderByzantineNotebook();
                });
                actRow.append(cancelEditBtn);
            }
            const statusP = createEl('p', 'live-note', '');
            statusP.setAttribute('role', 'status');

            form.append(topRow, bodyTa, actRow, statusP);
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                if (!acc.isSignedIn()) {
                    acc.openAuthModal?.('login');
                    return;
                }
                const cleanTitle = titleIn.value.trim().slice(0, 100);
                const cleanBody = bodyTa.value.trim().slice(0, 2500);
                if (!cleanTitle || !cleanBody) return;
                const cur = readNotes();
                const nowIso = new Date().toISOString().slice(0, 10);
                if (editId && cur.some((x) => x.id === editId)) {
                    const next = cur.map((x) => (x.id === editId
                        ? { ...x, title: cleanTitle, category: catSel.value, body: cleanBody, updatedAt: nowIso }
                        : x));
                    const r = saveNotes(next);
                    if (!r?.ok) { statusP.textContent = r?.error || 'Αποτυχία αποθήκευσης.'; return; }
                    host.dataset.nbEditId = '';
                } else {
                    const item = {
                        id: `nb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                        title: cleanTitle,
                        category: catSel.value,
                        body: cleanBody,
                        createdAt: nowIso,
                        updatedAt: nowIso
                    };
                    const r = saveNotes([item, ...cur]);
                    if (!r?.ok) { statusP.textContent = r?.error || 'Αποτυχία αποθήκευσης.'; return; }
                }
                renderByzantineNotebook();
            });
            wrap.append(form);

            // Toolbar: Category Tabs & Search
            const filterBar = createEl('div', 'cal-toolbar');
            filterBar.style.justifyContent = 'space-between';
            filterBar.style.marginTop = '1rem';
            const catGroup = createEl('div', 'cal-controls-group');
            ['Όλα', ...NOTEBOOK_CATS].forEach((c) => {
                const b = createEl('button', 'control-btn', c);
                b.type = 'button';
                b.setAttribute('aria-pressed', activeCat === c ? 'true' : 'false');
                b.addEventListener('click', () => {
                    host.dataset.nbCat = c;
                    renderByzantineNotebook();
                });
                catGroup.append(b);
            });
            const searchIn = document.createElement('input');
            searchIn.type = 'search';
            searchIn.className = 'search-input';
            searchIn.placeholder = 'Αναζήτηση στο σημειωματάριο…';
            searchIn.style.maxWidth = '240px';
            searchIn.value = qFilter;
            searchIn.addEventListener('input', () => {
                host.dataset.nbSearch = searchIn.value;
                renderNotebookList();
            });
            filterBar.append(catGroup, searchIn);
            wrap.append(filterBar);

            const listHost = createEl('div', 'byzantine-notebook-grid');
            listHost.style.marginTop = '0.9rem';
            wrap.append(listHost);
            host.append(wrap);

            function renderNotebookList() {
                const needle = (host.dataset.nbSearch || '').trim().toLowerCase();
                const all = readNotes();
                const shown = all.filter((it) => {
                    if (activeCat !== 'Όλα' && it.category !== activeCat) return false;
                    if (needle && !`${it.title} ${it.body} ${it.category}`.toLowerCase().includes(needle)) return false;
                    return true;
                });
                listHost.replaceChildren();
                if (!shown.length) {
                    listHost.append(createEl('p', 'live-note', all.length
                        ? 'Δεν βρέθηκαν σημειώσεις με αυτό το φίλτρο.'
                        : 'Το Βυζαντινό Σημειωματάριο είναι έτοιμο. Προσθέστε την πρώτη σας προσευχή ή σημείωση παραπάνω.'));
                    return;
                }
                shown.forEach((it) => {
                    const card = createEl('article', 'byzantine-notebook-card');
                    const meta = createEl('span', 'hub-card-kicker', `${it.category || 'Σημείωση'} · ${it.updatedAt || it.createdAt || ''}`);
                    const h3 = createEl('h3', '', it.title || 'Σημείωμα');
                    const p = createEl('p', 'byzantine-notebook-body', it.body || '');
                    const btns = createEl('div', 'hero-cta-row');
                    btns.style.justifyContent = 'flex-start';
                    btns.style.marginTop = '0.65rem';
                    const eBtn = createEl('button', 'control-btn mini-save-btn', 'Επεξεργασία');
                    eBtn.type = 'button';
                    eBtn.addEventListener('click', () => {
                        host.dataset.nbEditId = it.id;
                        renderByzantineNotebook();
                        host.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    });
                    const dBtn = createEl('button', 'control-btn mini-save-btn', 'Διαγραφή');
                    dBtn.type = 'button';
                    dBtn.addEventListener('click', () => {
                        const next = readNotes().filter((x) => x.id !== it.id);
                        saveNotes(next);
                        if (host.dataset.nbEditId === it.id) host.dataset.nbEditId = '';
                        renderByzantineNotebook();
                    });
                    btns.append(eBtn, dBtn);
                    card.append(meta, h3, p, btns);
                    listHost.append(card);
                });
            }
            renderNotebookList();
        }

        function renderAllWorkspacePanels() {
            renderByzantineNotebook();
            renderGuestMigrationBox();
            renderProfileAndFamilyUI();
            renderDashboardSummary();
            renderMyWeek7Days();
            renderPersonalFeastsUI();
            renderCollectionsUI();
            renderResumeUI();
            renderPrefsUI();
        }

        let lastHandledUid = acc.getUid();
        function handleAccountState(st) {
            if (!appEl) return;
            const user = st.user;
            const nextUid = user?.uid || null;
            if (nextUid !== lastHandledUid) {
                lastHandledUid = nextUid;
                if (mergePreviewBox) {
                    mergePreviewBox.replaceChildren();
                    mergePreviewBox.hidden = true;
                }
                qs('#wsCityResults')?.replaceChildren();
            }
            if (loginBtn) loginBtn.hidden = Boolean(user);
            if (logoutBtn) logoutBtn.hidden = !user;
            if (delCloudBtn) delCloudBtn.hidden = !user;
            if (delAccBtn) delAccBtn.hidden = !user;

            // ===== Guest Gate: hide all personal panels, show sign-in prompt =====
            let gate = qs('#wsGuestGate');
            if (!user && !st.authLoading) {
                if (!gate) {
                    gate = createEl('div', 'planner-card');
                    gate.id = 'wsGuestGate';
                    gate.style.textAlign = 'center';
                    gate.style.padding = '2rem 1.5rem';
                    gate.append(createEl('h2', '', 'Ο Προσωπικός σας Χώρος'));
                    gate.append(createEl('p', 'live-note', 'Συνδεθείτε με Google ή εγγραφείτε με το δικό σας email & προσωπικό κωδικό για πρόσβαση στο Βυζαντινό Σημειωματάριο, το ημερολόγιο, τις εορτές και τα προσκυνήματά σας.'));
                    const gateActions = createEl('div', 'hero-cta-row');
                    gateActions.style.justifyContent = 'center';
                    gateActions.style.marginTop = '1rem';
                    const gateBtn = createEl('button', 'btn-ecclesiastical', 'Σύνδεση με Google');
                    gateBtn.type = 'button';
                    gateBtn.addEventListener('click', async () => {
                        gateBtn.textContent = 'Άνοιγμα σύνδεσης Google…';
                        try { await acc.signInWithGoogle(); }
                        catch (err) {
                            const code = err?.code || '';
                            gateBtn.textContent = code === 'auth/popup-blocked'
                                ? 'Επιτρέψτε τα popups και δοκιμάστε ξανά.'
                                : `Σφάλμα σύνδεσης (${code || err?.message || 'cancelled'}).`;
                        }
                    });
                    const emailLoginBtn = createEl('button', 'btn-ecclesiastical secondary', 'Σύνδεση / Εγγραφή με Email');
                    emailLoginBtn.type = 'button';
                    emailLoginBtn.id = 'wsGuestEmailBtn';
                    emailLoginBtn.addEventListener('click', () => {
                        if (typeof acc.openAuthModal === 'function') acc.openAuthModal('register');
                    });
                    gateActions.append(gateBtn, emailLoginBtn);
                    gate.append(gateActions);
                    gate.append(createEl('p', 'muted-sub', 'Η ανάγνωση δημόσιου περιεχομένου, το εορτολόγιο, οι χάρτες και ο καιρός είναι ελεύθερα προσβάσιμα χωρίς σύνδεση.'));
                    appEl.prepend(gate);
                }
                gate.hidden = false;
                // Hide personal workspace panels
                Array.from(appEl.children).forEach((el) => {
                    if (el.id !== 'wsGuestGate' && el !== loginBtn?.parentElement) el.hidden = true;
                });
                if (authStatusEl) authStatusEl.textContent = '';
                if (mergePreviewBox) {
                    mergePreviewBox.replaceChildren();
                    mergePreviewBox.hidden = true;
                }
                setSyncBadge('');
                return; // Do NOT render workspace panels for guest
            }

            // Signed-in or restoring: remove guest gate, show panels
            if (gate) gate.hidden = true;
            Array.from(appEl.children).forEach((el) => {
                if (el.id !== 'wsGuestGate') el.hidden = false;
            });

            if (st.authLoading) {
                if (authStatusEl) authStatusEl.textContent = 'Έλεγχος συνδεδεμένου λογαριασμού…';
            } else if (user) {
                if (authStatusEl) authStatusEl.textContent = `Συνδεδεμένος λογαριασμός: ${user.displayName ? `${user.displayName} · ` : ''}${user.email || user.uid}`;
                syncWithFirestore('preview', { uid: user.uid, epoch: st.epoch });
            }
            renderAllWorkspacePanels();
        }

        if (appEl) {
            loginBtn?.addEventListener('click', () => {
                if (typeof acc.openAuthModal === 'function') {
                    acc.openAuthModal('login');
                    return;
                }
                acc.signInWithGoogle();
            }, { signal });

            logoutBtn?.addEventListener('click', async () => {
                try {
                    await acc.signOutUser();
                } catch (err) {
                    setSyncBadge(`Αποτυχία αποσύνδεσης δικτύου (${err?.code || 'offline'}). Δοκιμάστε από το μενού λογαριασμού εκκαθάριση τοπικής συνεδρίας.`);
                }
            }, { signal });

            sharedDevCb?.addEventListener('change', async () => {
                const want = sharedDevCb.checked;
                const res = acc.setSharedDevice(want);
                if (res && res.ok === false) {
                    sharedDevCb.checked = acc.isSharedDevice();
                    setSyncBadge(res.error || 'Αποτυχία αλλαγής λειτουργίας κοινόχρηστης συσκευής.');
                    return;
                }
                if (res?.pending) setSyncBadge('Ενημέρωση λειτουργίας συνεδρίας Firebase…');
                if (res?.persistencePromise) {
                    try {
                        const okPers = await res.persistencePromise;
                        if (okPers === false) {
                            sharedDevCb.checked = acc.isSharedDevice();
                            setSyncBadge('Αδυναμία ενημέρωσης Firebase persistence — η λειτουργία συσκευής δεν άλλαξε.');
                            return;
                        }
                    } catch (e) {
                        sharedDevCb.checked = acc.isSharedDevice();
                        setSyncBadge('Αδυναμία ενημέρωσης Firebase persistence — η λειτουργία συσκευής δεν άλλαξε.');
                        return;
                    }
                }
                setSyncBadge(acc.isSharedDevice()
                    ? 'Λειτουργία κοινόχρηστης συσκευής: τα στοιχεία της συνεδρίας θα εκκαθαριστούν κατά την έξοδο.'
                    : 'Απενεργοποιήθηκε η λειτουργία κοινόχρηστης συσκευής.');
            }, { signal });

            syncConsentCb?.addEventListener('change', () => {
                const res = acc.writeKey(KEYS.syncConsent, syncConsentCb.checked ? '1' : '0');
                if (!res?.ok) {
                    syncConsentCb.checked = !syncConsentCb.checked;
                    setSyncBadge(res?.error === 'login-required' ? 'Απαιτείται σύνδεση Google.' : (res?.error || 'Αποτυχία αποθήκευσης.'));
                    return;
                }
                if (syncConsentCb.checked && acc.isSignedIn()) {
                    setSyncBadge('Ο αυτόματος συγχρονισμός cloud ενεργοποιήθηκε.');
                    syncWithFirestore('preview');
                } else {
                    acc.cancelPendingSync();
                    setSyncBadge('Ο συγχρονισμός cloud απενεργοποιήθηκε — τα δεδομένα μένουν τοπικά.');
                }
            }, { signal });

            syncNowBtn?.addEventListener('click', () => syncWithFirestore('push'), { signal });

            delCloudBtn?.addEventListener('click', async () => {
                const user = acc.getUser();
                if (!user) return;
                const uid = user.uid;
                setSyncBadge('Διαγραφή συγχρονισμένων εγγράφων Firestore…');
                const execDeleteCloud = async () => {
                    acc.writeKey(KEYS.syncConsent, '0');
                    if (syncConsentCb) syncConsentCb.checked = false;
                    const { auth, db, authMod, fsMod } = await acc.loadFirebaseSdk();
                    if (typeof acc.reauthenticateCurrentUser === 'function') await acc.reauthenticateCurrentUser();
                    else await authMod.reauthenticateWithPopup(auth.currentUser, new authMod.GoogleAuthProvider());
                    if (acc.getUser()?.uid !== uid) throw new Error('account-changed-during-op');
                    const controlRef = fsMod.doc(db, 'users', uid, 'state', 'control');
                    let curCtrl = null;
                    try {
                        const cSnap = await fsMod.getDoc(controlRef);
                        if (cSnap && cSnap.exists()) curCtrl = cSnap.data();
                    } catch (e) {}
                    const prevGen = Math.max(Number(curCtrl?.dataGeneration) || 0, core.readDataGen ? core.readDataGen() : 0);
                    const nextGen = prevGen + 1;
                    const nextCtrlRev = Math.max(Number(curCtrl?.revision) || 0, prevGen) + 1;
                    const batch = fsMod.writeBatch(db);
                    FIXED_SLOTS.forEach((slot) => batch.delete(fsMod.doc(db, 'users', uid, 'state', slot)));
                    batch.set(controlRef, {
                        schemaVersion: 2,
                        revision: nextCtrlRev,
                        dataGeneration: nextGen,
                        deletedAt: new Date().toISOString(),
                        updatedAt: fsMod.serverTimestamp()
                    });
                    await batch.commit();
                    if (acc.getUser()?.uid !== uid) throw new Error('account-changed-during-op');
                    if (core.writeDataGen) core.writeDataGen(nextGen);
                    acc.writeKey(KEYS.revs, {});
                    acc.writeKey(KEYS.tombstones, {});
                    acc.removeKey('athos-ws-synced-ids-v1');
                    acc.saveDirtySlots([]);
                    if (mergePreviewBox) {
                        mergePreviewBox.replaceChildren();
                        mergePreviewBox.hidden = true;
                    }
                    setSyncBadge('Όλα τα 7 συγχρονισμένα έγγραφα διαγράφηκαν από το cloud (τα τοπικά δεδομένα παραμένουν και ο αυτόματος συγχρονισμός απενεργοποιήθηκε).');
                };
                try {
                    if (core.runExclusiveCloudOp) await core.runExclusiveCloudOp(execDeleteCloud);
                    else { acc.cancelPendingSync(); await execDeleteCloud(); }
                } catch (err) {
                    setSyncBadge(`Δεν ολοκληρώθηκε η διαγραφή cloud: ${err?.code || err?.message}`);
                }
            }, { signal });

            let delAccFirestoreDeletedUid = null;
            delAccBtn?.addEventListener('click', async () => {
                const user = acc.getUser();
                if (!user) return;
                if (!window.confirm('Οριστική διαγραφή όλων των συγχρονισμένων δεδομένων και του λογαριασμού Firebase Auth;')) return;
                const uid = user.uid;
                acc.setDeletingUid(uid);
                let firestoreDeleted = (delAccFirestoreDeletedUid === uid);
                const execDeleteAccount = async () => {
                    const { auth, db, authMod, fsMod } = await acc.loadFirebaseSdk();
                    if (typeof acc.reauthenticateCurrentUser === 'function') await acc.reauthenticateCurrentUser();
                    else await authMod.reauthenticateWithPopup(auth.currentUser, new authMod.GoogleAuthProvider());
                    if (acc.getUser()?.uid !== uid) throw new Error('account-changed-during-op');
                    if (!firestoreDeleted) {
                        const batch = fsMod.writeBatch(db);
                        FIXED_SLOTS.forEach((slot) => batch.delete(fsMod.doc(db, 'users', uid, 'state', slot)));
                        batch.delete(fsMod.doc(db, 'users', uid, 'state', 'control'));
                        await batch.commit();

                        // Mandatory server read-back verification before deleting Firebase Auth user!
                        for (const slot of [...FIXED_SLOTS, 'control']) {
                            const chk = await fsMod.getDoc(fsMod.doc(db, 'users', uid, 'state', slot));
                            if (chk.exists()) {
                                throw new Error(`Το έγγραφο ${slot} δεν διαγράφηκε ακόμη από τον διακομιστή.`);
                            }
                        }
                        firestoreDeleted = true;
                        delAccFirestoreDeletedUid = uid;
                    }

                    if (acc.getUser()?.uid !== uid) throw new Error('account-changed-during-op');
                    await authMod.deleteUser(auth.currentUser);
                    delAccFirestoreDeletedUid = null;
                    await acc.clearScopeStorage(uid);
                    try {
                        localStorage.removeItem('athos-firebase-session-hint');
                        sessionStorage.removeItem('athos-firebase-session-hint');
                        localStorage.removeItem(`athos-u-${uid}:athos-ws-synced-ids-v1`);
                        sessionStorage.removeItem(`athos-u-${uid}:athos-ws-synced-ids-v1`);
                    } catch (e) {}
                    acc.setDeletingUid(null);
                    if (authStatusEl) authStatusEl.textContent = 'Επιβεβαιωμένη οριστική διαγραφή δεδομένων Firestore και λογαριασμού Auth.';
                    setSyncBadge('Ο λογαριασμός και όλα τα δεδομένα cloud διαγράφηκαν οριστικά.');
                };
                try {
                    if (core.runExclusiveCloudOp) await core.runExclusiveCloudOp(execDeleteAccount);
                    else { acc.cancelPendingSync(); await execDeleteAccount(); }
                } catch (err) {
                    acc.setDeletingUid(null);
                    if (firestoreDeleted) {
                        acc.writeKey(KEYS.syncConsent, '0');
                        acc.writeKey(KEYS.revs, {});
                        acc.writeKey(KEYS.tombstones, {});
                        acc.removeKey('athos-ws-synced-ids-v1');
                        acc.saveDirtySlots([]);
                        if (syncConsentCb) syncConsentCb.checked = false;
                        setSyncBadge(`Τα δεδομένα cloud Firestore έχουν ήδη διαγραφεί, αλλά απέτυχε η διαγραφή του λογαριασμού Firebase Auth (${err?.code || err?.message}). Επαληθεύστε ξανά την ταυτότητά σας και πατήστε διαγραφή λογαριασμού.`);
                    } else {
                        setSyncBadge(`Η διαγραφή δεν ολοκληρώθηκε (${err?.code || err?.message}). Ο λογαριασμός διατηρήθηκε ασφαλώς για νέα προσπάθεια.`);
                    }
                }
            }, { signal });

            // Personal Profile (First name, Locality Presets + Explicit Open-Meteo Geocoding, Interests & Local-Only Family Feasts)
            qs('#wsProfSaveBtn')?.addEventListener('click', () => {
                const cur = readProfile();
                cur.firstName = (qs('#wsProfFirstName')?.value || '').trim().slice(0, 32);
                cur.interests = Array.from(document.querySelectorAll('[data-ws-interest]:checked')).map((c) => c.dataset.wsInterest);
                const res = saveProfile(cur);
                if (!res?.ok) {
                    setSyncBadge(res?.error === 'login-required' ? 'Απαιτείται σύνδεση Google για αποθήκευση προφίλ.' : (res?.error || 'Αποτυχία αποθήκευσης προφίλ.'));
                    return;
                }
                renderProfileAndFamilyUI();
                renderHomePersonalSummary();
                setSyncBadge('Το προαιρετικό προφίλ αποθηκεύτηκε.');
            }, { signal });

            qs('#wsProfCityPreset')?.addEventListener('change', (e) => {
                const hit = CURATED_LOCALITIES.find((c) => c.id === e.target.value);
                const cur = readProfile();
                cur.locality = hit ? { ...hit } : null;
                const res = saveProfile(cur);
                if (!res?.ok) {
                    setSyncBadge(res?.error === 'login-required' ? 'Απαιτείται σύνδεση Google για αποθήκευση.' : (res?.error || 'Αποτυχία αποθήκευσης.'));
                    return;
                }
                renderProfileAndFamilyUI();
                renderHomePersonalSummary();
            }, { signal });

            let cityAbort = null;
            qs('#wsCitySearchBtn')?.addEventListener('click', async () => {
                const q = (qs('#wsCityQuery')?.value || '').trim();
                const out = qs('#wsCityResults');
                if (!out || q.length < 2) return;
                if (cityAbort) cityAbort.abort();
                cityAbort = new AbortController();
                wsCityAbort = cityAbort;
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
                            const saveRes = saveProfile(cur);
                            if (!saveRes?.ok) {
                                setSyncBadge(saveRes?.error === 'login-required' ? 'Απαιτείται σύνδεση Google για αποθήκευση.' : (saveRes?.error || 'Αποτυχία αποθήκευσης.'));
                                return;
                            }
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
            }, { signal });

            qs('#wsAddFamilyFeastBtn')?.addEventListener('click', () => {
                if (!acc.requireAuth('save-family-feast')) {
                    setSyncBadge('Απαιτείται σύνδεση Google για αποθήκευση.');
                    return;
                }
                const lbl = (qs('#wsFamFeastLabel')?.value || '').trim();
                const mmdd = (qs('#wsFamFeastMmdd')?.value || '').trim();
                const cal = qs('#wsFamFeastCal')?.value === 'old' ? 'old' : 'new';
                if (!lbl || !/^\d{2}-\d{2}$/.test(mmdd)) return;
                const cur = readScopedJSON(KEYS.familyFeasts, []);
                const next = Array.isArray(cur) ? cur : [];
                next.unshift({ id: `fam-${Date.now().toString(36)}`, label: lbl.slice(0, 60), mmdd, cal });
                const res = acc.writeKey(KEYS.familyFeasts, next.slice(0, 40)); // Strictly local ONLY!
                if (!res?.ok) {
                    setSyncBadge(res?.error || 'Αποτυχία αποθήκευσης οικογενειακής εορτής.');
                    return;
                }
                if (qs('#wsFamFeastLabel')) qs('#wsFamFeastLabel').value = '';
                renderProfileAndFamilyUI();
            }, { signal });

            qs('#wsFamilyFeastsIcsBtn')?.addEventListener('click', () => {
                const fam = readScopedJSON(KEYS.familyFeasts, []);
                exportFeastsIcs((Array.isArray(fam) ? fam : []).map((x) => ({ id: x.id, title: x.label, mmdd: x.mmdd, cal: x.cal })));
            }, { signal });

            // Personal Feasts handlers
            qs('#wsAddFeastBtn')?.addEventListener('click', () => {
                const t = (qs('#wsFeastTitle')?.value || '').trim();
                const dRaw = (qs('#wsFeastMmdd')?.value || '').trim();
                const c = qs('#wsFeastCal')?.value === 'old' ? 'old' : 'new';
                if (!t || !/^\d{2}-\d{2}$/.test(dRaw)) return;
                const cur = readPersonalFeasts();
                cur.unshift({ id: `${dRaw}-${c}-${Date.now().toString(36)}`, title: t.slice(0, 90), mmdd: dRaw, cal: c });
                const res = savePersonalFeasts(cur);
                if (!res?.ok) {
                    setSyncBadge(res?.error === 'login-required' ? 'Απαιτείται σύνδεση Google για προσθήκη εορτής.' : (res?.error || 'Αποτυχία αποθήκευσης.'));
                    return;
                }
                if (qs('#wsFeastTitle')) qs('#wsFeastTitle').value = '';
                renderPersonalFeastsUI();
                renderDashboardSummary();
            }, { signal });
            document.querySelectorAll('[data-feast-preset]').forEach((b) => {
                b.addEventListener('click', () => {
                    const cur = readPersonalFeasts();
                    const mmdd = b.dataset.feastMmdd;
                    const cal = b.dataset.feastCal || 'new';
                    if (!cur.some((x) => x.mmdd === mmdd && x.cal === cal && String(x.title || '').trim() === String(b.dataset.feastPreset || '').trim())) {
                        const slug = String(b.dataset.feastPreset || '').trim().toLowerCase().replace(/[^a-z0-9\u0370-\u03ff\u1f00-\u1fff]+/gi, '-').slice(0, 32);
                        cur.push({ id: `preset-${mmdd}-${cal}-${slug}`, title: b.dataset.feastPreset, mmdd, cal });
                        const res = savePersonalFeasts(cur);
                        if (!res?.ok) {
                            setSyncBadge(res?.error === 'login-required' ? 'Απαιτείται σύνδεση Google.' : (res?.error || 'Αποτυχία αποθήκευσης.'));
                            return;
                        }
                        renderPersonalFeastsUI();
                        renderDashboardSummary();
                    }
                }, { signal });
            });
            qs('#wsFeastsIcsBtn')?.addEventListener('click', () => exportFeastsIcs(readPersonalFeasts()), { signal });
            qs('#wsAnnualIcsBtn')?.addEventListener('click', () => {
                const ok = exportAnnualEcclesiasticalIcs();
                setSyncBadge(ok ? 'Εξήχθη το ετήσιο εκκλησιαστικό ημερολόγιο (.ics).' : 'Προσθέστε τουλάχιστον μία εορτή ή αγαπημένη μονή για εξαγωγή .ics.');
            }, { signal });
            qs('#wsFeastsCopyBtn')?.addEventListener('click', async () => {
                const txt = readPersonalFeasts().map((f) => {
                    const n = computeNextFeastDate(f);
                    return `• ${f.title}: ${ctx.formatGreekDate(n.civil, false)} (${f.cal === 'old' ? 'Παλαιό' : 'Νέο'})`;
                }).join('\n');
                if (!txt) return;
                try { await navigator.clipboard.writeText(txt); } catch (e) {}
            }, { signal });

            // Personal Collections
            qs('#wsAddColBtn')?.addEventListener('click', () => {
                const name = (qs('#wsNewColName')?.value || '').trim();
                if (!name) return;
                const cur = readCollections();
                if (cur.length >= 12) return;
                cur.push({ id: `col-${Date.now()}`, name: name.slice(0, 80), itemIds: [] });
                const res = saveCollections(cur);
                if (!res?.ok) {
                    setSyncBadge(res?.error === 'login-required' ? 'Απαιτείται σύνδεση Google για δημιουργία συλλογής.' : (res?.error || 'Αποτυχία αποθήκευσης συλλογής.'));
                    return;
                }
                if (qs('#wsNewColName')) qs('#wsNewColName').value = '';
                renderCollectionsUI();
            }, { signal });

            // Instant Auto-Save Preferences on every change
            qs('#wsTrackCheckpoints')?.addEventListener('change', (e) => {
                const p = readPrefs();
                p.trackCheckpoints = Boolean(e.target.checked);
                const res = savePrefs(p);
                if (!res?.ok) {
                    e.target.checked = !e.target.checked;
                    setSyncBadge(res?.error || 'Αποτυχία αποθήκευσης προτιμήσεων.');
                    return;
                }
                renderResumeUI();
            }, { signal });

            const simpleCb = qs('#wsSimpleMode');
            if (simpleCb) {
                simpleCb.checked = Boolean(readPrefs().simpleMode);
                simpleCb.addEventListener('change', () => {
                    const p = readPrefs();
                    p.simpleMode = Boolean(simpleCb.checked);
                    const res = savePrefs(p);
                    if (!res?.ok) {
                        simpleCb.checked = !simpleCb.checked;
                        setSyncBadge(res?.error || 'Αποτυχία αποθήκευσης.');
                        return;
                    }
                    setSyncBadge(p.simpleMode ? 'Ενεργοποιήθηκε η Απλή Προβολή (μεγαλύτερα γράμματα & άμεσες συντομεύσεις).' : 'Επαναφορά κανονικής προβολής.');
                }, { signal });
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
                    }, { signal });
                    instBtn.addEventListener('click', async () => {
                        if (!deferredEvt) return;
                        deferredEvt.prompt();
                        try { await deferredEvt.userChoice; } catch (e) {}
                        deferredEvt = null;
                        instBtn.hidden = true;
                    }, { signal });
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
                    const res = savePrefs(p);
                    if (!res?.ok) {
                        setSyncBadge(res?.error || 'Αποτυχία αποθήκευσης προτιμήσεων.');
                        return;
                    }
                    ctx.setState({ calendar: p.calendar });
                    setSyncBadge('Οι προτιμήσεις αποθηκεύτηκαν.');
                }, { signal });
            });

            document.querySelectorAll('[data-ws-sync-cat]').forEach((cb) => {
                cb.addEventListener('change', () => {
                    const catKey = cb.dataset.wsSyncCat;
                    const p = readPrefs();
                    p.syncCategories[catKey] = cb.checked;
                    if (cb.checked) {
                        // Queue existing local items of the newly enabled category for sync even if they weren't just edited (Section 9.3)
                        const mappedSlot = catKey === 'profile' ? 'preferences' : catKey;
                        if (acc.FIXED_SLOTS.includes(mappedSlot)) acc.markDirtySlot(mappedSlot);
                    }
                    const res = savePrefs(p);
                    if (!res?.ok) {
                        cb.checked = !cb.checked;
                        setSyncBadge(res?.error || 'Αποτυχία αποθήκευσης.');
                    }
                }, { signal });
            });

            qs('#wsSavePrefsBtn')?.addEventListener('click', () => {
                const p = readPrefs();
                const res = savePrefs(p);
                if (!res?.ok) {
                    setSyncBadge(res?.error || 'Αποτυχία αποθήκευσης προτιμήσεων.');
                    return;
                }
                setSyncBadge('Όλες οι προτιμήσεις αποθηκεύτηκαν στον τρέχοντα λογαριασμό.');
            }, { signal });

            qs('#wsResetPrefsBtn')?.addEventListener('click', () => {
                const def = getDefaultPrefs();
                const res = savePrefs(def);
                if (!res?.ok) {
                    setSyncBadge(res?.error || 'Αποτυχία επαναφοράς προεπιλογών.');
                    return;
                }
                ctx.setState({ calendar: def.calendar });
                renderPrefsUI();
                setSyncBadge('Επαναφέρθηκαν οι προεπιλογές εμφάνισης (τα δεδομένα σας δεν διαγράφηκαν).');
            }, { signal });

            wsUnsubs.push(acc.subscribe(handleAccountState));
            handleAccountState(acc.getState());
        } else {
            wsUnsubs.push(acc.subscribe(() => applyGlobalPrefs(readPrefs())));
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
        buildAnnualEcclesiasticalIcs,
        collectAnnualEcclesiasticalEntries,
        addPersonalFeast: (item) => {
            if (!item || !item.title || !/^\d{2}-\d{2}$/.test(item.mmdd || '')) return false;
            const cur = readPersonalFeasts();
            const cal = item.cal === 'old' ? 'old' : 'new';
            if (cur.some((x) => x.mmdd === item.mmdd && x.cal === cal)) return false;
            cur.unshift({ id: `${item.mmdd}-${cal}`, title: String(item.title).slice(0, 90), mmdd: item.mmdd, cal });
            const res = savePersonalFeasts(cur);
            if (!res?.ok) return false;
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
    window.addEventListener('athos:date-rollover', renderHomePersonalSummary);
    window.addEventListener('athos:follows-updated', () => applyGlobalPrefs(readPrefs()));
    // ===== Daily Personal Edition («Η Ημέρα μου» — /proskynitari/#wsDailyEditionCard) =====
    function initDailyEdition(signal) {
        const cardBox = qs('#wsDailyEditionCard');
        const grid = qs('#dailyEditionGrid');
        const statusEl = qs('#dailyEditionStatus');
        const printPubBtn = qs('#dailyPrintPublicBtn');
        const printPrivBtn = qs('#dailyPrintPrivateBtn');
        if (!cardBox || !grid) return;

        let queueMinutes = 5;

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
                const evs = window.AthosPersonalCalendar.getOccurrencesInRange(todayK, todayK, {});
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
        }

        document.querySelectorAll('[data-daily-queue]').forEach((b) => {
            b.addEventListener('click', () => {
                queueMinutes = Number(b.dataset.dailyQueue) || 5;
                document.querySelectorAll('[data-daily-queue]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
                renderDaily();
            });
        });

        function triggerDailyPrint(includePrivate) {
            document.body.classList.add('athos-daily-printing');
            document.body.classList.toggle('athos-daily-print-public', !includePrivate);
            window.print();
            setTimeout(() => {
                document.body.classList.remove('athos-daily-printing', 'athos-daily-print-public');
            }, 300);
        }
        printPubBtn?.addEventListener('click', () => triggerDailyPrint(false), { signal });
        printPrivBtn?.addEventListener('click', () => triggerDailyPrint(true), { signal });

        wsUnsubs.push(acc.subscribe(renderDaily));
        const ctxUnsub = ctx.subscribe?.(renderDaily);
        if (typeof ctxUnsub === 'function') wsUnsubs.push(ctxUnsub);
        window.addEventListener('athos:calendar-updated', renderDaily, { signal });
        window.addEventListener('athos:feasts-updated', renderDaily, { signal });
        renderDaily();
    }

    // ===== Structured Reading Paths (7 / 15 / 30 days — /anagnostirio/#readingPathsBox) =====
    function initReadingPaths(signal) {
        const box = qs('#readingPathsBox');
        const host = qs('#readingPathSteps');
        const statusEl = qs('#readingPathStatus');
        if (!box || !host) return;

        const PATH_KEY = 'athos-reading-paths-v1';
        let activePath = '7d';
        let showReflection = false;

        const PATRISTIC_REFLECTIONS = [
            {
                father: 'Άγιος Ιωάννης ο Χρυσόστομος',
                quote: 'Η ανάγνωσις των θείων Γραφών κήπος εστί πνευματικός, φέρων καρπόν ησυχίας και παρακλήσεως.'
            },
            {
                father: 'Άγιος Γρηγόριος ο Παλαμάς',
                quote: 'Νους καθαρός εν προσευχή φωτίζεται υπό της θείας χάριτος και γίνεται δοχείον ειρήνης.'
            },
            {
                father: 'Όσιος Παΐσιος ο Αγιορείτης',
                quote: 'Η ταπείνωση και η αγάπη φέρνουν στον άνθρωπο την εσωτερική ανάπαυση, όποιος κι αν είναι ο κόπος της ημέρας.'
            },
            {
                father: 'Όσιος Σιλουανός ο Αθωνίτης',
                quote: 'Η ψυχή που γνώρισε την ειρήνη του Κυρίου προσεύχεται αβίαστα για όλον τον κόσμο με πραότητα.'
            },
            {
                father: 'Όσιος Νικόδημος ο Αγιορείτης',
                quote: 'Μη βιάζεσαι στην ανάγνωση· στάσου με προσοχή σε ό,τι αγγίζει την καρδιά σου, γιατί εκεί μιλά η χάρις.'
            },
            {
                father: 'Όσιος Εφραίμ ο Κατουνακιώτης',
                quote: 'Με υπομονή, υπακοή και λίγη σιωπή, η καρδιά μαλακώνει και δέχεται την ευλογία του Θεού.'
            }
        ];

        const mons = window.ATHOS_PLACES?.places?.filter((p) => p.type === 'Μονή') || [];
        const PATHS = {
            '7d': [
                { id: '7d-1', title: '1η Ημ.: Όσιος Αθανάσιος ο Αθωνίτης (Ιδρυτής Μ. Λαύρας)', url: 'mones/moni-01/index.html', desc: 'Η απαρχή του αγιορείτικου κοινοβίου (963).' },
                { id: '7d-2', title: '2η Ημ.: Όσιος Πέτρος ο Αθωνίτης — Ασκητικός βίος', url: 'synaxari/index.html', desc: 'Πενήντα έτη προσευχής στη σπηλιά του Άθωνα.' },
                { id: '7d-3', title: '3η Ημ.: Άγιος Γρηγόριος ο Παλαμάς & Ησυχασμός', url: 'pneumatikos-logos/index.html', desc: 'Η θεολογία του ακτίστου Φωτός και της νοεράς προσευχής.' },
                { id: '7d-4', title: '4η Ημ.: Όσιος Νικόδημος ο Αγιορείτης & Φιλοκαλία', url: 'vivliothiki/index.html', desc: 'Πατερικά κείμενα και αγιορείτικη παράδοση.' },
                { id: '7d-5', title: '5η Ημ.: Όσιος Σιλουανός ο Αθωνίτης', url: 'mones/moni-19/index.html', desc: 'Ταπεινοφροσύνη και αγάπη προς όλους.' },
                { id: '7d-6', title: '6η Ημ.: Όσιος Παΐσιος ο Αγιορείτης — Κελλί Παναγούδας (Ι.Μ. Κουτλουμουσίου)', url: 'mones/moni-06/index.html', desc: 'Η παρηγορία της προσευχής στον σύγχρονο κόσμο.' },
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
                { id: '30d-22', title: 'Ημέρα 22: Σκήτη Τιμίου Προδρόμου', url: 'mones/skiti-05/index.html', desc: 'Ασκητικό καθίδρυμα της περιοχής Μ. Λαύρας.' },
                { id: '30d-23', title: 'Ημέρα 23: Καυσοκαλύβια', url: 'mones/skiti-03/index.html', desc: 'Άκρα ησυχία στα νοτιοανατολικά του Άθωνα.' },
                { id: '30d-24', title: 'Ημέρα 24: Νέα Σκήτη', url: 'mones/skiti-02/index.html', desc: 'Κοντά στην Ι.Μ. Αγίου Παύλου.' },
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
            if (!acc.requireAuth('save-reading-path')) {
                if (statusEl) statusEl.textContent = 'Απαιτείται σύνδεση Google για αποθήκευση προόδου.';
                return;
            }
            const map = readDoneMap();
            const isMarkingDone = !map[id];
            if (map[id]) delete map[id];
            else map[id] = new Date().toISOString().slice(0, 10);
            const res = acc.writeKey(PATH_KEY, map, 'reading');
            if (!res || !res.ok) {
                if (statusEl) statusEl.textContent = res?.error || 'Αποτυχία αποθήκευσης προόδου.';
                return;
            }
            showReflection = isMarkingDone;
            render();
        }

        function render() {
            const steps = PATHS[activePath] || [];
            const doneMap = readDoneMap();
            const doneCount = steps.filter((s) => Boolean(doneMap[s.id])).length;
            const nextStep = steps.find((s) => !doneMap[s.id]);
            if (statusEl) {
                statusEl.replaceChildren(`Έχετε επισημάνει ${doneCount} από ${steps.length} ενότητες (αποθήκευση στον λογαριασμό σας — χωρίς βαθμολογία). `);
                if (nextStep) {
                    const nextA = createEl('a', 'hub-card-link', `Επόμενο βήμα: ${nextStep.title} →`);
                    nextA.href = relToRoot(nextStep.url);
                    statusEl.append(nextA);
                }
            }
            let reflEl = qs('#readingPathReflection');
            if (showReflection && doneCount > 0) {
                const refl = PATRISTIC_REFLECTIONS[doneCount % PATRISTIC_REFLECTIONS.length];
                if (!reflEl) {
                    reflEl = createEl('div', 'feast-alert');
                    reflEl.id = 'readingPathReflection';
                    reflEl.setAttribute('role', 'status');
                    host.parentNode?.insertBefore(reflEl, host);
                }
                reflEl.hidden = false;
                reflEl.replaceChildren(
                    createEl('div', 'feast-alert-title', `Εμπνευσμένος στοχασμός κατά την παράδοση — ${refl.father}`),
                    createEl('div', 'feast-alert-sub', refl.quote)
                );
            } else if (reflEl) {
                reflEl.hidden = true;
                reflEl.replaceChildren();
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
            }, { signal });
        });

        wsUnsubs.push(acc.subscribe(render));
        render();
    }

    // ===== Personal Spiritual Study Planner (#studyPlannerApp) =====
    function initStudyPlanner(signal) {
        const host = qs('#studyPlannerApp');
        if (!host) return;

        const Ico = window.AthosIcons;
        const SP_KEY = 'athos-study-planner-v1';
        const DAY_LABELS = ['Κυ', 'Δε', 'Τρ', 'Τε', 'Πε', 'Πα', 'Σα'];

        function getDefault() {
            return {
                minutesPerDay: 10,
                activeDays: [1, 2, 3, 4, 5],
                topics: ['gospel'],
                currentStep: 0,
                lastStudyDate: null,
                skipCount: 0,
                completedSteps: []
            };
        }

        function readPlan() {
            const raw = readScopedJSON(SP_KEY, null);
            return raw && typeof raw === 'object' && Array.isArray(raw.activeDays) ? raw : null;
        }

        function savePlan(plan) {
            if (!acc.requireAuth('study-planner')) {
                return { ok: false, error: 'Απαιτείται σύνδεση Google για αποθήκευση προγράμματος μελέτης.' };
            }
            const res = acc.writeKey(SP_KEY, plan, null);
            if (!res || !res.ok) {
                return { ok: false, error: res?.error || 'Αποτυχία αποθήκευσης προγράμματος μελέτης.' };
            }
            window.dispatchEvent(new CustomEvent('athos:study-updated'));
            return res;
        }

        // ===== Content generation =====
        function generateGospelSteps(minutes) {
            const steps = [
                {
                    id: 'gospel-interactive-john1',
                    title: 'Διαδραστική Μελέτη (Πατριαρχικό 1904): Ιωάν. 1:1, 3α',
                    topic: 'gospel',
                    est: minutes,
                    url: `evangelio/index.html?q=${encodeURIComponent('Ιωάν. 1:1')}`
                },
                {
                    id: 'gospel-interactive-beatitudes',
                    title: 'Διαδραστική Μελέτη (Πατριαρχικό 1904): Ματθ. 5:3–4',
                    topic: 'gospel',
                    est: minutes,
                    url: `evangelio/index.html?q=${encodeURIComponent('Ματθ. 5:3')}`
                },
                {
                    id: 'gospel-interactive-john3',
                    title: 'Διαδραστική Μελέτη (Πατριαρχικό 1904): Ιωάν. 3:16–17',
                    topic: 'gospel',
                    est: minutes,
                    url: `evangelio/index.html?q=${encodeURIComponent('Ιωάν. 3:16')}`
                },
                {
                    id: 'gospel-interactive-luke18',
                    title: 'Διαδραστική Μελέτη (Πατριαρχικό 1904): Λουκ. 18:13β',
                    topic: 'gospel',
                    est: minutes,
                    url: `evangelio/index.html?q=${encodeURIComponent('Λουκ. 18:13')}`
                },
                {
                    id: 'gospel-interactive-matt11',
                    title: 'Διαδραστική Μελέτη (Πατριαρχικό 1904): Ματθ. 11:28–29',
                    topic: 'gospel',
                    est: minutes,
                    url: `evangelio/index.html?q=${encodeURIComponent('Ματθ. 11:28')}`
                }
            ];
            const todayK = ctx.athensDateKey(new Date());
            const count = minutes <= 5 ? 14 : (minutes <= 15 ? 21 : 30);
            for (let i = 0; i < count; i++) {
                const dk = ctx.shiftCivilKey(todayK, i);
                steps.push({
                    id: `gospel-daily-${dk}`,
                    title: `Ευαγγελικό Ανάγνωσμα: ${ctx.formatGreekDate(dk, false)}`,
                    topic: 'gospel',
                    est: minutes,
                    url: `imerologio/anagnosmata/index.html?date=${dk}&calendar=old`
                });
            }
            return steps;
        }

        function generateSaintsSteps(minutes) {
            const steps = [];
            const todayK = ctx.athensDateKey(new Date());
            const count = minutes <= 5 ? 14 : (minutes <= 15 ? 21 : 30);
            for (let i = 0; i < count; i++) {
                const dk = ctx.shiftCivilKey(todayK, i);
                const oldK = ctx.civilToJulianKey(dk);
                steps.push({
                    id: `saints-${dk}`,
                    title: `Συναξάρι: ${ctx.formatGreekDate(dk, false)}`,
                    topic: 'saints',
                    est: minutes,
                    url: `synaxari/index.html?date=${dk}&calendar=old`
                });
            }
            return steps;
        }

        function generatePatristicSteps(minutes) {
            const steps = [];
            const todayK = ctx.athensDateKey(new Date());
            const count = minutes <= 5 ? 14 : (minutes <= 15 ? 21 : 30);
            for (let i = 0; i < count; i++) {
                const dk = ctx.shiftCivilKey(todayK, i);
                const oldK = ctx.civilToJulianKey(dk);
                steps.push({
                    id: `patristic-${dk}`,
                    title: `Αναγνώσματα: ${ctx.formatGreekDate(dk, false)}`,
                    topic: 'patristic',
                    est: minutes,
                    url: `imerologio/anagnosmata/index.html?date=${dk}&calendar=old`
                });
            }
            return steps;
        }

        function generateSequence(plan) {
            const all = [];
            const topics = Array.isArray(plan.topics) ? plan.topics : ['gospel'];
            if (topics.includes('gospel') || topics.includes('combined')) {
                all.push(...generateGospelSteps(plan.minutesPerDay));
            }
            if (topics.includes('saints') || topics.includes('combined')) {
                all.push(...generateSaintsSteps(plan.minutesPerDay));
            }
            if (topics.includes('patristic') || topics.includes('combined')) {
                all.push(...generatePatristicSteps(plan.minutesPerDay));
            }
            if (topics.includes('combined') && all.length > 1) {
                // Interleave topics for combined
                const byTopic = {};
                all.forEach((s) => {
                    (byTopic[s.topic] = byTopic[s.topic] || []).push(s);
                });
                const keys = Object.keys(byTopic);
                const merged = [];
                const maxLen = Math.max(...keys.map((k) => byTopic[k].length));
                for (let i = 0; i < maxLen; i++) {
                    keys.forEach((k) => {
                        if (byTopic[k][i]) merged.push(byTopic[k][i]);
                    });
                }
                return merged;
            }
            return all;
        }

        function getNextActiveDay(plan) {
            const todayK = ctx.athensDateKey(new Date());
            const todayDow = new Date().getDay();
            const days = plan.activeDays || [1, 2, 3, 4, 5];
            for (let offset = 1; offset <= 7; offset++) {
                const dow = (todayDow + offset) % 7;
                if (days.includes(dow)) {
                    return ctx.shiftCivilKey(todayK, offset);
                }
            }
            return ctx.shiftCivilKey(todayK, 1);
        }

        const TOPIC_LABELS = {
            gospel: 'Μελέτη Ευαγγελίου',
            saints: 'Βίοι Αγίων',
            patristic: 'Πατερικά κείμενα',
            combined: 'Συνδυαστική μελέτη'
        };

        function topicLabel(topic) {
            return TOPIC_LABELS[topic] || topic;
        }

        function makeBtn(text, cls, onClick, icon) {
            let btn;
            if (Ico?.makeControl) {
                try {
                    btn = Ico.makeControl({ icon: icon || 'check', label: text, tooltip: text, labeled: true, shortLabel: text });
                    if (cls) btn.className += ' ' + cls;
                } catch (e) {
                    btn = createEl('button', cls || 'control-btn', text);
                    btn.type = 'button';
                }
            } else {
                btn = createEl('button', cls || 'control-btn', text);
                btn.type = 'button';
            }
            if (onClick) btn.addEventListener('click', onClick);
            return btn;
        }

        // ===== Render Setup Panel =====
        function renderSetup(existingPlan) {
            host.replaceChildren();
            const draft = existingPlan ? { ...existingPlan } : getDefault();

            const card = createEl('div', 'planner-card');
            card.style.marginTop = '0';

            card.append(createEl('h3', 'subsection-heading', 'Ρύθμιση Πνευματικής Μελέτης'));
            card.append(createEl('p', 'live-note', 'Επιλέξτε χρόνο, ημέρες και θέματα για το πρόγραμμα μελέτης σας. Χωρίς πίεση — αν χάσετε μια ημέρα, το πρόγραμμα μεταφέρεται αυτόματα.'));

            // Time buttons
            const timeRow = createEl('div', 'cal-toolbar');
            timeRow.style.justifyContent = 'flex-start';
            timeRow.style.marginTop = '0.65rem';
            timeRow.append(createEl('span', 'muted-sub', 'Χρόνος ανά συνεδρία:'));
            [5, 10, 15, 30].forEach((m) => {
                const b = createEl('button', 'control-btn', `${m}′`);
                b.type = 'button';
                b.setAttribute('aria-pressed', String(draft.minutesPerDay === m));
                b.addEventListener('click', () => {
                    draft.minutesPerDay = m;
                    timeRow.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
                    updateSummary();
                });
                timeRow.append(b);
            });
            card.append(timeRow);

            // Day checkboxes
            const dayRow = createEl('div', 'cal-toolbar');
            dayRow.style.justifyContent = 'flex-start';
            dayRow.style.marginTop = '0.5rem';
            dayRow.append(createEl('span', 'muted-sub', 'Ημέρες μελέτης:'));
            const dayOrder = [1, 2, 3, 4, 5, 6, 0]; // Mon-Sun
            dayOrder.forEach((dow) => {
                const lbl = createEl('label', 'layer-check');
                const cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.checked = draft.activeDays.includes(dow);
                cb.addEventListener('change', () => {
                    if (cb.checked && !draft.activeDays.includes(dow)) draft.activeDays.push(dow);
                    else draft.activeDays = draft.activeDays.filter((d) => d !== dow);
                    draft.activeDays.sort((a, b) => a - b);
                    updateSummary();
                });
                lbl.append(cb, ' ', DAY_LABELS[dow]);
                dayRow.append(lbl);
            });
            card.append(dayRow);

            // Topic checkboxes
            const topicRow = createEl('div', 'cal-toolbar');
            topicRow.style.justifyContent = 'flex-start';
            topicRow.style.marginTop = '0.5rem';
            topicRow.append(createEl('span', 'muted-sub', 'Θέματα:'));
            const topicKeys = ['gospel', 'saints', 'patristic', 'combined'];
            topicKeys.forEach((tk) => {
                const lbl = createEl('label', 'layer-check');
                const cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.checked = draft.topics.includes(tk);
                cb.addEventListener('change', () => {
                    if (tk === 'combined') {
                        // Combined is exclusive — deselect others
                        if (cb.checked) {
                            draft.topics = ['combined'];
                            topicRow.querySelectorAll('input[type="checkbox"]').forEach((x) => {
                                if (x !== cb) x.checked = false;
                            });
                        } else {
                            draft.topics = ['gospel'];
                            topicRow.querySelector('input[type="checkbox"]').checked = true;
                        }
                    } else {
                        // Deselect combined if another is chosen
                        if (cb.checked) {
                            draft.topics = draft.topics.filter((t) => t !== 'combined');
                            topicRow.querySelectorAll('input[type="checkbox"]').forEach((x) => {
                                if (x.checked && x !== cb && x.dataset.spTopic === 'combined') x.checked = false;
                            });
                            if (!draft.topics.includes(tk)) draft.topics.push(tk);
                        } else {
                            draft.topics = draft.topics.filter((t) => t !== tk);
                            if (!draft.topics.length) { draft.topics = ['gospel']; cb.checked = true; }
                        }
                    }
                    updateSummary();
                });
                cb.dataset.spTopic = tk;
                lbl.append(cb, ' ', topicLabel(tk));
                topicRow.append(lbl);
            });
            card.append(topicRow);

            // Summary line
            const summary = createEl('p', 'fast-main');
            summary.style.marginTop = '0.65rem';
            function updateSummary() {
                const sessionsPerWeek = draft.activeDays.length;
                const totalMin = sessionsPerWeek * draft.minutesPerDay;
                summary.textContent = `${sessionsPerWeek} συνεδρίες εβδομαδιαίως · ${totalMin} λεπτά`;
            }
            updateSummary();
            card.append(summary);

            // Create button
            const createBtn = createEl('button', 'btn-ecclesiastical', 'Δημιουργία Προγράμματος');
            createBtn.type = 'button';
            createBtn.style.marginTop = '0.75rem';
            createBtn.addEventListener('click', () => {
                if (!draft.activeDays.length) return;
                draft.currentStep = 0;
                draft.completedSteps = [];
                draft.lastStudyDate = null;
                draft.skipCount = 0;
                const res = savePlan(draft);
                if (!res?.ok) {
                    summary.textContent = res?.error || 'Απαιτείται σύνδεση Google για αποθήκευση.';
                    return;
                }
                render();
            });
            card.append(createBtn);

            host.append(card);
        }

        // ===== Render Active Plan =====
        function renderActive(plan) {
            host.replaceChildren();
            const seq = generateSequence(plan);
            if (!seq.length) { renderSetup(plan); return; }

            const curIdx = Math.min(plan.currentStep || 0, seq.length - 1);
            const step = seq[curIdx];
            const completedSet = new Set(plan.completedSteps || []);
            const doneCount = completedSet.size;
            const pct = seq.length ? Math.round((doneCount / seq.length) * 100) : 0;

            const card = createEl('div', 'planner-card');
            card.style.marginTop = '0';

            // Progress
            const progress = createEl('p', 'hub-card-kicker', `Βήμα ${curIdx + 1}/${seq.length} · ${pct}% ολοκληρωμένα`);
            card.append(progress);

            // Progress bar
            const barWrap = createEl('div', '');
            barWrap.style.cssText = 'height:6px;background:var(--color-border,#333);border-radius:3px;margin:0.45rem 0 0.75rem;overflow:hidden';
            const bar = createEl('div', '');
            bar.style.cssText = `height:100%;width:${pct}%;background:var(--color-gold,#b99a58);border-radius:3px;transition:width 0.3s`;
            barWrap.append(bar);
            card.append(barWrap);

            // Current step card
            const stepCard = createEl('article', 'hub-card');
            stepCard.append(createEl('span', 'hub-card-kicker', topicLabel(step.topic) + ` · ${step.est} λεπτά (ενδ.)`));
            stepCard.append(createEl('h3', '', step.title));

            // Link to content
            const goLink = createEl('a', 'hub-card-link', 'Άνοιγμα ανάγνωσης →');
            goLink.href = relToRoot(step.url);
            stepCard.append(goLink);

            card.append(stepCard);

            // Action buttons
            const actRow = createEl('div', 'hero-cta-row');
            actRow.style.justifyContent = 'flex-start';
            actRow.style.marginTop = '0.65rem';

            const spStatus = createEl('p', 'live-note', '');
            spStatus.style.marginTop = '0.45rem';

            const doneBtn = makeBtn('Ολοκλήρωσα ✓', 'btn-ecclesiastical', () => {
                const todayK = ctx.athensDateKey(new Date());
                const nextPlan = {
                    ...plan,
                    completedSteps: [...(plan.completedSteps || [])],
                    lastStudyDate: todayK,
                    skipCount: 0
                };
                if (!nextPlan.completedSteps.includes(step.id)) {
                    nextPlan.completedSteps.push(step.id);
                }
                // Advance to next incomplete step
                let next = curIdx + 1;
                while (next < seq.length && nextPlan.completedSteps.includes(seq[next].id)) next++;
                nextPlan.currentStep = next < seq.length ? next : seq.length;
                const res = savePlan(nextPlan);
                if (!res?.ok) {
                    spStatus.textContent = res?.error || 'Απαιτείται σύνδεση Google για αποθήκευση.';
                    return;
                }
                render();
            }, 'check');
            actRow.append(doneBtn);

            const skipBtn = makeBtn('Παράλειψη σήμερα', 'control-btn', () => {
                const nextPlan = { ...plan, skipCount: (plan.skipCount || 0) + 1 };
                const res = savePlan(nextPlan);
                if (!res?.ok) {
                    spStatus.textContent = res?.error || 'Απαιτείται σύνδεση Google για αποθήκευση.';
                    return;
                }
                render();
            }, 'chevron-right');
            actRow.append(skipBtn);

            card.append(actRow, spStatus);

            // Next scheduled date
            const nextDate = getNextActiveDay(plan);
            const nextNote = createEl('p', 'muted-sub', `Επόμενη προγραμματισμένη ημέρα: ${ctx.formatGreekDate(nextDate, false)}`);
            nextNote.style.marginTop = '0.5rem';
            card.append(nextNote);

            // Completed message
            if (plan.currentStep >= seq.length && doneCount >= seq.length) {
                const congrats = createEl('p', 'fast-main', 'Ολοκληρώσατε όλα τα βήματα του προγράμματος μελέτης! Μπορείτε να δημιουργήσετε νέο πρόγραμμα.');
                congrats.style.marginTop = '0.65rem';
                card.append(congrats);
            }

            // Settings link
            const settingsLink = createEl('button', 'control-btn', 'Αλλαγή ρυθμίσεων');
            settingsLink.type = 'button';
            settingsLink.style.marginTop = '0.65rem';
            settingsLink.addEventListener('click', () => renderSetup(plan));
            card.append(settingsLink);

            host.append(card);
        }

        function render() {
            const plan = readPlan();
            if (!plan) renderSetup(null);
            else renderActive(plan);
        }

        wsUnsubs.push(acc.subscribe(render));
        window.addEventListener('athos:study-updated', render, { signal });
        render();
    }

    // ===== Personal Day Builder (#dayBuilder — /proskynitari/) =====
    function initDayBuilder(signal) {
        var wrap = qs('#dayBuilder');
        if (!wrap) return;
        var toolbar = qs('#dayToolbar');
        var statusEl = qs('#dayStatus');
        var timeline = qs('#dayTimeline');
        var actionsBar = qs('#dayActions');
        if (!toolbar) return;
        toolbar.replaceChildren();

        // Build toolbar controls
        var dateLabel = createEl('span', 'muted-sub', 'Ημερομηνία:');
        var dateIn = document.createElement('input');
        dateIn.type = 'date';
        dateIn.id = 'dayDateIn';
        dateIn.value = ctx.athensDateKey(new Date());

        var startLabel = createEl('span', 'muted-sub', 'Από:');
        var startTime = document.createElement('input');
        startTime.type = 'time'; startTime.id = 'dayStartIn'; startTime.value = '09:00';

        var endLabel = createEl('span', 'muted-sub', 'Έως:');
        var endTime = document.createElement('input');
        endTime.type = 'time'; endTime.id = 'dayEndIn'; endTime.value = '17:00';

        var srcLabel = createEl('span', 'muted-sub', 'Πηγή:');
        var srcSelect = document.createElement('select');
        srcSelect.className = 'cal-select';
        srcSelect.id = 'daySourceSel';
        srcSelect.append(new Option('Μονές που ακολουθώ', 'followed'));
        srcSelect.append(new Option('Πρόγραμμα Προσκυνήματος', 'plan'));
        srcSelect.append(new Option('Όλες οι Μονές Άθωνα', 'all'));

        var paceLabel = createEl('span', 'muted-sub', 'Ρυθμός:');
        var paceSelect = document.createElement('select');
        paceSelect.className = 'cal-select';
        paceSelect.id = 'dayPaceSel';
        paceSelect.append(new Option('Χαλαρός (2.6 χλμ/ώ)', 'relaxed'));
        paceSelect.append(new Option('Κανονικός (3.2 χλμ/ώ)', 'normal', true, true));
        paceSelect.append(new Option('Γρήγορος (3.8 χλμ/ώ)', 'fast'));

        var buildBtn = createEl('button', 'btn-ecclesiastical', 'Δημιουργία Ενδεικτικής Διαδρομής');
        buildBtn.type = 'button';

        toolbar.append(dateLabel, dateIn, startLabel, startTime, endLabel, endTime, srcLabel, srcSelect, paceLabel, paceSelect, buildBtn);

        var currentStops = [];

        function getUserLocation() {
            var prof = readProfile();
            if (prof && prof.locality && Number.isFinite(prof.locality.lat) && Number.isFinite(prof.locality.lon)) {
                return { id: null, lat: prof.locality.lat, lon: prof.locality.lon, name: prof.locality.name || 'Τοποθεσία χρήστη' };
            }
            return { id: 'karyes', lat: 40.2572, lon: 24.2450, name: 'Καρυές (Άγιον Όρος)' };
        }

        function computeLegEstimate(fromId, fromLat, fromLon, toPlace, paceKey) {
            if (fromId && toPlace?.id && window.AthosTrails) {
                var seg = window.AthosTrails.estimateSegment(fromId, toPlace.id, { pace: paceKey });
                if (seg && seg.ok) {
                    return {
                        km: seg.km,
                        ascentM: seg.ascentM,
                        walkingMin: seg.walkingMin,
                        safeMin: seg.safeMin,
                        isGraphRoute: seg.isGraphRoute,
                        difficultyLabel: seg.difficultyLabel || ''
                    };
                }
            }
            var d = haversineKm(fromLat, fromLon, toPlace.lat, toPlace.lon);
            var walk = Math.max(10, Math.round((d / 3.2) * 1.45 * 60));
            return { km: Math.round(d * 10) / 10, ascentM: null, walkingMin: walk, safeMin: Math.round(walk * 1.25), isGraphRoute: false, difficultyLabel: '' };
        }

        function getSourcePlaces(src) {
            var allPlaces = window.ATHOS_PLACES?.places || [];
            if (src === 'followed') {
                var ids = readScopedJSON('athos-followed-monasteries-v1', []);
                if (!Array.isArray(ids) || !ids.length) return [];
                return ids.map(function (id) { return allPlaces.find(function (p) { return p.id === id; }); }).filter(Boolean);
            }
            if (src === 'plan') {
                var planPlaces = [];
                try {
                    planPlaces = window.AthosPlan?.getSelectedPlaces?.() || [];
                } catch (e) {}
                if (!planPlaces.length) {
                    var plan = window.AthosPlan?.getPlan?.() || readScopedJSON('athos-pilgrimage-plan-v1', null);
                    if (plan && Array.isArray(plan.placeIds)) {
                        planPlaces = plan.placeIds.map(function (id) { return allPlaces.find(function (p) { return p.id === id; }); }).filter(Boolean);
                    }
                }
                return planPlaces;
            }
            // 'all' — all monasteries
            return allPlaces.filter(function (p) { return p.kind === 'monastery' || (p.type && /Μον/i.test(p.type)); });
        }

        function parseMinutes(timeStr) {
            var parts = timeStr.split(':');
            return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
        }

        function minutesToTimeStr(totalMin) {
            var h = Math.floor(totalMin / 60) % 24;
            var m = totalMin % 60;
            return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
        }

        function getTodayFeastConnections(place, dateStr) {
            var connections = [];
            var targetK = (dateStr && ctx.isValidDateKey && ctx.isValidDateKey(dateStr)) ? dateStr : ctx.athensDateKey(new Date());
            var oldK = ctx.civilToJulianKey(targetK);
            var mmddOld = oldK.slice(5, 10);
            // Check ATHOS_EORTOLOGIO
            var eo = window.ATHOS_EORTOLOGIO;
            if (eo && eo.fixed) {
                var saints = eo.fixed[mmddOld] || [];
                // Check if any saint name appears in place name or description
                saints.forEach(function (s) {
                    if (place.name && s && (place.name.indexOf(s.split(' ')[0]) > -1 || (place.desc && place.desc.indexOf(s.split(' ')[0]) > -1))) {
                        connections.push('Εορτή: ' + s);
                    }
                });
            }
            // Check ATHOS_RELATIONSHIPS
            var rels = window.ATHOS_RELATIONSHIPS;
            if (rels && Array.isArray(rels.edges)) {
                rels.edges.forEach(function (edge) {
                    if (edge.targetId === place.id && edge.feastJulian === mmddOld) {
                        connections.push('Εορτή Αγίου: ' + (edge.saintName || ''));
                    }
                });
            }
            return connections;
        }

        function getSunsetStr(lat, lon, dateStr) {
            if (!window.SunCalc || !window.SunCalc.getTimes) return null;
            try {
                var d = dateStr ? new Date(dateStr + 'T12:00:00') : new Date();
                var times = window.SunCalc.getTimes(d, lat, lon);
                if (times && times.sunset) {
                    var h = times.sunset.getHours();
                    var m = times.sunset.getMinutes();
                    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
                }
            } catch (e) {}
            return null;
        }

        function buildItinerary() {
            var src = srcSelect.value;
            var dateStr = (dateIn && dateIn.value) ? dateIn.value : ctx.athensDateKey(new Date());
            var places = getSourcePlaces(src);
            if (!places.length) {
                if (statusEl) statusEl.textContent = 'Δεν βρέθηκαν μονές στην επιλεγμένη πηγή. Δοκιμάστε «Όλες οι Μονές Άθωνα» ή ακολουθήστε μονές.';
                timeline.replaceChildren();
                actionsBar.hidden = true;
                currentStops = [];
                return;
            }

            var userLoc = getUserLocation();
            var startMin = parseMinutes(startTime.value || '09:00');
            var endMin = parseMinutes(endTime.value || '17:00');
            if (endMin <= startMin) {
                if (statusEl) statusEl.textContent = 'Η ώρα λήξης πρέπει να είναι μεταγενέστερη της έναρξης.';
                return;
            }

            // Sort by distance from user location
            var paceKey = paceSelect?.value || 'normal';
            var sorted = places.map(function (p) {
                var leg0 = computeLegEstimate(userLoc.id, userLoc.lat, userLoc.lon, p, paceKey);
                return { place: p, dist: leg0.km, leg: leg0 };
            }).sort(function (a, b) { return a.dist - b.dist; });

            // Build the itinerary greedily (nearest-neighbor by trail estimate from previous stop)
            var stops = [];
            var curId = userLoc.id;
            var curLat = userLoc.lat, curLon = userLoc.lon;
            var curMin = startMin;
            var visitDuration = 45; // minutes per visit
            var used = new Set();

            for (var i = 0; i < sorted.length; i++) {
                var bestIdx = -1, bestLeg = null, bestScore = Infinity;
                for (var j = 0; j < sorted.length; j++) {
                    if (used.has(j)) continue;
                    var candLeg = computeLegEstimate(curId, curLat, curLon, sorted[j].place, paceKey);
                    var score = candLeg.safeMin || candLeg.walkingMin;
                    if (score < bestScore) { bestScore = score; bestIdx = j; bestLeg = candLeg; }
                }
                if (bestIdx < 0 || !bestLeg) break;

                var travelMin = Math.max(10, bestLeg.safeMin || bestLeg.walkingMin);
                var arriveMin = curMin + travelMin;
                var departMin = arriveMin + visitDuration;

                if (departMin > endMin) break;

                var nextPlace = sorted[bestIdx].place;
                stops.push({
                    place: nextPlace,
                    travelMin: travelMin,
                    walkingMin: bestLeg.walkingMin,
                    travelDist: bestLeg.km,
                    ascentM: bestLeg.ascentM,
                    isGraphRoute: bestLeg.isGraphRoute,
                    difficultyLabel: bestLeg.difficultyLabel,
                    arriveTime: minutesToTimeStr(arriveMin),
                    departTime: minutesToTimeStr(departMin),
                    arriveMin: arriveMin,
                    departMin: departMin
                });

                used.add(bestIdx);
                curId = nextPlace.id;
                curLat = nextPlace.lat;
                curLon = nextPlace.lon;
                curMin = departMin;
            }

            currentStops = stops;
            renderTimeline(stops, userLoc, startMin, endMin, dateStr);
        }

        function renderTimeline(stops, userLoc, startMin, endMin, dateStr) {
            timeline.replaceChildren();
            actionsBar.hidden = true;

            if (!stops.length) {
                if (statusEl) statusEl.textContent = 'Ο διαθέσιμος χρόνος δεν επαρκεί ούτε για μία στάση. Αυξήστε το χρονικό παράθυρο.';
                return;
            }

            if (statusEl) statusEl.textContent = 'Δημιουργήθηκε ενδεικτική διαδρομή με ' + stops.length + ' στάσεις.';

            var grid = createEl('div', 'hub-grid');

            // Starting point card
            var startCard = createEl('article', 'hub-card');
            startCard.append(createEl('span', 'hub-card-kicker', 'Αφετηρία'));
            startCard.append(createEl('h3', '', userLoc.name));
            startCard.append(createEl('p', 'muted-sub', 'Ώρα αναχώρησης: ' + minutesToTimeStr(startMin)));
            grid.append(startCard);

            // Each stop
            var lastId = userLoc.id;
            var lastLat = userLoc.lat, lastLon = userLoc.lon;
            var sunsetStr = null;
            var afterSunset = false;
            var fmtDur = window.AthosTrails?.formatDuration || function (m) { return '~' + m + ' λεπτά'; };

            stops.forEach(function (stop, idx) {
                var card = createEl('article', 'hub-card');
                var elev = window.AthosTrails?.getElevation?.(stop.place.id);

                card.append(createEl('span', 'hub-card-kicker', 'Στάση ' + (idx + 1) + (elev !== null && elev !== undefined ? ' · ~' + elev + ' μ.' : '')));
                card.append(createEl('h3', '', stop.place.name));

                card.append(createEl('p', 'muted-sub', 'Ώρα: ' + stop.arriveTime + ' – ' + stop.departTime + ' (ενδεικτικά)'));
                var routeDesc = stop.isGraphRoute
                    ? ('Μονοπάτι: ~' + stop.travelDist.toFixed(1) + ' χλμ.'
                        + (Number.isFinite(stop.ascentM) ? ' · +' + stop.ascentM + ' μ. ανάβαση' : '')
                        + ' · εκτ. ' + fmtDur(stop.walkingMin)
                        + ' (με περιθώριο 25%: ' + fmtDur(stop.travelMin) + ')')
                    : ('Μετάβαση: ~' + stop.travelMin + ' λεπτά · ' + stop.travelDist.toFixed(1) + ' χλμ. (ενδεικτική ευθεία εκτίμηση)');
                card.append(createEl('p', 'muted-sub', routeDesc));
                card.append(createEl('p', 'muted-sub', 'Επίσκεψη: ~45 λεπτά (ενδεικτικά)'));

                if (stop.place.desc) {
                    card.append(createEl('p', '', stop.place.desc));
                }

                // Feast connections
                var feasts = getTodayFeastConnections(stop.place, dateStr);
                if (feasts.length) {
                    feasts.forEach(function (f) {
                        var fp = createEl('p', 'live-note', '🎉 ' + f);
                        fp.style.marginTop = '0.3rem';
                        card.append(fp);
                    });
                }

                // Check sunset
                if (!sunsetStr) {
                    sunsetStr = getSunsetStr(stop.place.lat, stop.place.lon, dateStr);
                }
                if (sunsetStr && stop.departTime > sunsetStr) {
                    afterSunset = true;
                }

                // Stop action buttons (move up + remove)
                var btnRow = createEl('div', 'cal-toolbar');
                btnRow.style.justifyContent = 'flex-start';
                btnRow.style.marginTop = '0.4rem';

                if (idx > 0) {
                    var upBtn = createEl('button', 'control-btn', '↑');
                    upBtn.type = 'button';
                    upBtn.title = 'Μετακίνηση πάνω';
                    upBtn.addEventListener('click', function () {
                        var tmp = currentStops[idx - 1];
                        currentStops[idx - 1] = currentStops[idx];
                        currentStops[idx] = tmp;
                        recalculate(currentStops, userLoc, startMin, endMin, dateStr);
                    });
                    btnRow.append(upBtn);
                }

                var removeBtn = createEl('button', 'control-btn', 'Αφαίρεση');
                removeBtn.type = 'button';
                removeBtn.addEventListener('click', function () {
                    currentStops = currentStops.filter(function (s) { return s.place.id !== stop.place.id; });
                    recalculate(currentStops, userLoc, startMin, endMin, dateStr);
                });
                btnRow.append(removeBtn);
                card.append(btnRow);

                grid.append(card);
                lastId = stop.place.id;
                lastLat = stop.place.lat;
                lastLon = stop.place.lon;
            });

            // Return estimate
            var lastStop = stops[stops.length - 1];
            var paceKeyRet = paceSelect?.value || 'normal';
            var retLeg = computeLegEstimate(lastId, lastLat, lastLon, userLoc, paceKeyRet);
            var returnMin = Math.max(10, retLeg.safeMin || retLeg.walkingMin);
            var returnTime = minutesToTimeStr(lastStop.departMin + returnMin);

            var retCard = createEl('article', 'hub-card');
            retCard.append(createEl('span', 'hub-card-kicker', 'Εκτιμώμενη Επιστροφή'));
            retCard.append(createEl('h3', '', userLoc.name));
            retCard.append(createEl('p', 'muted-sub', 'Ώρα άφιξης: ~' + returnTime + ' (ενδεικτικά)'));
            retCard.append(createEl('p', 'muted-sub', retLeg.isGraphRoute
                ? ('Επιστροφή (μονοπάτι): ~' + retLeg.km.toFixed(1) + ' χλμ. · +' + retLeg.ascentM + ' μ. · ' + fmtDur(returnMin))
                : ('Επιστροφή: ~' + returnMin + ' λεπτά · ' + retLeg.km.toFixed(1) + ' χλμ. (ενδεικτικά)')));
            grid.append(retCard);

            timeline.append(grid);

            // Sunset warning
            if (afterSunset && sunsetStr) {
                var warn = createEl('p', 'live-note', '⚠ Το πρόγραμμα ξεπερνά τη δύση ηλίου (~' + sunsetStr + '). Προσαρμόστε τις ώρες.');
                warn.style.color = '#b93842';
                warn.style.marginTop = '0.5rem';
                timeline.append(warn);
            }

            // Check if return is after endTime
            if (lastStop.departMin + returnMin > endMin) {
                var lateWarn = createEl('p', 'live-note', '⚠ Η εκτιμώμενη ώρα επιστροφής (' + returnTime + ') ξεπερνά την ώρα λήξης (' + minutesToTimeStr(endMin) + ').');
                lateWarn.style.color = '#b93842';
                lateWarn.style.marginTop = '0.3rem';
                timeline.append(lateWarn);
            }

            // Show action buttons
            actionsBar.hidden = false;
            actionsBar.replaceChildren();

            var saveBtn = createEl('button', 'btn-ecclesiastical', 'Επιβεβαίωση & Αποθήκευση στο Ημερολόγιο');
            saveBtn.type = 'button';
            saveBtn.addEventListener('click', function () {
                if (!acc.requireAuth('calendar-write')) {
                    if (statusEl) statusEl.textContent = 'Απαιτείται σύνδεση Google για αποθήκευση στο ημερολόγιο.';
                    return;
                }
                var targetDate = dateStr || ctx.athensDateKey(new Date());
                var saved = 0;
                var lastErr = '';
                currentStops.forEach(function (stop) {
                    if (window.AthosPersonalCalendar && window.AthosPersonalCalendar.saveEvent) {
                        var res = window.AthosPersonalCalendar.saveEvent({
                            title: 'Επίσκεψη: ' + stop.place.name,
                            date: targetDate,
                            category: 'pilgrimage',
                            allDay: false,
                            startTime: stop.arriveTime,
                            endTime: stop.departTime
                        }, 'Ενδεικτική στάση ημέρας (ευθεία απόσταση)');
                        if (res && res.ok) saved++;
                        else if (res && res.error) lastErr = res.error;
                    }
                });
                if (!saved) {
                    if (statusEl) statusEl.textContent = lastErr || 'Δεν αποθηκεύτηκαν στάσεις στο προσωπικό ημερολόγιο.';
                    return;
                }
                if (statusEl) statusEl.textContent = 'Αποθηκεύτηκαν ' + saved + ' στάσεις στο προσωπικό ημερολόγιο ✓';
                window.dispatchEvent(new CustomEvent('athos:calendar-updated'));
            });

            var clearBtn = createEl('button', 'control-btn', 'Εκκαθάριση');
            clearBtn.type = 'button';
            clearBtn.addEventListener('click', function () {
                currentStops = [];
                timeline.replaceChildren();
                actionsBar.hidden = true;
                if (statusEl) statusEl.textContent = 'Το πρόγραμμα εκκαθαρίστηκε.';
            });

            actionsBar.append(saveBtn, clearBtn);
        }

        function recalculate(stops, userLoc, startMin, endMin, dateStr) {
            // Recalculate travel times after removal or reordering
            var paceKey = paceSelect?.value || 'normal';
            var curId = userLoc.id;
            var curLat = userLoc.lat, curLon = userLoc.lon;
            var curMin = startMin;
            var visitDuration = 45;

            stops.forEach(function (stop) {
                var leg = computeLegEstimate(curId, curLat, curLon, stop.place, paceKey);
                var travelMin = Math.max(10, leg.safeMin || leg.walkingMin);
                stop.travelMin = travelMin;
                stop.walkingMin = leg.walkingMin;
                stop.travelDist = leg.km;
                stop.ascentM = leg.ascentM;
                stop.isGraphRoute = leg.isGraphRoute;
                stop.difficultyLabel = leg.difficultyLabel;
                stop.arriveMin = curMin + travelMin;
                stop.departMin = stop.arriveMin + visitDuration;
                stop.arriveTime = minutesToTimeStr(stop.arriveMin);
                stop.departTime = minutesToTimeStr(stop.departMin);

                curId = stop.place.id;
                curLat = stop.place.lat;
                curLon = stop.place.lon;
                curMin = stop.departMin;
            });

            renderTimeline(stops, userLoc, startMin, endMin, dateStr);
        }

        buildBtn.addEventListener('click', buildItinerary, { signal });
    }

    // ===== Pilgrimage Suitable Date Finder (#dateFinderApp — /proskynitari/) =====
    function initDateFinder(signal) {
        var wrap = qs('#dateFinderApp');
        if (!wrap) return;
        var toolbar = qs('#dfToolbar');
        var statusEl = qs('#dfStatus');
        var resultsEl = qs('#dfResults');
        if (!toolbar || !resultsEl) return;

        toolbar.replaceChildren();

        var todayKey = ctx.athensDateKey(new Date());
        var defaultEndKey = ctx.shiftCivilKey(todayKey, 30);

        var startLabel = createEl('span', 'muted-sub', 'Από:');
        var startIn = document.createElement('input');
        startIn.type = 'date';
        startIn.id = 'dfStartIn';
        startIn.value = todayKey;

        var endLabel = createEl('span', 'muted-sub', 'Έως:');
        var endIn = document.createElement('input');
        endIn.type = 'date';
        endIn.id = 'dfEndIn';
        endIn.value = defaultEndKey;

        var calLabel = createEl('span', 'muted-sub', 'Ημερολόγιο:');
        var calSel = document.createElement('select');
        calSel.className = 'cal-select';
        calSel.id = 'dfCalSel';
        calSel.append(new Option('Παλαιό (Αγιορείτικο)', 'old'));
        calSel.append(new Option('Νέο (Εκκλησιαστικό)', 'new'));
        calSel.value = ctx.getCal() === 'new' ? 'new' : 'old';

        var monLabel = createEl('span', 'muted-sub', 'Μονή:');
        var monSel = document.createElement('select');
        monSel.className = 'cal-select';
        monSel.id = 'dfMonasterySel';
        monSel.append(new Option('Όλες οι Μονές (προαιρετικό)', ''));

        var allPlaces = window.ATHOS_PLACES?.places || [];
        allPlaces
            .filter(function (p) { return p.kind === 'monastery' || (p.type && /Μον/i.test(p.type)); })
            .forEach(function (p) {
                monSel.append(new Option(p.name, p.id));
            });

        var findBtn = createEl('button', 'btn-ecclesiastical', 'Εύρεση Κατάλληλων Ημερομηνιών');
        findBtn.type = 'button';

        toolbar.append(startLabel, startIn, endLabel, endIn, calLabel, calSel, monLabel, monSel, findBtn);

        function julianKeyForCivil(dateKey) {
            if (typeof ctx.civilToJulianKey === 'function') return ctx.civilToJulianKey(dateKey);
            return ctx.shiftCivilKey(dateKey, -13);
        }

        function runSearch() {
            var sKey = startIn.value;
            var eKey = endIn.value;
            if (!ctx.isValidDateKey(sKey) || !ctx.isValidDateKey(eKey)) {
                if (statusEl) statusEl.textContent = 'Παρακαλώ επιλέξτε έγκυρες ημερομηνίες έναρξης και λήξης.';
                resultsEl.replaceChildren();
                return;
            }
            if (sKey > eKey) {
                var tmp = sKey; sKey = eKey; eKey = tmp;
                startIn.value = sKey; endIn.value = eKey;
            }

            var totalDays = ctx.diffCivilDays(sKey, eKey) + 1;
            var capped = false;
            if (totalDays > 90) {
                totalDays = 90;
                capped = true;
            }

            var cal = calSel.value === 'new' ? 'new' : 'old';
            var monId = monSel.value || '';
            var eoFixed = window.ATHOS_EORTOLOGIO?.fixed || {};
            var eoMovable = window.ATHOS_EORTOLOGIO?.movable || {};
            var edges = window.ATHOS_RELATIONSHIPS?.edges || [];
            var personalFeasts = readPersonalFeasts();

            var candidates = [];
            for (var i = 0; i < totalDays; i++) {
                var d = ctx.shiftCivilKey(sKey, i);
                var julKey = julianKeyForCivil(d);
                var julMmdd = julKey.slice(5, 10);
                var newMmdd = d.slice(5, 10);
                var activeMmdd = cal === 'old' ? julMmdd : newMmdd;

                var occs = window.AthosPersonalCalendar?.getOccurrencesInRange
                    ? window.AthosPersonalCalendar.getOccurrencesInRange(d, d)
                    : [];
                var isBusy = occs.length > 0;

                var fixedList = Array.isArray(eoFixed[activeMmdd]) ? eoFixed[activeMmdd] : [];
                var movableList = [];
                if (typeof ctx.orthodoxPaschaCivil === 'function') {
                    var yr = Number(d.slice(0, 4));
                    var pascha = ctx.orthodoxPaschaCivil(yr);
                    var diffPascha = String(ctx.diffCivilDays(pascha, d));
                    if (Array.isArray(eoMovable[diffPascha])) movableList = eoMovable[diffPascha];
                }

                var matchedEdges = edges.filter(function (edge) {
                    var edgeMmdd = cal === 'old' ? edge.feastJulian : (edge.feastNew || edge.feastJulian);
                    if (edgeMmdd !== activeMmdd) return false;
                    if (monId && edge.targetId !== monId && edge.containerMonastery !== monId) return false;
                    return true;
                });

                var matchedPersonal = personalFeasts.filter(function (f) {
                    var targetMmdd = f.cal === 'old' ? julMmdd : newMmdd;
                    return f.mmdd === targetMmdd;
                });

                var score = isBusy ? 0 : 50;
                if (matchedEdges.length) {
                    score += monId ? (45 * matchedEdges.length) : (25 * Math.min(matchedEdges.length, 2));
                }
                if (matchedPersonal.length) score += 30 * Math.min(matchedPersonal.length, 2);
                if (movableList.length) score += 15;
                if (fixedList.length) {
                    var hasMajor = fixedList.some(function (t) { return !/^Εορτή:/i.test(t); });
                    score += hasMajor ? 12 : 4;
                }

                var dt = new Date(d + 'T12:00:00Z');
                var dow = dt.getUTCDay();
                if (dow === 0 || dow === 6) score += 3;

                candidates.push({
                    dateKey: d,
                    julKey: julKey,
                    activeMmdd: activeMmdd,
                    isBusy: isBusy,
                    occs: occs,
                    fixedList: fixedList,
                    movableList: movableList,
                    matchedEdges: matchedEdges,
                    matchedPersonal: matchedPersonal,
                    score: score
                });
            }

            candidates.sort(function (a, b) {
                if (b.score !== a.score) return b.score - a.score;
                return a.dateKey < b.dateKey ? -1 : (a.dateKey > b.dateKey ? 1 : 0);
            });

            var top = candidates.slice(0, 8);
            resultsEl.replaceChildren();

            if (!top.length) {
                if (statusEl) statusEl.textContent = 'Δεν βρέθηκαν ημερομηνίες στο επιλεγμένο διάστημα.';
                return;
            }

            var freeCount = candidates.filter(function (c) { return !c.isBusy; }).length;
            if (statusEl) {
                statusEl.textContent =
                    'Αξιολογήθηκαν ' + totalDays + ' ημέρες' + (capped ? ' (όριο 90 ημερών)' : '') +
                    ' · ' + freeCount + ' ελεύθερες στο προσωπικό σας ημερολόγιο. ' +
                    'Προσοχή: Οι εορτές αφορούν το ημερολογιακό εορτολόγιο και δεν αποτελούν επιβεβαιωμένο ωράριο ακολουθιών ή διαθεσιμότητα Μονής.';
            }

            top.forEach(function (item) {
                var card = createEl('article', 'hub-card');
                var calTag = cal === 'old' ? 'Παλαιό · Ιουλ. ' + item.julKey.slice(5, 10) : 'Νέο Ημερολόγιο';
                var availTag = item.isBusy
                    ? 'Απασχολημένη (' + item.occs.length + ' καταχ.)'
                    : 'Ελεύθερη ημέρα';

                var kicker = createEl('span', 'hub-card-kicker', availTag + ' · ' + calTag);
                if (item.isBusy) kicker.style.color = '#b93842';
                card.append(kicker);

                card.append(createEl('h3', 'hub-card-title', ctx.formatGreekDate(item.dateKey, true)));

                if (item.matchedEdges.length) {
                    item.matchedEdges.forEach(function (edge) {
                        card.append(createEl('p', 'fast-main', 'Πανήγυρις / Μονή: ' + edge.targetName + ' (' + edge.saintName + ')'));
                    });
                }

                if (item.matchedPersonal.length) {
                    card.append(createEl('p', 'fast-main', 'Προσωπική εορτή: ' + item.matchedPersonal.map(function (f) { return f.title; }).join(', ')));
                }

                if (item.movableList.length) {
                    card.append(createEl('p', 'muted-sub', 'Κινητή εορτή: ' + item.movableList.join(' · ')));
                }

                if (item.fixedList.length) {
                    card.append(createEl('p', 'muted-sub', 'Εορτολόγιο (ενδεικτική μνήμη): ' + item.fixedList.slice(0, 2).join(' · ')));
                } else if (!item.matchedEdges.length && !item.matchedPersonal.length && !item.movableList.length) {
                    card.append(createEl('p', 'muted-sub', 'Καθημερινή ημερομηνία χωρίς μεγάλη καταγεγραμμένη πανήγυρη.'));
                }

                if (item.isBusy) {
                    card.append(createEl('p', 'live-note', 'Ημερολόγιο: ' + item.occs.map(function (o) { return o.title; }).slice(0, 2).join(', ')));
                }

                var transferBtn = createEl('button', 'control-btn', 'Μεταφορά στον Σχεδιαστή Ημέρας');
                transferBtn.type = 'button';
                transferBtn.style.marginTop = '0.5rem';
                transferBtn.addEventListener('click', function () {
                    var dayDateIn = qs('#dayDateIn');
                    var dayBuilder = qs('#dayBuilder');
                    var dayStatus = qs('#dayStatus');
                    if (dayDateIn) dayDateIn.value = item.dateKey;
                    if (dayStatus) {
                        dayStatus.textContent = 'Επιλέχθηκε η ημερομηνία ' + ctx.formatGreekDate(item.dateKey, true) + ' από τον Εντοπιστή.';
                    }
                    if (dayBuilder && typeof dayBuilder.scrollIntoView === 'function') {
                        dayBuilder.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    } else if (statusEl) {
                        statusEl.textContent = 'Επιλέχθηκε η ημερομηνία ' + ctx.formatGreekDate(item.dateKey, true) + ' (ο Σχεδιαστής Ημέρας δεν είναι διαθέσιμος σε αυτή τη σελίδα).';
                    }
                });
                card.append(transferBtn);

                resultsEl.append(card);
            });
        }

        findBtn.addEventListener('click', runSearch, { signal });
    }

    function mountWorkspace() {
        cleanupWorkspace();
        wsAbort = new AbortController();
        const signal = wsAbort.signal;
        applyGlobalPrefs(readPrefs());
        renderHomePersonalSummary();
        initCheckpointsTracker();
        initWorkspacePage(signal);
        initDailyEdition(signal);
        initDayBuilder(signal);
        initDateFinder(signal);
        initReadingPaths(signal);
        initStudyPlanner(signal);
    }
    mountWorkspace();
    if (window.AthosPageNav) {
        window.AthosPageNav.onMount('workspace', mountWorkspace);
        window.AthosPageNav.onUnmount('workspace', cleanupWorkspace);
    } else {
        (window.__ATHOS_MOUNTS = window.__ATHOS_MOUNTS || []).push(['workspace', mountWorkspace]);
        (window.__ATHOS_UNMOUNTS = window.__ATHOS_UNMOUNTS || []).push(['workspace', cleanupWorkspace]);
    }
})();
