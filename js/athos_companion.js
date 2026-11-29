/*
 * AthosCompanion: Thin Contextual Orchestration Engine
 * Correlates active date/calendar, locality, confirmed feast, personal events, pilgrimage stage,
 * library checkpoints, verified relationship graph, and online/offline state with zero PII telemetry.
 */
(function () {
    'use strict';

    const ctx = window.AthosContext;
    const acc = window.AthosAccount;
    const lib = window.AthosLibrary;
    const Ico = window.AthosIcons;
    if (!ctx) return;

    const qs = (sel) => document.querySelector(sel);

    function relToRoot(path) {
        return (document.body?.dataset.siteRoot || './') + String(path || '').replace(/^\/+/, '');
    }

    function createEl(tag, cls, text) {
        const el = document.createElement(tag);
        if (cls) el.className = cls;
        if (text !== undefined) el.textContent = text;
        return el;
    }

    function getEdges() {
        const g = window.ATHOS_RELATIONSHIPS;
        return Array.isArray(g?.edges) ? g.edges : [];
    }

    function getRelatedForPlace(placeId) {
        if (!placeId) return [];
        return getEdges().filter((e) => e.targetId === placeId || e.containerMonastery === placeId);
    }

    function getRelatedForFeast(feastNameOrMmdd, cal) {
        const q = String(feastNameOrMmdd || '').toLowerCase();
        if (!q) return [];
        return getEdges().filter((e) => {
            if (cal === 'old' && e.feastJulian === q) return true;
            if (cal === 'new' && e.feastNew === q) return true;
            return q.length >= 4 && String(e.saintName || '').toLowerCase().includes(q);
        });
    }

    function getViewModel() {
        const todayAthens = ctx.athensDateKey(new Date());
        const browseDate = ctx.getDate ? ctx.getDate() : todayAthens;
        const browseCal = ctx.getCal ? ctx.getCal() : 'old';
        const prof = window.AthosProfile?.readProfile ? window.AthosProfile.readProfile() : {};
        const trip = window.AthosPlan ? window.AthosPlan.getPlan() : null;
        const cp = acc ? acc.readKey('athos-reading-checkpoints-v1', {}) : {};
        const calEvents = window.AthosPersonalCalendar
            ? window.AthosPersonalCalendar.getOccurrencesInRange(todayAthens, ctx.shiftCivilKey(todayAthens, 14))
            : [];
        const followed = acc ? acc.readKey('athos-followed-monasteries-v1', []) : [];

        let tripStage = 'none';
        let daysToTrip = null;
        if (trip && (trip.arrival || trip.placeIds?.length)) {
            if (trip.arrival && ctx.isValidDateKey(trip.arrival)) {
                daysToTrip = ctx.diffCivilDays(todayAthens, trip.arrival);
                if (daysToTrip > 6) tripStage = 'planning';
                else if (daysToTrip >= 0) tripStage = 'forecast-window';
                else if (!trip.departure || todayAthens <= trip.departure) tripStage = 'on-trip';
                else tripStage = 'past';
            } else {
                tripStage = 'planning';
            }
        }

        return {
            todayAthens,
            browseDate,
            browseCal,
            online: navigator.onLine !== false,
            profile: prof,
            trip,
            tripStage,
            daysToTrip,
            nextEvent: calEvents[0] || null,
            checkpoint: cp,
            followedCount: Array.isArray(followed) ? followed.length : 0
        };
    }

    function renderContextualNextStrip() {
        const host = qs('#contextualNextStrip');
        if (!host) return;

        const vm = getViewModel();
        const path = window.location.pathname || '';
        const suggestions = [];
        const seenHrefs = new Set();

        const pushSuggestion = (relUrl, label, reason, iconName) => {
            if (suggestions.length >= 3) return;
            const norm = relUrl.split('?')[0].split('#')[0];
            if (!norm || path.endsWith('/' + norm) || seenHrefs.has(relUrl)) return;
            seenHrefs.add(relUrl);
            suggestions.push({ href: relToRoot(relUrl), label, reason, icon: iconName || 'book-open' });
        };

        // 1. Monastery/Skete Detail Page -> Verified Saint Relation + Trip Planner + Map
        const monMatch = path.match(/\/mones\/((?:moni|skiti)-\d+)\//);
        if (monMatch) {
            const pid = monMatch[1];
            const rels = getRelatedForPlace(pid);
            if (rels.length) {
                const edge = rels[0];
                const calUrl = `imerologio/index.html?calendar=old`;
                pushSuggestion(calUrl, `${edge.saintName} (${edge.feastJulian} Ιουλ.)`, 'Τεκμηριωμένη σχέση Μονής–Αγίου', 'calendar');
            }
            pushSuggestion(`topothesia/index.html?place=${encodeURIComponent(pid)}#locationApp`, 'Χάρτης & Απόσταση', 'Πυξίδα & Θέση', 'map-pin');
            pushSuggestion('proskynima/index.html', 'Προσθήκη στον Σχεδιαστή', 'Οργάνωση επίσκεψης', 'calendar-plus');
        }

        // 2. Calendar / Synaxari / Readings -> Contextual Gospel, Recipes, Parishes
        if (path.includes('/imerologio/') || path.includes('/synaxari/')) {
            if (!path.includes('/anagnosmata/')) {
                pushSuggestion(`imerologio/anagnosmata/index.html?date=${vm.browseDate}&calendar=${vm.browseCal}`, 'Αναγνώσματα & Πατέρες Ημέρας', 'Η επιλεγμένη ημερομηνία', 'book-open');
            } else {
                pushSuggestion('evangelio/index.html', 'Διαδραστικό Ευαγγέλιο (Λέξη-Λέξη)', 'Πατριαρχικό Κείμενο 1904', 'book-open');
            }
            pushSuggestion(`syntages/index.html?date=${vm.browseDate}&calendar=${vm.browseCal}`, 'Σχεδιαστής Νηστίσιμων Γευμάτων', 'Βάσει νηστείας ημέρας', 'heart');
            pushSuggestion('akolouthies/index.html', 'Ακολουθίες Ενοριών & Μεταδόσεις', 'Σημερινό πρόγραμμα', 'landmark');
        }

        // 3. Stage-Aware Pilgrimage Suggestion (when within 6 days forecast window)
        if (vm.tripStage === 'forecast-window' && !path.includes('/kairos/') && !path.includes('/proskynima/')) {
            pushSuggestion('kairos/index.html', `Καιρός & Θάλασσα Άθωνα (σε ${vm.daysToTrip} ημ.)`, 'Το ταξίδι σας πλησιάζει', 'compass');
        }

        // 4. Resume Study Checkpoint if not already on target URL
        const resumeItem = vm.checkpoint?.lastReading || vm.checkpoint?.lastAudio;
        if (resumeItem && resumeItem.url && !path.endsWith(resumeItem.url.replace(/^\/+/, ''))) {
            pushSuggestion(resumeItem.url, `Συνέχιση: ${String(resumeItem.title || '').slice(0, 40)}`, 'Τελευταία μελέτη', 'bookmark-check');
        }

        // 5. Offline hint or Default Contextual Helpful Next Actions (only if helpful)
        if (!vm.online && !path.includes('/proskynima/')) {
            pushSuggestion('anagnostirio/index.html', 'Αποθηκευμένα Εκτός Σύνδεσης', 'Λειτουργία offline', 'bookmark');
        } else if (!suggestions.length && !path.includes('/proskynitari/') && path !== '/' && !path.endsWith('/index.html')) {
            pushSuggestion('proskynitari/index.html', 'Το Προσκυνητάρι μου (Εβδομάδα)', 'Προσωπικός χώρος', 'user');
        }

        if (!suggestions.length) {
            host.hidden = true;
            host.replaceChildren();
            return;
        }

        host.hidden = false;
        host.replaceChildren();
        const wrap = createEl('div', 'wrap');
        const inner = createEl('div', 'contextual-strip-inner');
        const lbl = createEl('span', 'hub-card-kicker', 'Σχετικά Επόμενα Βήματα');
        const row = createEl('div', 'icon-toolbar');
        suggestions.slice(0, 3).forEach((s) => {
            const a = Ico
                ? Ico.makeControl({ href: s.href, icon: s.icon, label: `${s.label} (${s.reason})`, tooltip: s.reason, labeled: true, shortLabel: s.label })
                : createEl('a', 'control-btn', s.label);
            if (!Ico) a.href = s.href;
            row.append(a);
        });
        inner.append(lbl, row);
        wrap.append(inner);
        host.append(wrap);
    }

    let lastDateCheck = ctx.athensDateKey(new Date());
    function handleDateRollover() {
        const nowAthens = ctx.athensDateKey(new Date());
        if (nowAthens !== lastDateCheck) {
            lastDateCheck = nowAthens;
            ctx.setState({ date: nowAthens }, { explicitDate: false });
            renderContextualNextStrip();
        }
    }

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') handleDateRollover();
    });
    window.addEventListener('athos:account-changed', renderContextualNextStrip);
    window.addEventListener('athos:plan-updated', renderContextualNextStrip);
    window.addEventListener('athos:profile-updated', renderContextualNextStrip);
    window.addEventListener('online', renderContextualNextStrip);
    window.addEventListener('offline', renderContextualNextStrip);
    ctx.subscribe?.(renderContextualNextStrip);

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', renderContextualNextStrip);
    } else {
        renderContextualNextStrip();
    }
    if (window.AthosPageNav) window.AthosPageNav.onMount('companion', renderContextualNextStrip);
    else (window.__ATHOS_MOUNTS = window.__ATHOS_MOUNTS || []).push(['companion', renderContextualNextStrip]);

    window.AthosCompanion = {
        getViewModel,
        getRelatedForPlace,
        getRelatedForFeast,
        refresh: renderContextualNextStrip
    };
})();
