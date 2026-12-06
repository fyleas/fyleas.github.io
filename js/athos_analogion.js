(function () {
    'use strict';

    const PREFS_KEY = 'athos-analogion-prefs-v1';
    const DIRTY_SLOT = 'reading';

    const FONT_SIZES = {
        normal: { label: 'Κανονικό', css: '1rem' },
        large: { label: 'Μεγάλο', css: '1.15rem' },
        xlarge: { label: 'Πολύ μεγάλο', css: '1.32rem' }
    };

    const LINE_HEIGHTS = {
        normal: { label: 'Κανονικό', css: '1.6' },
        relaxed: { label: 'Άνετο', css: '1.95' }
    };

    const RELATION_LABELS = {
        founded: 'Ίδρυσε',
        livedAt: 'Έζησε / Ασκήτεψε',
        abbotAt: 'Ηγούμενος',
        patronOf: 'Προστάτης'
    };

    const PSALM_135_EXCERPT =
        'Ἐξομολογεῖσθε τῷ Κυρίῳ, ὅτι ἀγαθός, ἀλληλούια· ὅτι εἰς τὸν αἰῶνα τὸ ἔλεος Αὐτοῦ. ' +
        'Ἐξομολογεῖσθε τῷ Θεῷ τῶν θεῶν, ὅτι εἰς τὸν αἰῶνα τὸ ἔλεος Αὐτοῦ. ' +
        'Ἐξομολογεῖσθε τῷ Κυρίῳ τῶν κυρίων, ὅτι εἰς τὸν αἰῶνα τὸ ἔλεος Αὐτοῦ.';

    let prefs = { fontSize: 'normal', lineHeight: 'normal', lastSection: 'eortes' };
    let unsubContext = null;
    let accountListenerBound = false;

    function relToRoot(path) {
        return (document.body?.dataset.siteRoot || './') + String(path || '').replace(/^\/+/, '');
    }

    function qs(sel, root) {
        return (root || document).querySelector(sel);
    }

    function createEl(tag, cls, text) {
        const el = document.createElement(tag);
        if (cls) el.className = cls;
        if (text !== undefined && text !== null) el.textContent = text;
        return el;
    }

    function getAccount() {
        return window.AthosAccount || null;
    }

    function getContext() {
        return window.AthosContext || null;
    }

    function loadPrefs() {
        const defaults = { fontSize: 'normal', lineHeight: 'normal', lastSection: 'eortes' };
        prefs = { ...defaults };
        const acc = getAccount();
        const saved = acc ? acc.readKey(PREFS_KEY, null) : (() => {
            try { return JSON.parse(localStorage.getItem(PREFS_KEY) || 'null'); } catch (e) { return null; }
        })();
        if (saved && typeof saved === 'object') {
            prefs = {
                fontSize: FONT_SIZES[saved.fontSize] ? saved.fontSize : defaults.fontSize,
                lineHeight: LINE_HEIGHTS[saved.lineHeight] ? saved.lineHeight : defaults.lineHeight,
                lastSection: saved.lastSection || defaults.lastSection
            };
        }
    }

    function savePrefs(showFeedback) {
        const acc = getAccount();
        const res = acc ? acc.writeKey(PREFS_KEY, { ...prefs }, null) : (() => {
            try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); return { ok: true }; } catch (e) { return { ok: false }; }
        })();
        if (!res || !res.ok) {
            if (showFeedback) setStatus('Δεν αποθηκεύτηκαν οι προτιμήσεις.');
            return false;
        }
        if (showFeedback) {
            setStatus(acc && acc.isSignedIn()
                ? 'Οι προτιμήσεις ανάγνωσης και η τελευταία ενότητα αποθηκεύτηκαν τοπικά στον λογαριασμό σας.'
                : 'Οι προτιμήσεις ανάγνωσης αποθηκεύτηκαν τοπικά στη συσκευή σας.');
        }
        return true;
    }

    function setStatus(msg) {
        const el = qs('#analogionSaveStatus');
        if (el) el.textContent = msg || '';
    }

    function getTraditionLabel(cal) {
        if (cal === 'new') return 'Νέο Εκκλησιαστικό';
        if (cal === 'both') return 'Και τα δύο (Παλαιό Ιουλιανό & Νέο Εκκλησιαστικό)';
        return 'Παλαιό Ιουλιανό';
    }

    function collectFeastsForMmDd(mmdd) {
        const eort = window.ATHOS_EORTOLOGIO;
        if (!eort || !eort.fixed) return [];
        const items = eort.fixed[mmdd];
        return Array.isArray(items) ? items : [];
    }

    function collectMovableFeasts(ctx, civilKey) {
        const eort = window.ATHOS_EORTOLOGIO;
        if (!eort || !eort.movable || !ctx || typeof ctx.orthodoxPaschaCivil !== 'function') return [];
        const year = Number(civilKey.slice(0, 4));
        if (!Number.isFinite(year)) return [];
        const paschaKey = ctx.orthodoxPaschaCivil(year);
        if (!paschaKey) return [];
        const diff = ctx.diffCivilDays(paschaKey, civilKey);
        const items = eort.movable[String(diff)];
        return Array.isArray(items) ? items : [];
    }

    function collectAthosEdges(mmdd, calMode) {
        const rel = window.ATHOS_RELATIONSHIPS;
        if (!rel || !Array.isArray(rel.edges)) return [];
        return rel.edges.filter((edge) => {
            if (calMode === 'old') return edge.feastJulian === mmdd;
            return (edge.feastNew || edge.feastJulian) === mmdd;
        });
    }

    function buildDaySummary(ctx) {
        const civilKey = ctx ? ctx.getDate() : '';
        const cal = ctx ? ctx.getCal() : 'old';
        const julianKey = ctx && civilKey ? ctx.civilToJulianKey(civilKey) : civilKey;
        const civilMmDd = civilKey ? civilKey.slice(5) : '';
        const julianMmDd = julianKey ? julianKey.slice(5) : '';

        const civilText = ctx && civilKey ? ctx.formatGreekDate(civilKey, true) : '—';
        const julianText = ctx && julianKey ? ctx.formatGreekDate(julianKey, false) : '—';

        const movableFeasts = ctx && civilKey ? collectMovableFeasts(ctx, civilKey) : [];

        const groups = [];
        if (cal === 'old' || cal === 'both') {
            groups.push({
                id: 'old',
                title: `Παλαιό Ιουλιανό (${julianText})`,
                mmdd: julianMmDd,
                feasts: collectFeastsForMmDd(julianMmDd),
                edges: collectAthosEdges(julianMmDd, 'old')
            });
        }
        if (cal === 'new' || cal === 'both') {
            groups.push({
                id: 'new',
                title: `Νέο Εκκλησιαστικό (${civilText})`,
                mmdd: civilMmDd,
                feasts: collectFeastsForMmDd(civilMmDd),
                edges: collectAthosEdges(civilMmDd, 'new')
            });
        }

        return { civilKey, cal, julianKey, civilText, julianText, movableFeasts, groups };
    }

    function applyReadingStyles(container) {
        if (!container) return;
        const fs = FONT_SIZES[prefs.fontSize] || FONT_SIZES.normal;
        const lh = LINE_HEIGHTS[prefs.lineHeight] || LINE_HEIGHTS.normal;
        container.style.fontSize = fs.css;
        container.style.lineHeight = lh.css;
    }

    function render() {
        const root = qs('#analogionDynamicApp');
        if (!root) return;

        const ctx = getContext();
        const summary = buildDaySummary(ctx);
        const acc = getAccount();
        const signedIn = Boolean(acc && acc.isSignedIn());

        root.replaceChildren();

        const title = createEl('h2', 'section-title', 'Δυναμικό Ψηφιακό Αναλόγιο Ημέρας');
        title.style.fontSize = '1.35rem';
        root.append(title);

        const traditionNote = createEl(
            'p',
            'live-note',
            `Παράδοση: ${getTraditionLabel(summary.cal)} · Πολιτική ημερομηνία: ${summary.civilText} · Παλαιό Ιουλιανό: ${summary.julianText}. ` +
            'Σημείωση: Το αναλόγιο ακολουθεί το επιλεγμένο ημερολόγιο μελέτης και δεν αποτελεί ζωντανό πρόγραμμα ωρών ακολουθιών ιερών μονών.'
        );
        root.append(traditionNote);

        // Reading Mode Controls
        const controlsCard = createEl('div', 'cal-toolbar');
        controlsCard.style.justifyContent = 'flex-start';
        controlsCard.style.marginTop = '0.75rem';
        controlsCard.setAttribute('role', 'region');
        controlsCard.setAttribute('aria-label', 'Ρυθμίσεις ανάγνωσης αναλογίου');

        const fsLabel = createEl('span', 'muted-sub', 'Γραμματοσειρά:');
        controlsCard.append(fsLabel);
        Object.keys(FONT_SIZES).forEach((key) => {
            const btn = createEl('button', 'control-btn', FONT_SIZES[key].label);
            btn.type = 'button';
            btn.setAttribute('aria-pressed', prefs.fontSize === key ? 'true' : 'false');
            btn.addEventListener('click', () => {
                prefs.fontSize = key;
                applyReadingStyles(readingBody);
                render();
                if (signedIn) savePrefs(false);
            });
            controlsCard.append(btn);
        });

        const lhLabel = createEl('span', 'muted-sub', 'Διάστιχο:');
        lhLabel.style.marginLeft = '0.5rem';
        controlsCard.append(lhLabel);
        Object.keys(LINE_HEIGHTS).forEach((key) => {
            const btn = createEl('button', 'control-btn', LINE_HEIGHTS[key].label);
            btn.type = 'button';
            btn.setAttribute('aria-pressed', prefs.lineHeight === key ? 'true' : 'false');
            btn.addEventListener('click', () => {
                prefs.lineHeight = key;
                applyReadingStyles(readingBody);
                render();
                if (signedIn) savePrefs(false);
            });
            controlsCard.append(btn);
        });

        const saveBtn = createEl(
            'button',
            'btn-ecclesiastical',
            signedIn ? 'Αποθήκευση προτιμήσεων & θέσης' : 'Αποθήκευση προτιμήσεων (Σύνδεση)'
        );
        saveBtn.type = 'button';
        saveBtn.style.marginLeft = 'auto';
        saveBtn.addEventListener('click', () => {
            savePrefs(true);
        });
        controlsCard.append(saveBtn);

        root.append(controlsCard);

        const saveStatus = createEl('p', 'live-note');
        saveStatus.id = 'analogionSaveStatus';
        saveStatus.setAttribute('role', 'status');
        saveStatus.style.marginTop = '0.35rem';
        root.append(saveStatus);

        // Reading body affected by font size & line height
        const readingBody = createEl('div', '');
        readingBody.id = 'analogionReadingBody';
        readingBody.style.marginTop = '0.85rem';
        applyReadingStyles(readingBody);

        // Section 1: Εορτές & Αγιορείτικες Συνδέσεις Ημέρας
        const feastsSection = createEl('section', '');
        feastsSection.id = 'analogionSectionEortes';
        feastsSection.setAttribute('aria-label', 'Εορτές και Αγιορείτικες συνδέσεις ημέρας');

        const feastsHeaderRow = createEl('div', 'cal-toolbar');
        feastsHeaderRow.style.justifyContent = 'space-between';
        const feastsH3 = createEl('h3', '', 'Εορτές & Αγιορείτικες Συνδέσεις Ημέρας');
        feastsH3.style.margin = '0';
        const markEortesBtn = createEl(
            'button',
            'control-btn',
            prefs.lastSection === 'eortes' ? 'Επιλεγμένο σημείο ανάγνωσης' : 'Ορισμός σημείου ανάγνωσης'
        );
        markEortesBtn.type = 'button';
        markEortesBtn.setAttribute('aria-pressed', prefs.lastSection === 'eortes' ? 'true' : 'false');
        markEortesBtn.addEventListener('click', () => {
            prefs.lastSection = 'eortes';
            if (savePrefs(true)) render();
        });
        feastsHeaderRow.append(feastsH3, markEortesBtn);
        feastsSection.append(feastsHeaderRow);

        if (summary.movableFeasts.length) {
            const movNote = createEl('p', 'live-note', `Κινητός κύκλος ημέρας: ${summary.movableFeasts.join(' · ')}`);
            movNote.style.marginTop = '0.4rem';
            feastsSection.append(movNote);
        }

        const grid = createEl('div', 'hub-grid');
        grid.style.marginTop = '0.75rem';

        summary.groups.forEach((group) => {
            const card = createEl('article', 'hub-card');
            card.append(createEl('span', 'hub-card-kicker', group.title));

            const h4 = createEl('h4', '', 'Εορτολόγιο Ημέρας');
            h4.style.margin = '0.35rem 0';
            card.append(h4);

            if (group.feasts.length) {
                const ul = createEl('ul', '');
                ul.style.paddingLeft = '1.15rem';
                ul.style.margin = '0.35rem 0 0.65rem';
                group.feasts.forEach((f) => {
                    ul.append(createEl('li', '', f));
                });
                card.append(ul);
            } else {
                card.append(createEl('p', 'muted-sub', 'Δεν αναφέρεται σταθερή εορτή στο τοπικό ευρετήριο για αυτή την ημερομηνία.'));
            }

            const h4Edges = createEl('h4', '', 'Αγιορείτικες Συνδέσεις');
            h4Edges.style.margin = '0.5rem 0 0.35rem';
            card.append(h4Edges);

            if (group.edges.length) {
                const ulEdges = createEl('ul', '');
                ulEdges.style.paddingLeft = '1.15rem';
                ulEdges.style.margin = '0.25rem 0 0.5rem';
                group.edges.forEach((edge) => {
                    const relLabel = RELATION_LABELS[edge.relation] || 'Σύνδεση';
                    ulEdges.append(createEl('li', '', `${edge.saintName} — ${relLabel}: ${edge.targetName}`));
                });
                card.append(ulEdges);
            } else {
                card.append(createEl('p', 'muted-sub', 'Δεν καταγράφεται ειδική αγιορείτικη κτιτορική ή αγιολογική σύνδεση για αυτή την ημερομηνία.'));
            }

            const monesLink = createEl('a', 'hub-card-link', 'Ιερές Μονές & Σκήτες →');
            monesLink.href = relToRoot('mones/index.html');
            card.append(monesLink);

            grid.append(card);
        });

        feastsSection.append(grid);
        readingBody.append(feastsSection);

        // Section 2: Script note, TTS & Psalm 135 / #chantPlayer link
        const ttsSection = createEl('section', 'hub-card');
        ttsSection.id = 'analogionSectionPsalm135';
        ttsSection.style.marginTop = '1rem';
        ttsSection.setAttribute('aria-label', 'Φωνητική ανάγνωση και Ψαλμός 135ος');

        const ttsTop = createEl('div', 'cal-toolbar');
        ttsTop.style.justifyContent = 'space-between';
        ttsTop.append(createEl('span', 'hub-card-kicker', 'Ανάγνωση & Ακρόαση'));
        const markPsalmBtn = createEl(
            'button',
            'control-btn',
            prefs.lastSection === 'psalm135' ? 'Επιλεγμένο σημείο ανάγνωσης' : 'Ορισμός σημείου ανάγνωσης'
        );
        markPsalmBtn.type = 'button';
        markPsalmBtn.setAttribute('aria-pressed', prefs.lastSection === 'psalm135' ? 'true' : 'false');
        markPsalmBtn.addEventListener('click', () => {
            prefs.lastSection = 'psalm135';
            if (savePrefs(true)) render();
        });
        ttsTop.append(markPsalmBtn);
        ttsSection.append(ttsTop);

        const psalmTitle = createEl('h3', '', 'Ψαλμὸς ρλε΄ (135ος) — Ἐξομολογεῖσθε τῷ Κυρίῳ');
        psalmTitle.style.margin = '0.4rem 0';
        ttsSection.append(psalmTitle);

        const scriptNote = createEl(
            'p',
            'muted-sub',
            'Σημείωση γραφής: Τα λειτουργικά παραθέματα αποδίδονται με σεβασμό στην παραδοσιακή ορθογραφία (πολυτονικό/μονοτονικό ανάλογα με την πηγή).'
        );
        ttsSection.append(scriptNote);

        const psalmExcerpt = createEl('p', '', PSALM_135_EXCERPT);
        psalmExcerpt.style.margin = '0.6rem 0';
        ttsSection.append(psalmExcerpt);

        const ttsControls = createEl('div', 'cal-toolbar');
        ttsControls.style.justifyContent = 'flex-start';

        const chantBtn = createEl('button', 'btn-ecclesiastical', 'Ακρόαση Ψαλμού ρλε΄');
        chantBtn.type = 'button';
        chantBtn.addEventListener('click', () => {
            const musicToggle = qs('#musicToggle');
            const chantPlayer = qs('#chantPlayer');
            if (chantPlayer) {
                chantPlayer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
            if (musicToggle) {
                musicToggle.click();
            }
        });

        ttsControls.append(chantBtn);
        ttsSection.append(ttsControls);

        readingBody.append(ttsSection);

        // Section 3: Deep-links
        const linksSection = createEl('section', '');
        linksSection.id = 'analogionSectionLinks';
        linksSection.style.marginTop = '1rem';
        linksSection.setAttribute('aria-label', 'Άμεσες συνδέσεις μελέτης ημέρας');

        const linksRow = createEl('div', 'cal-toolbar');
        linksRow.style.justifyContent = 'flex-start';
        linksRow.append(createEl('span', 'muted-sub', 'Άμεση μελέτη ημέρας:'));

        const deepLinks = [
            { href: relToRoot('imerologio/anagnosmata/index.html'), label: 'Αναγνώσματα & Πατέρες', sync: true },
            { href: relToRoot('synaxari/index.html'), label: 'Συναξάρι Ημέρας', sync: true },
            { href: relToRoot('evangelio/index.html'), label: 'Ευαγγέλιο', sync: true },
            { href: relToRoot('ymnologia/index.html'), label: 'Υμνολογία (Ψαλμός ρλε΄)', sync: false }
        ];

        deepLinks.forEach((item) => {
            const a = createEl('a', 'control-btn', item.label);
            a.href = item.href;
            if (item.sync) a.setAttribute('data-context-sync', '');
            linksRow.append(a);
        });

        linksSection.append(linksRow);
        readingBody.append(linksSection);

        root.append(readingBody);

        if (ctx && typeof ctx.syncLinks === 'function') {
            ctx.syncLinks();
        }
    }

    function mountAnalogion() {
        const root = qs('#analogionDynamicApp');
        if (!root) return;

        loadPrefs();
        render();

        const ctx = getContext();
        if (ctx && typeof ctx.subscribe === 'function') {
            if (unsubContext) unsubContext();
            unsubContext = ctx.subscribe(() => {
                render();
            });
        }

        if (!accountListenerBound) {
            accountListenerBound = true;
            window.addEventListener('athos:account-changed', () => {
                loadPrefs();
                render();
            });
        }
    }

    function unmountAnalogion() {
        if (unsubContext) {
            unsubContext();
            unsubContext = null;
        }
    }

    if (window.AthosPageNav) {
        window.AthosPageNav.onMount('analogion', mountAnalogion);
        window.AthosPageNav.onUnmount('analogion', unmountAnalogion);
    } else {
        (window.__ATHOS_MOUNTS = window.__ATHOS_MOUNTS || []).push(['analogion', mountAnalogion]);
        (window.__ATHOS_UNMOUNTS = window.__ATHOS_UNMOUNTS || []).push(['analogion', unmountAnalogion]);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', mountAnalogion);
    } else {
        mountAnalogion();
    }
})();
