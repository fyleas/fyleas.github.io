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
    let ttsState = 'idle'; // 'idle' | 'speaking' | 'paused'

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
        const acc = getAccount();
        if (!acc || !acc.isSignedIn()) {
            prefs = { fontSize: 'normal', lineHeight: 'normal', lastSection: 'eortes' };
            return;
        }
        const saved = acc.readKey(PREFS_KEY, null);
        if (saved && typeof saved === 'object') {
            prefs = {
                fontSize: FONT_SIZES[saved.fontSize] ? saved.fontSize : 'normal',
                lineHeight: LINE_HEIGHTS[saved.lineHeight] ? saved.lineHeight : 'normal',
                lastSection: saved.lastSection || 'eortes'
            };
        }
    }

    function savePrefs(showFeedback) {
        const acc = getAccount();
        if (!acc || !acc.isSignedIn()) {
            if (acc && typeof acc.requireAuth === 'function') {
                acc.requireAuth('Αποθήκευση προτιμήσεων αναλογίου');
            }
            return false;
        }
        acc.writeKey(PREFS_KEY, { ...prefs }, DIRTY_SLOT);
        if (showFeedback) {
            setStatus('Οι προτιμήσεις ανάγνωσης και η τελευταία ενότητα αποθηκεύτηκαν.');
        }
        return true;
    }

    function setStatus(msg) {
        const el = qs('#analogionSaveStatus');
        if (el) el.textContent = msg || '';
    }

    function stopTts() {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            try { window.speechSynthesis.cancel(); } catch (e) {}
        }
        ttsState = 'idle';
        updateTtsButtons();
    }

    function updateTtsButtons() {
        const playBtn = qs('#analogionTtsPlay');
        const pauseBtn = qs('#analogionTtsPause');
        const stopBtn = qs('#analogionTtsStop');
        const statusEl = qs('#analogionTtsStatus');
        if (playBtn) playBtn.setAttribute('aria-pressed', ttsState === 'speaking' ? 'true' : 'false');
        if (pauseBtn) {
            pauseBtn.disabled = ttsState === 'idle';
            pauseBtn.textContent = ttsState === 'paused' ? 'Συνέχιση' : 'Παύση';
        }
        if (stopBtn) stopBtn.disabled = ttsState === 'idle';
        if (statusEl) {
            statusEl.textContent =
                ttsState === 'speaking' ? 'Ανάγνωση σε εξέλιξη (el-GR)…' :
                ttsState === 'paused' ? 'Η ανάγνωση είναι σε παύση.' : '';
        }
    }

    function speakText(text) {
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
            setStatus('Η φωνητική ανάγνωση (speechSynthesis) δεν υποστηρίζεται από αυτόν τον περιηγητή.');
            return;
        }
        const bgMusic = qs('#bgMusic');
        if (bgMusic && !bgMusic.paused) {
            try { bgMusic.pause(); } catch (e) {}
        }
        stopTts();
        const utt = new SpeechSynthesisUtterance(text);
        utt.lang = 'el-GR';
        utt.rate = 0.94;
        utt.onend = () => { ttsState = 'idle'; updateTtsButtons(); };
        utt.onerror = () => { ttsState = 'idle'; updateTtsButtons(); };
        ttsState = 'speaking';
        updateTtsButtons();
        window.speechSynthesis.speak(utt);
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

    function buildTtsSummaryText(summary) {
        const parts = [
            `Ψηφιακό Αναλόγιο Ημέρας. Επιλεγμένη ημερομηνία: ${summary.civilText}.`,
            `Παράδοση: ${getTraditionLabel(summary.cal)}.`
        ];
        if (summary.movableFeasts.length) {
            parts.push(`Κινητή εορτή: ${summary.movableFeasts.join(', ')}.`);
        }
        summary.groups.forEach((g) => {
            if (g.feasts.length) {
                parts.push(`${g.title}: ${g.feasts.join(', ')}.`);
            }
            if (g.edges.length) {
                const edgeStr = g.edges.map((e) => `${e.saintName} (${e.targetName})`).join(', ');
                parts.push(`Αγιορείτικες συνδέσεις: ${edgeStr}.`);
            }
        });
        parts.push(`Ψαλμός 135ος: ${PSALM_135_EXCERPT}`);
        return parts.join(' ');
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
            monesLink.href = '../mones/index.html';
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

        const playTtsBtn = createEl('button', 'btn-ecclesiastical', 'Φωνητική Ανάγνωση Ημέρας (TTS)');
        playTtsBtn.type = 'button';
        playTtsBtn.id = 'analogionTtsPlay';
        playTtsBtn.addEventListener('click', () => {
            speakText(buildTtsSummaryText(summary));
        });

        const pauseTtsBtn = createEl('button', 'control-btn', 'Παύση');
        pauseTtsBtn.type = 'button';
        pauseTtsBtn.id = 'analogionTtsPause';
        pauseTtsBtn.disabled = ttsState === 'idle';
        pauseTtsBtn.addEventListener('click', () => {
            if (!('speechSynthesis' in window)) return;
            if (ttsState === 'speaking') {
                window.speechSynthesis.pause();
                ttsState = 'paused';
            } else if (ttsState === 'paused') {
                window.speechSynthesis.resume();
                ttsState = 'speaking';
            }
            updateTtsButtons();
        });

        const stopTtsBtn = createEl('button', 'control-btn', 'Διακοπή');
        stopTtsBtn.type = 'button';
        stopTtsBtn.id = 'analogionTtsStop';
        stopTtsBtn.disabled = ttsState === 'idle';
        stopTtsBtn.addEventListener('click', stopTts);

        const chantBtn = createEl('button', 'control-btn', 'Ακρόαση Ψαλμού 135 (#chantPlayer)');
        chantBtn.type = 'button';
        chantBtn.addEventListener('click', () => {
            stopTts();
            const musicToggle = qs('#musicToggle');
            const chantPlayer = qs('#chantPlayer');
            if (chantPlayer) {
                chantPlayer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
            if (musicToggle) {
                musicToggle.click();
            }
        });

        ttsControls.append(playTtsBtn, pauseTtsBtn, stopTtsBtn, chantBtn);
        ttsSection.append(ttsControls);

        const ttsStatus = createEl('p', 'live-note');
        ttsStatus.id = 'analogionTtsStatus';
        ttsStatus.setAttribute('role', 'status');
        ttsStatus.style.marginTop = '0.4rem';
        ttsSection.append(ttsStatus);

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
            { href: '../imerologio/anagnosmata/index.html', label: 'Αναγνώσματα & Πατέρες', sync: true },
            { href: '../synaxari/index.html', label: 'Συναξάρι Ημέρας', sync: true },
            { href: '../evangelio/index.html', label: 'Ευαγγέλιο', sync: true },
            { href: '../ymnologia/index.html', label: 'Υμνολογία (Ψαλμός ρλε΄)', sync: false }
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
        updateTtsButtons();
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
                stopTts();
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
        stopTts();
        if (unsubContext) {
            unsubContext();
            unsubContext = null;
        }
    }

    if (window.AthosPageNav) {
        window.AthosPageNav.onMount('analogion', mountAnalogion);
        window.AthosPageNav.onUnmount('analogion', unmountAnalogion);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', mountAnalogion);
    } else {
        mountAnalogion();
    }
})();
