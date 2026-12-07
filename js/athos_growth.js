/* ===== Growth Utilities: Seasonal Spotlight, Pascha Calculator, Canvas Cards, Widgets & Fasting Recipes ===== */
(function () {
    'use strict';

    const ctx = window.AthosContext;
    const lib = window.AthosLibrary;
    if (!ctx) return;

    const qs = (sel) => document.querySelector(sel);

    function relToRoot(path) {
        return (document.body?.dataset.siteRoot || './') + String(path || '').replace(/^\/+/, '');
    }

    let growthAbort = null;
    let growthCtxUnsub = null;
    let growthFastAbort = null;

    function cleanupGrowth() {
        if (growthAbort) {
            growthAbort.abort();
            growthAbort = null;
        }
        if (growthCtxUnsub) {
            try { growthCtxUnsub(); } catch (e) {}
            growthCtxUnsub = null;
        }
        if (growthFastAbort) {
            try { growthFastAbort.abort(); } catch (e) {}
            growthFastAbort = null;
        }
    }

    function createEl(tag, cls, text) {
        const el = document.createElement(tag);
        if (cls) el.className = cls;
        if (text !== undefined) el.textContent = text;
        return el;
    }

    function normalizeEl(str) {
        return String(str || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/ς/g, 'σ')
            .trim();
    }

    function relToRoot(path) {
        return (document.body?.dataset.siteRoot || './') + path.replace(/^\/+/, '');
    }

    const RECIPES = [
        { id: 'rec-1', title: 'Φασολάδα Αλάδωτη Μεγάλης Τεσσαρακοστής', category: 'Αλάδωτο · ξηροφαγία · ~55′', tags: ['ladera', 'aladora'], ingredientsSummary: 'Φασόλια μέτρια, κρεμμύδι ψιλοκομμένο, σέλινο, καρότο, ντομάτα, δάφνη, αλάτι, πιπέρι.' },
        { id: 'rec-2', title: 'Μοναστηριακά Ρεβίθια Φούρνου (Γάστρα)', category: 'Κατάλυση οίνου & ελαίου · ~90′', tags: ['ladera'], ingredientsSummary: 'Ρεβίθια, ελαιόλαδο, 2 κρεμμύδια, λεμόνι, δάφνη, δενδρολίβανο.' },
        { id: 'rec-3', title: 'Ταχινόσουπα Αγιορείτικη', category: 'Αλάδωτο · Τονωτικό · ~25′', tags: ['ladera', 'aladora'], ingredientsSummary: 'Ταχίνι, λεμόνι, κριθαράκι ή ρύζι, αλάτι.' },
        { id: 'rec-4', title: 'Μπακαλιάρος Πλακί Αγιορείτικος (Ευαγγελισμός / Βαΐων)', category: 'Κατάλυση ιχθύος · ~60′', tags: ['fish'], ingredientsSummary: 'Μπακαλιάρος, πατάτες, ντομάτες, σκόρδο, μαϊντανός, ελαιόλαδο.' },
        { id: 'rec-5', title: 'Αγιορείτικη Ψαρόσουπα Μοναστηριακή', category: 'Κατάλυση ιχθύος · ~50′', tags: ['fish'], ingredientsSummary: 'Φρέσκα ψάρια, πατάτες, καρότα, σέλινο, λεμόνι, ελαιόλαδο.' },
        { id: 'rec-6', title: 'Χαλβάς Αγιορείτικος με Ταχίνι & Μέλι', category: 'Νηστίσιμα γλυκά · ~30′', tags: ['sweets', 'aladora'], ingredientsSummary: 'Χοντρό σιμιγδάλι, ταχίνι, μέλι ή πετιμέζι, καρύδια, κανέλα.' },
        { id: 'rec-7', title: 'Φακές Μοναστηριακές Αλάδωτες', category: 'Αλάδωτο · ξηροφαγία · ~40′', tags: ['ladera', 'aladora'], ingredientsSummary: 'Φακές, κρεμμύδι ξερό, ντομάτα τριμμένη, δάφνη, ρίγανη.' },
        { id: 'rec-8', title: 'Ρύζι με Μανιτάρια Αγιορείτικο (Μανιταροπίλαφο)', category: 'Κατάλυση οίνου & ελαίου · ~30′', tags: ['ladera'], ingredientsSummary: 'Ρύζι, φρέσκα μανιτάρια, κρεμμύδι, ελαιόλαδο, αλάτι.' },
        { id: 'rec-9', title: 'Πατάτες Λεμονάτες Φούρνου', category: 'Κατάλυση οίνου & ελαίου · ~50′', tags: ['ladera'], ingredientsSummary: 'Πατάτες, λεμόνια, ελαιόλαδο, ρίγανη, αλάτι.' },
        { id: 'rec-10', title: 'Σπανακόρυζο Μοναστηριακό', category: 'Κατάλυση οίνου & ελαίου · ~35′', tags: ['ladera'], ingredientsSummary: 'Φρέσκο σπανάκι, ρύζι, κρεμμύδι, ελαιόλαδο, λεμόνι.' },
        { id: 'rec-11', title: 'Καλαμάρι / Χταπόδι με Ρύζι και Ντομάτα (Αλάδωτο)', category: 'Αλάδωτο / Μαλάκια · ~45′', tags: ['ladera', 'shellfish'], ingredientsSummary: 'Καλαμάρια ή χταπόδι, ρύζι, ντομάτα, δάφνη.' },
        { id: 'rec-12', title: 'Απλή Ωμή Σαλάτα Εποχής & Ελιές (Ξηροφαγία)', category: 'Αλάδωτο · ξηροφαγία · ~20′', tags: ['ladera', 'aladora'], ingredientsSummary: 'Λαχανικά εποχής, ντομάτα, ελιές, κρίθινο παξιμάδι.' }
    ];

    // ===== 1. Home Quick Nameday Box + Seasonal Ecclesiastical Spotlight =====
    function initHomeDiscovery() {
        const quickIn = qs('#homeNamedayInput');
        const quickOut = qs('#homeNamedayOut');
        if (quickIn && quickOut) {
            const eo = window.ATHOS_EORTOLOGIO;
            const todayK = ctx.athensDateKey(new Date());
            const yr = Number(todayK.slice(0, 4));
            const renderQuick = (q) => {
                quickOut.replaceChildren();
                const nq = normalizeEl(q);
                if (nq.length < 2) {
                    const mToday = todayK.slice(5, 10);
                    const oldMmdd = ctx.civilToJulianKey(todayK).slice(5, 10);
                    const newToday = (eo?.fixed?.[mToday] || []).slice(0, 2).join(', ');
                    const oldToday = (eo?.fixed?.[oldMmdd] || []).slice(0, 2).join(', ');
                    quickOut.textContent = `Σήμερα (Νέο): ${newToday || '—'} · (Παλαιό Αγιορείτικο): ${oldToday || '—'}`;
                    return;
                }
                const stem = nq.length >= 5 && (nq.endsWith('οσ') || nq.endsWith('ου')) ? nq.slice(0, -2) : nq;
                const hits = [];
                if (eo?.fixed) {
                    Object.entries(eo.fixed).forEach(([mmdd, names]) => {
                        const hit = (names || []).find((n) => normalizeEl(n).includes(stem));
                        if (!hit) return;
                        let cKey = `${yr}-${mmdd}`;
                        if (ctx.isValidDateKey(cKey) && cKey < todayK) cKey = `${yr + 1}-${mmdd}`;
                        if (ctx.isValidDateKey(cKey)) {
                            hits.push({ hit, cKey, days: ctx.diffCivilDays(todayK, cKey) });
                        }
                    });
                }
                hits.sort((a, b) => a.days - b.days);
                if (!hits.length) {
                    quickOut.textContent = `Δεν βρέθηκε «${q}» — δοκιμάστε στο πλήρες εορτολόγιο.`;
                    return;
                }
                hits.slice(0, 3).forEach((h) => {
                    const a = createEl('a', 'control-btn mini-save-btn', `${h.hit} (${ctx.formatGreekDate(h.cKey, false)}) →`);
                    a.href = `${relToRoot('imerologio/index.html')}?date=${h.cKey}&calendar=new`;
                    quickOut.append(a, ' ');
                });
            };
            quickIn.addEventListener('input', () => renderQuick(quickIn.value));
            renderQuick('');
        }

        const spotEl = qs('#seasonalSpotlight');
        if (spotEl) {
            const todayK = ctx.athensDateKey(new Date());
            const yr = Number(todayK.slice(0, 4));
            const m = Number(todayK.slice(5, 7));
            const pascha = ctx.orthodoxPaschaCivil(yr);
            const lentStart = ctx.shiftCivilKey(pascha, -48);
            const pentecost = ctx.shiftCivilKey(pascha, 49);

            let title = 'Αγιορείτικο Ημερήσιο Προσκυνητάρι';
            let desc = 'Διπλό εορτολόγιο, ημερήσια αναγνώσματα και ζωντανή βυζαντινή ώρα από τον Άθωνα.';
            let targetUrl = 'imerologio/kyklos/index.html';
            let targetLabel = 'Κύκλος Εκκλησιαστικού Έτους →';

            if (todayK >= lentStart && todayK < pascha) {
                title = 'Μεγάλη Τεσσαρακοστή & Αγία Εβδομάδα';
                desc = `Καθαρά Δευτέρα: ${ctx.formatGreekDate(lentStart, false)} · Άγιον Πάσχα: ${ctx.formatGreekDate(pascha, false)}. Ημερήσιο νηστειολόγιο Μεγάλης Τεσσαρακοστής.`;
                targetUrl = 'imerologio/nisteies/index.html';
                targetLabel = 'Νηστειολόγιο Μεγάλης Τεσσαρακοστής →';
            } else if (todayK >= pascha && todayK <= pentecost) {
                title = 'Πεντηκοστάριο — Χαρμόσυνη Πασχάλιος Περίοδος';
                desc = `Άγιον Πάσχα: ${ctx.formatGreekDate(pascha, false)} · Πεντηκοστή: ${ctx.formatGreekDate(pentecost, false)}. Αναγνώσματα, υμνολογία και υπολογιστής κινητών εορτών.`;
                targetUrl = 'imerologio/eortes/index.html';
                targetLabel = 'Υπολογιστής Εορτών & Πασχαλίου →';
            } else if (m === 11 || m === 12) {
                title = 'Νηστεία Χριστουγέννων & Εορτές Δεκεμβρίου';
                desc = 'Καθημερινό νηστειολόγιο (Παλαιό & Νέο), κάρτες ευχών για Αγίους Νικόλαο, Σπυρίδωνα, Χριστούγεννα και αγιορείτικες συνταγές ψαριού/οσπρίων.';
                targetUrl = 'kartes/index.html';
                targetLabel = 'Κάρτες Ευχών & Εορτών →';
            } else if (m === 1) {
                title = 'Θεοφάνεια & Αγιορείτικα Χριστούγεννα';
                desc = 'Αντιστοίχιση Παλαιού (7 Ιανουαρίου πολ. = 25 Δεκεμβρίου Ιουλ.) και Νέου ημερολογίου, αναγνώσματα και βυζαντινή ώρα.';
                targetUrl = 'imerologio/index.html?date=' + yr + '-01-07&calendar=old';
                targetLabel = 'Παλαιό Εορτολόγιο Ιανουαρίου →';
            } else if (m === 8) {
                title = 'Δεκαπενταύγουστος — Παρακλήσεις & Κοίμηση Θεοτόκου';
                desc = 'Στο Περιβόλι της Παναγίας: δεκαπενθήμερη νηστεία, αγρυπνίες και προσκύνημα στις 20 Ιερές Μονές.';
                targetUrl = 'mones/index.html';
                targetLabel = 'Ιερές Μονές Άθωνα →';
            } else if (m === 7) {
                title = 'Μήνας Αγιορειτών Οσίων';
                desc = 'Όσιος Αθανάσιος ο Αθωνίτης (5 Ιουλ. Ιουλ.), Όσιος Παΐσιος (12 Ιουλ.), Όσιος Νικόδημος (14 Ιουλ.).';
                targetUrl = 'synaxari/index.html';
                targetLabel = 'Άτλαντας Αγιορειτών Αγίων →';
            }

            spotEl.replaceChildren();
            spotEl.append(createEl('span', 'hub-card-kicker', 'Εποχική Προβολή · Αυτόματος Υπολογισμός'));
            spotEl.append(createEl('h3', '', title));
            spotEl.append(createEl('p', '', desc));
            const a = createEl('a', 'hub-card-link', targetLabel);
            a.href = relToRoot(targetUrl);
            spotEl.append(a);
        }
    }

    // ===== 2. Algorithmic Pascha & Movable Feasts Calculator (/imerologio/eortes/) =====
    function initPaschaCalculator() {
        const box = qs('#paschaCalcBox');
        const yearIn = qs('#paschaYearIn');
        const outEl = qs('#paschaCalcGrid');
        const stGeorgeNotice = qs('#stGeorgeRuleNote');
        if (!box || !yearIn || !outEl) return;

        function computeForYear(yr) {
            if (!Number.isInteger(yr) || yr < 1925 || yr > 2099) return;
            const pascha = ctx.orthodoxPaschaCivil(yr);
            // St. George (23 April): moves to Bright Monday if 23 April falls before or on Pascha
            const apr23New = `${yr}-04-23`;
            const stGeorgeNew = apr23New <= pascha ? ctx.shiftCivilKey(pascha, 1) : apr23New;
            const stGeorgeOldCivil = ctx.julianToCivilKey(`${yr}-04-23`);

            const events = [
                { k: 'Έναρξη Τριωδίου (Τελώνου & Φαρισαίου)', d: ctx.shiftCivilKey(pascha, -70), c: 'both' },
                { k: 'Κυριακή της Απόκρεω', d: ctx.shiftCivilKey(pascha, -56), c: 'both' },
                { k: 'Κυριακή της Τυρινής (Τυροφάγου)', d: ctx.shiftCivilKey(pascha, -49), c: 'both' },
                { k: 'Καθαρά Δευτέρα (Αρχή Μεγ. Τεσσαρακοστής)', d: ctx.shiftCivilKey(pascha, -48), c: 'both' },
                { k: 'Κυριακή των Βαΐων', d: ctx.shiftCivilKey(pascha, -7), c: 'both' },
                { k: 'Μεγάλη Παρασκευή', d: ctx.shiftCivilKey(pascha, -2), c: 'both' },
                { k: 'Άγιον Πάσχα (Ορθόδοξο Κοινό Πασχάλιο)', d: pascha, c: 'both', hi: true },
                { k: 'Αγίου Γεωργίου (Νέο Ημερολόγιο)', d: stGeorgeNew, c: 'new', note: apr23New <= pascha ? 'Μεταφέρεται τη Δευτέρα της Διακαινησίμου λόγω Πάσχα.' : 'Σταθερά 23 Απριλίου (μετά το Πάσχα).' },
                { k: 'Αγίου Γεωργίου (Παλαιό · 23 Απρ. Ιουλ.)', d: stGeorgeOldCivil, c: 'old' },
                { k: 'Ανάληψις του Κυρίου', d: ctx.shiftCivilKey(pascha, 39), c: 'both' },
                { k: 'Αγία Πεντηκοστή', d: ctx.shiftCivilKey(pascha, 49), c: 'both' },
                { k: 'Δευτέρα Αγίου Πνεύματος', d: ctx.shiftCivilKey(pascha, 50), c: 'both' },
                { k: 'Αρχή Νηστείας Αγίων Αποστόλων (Νέο)', d: ctx.shiftCivilKey(pascha, 57), c: 'new' },
                { k: 'Χριστούγεννα — Νέο (25 Δεκ.)', d: `${yr}-12-25`, c: 'new' },
                { k: 'Αγιορείτικα Χριστούγεννα — Παλαιό (25 Δεκ. Ιουλ.)', d: ctx.julianToCivilKey(`${yr}-12-25`), c: 'old' },
            ];

            outEl.replaceChildren();
            events.forEach((ev) => {
                const card = createEl('article', `hub-card${ev.hi ? ' is-selected' : ''}`);
                card.append(createEl('span', 'hub-card-kicker', ev.c === 'old' ? 'Παλαιό (Αγιορείτικο)' : ev.c === 'new' ? 'Νέο (Ελλάδος)' : 'Κοινό Πασχάλιο'));
                card.append(createEl('h3', '', ev.k));
                card.append(createEl('p', 'countdown-date', ctx.formatGreekDate(ev.d, true)));
                card.append(createEl('p', 'muted-sub', `Παλαιό Ιουλιανό: ${ctx.formatGreekDate(ctx.civilToJulianKey(ev.d), false)}`));
                if (ev.note) card.append(createEl('p', 'fast-exc', ev.note));
                const link = createEl('a', 'hub-card-link', 'Ημερολόγιο & Αναγνώσματα →');
                link.href = `${relToRoot('imerologio/index.html')}?date=${ev.d}&calendar=${ev.c === 'new' ? 'new' : 'old'}`;
                card.append(link);
                outEl.append(card);
            });

            if (stGeorgeNotice) {
                stGeorgeNotice.textContent = apr23New <= pascha
                    ? `Το έτος ${yr} το Άγιον Πάσχα πέφτει ${ctx.formatGreekDate(pascha, false)} — κατά το Τυπικό η μνήμη του Αγίου Γεωργίου (Νέο) μεταφέρεται τη Δευτέρα του Πάσχα (${ctx.formatGreekDate(stGeorgeNew, false)}).`
                    : `Το έτος ${yr} το Άγιον Πάσχα πέφτει νωρίτερα (${ctx.formatGreekDate(pascha, false)}), οπότε η εορτή του Αγίου Γεωργίου (Νέο) τελείται κανονικά στις 23 Απριλίου.`;
            }
        }

        const nowYr = Number(ctx.athensDateKey(new Date()).slice(0, 4));
        yearIn.value = String(nowYr);
        yearIn.addEventListener('change', () => computeForYear(Number(yearIn.value)));
        document.querySelectorAll('[data-pascha-yr]').forEach((b) => {
            b.addEventListener('click', () => {
                yearIn.value = b.dataset.paschaYr;
                computeForYear(Number(yearIn.value));
            });
        });
        computeForYear(nowYr);
    }

    // ===== 3. HTML5 Canvas Greeting & Feast Card Generator (/kartes/) =====
    function initCardGenerator(signal) {
        const box = qs('#cardGenApp');
        const canvas = qs('#shareCardCanvas');
        const titleIn = qs('#cgTitle');
        const subIn = qs('#cgDate');
        const wishIn = qs('#cgWish');
        const styleSel = qs('#cgStyle');
        const formatSel = qs('#cgFormat');
        const statusEl = qs('#cgStatus');
        if (!box || !canvas || !titleIn) return;

        // Preload local cross emblem safely (same origin)
        const emblemImg = new Image();
        let emblemReady = false;
        emblemImg.onload = () => { emblemReady = true; drawCard(); };
        emblemImg.src = relToRoot('photos/hero_icon_cross.jpg');

        function wrapText(c, text, maxW) {
            const words = String(text || '').split(/\s+/);
            const lines = [];
            let line = '';
            words.forEach((w) => {
                const test = line ? `${line} ${w}` : w;
                if (c.measureText(test).width > maxW && line) {
                    lines.push(line);
                    line = w;
                } else {
                    line = test;
                }
            });
            if (line) lines.push(line);
            return lines;
        }

        function drawCard() {
            const isSquare = formatSel?.value === '1080x1350';
            const W = isSquare ? 1080 : 1200;
            const H = isSquare ? 1350 : 630;
            canvas.width = W;
            canvas.height = H;
            const c = canvas.getContext('2d');
            if (!c) return;

            const light = styleSel?.value === 'parchment';
            const bg = light ? '#f4ead5' : '#17130f';
            const border = light ? '#7d242b' : '#d4b36c';
            const accent = light ? '#7d242b' : '#e0ca92';
            const textCol = light ? '#231b13' : '#f2e8d4';
            const subCol = light ? '#574534' : '#c6b79c';

            c.fillStyle = bg;
            c.fillRect(0, 0, W, H);

            // Ornamental Byzantine double border
            const pad = isSquare ? 42 : 28;
            c.strokeStyle = border;
            c.lineWidth = 4;
            c.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
            c.lineWidth = 1.5;
            c.strokeRect(pad + 12, pad + 12, W - (pad + 12) * 2, H - (pad + 12) * 2);

            c.textAlign = 'center';
            c.fillStyle = subCol;
            c.font = `600 ${isSquare ? 24 : 20}px "Noto Serif", Georgia, serif`;
            c.fillText('ΑΓΙΟΡΕΙΤΙΚΟ ΠΡΟΣΚΥΝΗΜΑ', W / 2, isSquare ? 125 : 88);

            if (emblemReady) {
                const sz = isSquare ? 150 : 96;
                c.save();
                c.beginPath();
                c.arc(W / 2, isSquare ? 255 : 168, sz / 2, 0, Math.PI * 2);
                c.clip();
                c.drawImage(emblemImg, W / 2 - sz / 2, (isSquare ? 255 : 168) - sz / 2, sz, sz);
                c.restore();
                c.strokeStyle = border;
                c.lineWidth = 2.5;
                c.beginPath();
                c.arc(W / 2, isSquare ? 255 : 168, sz / 2 + 4, 0, Math.PI * 2);
                c.stroke();
            }

            c.fillStyle = accent;
            c.font = `700 ${isSquare ? 54 : 44}px "Noto Serif", Georgia, serif`;
            const titleLines = wrapText(c, titleIn.value || 'Ευλογημένη Ημέρα', W - pad * 4);
            let y = isSquare ? 440 : 285;
            titleLines.slice(0, 3).forEach((ln) => {
                c.fillText(ln, W / 2, y);
                y += isSquare ? 66 : 52;
            });

            c.fillStyle = border;
            c.font = `600 ${isSquare ? 32 : 26}px "Noto Serif", Georgia, serif`;
            c.fillText(subIn?.value || '', W / 2, y + 18);

            c.fillStyle = textCol;
            c.font = `italic ${isSquare ? 34 : 26}px "Noto Serif", Georgia, serif`;
            const wishLines = wrapText(c, wishIn?.value || '', W - pad * 4);
            let wy = y + (isSquare ? 95 : 70);
            wishLines.slice(0, 4).forEach((ln) => {
                c.fillText(ln, W / 2, wy);
                wy += isSquare ? 46 : 36;
            });

            c.fillStyle = subCol;
            c.font = `500 ${isSquare ? 22 : 18}px Inter, sans-serif`;
            c.fillText('fyleas.github.io · Εορτολόγιο & Αγιορείτικη Παράδοση', W / 2, H - pad - 34);
        }

        try {
            const p = new URLSearchParams(window.location.search);
            if (p.get('title')) titleIn.value = p.get('title').slice(0, 80);
            if (p.get('wish')) wishIn.value = p.get('wish').slice(0, 140);
            if (p.get('date') && ctx.isValidDateKey(p.get('date'))) {
                const dk = p.get('date');
                subIn.value = `${ctx.formatGreekDate(dk, false)} (Παλαιό: ${ctx.formatGreekDate(ctx.civilToJulianKey(dk), false)})`;
            }
        } catch (e) {}

        // Optional personal feast card prefill button (only clicked explicitly; zero PII leaked in URLs)
        function syncFeastPrefillBtn() {
            qs('#cgUseMyFeastBtn')?.remove();
            const prof = window.AthosProfile?.readProfile?.() || window.AthosAccount?.readKey('athos-profile-v1', null);
            if (!prof?.confirmedFeast?.title) return;
            const useFeastBtn = createEl('button', 'control-btn mini-save-btn', `Χρήση προσωπικής εορτής (${prof.confirmedFeast.title.slice(0, 28)})`);
            useFeastBtn.type = 'button';
            useFeastBtn.id = 'cgUseMyFeastBtn';
            useFeastBtn.addEventListener('click', () => {
                titleIn.value = prof.confirmedFeast.title;
                if (prof.firstName) wishIn.value = `Χρόνια πολλά και ευλογημένα, ${prof.firstName}!`;
                drawCard();
            });
            const rowHost = qs('#cgDownloadBtn')?.parentElement || box;
            rowHost.append(useFeastBtn);
        }
        syncFeastPrefillBtn();
        window.addEventListener('athos:account-changed', syncFeastPrefillBtn, { signal });

        // #19 Pilgrimage-Infused Cards: quick-fill from visited monasteries in athos-my-map-v1
        function syncPilgrimageCards() {
            qs('#cgPilgrimageRow')?.remove();
            if (!window.AthosAccount?.isSignedIn?.()) return;
            const mapState = window.AthosAccount.readKey('athos-my-map-v1', null);
            const visitedIds = Array.isArray(mapState?.visited) ? mapState.visited : [];
            const places = window.ATHOS_PLACES?.places || [];
            const visitedMonasteries = visitedIds
                .map((id) => places.find((p) => p.id === id))
                .filter(Boolean)
                .slice(0, 3);
            if (!visitedMonasteries.length) return;

            const pilgRow = createEl('div', 'cal-toolbar');
            pilgRow.id = 'cgPilgrimageRow';
            pilgRow.style.justifyContent = 'flex-start';
            pilgRow.style.margin = '0.45rem 0 0';
            pilgRow.append(createEl('span', 'live-note', 'Ευχές από προσκύνημα:'));

            visitedMonasteries.forEach((mon) => {
                const monName = mon.name;
                const btn = createEl('button', 'control-btn mini-save-btn', monName);
                btn.type = 'button';
                btn.addEventListener('click', () => {
                    if (subIn) subIn.value = `Ευχές από το προσκύνημα στην ${monName}`;
                    drawCard();
                });
                pilgRow.append(btn);
            });

            const statusNode = qs('#cgStatus');
            const formHost = statusNode?.parentElement || qs('#cgDownloadBtn')?.parentElement?.parentElement || box;
            if (statusNode && statusNode.parentElement === formHost) {
                formHost.insertBefore(pilgRow, statusNode);
            } else {
                formHost.append(pilgRow);
            }
        }
        syncPilgrimageCards();
        window.addEventListener('athos:account-changed', syncPilgrimageCards, { signal });

        if (!subIn.value) {
            const tk = ctx.athensDateKey(new Date());
            subIn.value = `${ctx.formatGreekDate(tk, false)} (Παλαιό: ${ctx.formatGreekDate(ctx.civilToJulianKey(tk), false)})`;
        }

        [titleIn, subIn, wishIn, styleSel, formatSel].forEach((el) => el && el.addEventListener('input', drawCard));
        document.querySelectorAll('[data-card-preset]').forEach((b) => {
            b.addEventListener('click', () => {
                titleIn.value = b.dataset.cardTitle || '';
                subIn.value = b.dataset.cardDate || subIn.value;
                wishIn.value = b.dataset.cardWish || '';
                drawCard();
            });
        });

        qs('#cgDownloadBtn')?.addEventListener('click', () => {
            drawCard();
            const link = document.createElement('a');
            link.download = `agioritiko-karta-${Date.now()}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
            if (statusEl) statusEl.textContent = 'Η εικόνα αποθηκεύτηκε σε PNG (έτοιμη για Facebook / Viber / WhatsApp).';
        });

        qs('#cgShareBtn')?.addEventListener('click', async () => {
            drawCard();
            const txt = `${titleIn.value} — ${subIn.value}\n${wishIn.value}\nhttps://fyleas.github.io/kartes/`;
            if (navigator.share) {
                try {
                    const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
                    const file = blob ? new File([blob], 'eorti-card.png', { type: 'image/png' }) : null;
                    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
                        await navigator.share({ title: titleIn.value, text: txt, files: [file] });
                        if (statusEl) statusEl.textContent = 'Η κάρτα κοινοποιήθηκε.';
                        return;
                    }
                    await navigator.share({ title: titleIn.value, text: txt, url: window.location.href });
                    return;
                } catch (e) {}
            }
            try {
                await navigator.clipboard.writeText(txt);
                if (statusEl) statusEl.textContent = 'Το κείμενο και ο σύνδεσμος αντιγράφηκαν στο πρόχειρο.';
            } catch (e) {}
        });

        drawCard();
    }

    // ===== 4. Free Embeddable Widgets Kit (/widgets/) =====
    function initWidgetGenerator() {
        const app = qs('#widgetGenApp');
        const kindSel = qs('#wgKind');
        const themeSel = qs('#wgTheme');
        const calSel = qs('#wgCal');
        const frame = qs('#wgPreviewFrame');
        const codeOut = qs('#wgCodeOut');
        const statusEl = qs('#wgStatus');
        if (!app || !kindSel || !frame || !codeOut) return;

        function updateSnippet() {
            const pageName = kindSel.value === 'day' ? 'widgets/day.html' : 'widgets/clock.html';
            const theme = themeSel?.value === 'light' ? 'light' : 'dark';
            const cal = calSel?.value || 'both';
            const localSrc = `${relToRoot(pageName)}?theme=${theme}${kindSel.value === 'day' ? '&cal=' + cal : ''}`;
            const pubSrc = `https://fyleas.github.io/${pageName}?theme=${theme}${kindSel.value === 'day' ? '&cal=' + cal : ''}`;
            const h = kindSel.value === 'day' ? 280 : 190;
            const title = kindSel.value === 'day' ? 'Αγιορείτικο Προσκύνημα — Διπλό Ημερολόγιο' : 'Αγιορείτικο Προσκύνημα — Βυζαντινή Ώρα';

            frame.src = localSrc;
            frame.height = String(h);
            frame.title = title;

            codeOut.value = `<iframe src="${pubSrc}" title="${title}" width="100%" height="${h}" loading="lazy" referrerpolicy="no-referrer" style="border:1px solid #d4b36c;border-radius:8px;max-width:480px;"></iframe>`;
        }

        [kindSel, themeSel, calSel].forEach((el) => el && el.addEventListener('change', updateSnippet));
        qs('#wgCopyBtn')?.addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText(codeOut.value);
                if (statusEl) statusEl.textContent = 'Ο κώδικας ενσωμάτωσης αντιγράφηκε.';
            } catch (e) {}
        });
        updateSnippet();
    }

    const GLOBAL_RECIPE_META = {
        'rec-1': { mins: 55, serv: 4, allergens: [], ings: [{ k: 'fasolia', n: 'Φασόλια μέτρια', q: 500, u: 'γρ.' }, { k: 'kremmydi', n: 'Κρεμμύδι ξερό', q: 2, u: 'τεμ.' }, { k: 'ntomata', n: 'Ντομάτα τριμμένη', q: 250, u: 'γρ.' }, { k: 'selino', n: 'Σέλινο & καρότο', q: 1, u: 'ματσάκι' }] },
        'rec-2': { mins: 90, serv: 4, allergens: [], ings: [{ k: 'revithia', n: 'Ρεβίθια', q: 500, u: 'γρ.' }, { k: 'kremmydi', n: 'Κρεμμύδι ξερό', q: 2, u: 'τεμ.' }, { k: 'elaiolado', n: 'Ελαιόλαδο', q: 80, u: 'ml' }, { k: 'lemoni', n: 'Λεμόνι (χυμός)', q: 1, u: 'τεμ.' }] },
        'rec-3': { mins: 25, serv: 4, allergens: ['gluten', 'sesame'], ings: [{ k: 'tachini', n: 'Ταχίνι', q: 140, u: 'γρ.' }, { k: 'ryzi', n: 'Κριθαράκι ή ρύζι', q: 160, u: 'γρ.' }, { k: 'lemoni', n: 'Λεμόνι', q: 2, u: 'τεμ.' }] },
        'rec-4': { mins: 60, serv: 4, allergens: ['fish', 'garlic'], ings: [{ k: 'psari', n: 'Μπακαλιάρος', q: 800, u: 'γρ.' }, { k: 'patates', n: 'Πατάτες', q: 700, u: 'γρ.' }, { k: 'ntomata', n: 'Ντομάτες', q: 350, u: 'γρ.' }, { k: 'skordo', n: 'Σκόρδο', q: 3, u: 'σκελίδες' }, { k: 'elaiolado', n: 'Ελαιόλαδο', q: 90, u: 'ml' }] },
        'rec-5': { mins: 50, serv: 4, allergens: ['fish'], ings: [{ k: 'psari', n: 'Ψάρι (πετρόψαρα/σκορπίνα)', q: 850, u: 'γρ.' }, { k: 'patates', n: 'Πατάτες', q: 500, u: 'γρ.' }, { k: 'lemoni', n: 'Λεμόνι', q: 2, u: 'τεμ.' }, { k: 'elaiolado', n: 'Ελαιόλαδο', q: 75, u: 'ml' }] },
        'rec-6': { mins: 30, serv: 6, allergens: ['gluten', 'nuts', 'sesame'], ings: [{ k: 'simigdali', n: 'Χοντρό σιμιγδάλι', q: 250, u: 'γρ.' }, { k: 'tachini', n: 'Ταχίνι', q: 100, u: 'γρ.' }, { k: 'meli', n: 'Μέλι ή πετιμέζι', q: 200, u: 'ml' }, { k: 'karydia', n: 'Καρύδια', q: 80, u: 'γρ.' }] },
        'rec-7': { mins: 40, serv: 4, allergens: [], ings: [{ k: 'fakes', n: 'Φακές', q: 400, u: 'γρ.' }, { k: 'kremmydi', n: 'Κρεμμύδι ξερό', q: 1, u: 'τεμ.' }, { k: 'ntomata', n: 'Ντομάτα τριμμένη', q: 180, u: 'γρ.' }, { k: 'skordo', n: 'Δάφνη & ρίγανη (σούπα αλάδωτη)', q: 1, u: 'πρέζα' }] },
        'rec-8': { mins: 30, serv: 4, allergens: [], ings: [{ k: 'ryzi', n: 'Ρύζι καρολίνα/νυχάκι', q: 300, u: 'γρ.' }, { k: 'manitaria', n: 'Μανιτάρια φρέσκα', q: 400, u: 'γρ.' }, { k: 'kremmydi', n: 'Κρεμμύδι', q: 1, u: 'τεμ.' }, { k: 'elaiolado', n: 'Ελαιόλαδο', q: 60, u: 'ml' }] },
        'rec-9': { mins: 50, serv: 4, allergens: [], ings: [{ k: 'patates', n: 'Πατάτες φούρνου', q: 900, u: 'γρ.' }, { k: 'lemoni', n: 'Λεμόνι (χυμός)', q: 2, u: 'τεμ.' }, { k: 'elaiolado', n: 'Ελαιόλαδο', q: 80, u: 'ml' }] },
        'rec-10': { mins: 35, serv: 4, allergens: [], ings: [{ k: 'spanaki', n: 'Σπανάκι φρέσκο', q: 600, u: 'γρ.' }, { k: 'ryzi', n: 'Ρύζι', q: 220, u: 'γρ.' }, { k: 'kremmydi', n: 'Κρεμμύδι', q: 1, u: 'τεμ.' }, { k: 'elaiolado', n: 'Ελαιόλαδο', q: 70, u: 'ml' }] },
        'rec-11': { mins: 45, serv: 4, allergens: ['shellfish'], ings: [{ k: 'kalamari', n: 'Καλαμάρια ή χταπόδι', q: 750, u: 'γρ.' }, { k: 'ryzi', n: 'Ρύζι', q: 250, u: 'γρ.' }, { k: 'ntomata', n: 'Ντομάτα', q: 250, u: 'γρ.' }] },
        'rec-12': { mins: 20, serv: 4, allergens: [], ings: [{ k: 'kremmydi', n: 'Πράσινα λαχανικά εποχής / ντομάτα', q: 500, u: 'γρ.' }, { k: 'ntomata', n: 'Ελιές & κρίθινο παξιμάδι / ρεβίθια', q: 180, u: 'γρ.' }] }
    };

    function suggestWeeklyFastingMenuGlobal(fastGuideDays, opts) {
        const guides = Array.isArray(fastGuideDays) ? fastGuideDays : [];
        const selIngs = opts?.selectedIngs instanceof Set ? opts.selectedIngs : new Set(Array.isArray(opts?.selectedIngs) ? opts.selectedIngs : []);
        const exclAllergens = opts?.excludedAllergens instanceof Set ? opts.excludedAllergens : new Set(Array.isArray(opts?.excludedAllergens) ? opts.excludedAllergens : []);
        const onlyAthos = Boolean(opts?.athosMode);
        const usedCounts = new Map();
        let lastId = '';

        return guides.slice(0, 7).map((day) => {
            const lvl = day.fastingLevel || 'free';
            const strictOilFree = lvl === 'strict' || lvl === 'xerophagia';
            const allowsFish = lvl === 'fish' || lvl === 'free';
            const pool = RECIPES.filter((r) => {
                const meta = GLOBAL_RECIPE_META[r.id] || { allergens: [], ings: [] };
                const tags = Array.isArray(r.tags) ? r.tags : [];
                if (exclAllergens.size && meta.allergens.some((al) => exclAllergens.has(al))) return false;
                if (onlyAthos && /(κρεασ|meat)/i.test(`${r.title} ${r.ingredientsSummary || ''}`)) return false;
                if (strictOilFree && (!tags.includes('aladora') || tags.includes('shellfish'))) return false;
                if (!allowsFish && tags.includes('fish')) return false;
                return true;
            });
            const ranked = (pool.length ? pool : RECIPES).map((r) => {
                const meta = GLOBAL_RECIPE_META[r.id] || { ings: [] };
                const tags = Array.isArray(r.tags) ? r.tags : [];
                let score = 0;
                if (lvl === 'fish' && tags.includes('fish')) score += 6;
                if (selIngs.size && meta.ings.some((ing) => selIngs.has(ing.k))) score += 4;
                if (r.id === lastId) score -= 5;
                score -= (usedCounts.get(r.id) || 0) * 3;
                return { r, score };
            }).sort((a, b) => b.score - a.score);
            const pick = ranked[0]?.r || RECIPES[0];
            lastId = pick.id;
            usedCounts.set(pick.id, (usedCounts.get(pick.id) || 0) + 1);
            return { date: day.dateKey, recipeId: pick.id, title: pick.title, fastingLevel: lvl };
        });
    }

    window.AthosGrowth = {
        ...(window.AthosGrowth || {}),
        RECIPES,
        RECIPE_META: GLOBAL_RECIPE_META,
        suggestWeeklyFastingMenu: suggestWeeklyFastingMenuGlobal
    };

    // ===== 5. Monastic Fasting Recipes Connected to Live Orthocal/OCMA + Weekly Meal Planner (/syntages/) =====
    function initRecipesFastingBridge(signal) {
        const app = qs('#recipesApp');
        const badgeEl = qs('#recipeTodayStatus');
        const filterBtns = Array.from(document.querySelectorAll('[data-recipe-cat]'));
        const cards = Array.from(document.querySelectorAll('.recipe-card'));
        if (!app || !cards.length) return;

        const FAV_REC_KEY = 'athos-fav-recipes-v1';
        const MEAL_PLAN_KEY = 'athos-meal-plan-v1';
        const acc = window.AthosAccount;
        const Ico = window.AthosIcons;

        const RECIPE_META = GLOBAL_RECIPE_META;

        const ING_LABELS = [
            ['fakes', 'Φακές'], ['revithia', 'Ρεβίθια'], ['fasolia', 'Φασόλια'], ['patates', 'Πατάτες'],
            ['ryzi', 'Ρύζι'], ['manitaria', 'Μανιτάρια'], ['kremmydi', 'Κρεμμύδια'], ['ntomata', 'Ντομάτα'],
            ['spanaki', 'Σπανάκι'], ['tachini', 'Ταχίνι'], ['psari', 'Ψάρι'], ['kalamari', 'Θαλασσινά (αλάδωτο/μαλάκια)']
        ];
        const EXCLUDE_LABELS = [
            ['gluten', 'Χωρίς γλουτένη'], ['nuts', 'Χωρίς ξηρούς καρπούς'],
            ['fish', 'Χωρίς ψάρι'], ['garlic', 'Χωρίς σκόρδο']
        ];

        const readFavs = () => {
            const arr = acc ? acc.readKey(FAV_REC_KEY, []) : JSON.parse(localStorage.getItem(FAV_REC_KEY) || '[]');
            return Array.isArray(arr) ? arr : [];
        };
        const writeFavs = (arr) => {
            if (acc && !acc.requireAuth('save-recipe')) return { ok: false, error: 'login-required' };
            const clean = Array.from(new Set(arr)).slice(0, 30);
            if (acc) return acc.writeKey(FAV_REC_KEY, clean, 'follows');
            ctx.safeStorageSet(FAV_REC_KEY, JSON.stringify(clean));
            return { ok: true };
        };

        const getMealStartDate = () => {
            // Use stored planStartDate if available, NOT ctx.getDate() which shifts when browsing
            const raw = acc ? acc.readKey(MEAL_PLAN_KEY, null) : JSON.parse(localStorage.getItem(MEAL_PLAN_KEY) || 'null');
            if (raw && typeof raw === 'object' && ctx.isValidDateKey?.(raw.planStartDate)) {
                return raw.planStartDate;
            }
            return ctx.athensDateKey(new Date());
        };
        const normalizeMealDays = (rawDays, baseStartK) => {
            if (!Array.isArray(rawDays)) return [];
            const seenDates = new Set();
            return rawDays.slice(0, 7).map((entry) => {
                if (!entry || !entry.recipeId) return null;
                let isoDate = ctx.isValidDateKey?.(entry.date) ? entry.date : '';
                if (!isoDate && entry.dayIndex !== undefined && entry.dayIndex !== null && Number.isInteger(Number(entry.dayIndex))) {
                    isoDate = ctx.shiftCivilKey(baseStartK, Math.max(0, Math.min(6, Number(entry.dayIndex))));
                }
                if (!isoDate || seenDates.has(isoDate)) return null;
                seenDates.add(isoDate);
                return {
                    date: isoDate,
                    recipeId: String(entry.recipeId).slice(0, 60),
                    title: String(entry.title || '').slice(0, 120)
                };
            }).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date));
        };
        const readMealPlan = () => {
            const raw = acc ? acc.readKey(MEAL_PLAN_KEY, null) : JSON.parse(localStorage.getItem(MEAL_PLAN_KEY) || 'null');
            const needsAnchorConfirm = Boolean(
                raw && typeof raw === 'object' && Array.isArray(raw.days)
                && raw.days.some((d) => d && !d.date)
                && !ctx.isValidDateKey?.(raw.planStartDate)
            );
            // Use stored planStartDate as anchor; fall back to today, NOT ctx.getDate()
            const baseStartK = (raw && ctx.isValidDateKey?.(raw?.planStartDate)) ? raw.planStartDate : ctx.athensDateKey(new Date());
            return raw && typeof raw === 'object' && Array.isArray(raw.days)
                ? {
                    servings: Number(raw.servings) || 4,
                    planStartDate: baseStartK,
                    needsAnchorConfirm,
                    days: normalizeMealDays(raw.days, baseStartK),
                    checkedItems: Array.isArray(raw.checkedItems) ? raw.checkedItems.map((s) => String(s).slice(0, 80)).slice(0, 80) : [],
                    deletedDates: Array.isArray(raw.deletedDates) ? raw.deletedDates.map((d) => String(d).slice(0, 10)).filter(Boolean).slice(0, 20) : [],
                    uncheckedItems: Array.isArray(raw.uncheckedItems) ? raw.uncheckedItems.map((s) => String(s).slice(0, 80)).filter(Boolean).slice(0, 80) : []
                }
                : { servings: 4, planStartDate: baseStartK, needsAnchorConfirm: false, days: [], checkedItems: [], deletedDates: [], uncheckedItems: [] };
        };
        const writeMealPlan = (mp) => {
            if (acc && !acc.requireAuth('save-meal-plan')) return { ok: false, error: 'login-required' };
            const startK = ctx.isValidDateKey?.(mp.planStartDate) ? mp.planStartDate : getMealStartDate();
            const cleanDays = normalizeMealDays(mp.days || [], startK);
            const activeDateSet = new Set(cleanDays.map((d) => d.date));
            const cleanChecked = Array.isArray(mp.checkedItems) ? Array.from(new Set(mp.checkedItems.map((s) => String(s).slice(0, 80)))).slice(0, 80) : [];
            const checkedSet = new Set(cleanChecked);
            const clean = {
                servings: Math.max(1, Math.min(10, Number(mp.servings) || 4)),
                planStartDate: startK,
                days: cleanDays,
                checkedItems: cleanChecked,
                deletedDates: Array.from(new Set(
                    (Array.isArray(mp.deletedDates) ? mp.deletedDates : []).map((d) => String(d).slice(0, 10)).filter((d) => d && !activeDateSet.has(d))
                )).slice(-20),
                uncheckedItems: Array.from(new Set(
                    (Array.isArray(mp.uncheckedItems) ? mp.uncheckedItems : []).map((s) => String(s).slice(0, 80)).filter((s) => s && !checkedSet.has(s))
                )).slice(0, 80)
            };
            if (acc) return acc.writeKey(MEAL_PLAN_KEY, clean, 'follows');
            ctx.safeStorageSet(MEAL_PLAN_KEY, JSON.stringify(clean));
            return { ok: true };
        };

        let activeCat = 'all';
        let selectedIngs = new Set();
        let excludedAllergens = new Set();
        let maxPrepMins = 120;
        let currentFastInfo = null;
        let ignoreFastingMode = false;
        let athosMode = Boolean(window.AthosPlan?.getPlan?.()?.arrival);
        let plannerTargetDate = getMealStartDate();

        const MEAT_PATTERN = /(κρεασ|αρνι|κοτοπουλο|μοσχαρι|\bmeat\b)/i;
        function isMeatRecipe(c, meta) {
            const rawTags = c.dataset.recipeTags || '';
            const title = c.dataset.saveTitle || c.querySelector('h2, h3')?.textContent || '';
            const ingNames = (meta?.ings || []).map((ing) => ing.n || '').join(' ');
            const hay = normalizeEl(`${rawTags} ${title} ${ingNames}`);
            return MEAT_PATTERN.test(hay);
        }

        function cardRecipeMeta(c) {
            const rid = c.dataset.saveId || '';
            return RECIPE_META[rid] || { mins: 60, serv: 4, allergens: [], ings: [] };
        }

        function getCardRecipeTags(c, meta) {
            const rid = c.dataset.saveId || '';
            const rec = RECIPES.find((r) => r.id === rid);
            if (rec && Array.isArray(rec.tags)) return rec.tags;
            const tags = (c.dataset.recipeTags || '').split(',').filter(Boolean);
            if (meta?.allergens?.includes('shellfish')) {
                return Array.from(new Set(tags.filter((t) => t !== 'aladora').concat('shellfish')));
            }
            return tags;
        }

        function recipeFitsCurrentFast(c) {
            if (ignoreFastingMode || !currentFastInfo) return true;
            const tags = getCardRecipeTags(c, cardRecipeMeta(c));
            if (currentFastInfo.noOil && (!tags.includes('aladora') || tags.includes('shellfish'))) return false;
            if (!currentFastInfo.allowFish && tags.includes('fish')) return false;
            return true;
        }

        function applyFilter() {
            const favSet = new Set(readFavs());
            let shownCount = 0;
            cards.forEach((c) => {
                const rid = c.dataset.saveId || '';
                const meta = cardRecipeMeta(c);
                const cats = getCardRecipeTags(c, meta);
                const okCat = activeCat === 'all' || (activeCat === 'fav' ? favSet.has(rid) : cats.includes(activeCat));
                const okTime = meta.mins <= maxPrepMins;
                const okIngs = !selectedIngs.size || Array.from(selectedIngs).some((k) => meta.ings.some((ing) => ing.k === k));
                const okExcl = !excludedAllergens.size || !meta.allergens.some((al) => excludedAllergens.has(al));
                const okFast = recipeFitsCurrentFast(c);
                const okAthos = !athosMode || !isMeatRecipe(c, meta);
                const visible = okCat && okTime && okIngs && okExcl && okFast && okAthos;
                c.hidden = !visible;
                if (visible) shownCount++;
            });
            filterBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.recipeCat === activeCat)));
            const filterCountEl = qs('#recipeFilterStatus');
            if (filterCountEl) {
                filterCountEl.textContent = shownCount
                    ? `Εμφανίζονται ${shownCount} από ${cards.length} παραδοσιακές συνταγές.`
                    : 'Δεν βρέθηκε συνταγή με αυτόν τον συνδυασμό υλικών / χρόνου — δοκιμάστε «Κανονικό γεύμα» ή λιγότερα φίλτρα.';
            }
        }

        // Inject Smart Planner UI Panel right above recipe grid if #mealPlannerHost exists or inject dynamically
        let plannerHost = qs('#mealPlannerHost');
        if (!plannerHost) {
            plannerHost = createEl('div', 'planner-card');
            plannerHost.id = 'mealPlannerHost';
            plannerHost.style.marginBottom = '1.35rem';
            const grid = app.querySelector('.hub-grid');
            if (grid) app.insertBefore(plannerHost, grid);
        }

        // ===== Weekly Fasting Guide (Idea #33) =====
        var GR_DAYS = ['Κυριακή', 'Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο'];
        var FAST_CLASS_MAP = {
            strict: 'fast-strict',
            xerophagia: 'fast-xero',
            'wine-oil': 'fast-wine',
            fish: 'fast-fish',
            dairy: 'fast-dairy',
            free: 'fast-free'
        };

        function computeWeeklyFastingGuide(startDateKey) {
            var cal = ctx.getCal?.() === 'new' ? 'new' : 'old';
            var paschaCache = {};
            function getPaschaForYear(y) {
                if (!paschaCache[y]) paschaCache[y] = ctx.orthodoxPaschaCivil(y);
                return paschaCache[y];
            }

            var result = [];
            for (var i = 0; i < 7; i++) {
                var dk = ctx.shiftCivilKey(startDateKey, i);
                var dow = new Date(dk + 'T12:00:00Z').getUTCDay(); // 0=Sun..6=Sat
                var isWeekend = dow === 0 || dow === 6;
                var isWedFri = dow === 3 || dow === 5;
                var dayName = GR_DAYS[dow];

                var dayYr = Number(dk.slice(0, 4));
                var dayPascha = getPaschaForYear(dayYr);
                var diff = ctx.diffCivilDays(dayPascha, dk);

                var calKey = (cal === 'old' && typeof ctx.civilToJulianKey === 'function')
                    ? ctx.civilToJulianKey(dk)
                    : dk;
                var mmdd = calKey.slice(5, 10);

                var inHolyWeek = diff >= -6 && diff <= -1;
                var inGreatLent = diff >= -48 && diff <= -8;
                var inCheesefare = diff >= -55 && diff <= -49;
                var isFastFreeWeek = (diff >= -70 && diff <= -64)
                    || (diff >= 0 && diff <= 6)
                    || (diff >= 50 && diff <= 56)
                    || (mmdd >= '12-25' && mmdd <= '12-31')
                    || (mmdd >= '01-01' && mmdd <= '01-04');

                var apostlesStart = ctx.shiftCivilKey(dayPascha, 57);
                var apostlesEnd = (cal === 'old' && typeof ctx.julianToCivilKey === 'function')
                    ? ctx.julianToCivilKey(dayYr + '-06-28')
                    : (dayYr + '-06-28');
                var inApostles = dk >= apostlesStart && dk <= apostlesEnd;
                var inDormition = mmdd >= '08-01' && mmdd <= '08-14';
                var inXmasFast = mmdd >= '11-15' && mmdd <= '12-24';

                var fastingLevel = 'free';
                var fastingLabel = '';
                var suggestedFoods = '';
                var periodNote = '';
                var typikonNote = '';

                if (inHolyWeek) {
                    periodNote = 'Μεγάλη Εβδομάδα';
                    if (diff === -2 || diff === -1) {
                        fastingLevel = 'strict';
                        if (diff === -2 && mmdd === '03-25') {
                            fastingLabel = 'Αυστηρή νηστεία (Μ. Παρασκευή & Ευαγγελισμός)';
                            typikonNote = 'Η χαρά της Ενσαρκώσεως συναντά το πένθος του Σταυρού';
                        } else if (diff === -2) {
                            fastingLabel = 'Αυστηρή νηστεία (Μεγάλη Παρασκευή)';
                        } else {
                            fastingLabel = 'Αυστηρή νηστεία (Μεγάλο Σάββατο)';
                        }
                        suggestedFoods = 'Αλάδωτη ξηροφαγία / αποχή';
                    } else {
                        fastingLevel = 'xerophagia';
                        fastingLabel = 'Ξηροφαγία';
                        suggestedFoods = 'Ψωμί, ελιές, ξηροί καρποί';
                    }
                } else if (diff === -7) {
                    fastingLevel = 'fish';
                    fastingLabel = 'Κατάλυση ιχθύος (Κυριακή των Βαΐων)';
                    suggestedFoods = 'Ψάρι, λαχανικά, ελαιόλαδο';
                    periodNote = 'Μεγάλη Τεσσαρακοστή';
                } else if (isFastFreeWeek) {
                    fastingLevel = 'free';
                    fastingLabel = athosMode
                        ? 'Ελεύθερη κατάλυση (Άρτιος · άνευ κρέατος)'
                        : 'Ελεύθερη κατάλυση (Άρτιος)';
                    suggestedFoods = athosMode
                        ? 'Ψάρι, αυγά, γαλακτοκομικά, ελαιόλαδο (χωρίς κρέας στο Άγιον Όρος)'
                        : 'Ελεύθερη κατάλυση';
                    if (diff >= -70 && diff <= -64) periodNote = 'Εβδομάδα Τελώνου & Φαρισαίου';
                    else if (diff >= 0 && diff <= 6) periodNote = 'Διακαινήσιμος Εβδομάδα';
                    else if (diff >= 50 && diff <= 56) periodNote = 'Εβδομάδα Αγίου Πνεύματος';
                    else periodNote = 'Δωδεκαήμερο';
                } else if (inCheesefare) {
                    fastingLevel = 'dairy';
                    fastingLabel = 'Κατάλυση γαλακτοκομικών, αυγών & ιχθύος (άνευ κρέατος)';
                    suggestedFoods = 'Γαλακτοκομικά, αυγά, ψάρι, ελαιόλαδο (χωρίς κρέας)';
                    periodNote = 'Εβδομάδα Τυρινής';
                } else if (mmdd === '03-25') {
                    fastingLevel = 'fish';
                    fastingLabel = 'Κατάλυση ιχθύος (Ευαγγελισμός)';
                    suggestedFoods = 'Ψάρι, λαχανικά, ελαιόλαδο';
                    if (inGreatLent) periodNote = 'Μεγάλη Τεσσαρακοστή';
                } else if (mmdd === '08-29' || mmdd === '09-14' || mmdd === '01-05') {
                    periodNote = mmdd === '08-29'
                        ? 'Αποτομή Τιμίας Κεφαλής Προδρόμου'
                        : (mmdd === '09-14' ? 'Ύψωσις Τιμίου Σταυρού' : 'Παραμονή Θεοφανείων');
                    if (isWeekend) {
                        fastingLevel = 'wine-oil';
                        fastingLabel = 'Οίνος και έλαιον';
                        suggestedFoods = 'Λαχανικά με ελαιόλαδο, όσπρια';
                    } else {
                        fastingLevel = 'strict';
                        fastingLabel = 'Αυστηρή νηστεία (Ξηροφαγία)';
                        suggestedFoods = 'Αλάδωτη ξηροφαγία (ψωμί, ελιές, ξηροί καρποί)';
                    }
                } else if (inGreatLent) {
                    periodNote = 'Μεγάλη Τεσσαρακοστή';
                    if (isWeekend) {
                        fastingLevel = 'wine-oil';
                        fastingLabel = 'Οίνος και έλαιον';
                        suggestedFoods = 'Λαχανικά με ελαιόλαδο, όσπρια';
                    } else {
                        fastingLevel = 'xerophagia';
                        fastingLabel = 'Ξηροφαγία';
                        suggestedFoods = 'Ψωμί, ελιές, ξηροί καρποί';
                    }
                } else if (inDormition) {
                    periodNote = 'Νηστεία Δεκαπενταυγούστου';
                    if (mmdd === '08-06') {
                        fastingLevel = 'fish';
                        fastingLabel = 'Κατάλυση ιχθύος (Μεταμόρφωση)';
                        suggestedFoods = 'Ψάρι, λαχανικά, ελαιόλαδο';
                    } else if (isWeekend) {
                        fastingLevel = 'wine-oil';
                        fastingLabel = 'Οίνος και έλαιον';
                        suggestedFoods = 'Λαχανικά με ελαιόλαδο, όσπρια';
                    } else {
                        fastingLevel = 'xerophagia';
                        fastingLabel = 'Ξηροφαγία';
                        suggestedFoods = 'Ψωμί, ελιές, ξηροί καρποί';
                    }
                } else if (inXmasFast) {
                    periodNote = 'Νηστεία Χριστουγέννων';
                    if (mmdd === '11-21') {
                        fastingLevel = 'fish';
                        fastingLabel = 'Κατάλυση ιχθύος (Εισόδια της Θεοτόκου)';
                        suggestedFoods = 'Ψάρι, λαχανικά, ελαιόλαδο';
                    } else if (mmdd === '12-24') {
                        if (isWeekend) {
                            fastingLevel = 'wine-oil';
                            fastingLabel = 'Οίνος και έλαιον (Παραμονή Χριστουγέννων)';
                            suggestedFoods = 'Λαχανικά με ελαιόλαδο, όσπρια';
                        } else {
                            fastingLevel = 'strict';
                            fastingLabel = 'Αυστηρή νηστεία (Παραμονή Χριστουγέννων)';
                            suggestedFoods = 'Αλάδωτη ξηροφαγία (ψωμί, ελιές, ξηροί καρποί)';
                        }
                    } else if (mmdd >= '12-20') {
                        if (isWeekend) {
                            fastingLevel = 'wine-oil';
                            fastingLabel = 'Οίνος και έλαιον';
                            suggestedFoods = 'Λαχανικά με ελαιόλαδο, όσπρια';
                        } else {
                            fastingLevel = 'xerophagia';
                            fastingLabel = 'Ξηροφαγία';
                            suggestedFoods = 'Ψωμί, ελιές, ξηροί καρποί';
                        }
                    } else if (isWeekend) {
                        fastingLevel = 'fish';
                        fastingLabel = 'Κατάλυση ιχθύος';
                        suggestedFoods = 'Ψάρι, λαχανικά, ελαιόλαδο';
                    } else if (isWedFri) {
                        fastingLevel = 'xerophagia';
                        fastingLabel = 'Ξηροφαγία';
                        suggestedFoods = 'Ψωμί, ελιές, ξηροί καρποί';
                    } else {
                        fastingLevel = 'wine-oil';
                        fastingLabel = 'Οίνος και έλαιον';
                        suggestedFoods = 'Λαχανικά με ελαιόλαδο, όσπρια';
                    }
                } else if (inApostles) {
                    periodNote = 'Νηστεία Αγίων Αποστόλων';
                    if (isWedFri) {
                        fastingLevel = 'xerophagia';
                        fastingLabel = 'Ξηροφαγία';
                        suggestedFoods = 'Ψωμί, ελιές, ξηροί καρποί';
                    } else if (isWeekend) {
                        fastingLevel = 'fish';
                        fastingLabel = 'Κατάλυση ιχθύος';
                        suggestedFoods = 'Ψάρι, λαχανικά, ελαιόλαδο';
                    } else {
                        fastingLevel = 'wine-oil';
                        fastingLabel = 'Οίνος και έλαιον';
                        suggestedFoods = 'Λαχανικά με ελαιόλαδο, όσπρια';
                    }
                } else if (isWedFri) {
                    fastingLevel = 'wine-oil';
                    fastingLabel = 'Νηστεία Τετάρτης/Παρασκευής';
                    suggestedFoods = 'Λαχανικά με ελαιόλαδο, όσπρια';
                } else {
                    fastingLevel = 'free';
                    fastingLabel = athosMode
                        ? 'Ελεύθερη κατάλυση (χωρίς κρέας στο Άγιον Όρος)'
                        : 'Ελεύθερη κατάλυση';
                    suggestedFoods = athosMode
                        ? 'Ψάρι, αυγά, γαλακτοκομικά, ελαιόλαδο (χωρίς κρέας)'
                        : 'Ελεύθερη κατάλυση';
                }

                var fastClass = FAST_CLASS_MAP[fastingLevel] || 'fast-free';
                if (fastClass === 'fast-xero' && !inHolyWeek && !typikonNote) {
                    typikonNote = 'Κατά το αγιορείτικο τυπικό ενδέχεται να ισχύουν αλάδωτα / θαλασσινά ασπόνδυλα ανάλογα με την πανήγυρη της μονής.';
                }

                result.push({
                    dateKey: dk,
                    dayName: dayName,
                    fastingLevel: fastingLevel,
                    fastClass: fastClass,
                    fastingLabel: fastingLabel,
                    suggestedFoods: suggestedFoods,
                    periodNote: periodNote,
                    typikonNote: typikonNote
                });
            }
            return result;
        }

        // ===== Cheese-fare Week Countdown (Idea #11) =====
        function computeCheesfareCountdown(todayKey) {
            var yr = Number(todayKey.slice(0, 4));
            var pascha = ctx.orthodoxPaschaCivil(yr);
            // Also check next year's Pascha in case current year's already passed
            var paschaNext = ctx.orthodoxPaschaCivil(yr + 1);

            function checkForPascha(p) {
                // Cheese-fare week: Pascha - 55 (Sunday of Cheese-fare start) to Pascha - 49 (Sunday of Cheese-fare / Tyrofagou)
                var cheeseStart = ctx.shiftCivilKey(p, -55);
                var cheeseEnd = ctx.shiftCivilKey(p, -49);
                var katharaDeftera = ctx.shiftCivilKey(p, -48);
                if (todayKey >= cheeseStart && todayKey <= cheeseEnd) {
                    var daysLeft = ctx.diffCivilDays(todayKey, katharaDeftera);
                    return 'Τελευταία εβδομάδα γαλακτοκομικών \u2014 Καθαρά Δευτέρα σε ' + daysLeft + ' ημέρες';
                }
                return null;
            }

            return checkForPascha(pascha) || checkForPascha(paschaNext) || null;
        }

        // ===== Paschal Feast Builder / Holy Week Prep Guide (#40) =====
        function renderPaschalPrepGuide(hostEl, dateKey) {
            if (!hostEl) return;
            const todayK = ctx.athensDateKey(new Date());
            const checkKeys = dateKey && dateKey !== todayK ? [dateKey, todayK] : [todayK];

            let matchedPascha = null;
            let matchedDiff = null;
            for (const dk of checkKeys) {
                const yr = Number(dk.slice(0, 4));
                for (const pYr of [yr, yr + 1]) {
                    const pKey = ctx.orthodoxPaschaCivil(pYr);
                    const diff = ctx.diffCivilDays(dk, pKey);
                    if (diff >= 0 && diff <= 7) {
                        matchedPascha = pKey;
                        matchedDiff = diff;
                        break;
                    }
                }
                if (matchedPascha) break;
            }
            if (!matchedPascha) return;

            const card = createEl('div', 'planner-card');
            card.style.marginTop = '0.85rem';

            const heading = createEl(
                'h3',
                'section-title',
                athosMode ? 'Πασχαλινή Ετοιμασία — Αγιορείτικο Τυπικό' : 'Πασχαλινή Ετοιμασία'
            );
            heading.style.fontSize = '1.1rem';
            card.append(heading);

            const countdownTxt = matchedDiff === 0
                ? 'Σήμερα Άγιο Πάσχα — Χριστός Ανέστη!'
                : `Άγιο Πάσχα: ${ctx.formatGreekDate(matchedPascha, true)} (σε ${matchedDiff} ${matchedDiff === 1 ? 'ημέρα' : 'ημέρες'})`;
            const sub = createEl('p', 'fast-main', countdownTxt);
            sub.style.marginBottom = '0.55rem';
            card.append(sub);

            if (athosMode) {
                const athosNote = createEl(
                    'p',
                    'live-note',
                    'Αγιορείτικο Τυπικό Πάσχα: Στο Άγιον Όρος δεν τρώγεται ποτέ κρέας (ούτε μαγειρίτσα). Η πασχάλια τράπεζα περιλαμβάνει κατάλυση ιχθύος, αυγών και γαλακτοκομικών.'
                );
                athosNote.style.marginBottom = '0.55rem';
                card.append(athosNote);
            } else {
                const domesticLbl = createEl('p', 'muted-sub', 'Οικιακό / Ενοριακό Έθιμο (Εκτός Αγίου Όρους)');
                domesticLbl.style.marginBottom = '0.45rem';
                card.append(domesticLbl);
            }

            const timeline = athosMode
                ? [
                    { diff: 3, when: 'Μ. Πέμπτη', task: 'Βαφή κόκκινων αυγών' },
                    { diff: 2, when: 'Μ. Παρασκευή', task: 'Αυστηρή νηστεία (πένθος Σταυρώσεως)' },
                    { diff: 1, when: 'Μ. Σάββατο', task: 'Αυστηρή νηστεία έως την Αναστάσιμη Αγρυπνία' },
                    { diff: 1, when: 'Μ. Σάββατο 23:30', task: 'Αναστάσιμη Ακολουθία' },
                    { diff: 0, when: 'Κυριακή 00:00', task: 'Χριστός Ανέστη — Πασχάλια τράπεζα (ιχθύς, αυγά & γαλακτοκομικά, άνευ κρέατος)' }
                ]
                : [
                    { diff: 3, when: 'Μ. Πέμπτη', task: 'Βαφή κόκκινων αυγών' },
                    { diff: 2, when: 'Μ. Παρασκευή', task: 'Ζύμωμα τσουρεκιού & αυστηρή νηστεία' },
                    { diff: 1, when: 'Μ. Σάββατο 18:00', task: 'Προετοιμασία μαγειρίτσας' },
                    { diff: 1, when: 'Μ. Σάββατο 23:30', task: 'Αναστάσιμη Ακολουθία' },
                    { diff: 0, when: 'Κυριακή 00:00', task: 'Χριστός Ανέστη' }
                ];

            const list = createEl('div', 'reading-list');
            timeline.forEach((step) => {
                const row = createEl('div', 'reading-item');
                row.style.flexWrap = 'wrap';
                row.style.gap = '0.4rem';
                const isTodayStep = step.diff === matchedDiff;
                const whenEl = createEl('strong', '', step.when);
                whenEl.style.minWidth = '10.5rem';
                const taskEl = createEl('span', isTodayStep ? 'fast-main' : 'muted-sub', step.task);
                taskEl.style.flex = '1';
                row.append(whenEl, taskEl);
                if (isTodayStep) {
                    const badge = createEl('span', 'hub-card-kicker', 'Σήμερα');
                    row.append(badge);
                }
                list.append(row);
            });
            card.append(list);

            hostEl.append(card);
        }

        function renderMealPlannerUI() {
            const mp = readMealPlan();
            const startK = mp.planStartDate || ctx.athensDateKey(new Date());
            plannerHost.replaceChildren();

            const h = createEl('h2', 'section-title', 'Τι να μαγειρέψω σήμερα & Εβδομαδιαίο Πρόγραμμα');
            h.style.fontSize = '1.25rem';
            const note = createEl('p', 'live-note', 'Φιλτράρετε κατά διαθέσιμα υλικά, χρόνο, μερίδες και νηστεία ημέρας. Τοπική αποθήκευση μόνο (δεν ανεβαίνουν προτιμήσεις αλλεργιών/διατροφής στο cloud).');

            const controls = createEl('div', 'cal-toolbar');
            controls.style.justifyContent = 'flex-start';
            controls.style.marginTop = '0.6rem';

            const timeLbl = createEl('label', 'muted-sub', 'Χρόνος: ');
            const timeSel = document.createElement('select');
            timeSel.className = 'cal-select';
            timeSel.setAttribute('aria-label', 'Μέγιστος χρόνος μαγειρέματος');
            [['120', 'Όλος ο χρόνος'], ['30', 'Έως 30 λεπτά'], ['45', 'Έως 45 λεπτά'], ['60', 'Έως 60 λεπτά']].forEach(([v, l]) => {
                timeSel.append(new Option(l, v, Number(v) === maxPrepMins, Number(v) === maxPrepMins));
            });
            timeSel.addEventListener('change', () => { maxPrepMins = Number(timeSel.value) || 120; applyFilter(); });
            timeLbl.append(timeSel);

            const servLbl = createEl('label', 'muted-sub', 'Μερίδες (άτομα): ');
            const servSel = document.createElement('select');
            servSel.className = 'cal-select';
            servSel.setAttribute('aria-label', 'Αριθμός ατόμων / μερίδων');
            [1, 2, 3, 4, 6, 8, 10].forEach((n) => {
                servSel.append(new Option(`${n} ${n === 1 ? 'άτομο' : 'άτομα'}`, String(n), n === mp.servings, n === mp.servings));
            });
            servSel.addEventListener('change', () => {
                const cur = readMealPlan();
                cur.servings = Number(servSel.value) || 4;
                const res = writeMealPlan(cur);
                if (!res?.ok) {
                    servSel.value = String(mp.servings);
                    return;
                }
                renderMealPlannerUI();
            });
            servLbl.append(servSel);

            const dayTargetSel = document.createElement('select');
            dayTargetSel.className = 'cal-select';
            dayTargetSel.setAttribute('aria-label', 'Επιλογή ημέρας προσθήκης στο πρόγραμμα');
            const weekDates = [];
            for (let dIdx = 0; dIdx < 7; dIdx++) {
                const dk = ctx.shiftCivilKey(startK, dIdx);
                weekDates.push(dk);
                dayTargetSel.append(new Option(`Ημέρα ${dIdx + 1} (${ctx.formatGreekDate(dk, false)})`, dk, dk === plannerTargetDate, dk === plannerTargetDate));
            }
            if (!weekDates.includes(plannerTargetDate)) plannerTargetDate = startK;
            dayTargetSel.value = plannerTargetDate;
            dayTargetSel.addEventListener('change', () => { plannerTargetDate = dayTargetSel.value || startK; });

            const fastModeLbl = createEl('label', 'news-source-chk');
            const fastModeCb = document.createElement('input');
            fastModeCb.type = 'checkbox';
            fastModeCb.checked = ignoreFastingMode;
            fastModeCb.addEventListener('change', () => {
                ignoreFastingMode = fastModeCb.checked;
                applyFilter();
            });
            fastModeLbl.append(fastModeCb, createEl('span', '', 'Εμφάνιση όλων (ανεξάρτητα από τη νηστεία ημέρας)'));

            const athosModeLbl = createEl('label', 'news-source-chk');
            const athosModeCb = document.createElement('input');
            athosModeCb.type = 'checkbox';
            athosModeCb.checked = athosMode;
            athosModeCb.addEventListener('change', () => {
                athosMode = athosModeCb.checked;
                renderMealPlannerUI();
                applyFilter();
            });
            athosModeLbl.append(athosModeCb, createEl('span', '', 'Αθωνίτικη Τράπεζα (2 γεύματα/ημ., χωρίς κρέας)'));

            controls.append(timeLbl, servLbl, dayTargetSel, fastModeLbl, athosModeLbl);

            const athosSummaryEl = athosMode
                ? createEl('p', 'live-note', 'Αθωνίτικο Τυπικό Τράπεζας: 2 γεύματα ημερησίως (μετά τον Όρθρο & μετά τον Εσπερινό) — χωρίς κρέας.')
                : null;
            if (athosSummaryEl) athosSummaryEl.style.marginTop = '0.45rem';

            // Ingredients chips
            const ingTitle = createEl('p', 'muted-sub', 'Διαθέσιμα υλικά (επιλέξτε όσα έχετε):');
            ingTitle.style.marginTop = '0.65rem';
            const ingBar = createEl('div', 'cal-toolbar');
            ingBar.style.justifyContent = 'flex-start';
            ingBar.style.marginTop = '0.3rem';
            ING_LABELS.forEach(([k, lbl]) => {
                const b = createEl('button', 'control-btn mini-save-btn', lbl);
                b.type = 'button';
                b.setAttribute('aria-pressed', selectedIngs.has(k) ? 'true' : 'false');
                b.addEventListener('click', () => {
                    if (selectedIngs.has(k)) selectedIngs.delete(k);
                    else selectedIngs.add(k);
                    b.setAttribute('aria-pressed', selectedIngs.has(k) ? 'true' : 'false');
                    applyFilter();
                });
                ingBar.append(b);
            });

            // Allergen/dislike exclusions + explicit safety disclaimer
            const exclBar = createEl('div', 'cal-toolbar');
            exclBar.style.justifyContent = 'flex-start';
            exclBar.style.marginTop = '0.45rem';
            EXCLUDE_LABELS.forEach(([k, lbl]) => {
                const l = createEl('label', 'news-source-chk');
                const cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.checked = excludedAllergens.has(k);
                cb.addEventListener('change', () => {
                    if (cb.checked) excludedAllergens.add(k);
                    else excludedAllergens.delete(k);
                    applyFilter();
                });
                l.append(cb, createEl('span', '', lbl));
                exclBar.append(l);
            });
            const allergyWarn = createEl('p', 'muted-sub', 'Ενδεικτικό φιλτράρισμα υλικών (δεν αποτελεί ιατρική συμβουλή και δεν εγγυάται απουσία επιμόλυνσης από αλλεργιογόνα).');
            allergyWarn.style.marginTop = '0.3rem';

            const filterCountEl = createEl('p', 'live-note', '');
            filterCountEl.id = 'recipeFilterStatus';
            filterCountEl.style.marginTop = '0.45rem';

            plannerHost.append(h, note, controls);
            if (athosSummaryEl) plannerHost.append(athosSummaryEl);
            plannerHost.append(ingTitle, ingBar, exclBar, allergyWarn, filterCountEl);

            if (mp.needsAnchorConfirm) {
                const anchorPrompt = createEl('div', 'monastery-contact');
                anchorPrompt.style.marginTop = '0.85rem';
                anchorPrompt.style.borderLeft = '4px solid #b99a58';
                anchorPrompt.append(createEl('h3', 'subsection-heading', 'Επιβεβαίωση Ημερομηνίας Έναρξης Παλαιού Προγράμματος'));
                anchorPrompt.append(createEl('p', 'live-note', 'Εντοπίστηκε παλαιότερο πρόγραμμα γευμάτων χωρίς ημερομηνία έναρξης. Επιλέξτε ή επιβεβαιώστε την ημερομηνία έναρξης (Ημέρα 1) ώστε οι ημέρες να μην μετακινούνται αυτόματα:'));
                const anchorRow = createEl('div', 'cal-toolbar');
                anchorRow.style.justifyContent = 'flex-start';
                anchorRow.style.marginTop = '0.45rem';
                const anchorIn = document.createElement('input');
                anchorIn.type = 'date';
                anchorIn.className = 'cal-select';
                anchorIn.min = '1925-01-01';
                anchorIn.max = '2099-12-31';
                anchorIn.value = startK;
                const applyAnchorBtn = createEl('button', 'btn-ecclesiastical', 'Εφαρμογή');
                applyAnchorBtn.type = 'button';
                const anchorStatus = createEl('span', 'live-note', '');
                applyAnchorBtn.addEventListener('click', () => {
                    const chosen = anchorIn.value;
                    if (!ctx.isValidDateKey?.(chosen)) {
                        anchorStatus.textContent = 'Επιλέξτε έγκυρη ημερομηνία.';
                        return;
                    }
                    const raw = acc ? acc.readKey(MEAL_PLAN_KEY, null) : JSON.parse(localStorage.getItem(MEAL_PLAN_KEY) || 'null');
                    const rawDays = raw && Array.isArray(raw.days) ? raw.days : mp.days;
                    const res = writeMealPlan({
                        servings: mp.servings,
                        planStartDate: chosen,
                        days: normalizeMealDays(rawDays, chosen),
                        checkedItems: mp.checkedItems || [],
                        deletedDates: mp.deletedDates || [],
                        uncheckedItems: mp.uncheckedItems || []
                    });
                    if (!res?.ok) {
                        anchorStatus.textContent = res?.error === 'login-required'
                            ? 'Απαιτείται σύνδεση Google για αποθήκευση.'
                            : (res?.error || 'Αποτυχία αποθήκευσης.');
                        return;
                    }
                    plannerTargetDate = chosen;
                    renderMealPlannerUI();
                });
                anchorRow.append(anchorIn, applyAnchorBtn, anchorStatus);
                anchorPrompt.append(anchorRow);
                plannerHost.append(anchorPrompt);
            }

            // ===== Render Weekly Fasting Guide =====
            var fastingGuide = computeWeeklyFastingGuide(startK);
            var cheesfareMsg = computeCheesfareCountdown(startK);

            var fastGuideBox = createEl('div', 'monastery-contact');
            fastGuideBox.style.marginTop = '0.85rem';
            fastGuideBox.append(createEl('h3', 'section-title', 'Πρόταση Νηστείας Εβδομάδας'));

            if (cheesfareMsg) {
                var cheesNote = createEl('p', 'fast-main');
                cheesNote.textContent = cheesfareMsg;
                cheesNote.style.marginBottom = '0.55rem';
                fastGuideBox.append(cheesNote);
            }

            var guideList = createEl('div', 'reading-list');
            fastingGuide.forEach(function(day) {
                var row = createEl('div', 'reading-item');
                row.style.flexWrap = 'wrap';
                row.style.gap = '0.3rem';

                var dayLabel = createEl('strong', '', day.dayName + ' ' + ctx.formatGreekDate(day.dateKey, false));
                dayLabel.style.minWidth = '11rem';

                var levelBadge = createEl('span', 'hub-card-kicker', day.fastingLabel);
                if (day.fastingLevel === 'xerophagia' || day.fastingLevel === 'strict' || day.fastClass === 'fast-xero' || day.fastClass === 'fast-strict') {
                    levelBadge.style.color = '#c0392b';
                } else if (day.fastingLevel === 'free') {
                    levelBadge.style.color = '#27ae60';
                } else if (day.fastingLevel === 'fish' || day.fastClass === 'fast-fish') {
                    levelBadge.style.color = '#2980b9';
                } else if (day.fastingLevel === 'dairy' || day.fastClass === 'fast-dairy') {
                    levelBadge.style.color = '#8e6b23';
                }

                var foodsSpan = createEl('span', 'muted-sub', day.suggestedFoods);
                foodsSpan.style.flex = '1';

                row.append(dayLabel, levelBadge, foodsSpan);

                if (day.periodNote) {
                    var periodSpan = createEl('span', 'fast-exc', day.periodNote);
                    periodSpan.style.fontSize = '0.8rem';
                    row.append(periodSpan);
                }

                if (day.typikonNote) {
                    var typikonSpan = createEl('span', 'live-note', day.typikonNote);
                    typikonSpan.style.width = '100%';
                    typikonSpan.style.fontSize = '0.8rem';
                    row.append(typikonSpan);
                }

                guideList.append(row);
            });
            fastGuideBox.append(guideList);

        var autoFillRow = createEl('div', 'hero-cta-row');
        autoFillRow.style.cssText = 'justify-content:flex-start;margin-top:0.55rem';
        var autoFillBtn = createEl('button', 'btn-ecclesiastical', 'Αυτόματο Μενού 7 Ημερών (βάσει Νηστείας & Υλικών)');
        autoFillBtn.type = 'button';
        autoFillBtn.id = 'mealAutoFillBtn';
        var autoFillStatus = createEl('span', 'live-note', '');
        autoFillBtn.addEventListener('click', () => {
            const cur = readMealPlan();
            const guide = computeWeeklyFastingGuide(startK);
            const suggested = suggestWeeklyFastingMenuGlobal(guide, {
                selectedIngs,
                excludedAllergens,
                athosMode
            });
            const res = writeMealPlan({
                servings: cur.servings || 4,
                planStartDate: startK,
                days: suggested.map(({ date, recipeId, title }) => ({ date, recipeId, title })),
                checkedItems: [],
                deletedDates: [],
                uncheckedItems: cur.uncheckedItems || []
            });
            if (!res?.ok) {
                autoFillStatus.textContent = res?.error === 'login-required' ? 'Απαιτείται σύνδεση Google για αποθήκευση πλάνου.' : (res?.error || 'Αποτυχία.');
                return;
            }
            renderMealPlannerUI();
        });
        autoFillRow.append(autoFillBtn, autoFillStatus);
        fastGuideBox.append(autoFillRow);

        var guideDisclaimer = createEl('p', 'muted-sub', 'Ενδεικτικό αλγοριθμικό νηστειολόγιο (δεν αντικαθιστά το Τυπικό της Εκκλησίας ή πνευματική καθοδήγηση).');
            guideDisclaimer.style.marginTop = '0.45rem';
            fastGuideBox.append(guideDisclaimer);

            plannerHost.append(fastGuideBox);
            renderPaschalPrepGuide(plannerHost, startK);

            // Render active weekly meal plan + merged grocery list
            if (mp.days.length) {
                const planBox = createEl('div', 'monastery-contact');
                planBox.style.marginTop = '0.85rem';
                const plannedDaysCount = new Set(mp.days.map((d) => d.date)).size;
                planBox.append(createEl('h3', 'subsection-heading', `Εβδομαδιαίο Πρόγραμμα (${plannedDaysCount}/7 ημέρες · ${mp.days.length} γεύματα · ${mp.servings} μερίδες)`));
                const planList = createEl('div', 'reading-list');
                const mergedTotals = new Map();
                const unmergeableNotes = [];

                mp.days.forEach((entry, idx) => {
                    const rowCard = cards.find((c) => c.dataset.saveId === entry.recipeId);
                    const title = rowCard?.dataset.saveTitle || entry.title || entry.recipeId;
                    const meta = RECIPE_META[entry.recipeId];
                    const itemRow = createEl('div', 'reading-item');
                    itemRow.style.flexWrap = 'wrap';
                    const txtSpan = createEl('span', '', `${ctx.formatGreekDate(entry.date, false)}: ${title}`);
                    itemRow.append(txtSpan);

                    const dayGuide = fastingGuide.find((d) => d.dateKey === entry.date) || computeWeeklyFastingGuide(entry.date)[0];
                    if (dayGuide && rowCard) {
                        const tags = getCardRecipeTags(rowCard, meta);
                        const hasFish = tags.includes('fish') || Boolean(meta?.allergens?.includes('fish'));
                        const hasShellfish = tags.includes('shellfish') || Boolean(meta?.allergens?.includes('shellfish'));
                        let fastWarn = '';
                        if (dayGuide.fastingLevel === 'xerophagia' || dayGuide.fastingLevel === 'strict') {
                            if (hasFish) fastWarn = `⚠ ${dayGuide.fastingLabel}: περιέχει ψάρι`;
                            else if (hasShellfish) fastWarn = `⚠ ${dayGuide.fastingLabel}: περιέχει θαλασσινά/μαλάκια (μόνο σε κατάλυση οίνου/ελαίου)`;
                            else if (!tags.includes('aladora')) fastWarn = `⚠ ${dayGuide.fastingLabel}: δεν είναι αλάδωτη`;
                        } else if (dayGuide.fastingLevel === 'wine-oil' && hasFish) {
                            fastWarn = `⚠ ${dayGuide.fastingLabel}: δεν επιτρέπεται ψάρι`;
                        }
                        if (fastWarn) {
                            const warnBadge = createEl('span', 'fast-exc', fastWarn);
                            warnBadge.style.fontSize = '0.82rem';
                            warnBadge.style.color = '#e06c75';
                            itemRow.append(warnBadge);
                        }
                    }

                    const remBtn = Ico
                        ? Ico.makeControl({ icon: 'x', label: `Αφαίρεση γεύματος: ${title}`, tooltip: 'Αφαίρεση από το πρόγραμμα' })
                        : createEl('button', 'control-btn mini-save-btn', 'Αφαίρεση');
                    remBtn.addEventListener('click', () => {
                        const cur = readMealPlan();
                        const removed = cur.days.splice(idx, 1)[0];
                        if (removed?.date) {
                            cur.deletedDates = Array.isArray(cur.deletedDates) ? [...cur.deletedDates] : [];
                            if (!cur.deletedDates.includes(removed.date)) cur.deletedDates.push(removed.date);
                        }
                        const res = writeMealPlan(cur);
                        if (!res?.ok) return;
                        renderMealPlannerUI();
                    });
                    itemRow.append(remBtn);
                    planList.append(itemRow);

                    if (meta) {
                        const scale = mp.servings / (meta.serv || 4);
                        meta.ings.forEach((ing) => {
                            if (['γρ.', 'ml', 'τεμ.'].includes(ing.u) && Number.isFinite(ing.q)) {
                                const key = `${ing.n}||${ing.u}`;
                                mergedTotals.set(key, (mergedTotals.get(key) || 0) + ing.q * scale);
                            } else {
                                unmergeableNotes.push(`${ing.n} (${ing.u} — ${title})`);
                            }
                        });
                    }
                });
                planBox.append(planList);

                // Grocery list output merging compatible units cleanly
                const shopHeading = createEl('h3', 'subsection-heading', 'Λίστα Αγορών (Σούπερ Μάρκετ)');
                shopHeading.style.marginTop = '0.75rem';
                const ul = createEl('ul', 'fast-saints-list');
                const shopLines = [];
                const checkedSet = new Set(mp.checkedItems || []);
                const addShopItem = (lineTxt) => {
                    shopLines.push(lineTxt);
                    const li = document.createElement('li');
                    const lbl = createEl('label', 'layer-check');
                    const cb = document.createElement('input');
                    cb.type = 'checkbox';
                    cb.checked = checkedSet.has(lineTxt);
                    const sp = createEl('span', '', lineTxt);
                    if (cb.checked) sp.style.textDecoration = 'line-through';
                    cb.addEventListener('change', () => {
                        const cur = readMealPlan();
                        const nextSet = new Set(cur.checkedItems || []);
                        const unSet = new Set(cur.uncheckedItems || []);
                        if (cb.checked) {
                            nextSet.add(lineTxt);
                            unSet.delete(lineTxt);
                        } else {
                            nextSet.delete(lineTxt);
                            unSet.add(lineTxt);
                        }
                        cur.checkedItems = Array.from(nextSet);
                        cur.uncheckedItems = Array.from(unSet);
                        const res = writeMealPlan(cur);
                        if (!res?.ok) {
                            cb.checked = !cb.checked;
                            return;
                        }
                        sp.style.textDecoration = cb.checked ? 'line-through' : '';
                    });
                    lbl.append(cb, ' ', sp);
                    li.append(lbl);
                    ul.append(li);
                };
                mergedTotals.forEach((qty, key) => {
                    const [name, unit] = key.split('||');
                    const rounded = unit === 'τεμ.' ? Math.ceil(qty * 10) / 10 : Math.round(qty);
                    addShopItem(`${name}: ${rounded} ${unit}`);
                });
                Array.from(new Set(unmergeableNotes)).forEach((nTxt) => {
                    addShopItem(nTxt);
                });
                planBox.append(shopHeading, ul);

                const btnBar = createEl('div', 'icon-toolbar');
                const shopStatus = createEl('span', 'live-note', '');
                const copyShop = Ico
                    ? Ico.makeControl({ icon: 'copy', label: 'Αντιγραφή λίστας αγορών', tooltip: 'Αντιγραφή λίστας', labeled: true, shortLabel: 'Αντιγραφή Λίστας' })
                    : createEl('button', 'control-btn', 'Αντιγραφή');
                copyShop.addEventListener('click', async () => {
                    const fullTxt = `Λίστα Αγορών (${mp.servings} μερίδες):\n` + shopLines.map((l) => `- ${l}`).join('\n');
                    try {
                        await navigator.clipboard.writeText(fullTxt);
                        shopStatus.textContent = 'Η λίστα αγορών αντιγράφηκε.';
                    } catch (e) {}
                });

                const calSaveBtn = Ico
                    ? Ico.makeControl({ icon: 'calendar-plus', label: 'Αποθήκευση προγράμματος στο Προσωπικό Ημερολόγιο', tooltip: 'Στο Προσωπικό Ημερολόγιο', labeled: true, shortLabel: 'Στο Ημερολόγιό μου' })
                    : createEl('button', 'control-btn', 'Στο Ημερολόγιό μου');
                calSaveBtn.addEventListener('click', () => {
                    if (!window.AthosPersonalCalendar) {
                        shopStatus.textContent = 'Το προσωπικό ημερολόγιο δεν είναι διαθέσιμο σε αυτή τη σελίδα.';
                        return;
                    }
                    let added = 0;
                    let updated = 0;
                    let lastErr = '';
                    mp.days.forEach((entry) => {
                        const rowCard = cards.find((c) => c.dataset.saveId === entry.recipeId);
                        const title = rowCard?.dataset.saveTitle || entry.title || 'Νηστίσιμο γεύμα';
                        const sourceRef = `meal:${entry.date}:${entry.recipeId}`;
                        // Idempotent upsert: check for existing event with same sourceRef before adding
                        const existingEvents = window.AthosPersonalCalendar.getOccurrencesInRange(entry.date, entry.date);
                        const duplicate = existingEvents?.find((ev) => ev.sourceRef === sourceRef);
                        if (duplicate) {
                            // Update existing event instead of creating duplicate
                            const upd = window.AthosPersonalCalendar.saveEvent({
                                id: duplicate.id,
                                title: `Τράπεζα: ${title} (${mp.servings} μερ.)`,
                                date: entry.date,
                                allDay: true,
                                category: 'personal',
                                sourceRef
                            });
                            if (upd?.ok) updated++;
                            else if (upd?.error) lastErr = upd.error;
                        } else {
                            const res = window.AthosPersonalCalendar.saveEvent({
                                title: `Τράπεζα: ${title} (${mp.servings} μερ.)`,
                                date: entry.date,
                                allDay: true,
                                category: 'personal',
                                sourceRef
                            });
                            if (res?.ok) added++;
                            else if (res?.error) lastErr = res.error;
                        }
                    });
                    const parts = [];
                    if (added) parts.push(`${added} νέα γεύματα`);
                    if (updated) parts.push(`${updated} ενημερωμένα`);
                    shopStatus.textContent = parts.length
                        ? `Αποθηκεύτηκαν ${parts.join(' και ')} στο Προσωπικό Ημερολόγιο.`
                        : (lastErr || 'Δεν υπήρχαν αλλαγές για αποθήκευση.');
                });

                const printShop = Ico
                    ? Ico.makeControl({ icon: 'printer', label: 'Εκτύπωση προγράμματος γευμάτων', tooltip: 'Εκτύπωση' })
                    : createEl('button', 'control-btn', 'Εκτύπωση');
                printShop.addEventListener('click', () => window.print());

                const resetShopBtn = createEl('button', 'control-btn', 'Επαναφορά λίστας αγορών');
                resetShopBtn.type = 'button';
                resetShopBtn.addEventListener('click', () => {
                    const cur = readMealPlan();
                    cur.uncheckedItems = Array.from(new Set([...(cur.uncheckedItems || []), ...(cur.checkedItems || [])]));
                    cur.checkedItems = [];
                    const res = writeMealPlan(cur);
                    if (!res?.ok) {
                        shopStatus.textContent = res?.error === 'login-required' ? 'Απαιτείται σύνδεση Google.' : (res?.error || 'Αποτυχία αποθήκευσης.');
                        return;
                    }
                    renderMealPlannerUI();
                });

                const clearPlanBtn = Ico
                    ? Ico.makeControl({ icon: 'trash-2', label: 'Καθαρισμός προγράμματος γευμάτων', tooltip: 'Καθαρισμός', labeled: true, shortLabel: 'Καθαρισμός' })
                    : createEl('button', 'control-btn', 'Καθαρισμός');
                clearPlanBtn.addEventListener('click', () => {
                    const cur = readMealPlan();
                    const deletedDates = Array.from(new Set([...(cur.deletedDates || []), ...(cur.days || []).map((d) => d.date).filter(Boolean)]));
                    const uncheckedItems = Array.from(new Set([...(cur.uncheckedItems || []), ...(cur.checkedItems || [])]));
                    const res = writeMealPlan({
                        servings: mp.servings,
                        planStartDate: ctx.athensDateKey(new Date()),
                        days: [],
                        checkedItems: [],
                        deletedDates,
                        uncheckedItems
                    });
                    if (!res?.ok) {
                        shopStatus.textContent = res?.error === 'login-required' ? 'Απαιτείται σύνδεση Google.' : (res?.error || 'Αποτυχία αποθήκευσης.');
                        return;
                    }
                    renderMealPlannerUI();
                });

                btnBar.append(copyShop, calSaveBtn, printShop, resetShopBtn, clearPlanBtn, shopStatus);
                planBox.append(btnBar);
                plannerHost.append(planBox);
            }
        }

        // Inject unified heart favorite + add-to-meal-plan buttons on every recipe card
        cards.forEach((c) => {
            const rid = c.dataset.saveId || '';
            if (!rid) return;
            const titleTxt = c.querySelector('h2, h3')?.textContent?.trim() || 'Συνταγή';
            const toolbar = c.querySelector('.icon-toolbar, .moni-card-actions, .hero-cta-row') || createEl('div', 'icon-toolbar');
            if (!toolbar.parentElement) c.append(toolbar);

            if (!c.querySelector('.fav-recipe-btn')) {
                const btn = createEl('button', 'icon-btn fav-recipe-btn', '');
                btn.type = 'button';
                btn.dataset.iconFill = '1';
                const syncBtn = () => {
                    const on = readFavs().includes(rid);
                    btn.setAttribute('aria-pressed', String(on));
                    btn.classList.toggle('is-active', on);
                    if (Ico) {
                        const m = Ico.metaFor('favorite', on, titleTxt);
                        btn.setAttribute('aria-label', m.label);
                        btn.dataset.tooltip = m.tooltip;
                        btn.title = m.tooltip;
                        Ico.setIconElement(btn, m.icon, { size: 20, label: m.label });
                    } else {
                        btn.textContent = on ? 'Αγαπημένη Συνταγή' : 'Αγαπημένη';
                    }
                };
                syncBtn();
                btn.addEventListener('click', () => {
                    const cur = readFavs();
                    const idx = cur.indexOf(rid);
                    if (idx >= 0) cur.splice(idx, 1);
                    else cur.unshift(rid);
                    const res = writeFavs(cur);
                    if (!res?.ok) return;
                    syncBtn();
                    applyFilter();
                });
                toolbar.append(btn);
            }

            if (!c.querySelector('.plan-meal-btn')) {
                const addPlanBtn = Ico
                    ? Ico.makeControl({ icon: 'calendar-plus', label: `Προσθήκη στο πρόγραμμα γευμάτων: ${titleTxt}`, tooltip: 'Στο Εβδομαδιαίο Πρόγραμμα Γευμάτων', className: 'plan-meal-btn' })
                    : createEl('button', 'control-btn mini-save-btn plan-meal-btn', '+ Πρόγραμμα');
                addPlanBtn.type = 'button';
                addPlanBtn.addEventListener('click', () => {
                    const cur = readMealPlan();
                    const targetDate = ctx.isValidDateKey?.(plannerTargetDate) ? plannerTargetDate : getMealStartDate();
                    cur.days = cur.days.filter((x) => x.date !== targetDate);
                    cur.days.push({ date: targetDate, recipeId: rid, title: titleTxt });
                    cur.days.sort((a, b) => a.date.localeCompare(b.date));
                    cur.deletedDates = (cur.deletedDates || []).filter((d) => d !== targetDate);
                    const res = writeMealPlan(cur);
                    if (!res?.ok) {
                        if (Ico) Ico.setCardStatus(addPlanBtn, res?.error === 'login-required' ? 'Απαιτείται σύνδεση Google' : (res?.error || 'Αποτυχία αποθήκευσης'));
                        return;
                    }
                    if (Ico) Ico.setCardStatus(addPlanBtn, `Προστέθηκε (${ctx.formatGreekDate(targetDate, false)})`);
                    renderMealPlannerUI();
                });
                toolbar.append(addPlanBtn);
            }
        });

        const firstFilterBar = filterBtns[0]?.parentElement;
        if (firstFilterBar && !firstFilterBar.querySelector('[data-recipe-cat="fav"]')) {
            const favFilter = Ico
                ? Ico.makeControl({ icon: 'heart', label: 'Φίλτρο: Αγαπημένες συνταγές', tooltip: 'Μόνο αγαπημένες συνταγές', labeled: true, shortLabel: 'Αγαπημένες' })
                : createEl('button', 'control-btn', 'Αγαπημένες');
            favFilter.type = 'button';
            favFilter.dataset.recipeCat = 'fav';
            favFilter.setAttribute('aria-pressed', 'false');
            firstFilterBar.append(favFilter);
            filterBtns.push(favFilter);
        }

        filterBtns.forEach((b) => {
            b.addEventListener('click', () => {
                activeCat = b.dataset.recipeCat;
                applyFilter();
            });
        });

        // REAL Orthocal / OCMA daily fasting bridge (not hardcoded weekday stub!)
        let fastAbort = null;
        let fastSeq = 0;
        async function refreshVerifiedFasting() {
            const targetK = ctx.getDate ? ctx.getDate() : ctx.athensDateKey(new Date());
            const calPref = (ctx.getCal && ctx.getCal() === 'new') ? 'new' : 'old';
            const calName = calPref === 'old' ? 'Παλαιό (Αγιορείτικο)' : 'Νέο (Ελλάδος)';
            const dateLabel = calPref === 'old' ? ctx.formatGreekDate(ctx.civilToJulianKey(targetK), false) : ctx.formatGreekDate(targetK, false);

            if (badgeEl) badgeEl.textContent = `Έλεγχος πραγματικού νηστειολογίου (${calName} · ${dateLabel})…`;
            if (typeof ctx.fetchDayStatus !== 'function') {
                if (badgeEl) badgeEl.textContent = `Ημερομηνία ${dateLabel}: μη διαθέσιμη αυτόματη ανάκτηση νηστείας — συμβουλευθείτε το Νηστειολόγιο.`;
                currentFastInfo = null;
                applyFilter();
                return;
            }
            if (fastAbort) fastAbort.abort();
            fastAbort = new AbortController();
            growthFastAbort = fastAbort;
            const mySeq = ++fastSeq;
            try {
                const res = await ctx.fetchDayStatus(targetK, calPref, fastAbort.signal);
                if (mySeq !== fastSeq || signal?.aborted) return;
                currentFastInfo = ctx.translateFastInfo(res);
                if (badgeEl && currentFastInfo) {
                    const srcTxt = currentFastInfo.provider === 'orthocal' ? 'Orthocal' : 'OCMA (εφεδρική)';
                    const abTxt = currentFastInfo.abstentionsText ? ` · Αποχή: ${currentFastInfo.abstentionsText}` : '';
                    badgeEl.textContent = `Νηστεία ${calName} (${dateLabel}) [${srcTxt}${currentFastInfo.stale ? ', προσωρινό αρχείο' : ''}]: ${currentFastInfo.levelDesc} — ${currentFastInfo.exceptionDesc}${abTxt}. (Ενδεικτική προσαρμογή συνταγών, όχι ιατρική/πνευματική οδηγία.)`;
                }
            } catch (err) {
                if (err?.name === 'AbortError' || mySeq !== fastSeq || signal?.aborted) return;
                currentFastInfo = null;
                if (badgeEl) badgeEl.textContent = `Εκτός σύνδεσης ή μη διαθέσιμη πηγή Orthocal/OCMA για ${dateLabel} — εμφανίζονται όλες οι συνταγές (ελέγξτε χειροκίνητα το Νηστειολόγιο).`;
            }
            applyFilter();
        }

        if (growthCtxUnsub) {
            try { growthCtxUnsub(); } catch (e) {}
            growthCtxUnsub = null;
        }
        growthCtxUnsub = ctx.subscribe?.(() => { renderMealPlannerUI(); refreshVerifiedFasting(); }) || null;
        window.addEventListener('athos:account-changed', () => { renderMealPlannerUI(); applyFilter(); }, { signal });
        window.addEventListener('athos:meal-updated', () => { renderMealPlannerUI(); }, { signal });
        renderMealPlannerUI();
        refreshVerifiedFasting();
    }

    // ===== 6. Ingredient-Based Recipe Finder (Personal Cooking Assistant) =====
    function initIngredientFinder(signal) {
        const host = qs('#ingredientFinderApp');
        if (!host) return;

        const acc = window.AthosAccount;
        const Ico = window.AthosIcons;
        const PANTRY_KEY = 'athos-pantry-v1';

        // Common Orthodox fasting ingredients
        const PANTRY_ITEMS = [
            'Ρύζι', 'Κρεμμύδια', 'Ντομάτες', 'Πιπεριές', 'Φακές',
            'Ρεβίθια', 'Πατάτες', 'Λεμόνια', 'Ελαιόλαδο', 'Σκόρδο',
            'Μελιτζάνες', 'Κολοκύθια', 'Σπανάκι', 'Φασόλια', 'Χταπόδι'
        ];

        const readPantry = () => {
            const raw = acc ? acc.readKey(PANTRY_KEY, null) : JSON.parse(localStorage.getItem(PANTRY_KEY) || 'null');
            if (raw && typeof raw === 'object') {
                return {
                    ingredients: Array.isArray(raw.ingredients) ? raw.ingredients : [],
                    servings: Number(raw.servings) || 4,
                    excluded: Array.isArray(raw.excluded) ? raw.excluded : []
                };
            }
            return { ingredients: [], servings: 4, excluded: [] };
        };
        const writePantry = (p) => {
            if (acc && !acc.requireAuth('save-pantry')) {
                return { ok: false, error: 'login-required' };
            }
            const clean = {
                ingredients: (p.ingredients || []).slice(0, 30),
                servings: Math.max(1, Math.min(20, Number(p.servings) || 4)),
                excluded: (p.excluded || []).slice(0, 30)
            };
            if (acc) return acc.writeKey(PANTRY_KEY, clean, null);
            ctx.safeStorageSet(PANTRY_KEY, JSON.stringify(clean));
            return { ok: true };
        };

        // Parse ingredient text from recipe cards
        const cards = Array.from(document.querySelectorAll('.recipe-card'));
        function parseCardIngredients(card) {
            const mutedSub = card.querySelector('.muted-sub');
            if (!mutedSub) return [];
            const rawText = mutedSub.textContent.replace(/^Υλικά:\s*/i, '').trim();
            return rawText.split(/,\s*/).map((s) => s.trim()).filter(Boolean);
        }

        // Normalize Greek text for fuzzy matching (strip accents, lowercase, final sigma)
        function normGr(str) {
            return String(str || '')
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .toLowerCase()
                .replace(/ς/g, 'σ')
                .trim();
        }

        // Check if a pantry ingredient matches a recipe ingredient string
        function ingredientMatches(pantryItem, recipeIngText) {
            const pNorm = normGr(pantryItem);
            const rNorm = normGr(recipeIngText);
            // Check both directions for substring
            return rNorm.includes(pNorm) || pNorm.includes(rNorm);
        }

        // State for shopping list checkbox persistence
        let shoppingChecked = new Set();

        function render() {
            const pantry = readPantry();
            const selectedSet = new Set(pantry.ingredients);
            const excludedSet = new Set(pantry.excluded);
            host.replaceChildren();

            // --- Section title ---
            const h = createEl('h2', 'section-title', 'Βρες Συνταγή με τα Υλικά σου');
            h.style.fontSize = '1.25rem';
            const note = createEl('p', 'live-note', 'Επιλέξτε τα υλικά που διαθέτετε και βρείτε ποιες συνταγές μπορείτε να μαγειρέψετε. Τα δεδομένα αποθηκεύονται τοπικά.');
            host.append(h, note);

            // --- Ingredient toggle buttons ---
            const ingTitle = createEl('p', 'muted-sub', 'Διαθέσιμα υλικά (πατήστε για επιλογή):');
            ingTitle.style.marginTop = '0.65rem';
            const ingBar = createEl('div', 'cal-toolbar');
            ingBar.style.justifyContent = 'flex-start';
            ingBar.style.flexWrap = 'wrap';
            ingBar.style.gap = '0.35rem';
            ingBar.style.marginTop = '0.3rem';

            PANTRY_ITEMS.forEach((item) => {
                const active = selectedSet.has(item);
                const b = createEl('button', 'control-btn mini-save-btn', item);
                b.type = 'button';
                b.setAttribute('aria-pressed', String(active));
                if (active) b.style.background = '#b99a58';
                b.addEventListener('click', () => {
                    const cur = readPantry();
                    const curSet = new Set(cur.ingredients);
                    if (curSet.has(item)) curSet.delete(item);
                    else curSet.add(item);
                    cur.ingredients = Array.from(curSet);
                    const res = writePantry(cur);
                    if (!res?.ok) return;
                    render();
                });
                ingBar.append(b);
            });
            host.append(ingTitle, ingBar);

            // --- Servings stepper ---
            const servRow = createEl('div', 'cal-toolbar');
            servRow.style.justifyContent = 'flex-start';
            servRow.style.marginTop = '0.55rem';
            servRow.style.gap = '0.5rem';
            servRow.style.alignItems = 'center';

            const servLabel = createEl('span', 'muted-sub', 'Μερίδες:');
            const servMinus = createEl('button', 'control-btn mini-save-btn', '−');
            servMinus.type = 'button';
            servMinus.style.minWidth = '2rem';
            const servDisplay = createEl('span', 'fast-main', String(pantry.servings));
            servDisplay.style.minWidth = '1.5rem';
            servDisplay.style.textAlign = 'center';
            const servPlus = createEl('button', 'control-btn mini-save-btn', '+');
            servPlus.type = 'button';
            servPlus.style.minWidth = '2rem';

            servMinus.addEventListener('click', () => {
                const cur = readPantry();
                cur.servings = Math.max(1, cur.servings - 1);
                const res = writePantry(cur);
                if (!res?.ok) return;
                render();
            });
            servPlus.addEventListener('click', () => {
                const cur = readPantry();
                cur.servings = Math.min(20, cur.servings + 1);
                const res = writePantry(cur);
                if (!res?.ok) return;
                render();
            });
            servRow.append(servLabel, servMinus, servDisplay, servPlus);
            host.append(servRow);

            // --- Results: match recipes against selected ingredients ---
            if (!selectedSet.size) {
                const emptyNote = createEl('p', 'live-note', 'Επιλέξτε τουλάχιστον ένα υλικό για να βρείτε συνταγές.');
                emptyNote.style.marginTop = '0.85rem';
                host.append(emptyNote);
                return;
            }

            const results = [];
            cards.forEach((card) => {
                const title = card.querySelector('h3')?.textContent?.trim() || '';
                const badge = card.querySelector('.hub-card-kicker')?.textContent?.trim() || '';
                const rid = card.dataset.saveId || '';
                const recipeIngs = parseCardIngredients(card);

                // Check which pantry items match and which recipe items are missing
                const matched = [];
                const missing = [];
                recipeIngs.forEach((rIng) => {
                    // Check if any selected pantry ingredient matches this recipe ingredient
                    const isExcluded = Array.from(excludedSet).some((ex) => ingredientMatches(ex, rIng));
                    if (isExcluded) return; // skip excluded
                    const found = Array.from(selectedSet).some((pi) => ingredientMatches(pi, rIng));
                    if (found) matched.push(rIng);
                    else missing.push(rIng);
                });

                // Skip recipes with excluded ingredients
                const hasExcluded = recipeIngs.some((rIng) =>
                    Array.from(excludedSet).some((ex) => ingredientMatches(ex, rIng))
                );
                if (hasExcluded) return;

                if (matched.length > 0) {
                    results.push({ card, title, badge, rid, matched, missing, total: recipeIngs.length });
                }
            });

            // Sort: fewest missing ingredients first, then by total match count
            results.sort((a, b) => a.missing.length - b.missing.length || b.matched.length - a.matched.length);

            const resTitle = createEl('h3', 'subsection-heading', `Αποτελέσματα (${results.length} συνταγές)`);
            resTitle.style.marginTop = '0.85rem';
            host.append(resTitle);

            if (!results.length) {
                host.append(createEl('p', 'live-note', 'Δεν βρέθηκε συνταγή με τα επιλεγμένα υλικά. Δοκιμάστε να προσθέσετε περισσότερα.'));
                return;
            }

            const resList = createEl('div', 'reading-list');
            const allMissing = new Map(); // For shopping list

            results.forEach((r) => {
                const row = createEl('div', 'monastery-contact');
                row.style.marginBottom = '0.65rem';
                row.style.padding = '0.75rem';

                const titleRow = createEl('div', '');
                titleRow.style.display = 'flex';
                titleRow.style.justifyContent = 'space-between';
                titleRow.style.alignItems = 'flex-start';
                titleRow.style.flexWrap = 'wrap';
                titleRow.style.gap = '0.5rem';

                const titleSpan = createEl('strong', '', r.title);
                const badgeSpan = createEl('span', 'hub-card-kicker', r.badge);
                badgeSpan.style.fontSize = '0.8rem';
                titleRow.append(titleSpan, badgeSpan);

                const matchInfo = createEl('p', 'muted-sub', '');
                matchInfo.style.marginTop = '0.3rem';
                if (r.missing.length === 0) {
                    matchInfo.textContent = '✓ Έχετε όλα τα υλικά!';
                    matchInfo.style.color = '#6a9955';
                } else {
                    matchInfo.textContent = `Λείπουν: ${r.missing.join(', ')}`;
                    r.missing.forEach((m) => {
                        allMissing.set(m, (allMissing.get(m) || 0) + 1);
                    });
                }

                const btnBar = createEl('div', 'icon-toolbar');
                btnBar.style.marginTop = '0.4rem';

                // "Add to meal plan" button using existing readMealPlan/writeMealPlan
                if (r.rid) {
                    const addBtn = Ico
                        ? Ico.makeControl({ icon: 'calendar-plus', label: `Προσθήκη στο πρόγραμμα: ${r.title}`, tooltip: 'Προσθήκη στο πρόγραμμα', labeled: true, shortLabel: 'Στο Πρόγραμμα' })
                        : createEl('button', 'control-btn mini-save-btn', 'Προσθήκη στο πρόγραμμα');
                    addBtn.type = 'button';
                    const statusSpan = createEl('span', 'live-note', '');
                    addBtn.addEventListener('click', () => {
                        if (acc && !acc.requireAuth('save-meal-plan')) {
                            statusSpan.textContent = 'Απαιτείται σύνδεση Google για αποθήκευση.';
                            return;
                        }
                        // We read/write directly since readMealPlan/writeMealPlan are scoped
                        const MEAL_PLAN_KEY = 'athos-meal-plan-v1';
                        const rawMp = acc ? acc.readKey(MEAL_PLAN_KEY, null) : JSON.parse(localStorage.getItem(MEAL_PLAN_KEY) || 'null');
                        const todayK = ctx.athensDateKey(new Date());
                        const mp = rawMp && typeof rawMp === 'object' && Array.isArray(rawMp.days)
                            ? { ...rawMp, days: [...rawMp.days] }
                            : { servings: 4, planStartDate: todayK, days: [], checkedItems: [] };
                        const plannerDaySel = qs('#mealPlannerHost select[aria-label="Επιλογή ημέρας προσθήκης στο πρόγραμμα"]')?.value;
                        const targetDate = ctx.isValidDateKey?.(plannerDaySel)
                            ? plannerDaySel
                            : (ctx.isValidDateKey?.(mp.planStartDate) ? mp.planStartDate : todayK);
                        if (!ctx.isValidDateKey?.(mp.planStartDate)) mp.planStartDate = targetDate;
                        // Remove existing entry for same date, add new
                        mp.days = (mp.days || []).filter((x) => x.date !== targetDate);
                        mp.days.push({ date: targetDate, recipeId: r.rid, title: r.title });
                        mp.days.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
                        mp.deletedDates = Array.isArray(mp.deletedDates) ? mp.deletedDates.filter((d) => d !== targetDate) : [];
                        let res = { ok: true };
                        if (acc) {
                            res = acc.writeKey(MEAL_PLAN_KEY, mp, 'follows');
                        } else {
                            ctx.safeStorageSet(MEAL_PLAN_KEY, JSON.stringify(mp));
                        }
                        if (!res?.ok) {
                            statusSpan.textContent = res?.error || 'Αποτυχία αποθήκευσης στο πρόγραμμα.';
                            return;
                        }
                        window.dispatchEvent(new CustomEvent('athos:meal-updated'));
                        statusSpan.textContent = `Προστέθηκε (${ctx.formatGreekDate(targetDate, false)})`;
                    });
                    btnBar.append(addBtn, statusSpan);
                }

                row.append(titleRow, matchInfo, btnBar);
                resList.append(row);
            });
            host.append(resList);

            // --- Shopping list (auto-computed from missing ingredients) ---
            if (allMissing.size) {
                const shopTitle = createEl('h3', 'subsection-heading', 'Λίστα Αγορών (Ελλείψεις)');
                shopTitle.style.marginTop = '0.85rem';
                const shopNote = createEl('p', 'muted-sub', 'Υλικά που λείπουν από τις παραπάνω συνταγές:');
                shopNote.style.marginBottom = '0.4rem';
                const ul = createEl('ul', 'fast-saints-list');

                const sortedMissing = Array.from(allMissing.entries()).sort((a, b) => b[1] - a[1]);
                sortedMissing.forEach(([ingName, count]) => {
                    const li = document.createElement('li');
                    const lbl = createEl('label', 'layer-check');
                    const cb = document.createElement('input');
                    cb.type = 'checkbox';
                    cb.checked = shoppingChecked.has(ingName);
                    const lineTxt = count > 1 ? `${ingName} (χρειάζεται σε ${count} συνταγές)` : ingName;
                    const sp = createEl('span', '', lineTxt);
                    if (cb.checked) sp.style.textDecoration = 'line-through';
                    cb.addEventListener('change', () => {
                        if (cb.checked) shoppingChecked.add(ingName);
                        else shoppingChecked.delete(ingName);
                        sp.style.textDecoration = cb.checked ? 'line-through' : '';
                    });
                    lbl.append(cb, ' ', sp);
                    li.append(lbl);
                    ul.append(li);
                });

                const copyBtn = Ico
                    ? Ico.makeControl({ icon: 'copy', label: 'Αντιγραφή λίστας ελλείψεων', tooltip: 'Αντιγραφή', labeled: true, shortLabel: 'Αντιγραφή' })
                    : createEl('button', 'control-btn mini-save-btn', 'Αντιγραφή Λίστας');
                copyBtn.type = 'button';
                const copyStatus = createEl('span', 'live-note', '');
                copyBtn.addEventListener('click', async () => {
                    const lines = sortedMissing.map(([name]) => `- ${name}`).join('\n');
                    try {
                        await navigator.clipboard.writeText(`Λίστα ελλείψεων υλικών:\n${lines}`);
                        copyStatus.textContent = 'Αντιγράφηκε!';
                    } catch (e) { /* clipboard not available */ }
                });
                const btnRow = createEl('div', 'icon-toolbar');
                btnRow.style.marginTop = '0.5rem';
                btnRow.append(copyBtn, copyStatus);

                host.append(shopTitle, shopNote, ul, btnRow);
            }
        }

        render();
        window.addEventListener('athos:account-changed', render, { signal });
    }

    // ===== 7. Fasting-to-Recipe & Meal Plan Bridge (/imerologio/nisteies/) =====
    function initFastingRecipesBridge(signal) {
        const host = qs('#fastingRecipesBox');
        if (!host) return;
        const statusEl = qs('#fastingRecipesStatus');
        const gridEl = qs('#fastingRecipesGrid');
        if (!gridEl) return;

        const acc = window.AthosAccount;
        const Ico = window.AthosIcons;
        const MEAL_PLAN_KEY = 'athos-meal-plan-v1';

        function saveRecipeToMealPlan(recipe, targetDate) {
            if (!acc || !acc.requireAuth('save-meal-plan')) return { ok: false, error: 'login-required' };
            const todayK = ctx.athensDateKey(new Date());
            const dateK = ctx.isValidDateKey?.(targetDate) ? targetDate : todayK;
            const raw = acc.readKey(MEAL_PLAN_KEY, null);
            const baseStartK = (raw && typeof raw === 'object' && ctx.isValidDateKey?.(raw.planStartDate))
                ? raw.planStartDate
                : dateK;
            const existingOther = (raw && typeof raw === 'object' && Array.isArray(raw.days))
                ? raw.days.filter((x) => x && x.recipeId && x.date && x.date !== dateK)
                : [];
            if (existingOther.length >= 7) {
                return { ok: false, error: 'Το εβδομαδιαίο πλάνο έχει ήδη 7 καταχωρημένες ημέρες. Αφαιρέστε μία από τις Συνταγές (/syntages/) για να προσθέσετε νέα.' };
            }
            const days = [...existingOther, { date: dateK, recipeId: recipe.id, title: recipe.title }];
            days.sort((a, b) => String(a.date).localeCompare(String(b.date)));
            const clean = {
                servings: Math.max(1, Math.min(10, Number(raw?.servings) || 4)),
                planStartDate: baseStartK,
                days: days.slice(0, 7),
                checkedItems: Array.isArray(raw?.checkedItems) ? raw.checkedItems.slice(0, 80) : [],
                deletedDates: Array.isArray(raw?.deletedDates) ? raw.deletedDates.filter((d) => d !== dateK).slice(0, 20) : [],
                uncheckedItems: Array.isArray(raw?.uncheckedItems) ? raw.uncheckedItems.slice(0, 80) : []
            };
            const res = acc.writeKey(MEAL_PLAN_KEY, clean, 'follows');
            if (!res || !res.ok) return { ok: false, error: res?.error || 'Αποτυχία αποθήκευσης στο πλάνο.' };
            return { ok: true, date: dateK };
        }

        function inferFastingFromDom(calPref) {
            // Prefer structured fasting calculation from AthosContext over HTML text scraping (17.2)
            const structured = ctx.getRenderedFastInfo?.(calPref);
            if (structured) return structured;
            const cardSel = calPref === 'new' ? '#newDayCard [data-day-fast]' : '#oldDayCard [data-day-fast]';
            const fastBox = qs(cardSel) || qs('#oldDayCard [data-day-fast]') || qs('#newDayCard [data-day-fast]');
            const rawTxt = (fastBox?.textContent || '').trim();
            if (!rawTxt) return null;
            const norm = normalizeEl(rawTxt);
            const noOil = norm.includes('ξηροφαγ') || norm.includes('αλαδωτ') || norm.includes('ανευ ελαιου') || norm.includes('χωρισ ελαιο') || norm.includes('αυστηρ');
            const allowFish = !noOil && (norm.includes('ιχθυ') || norm.includes('ψαρι')) && !norm.includes('χωρισ ψαρι') && !norm.includes('αποχη');
            const noMeat = !(norm.includes('καταλυση εισ παντα') || norm.includes('ελευθερ') || norm.includes('χωρισ νηστεια'));
            return {
                noOil,
                allowFish,
                noMeat,
                label: rawTxt.split('\n')[0].trim()
            };
        }

        function pickMatchingRecipes(fastInfo) {
            if (!fastInfo) return RECIPES.filter((r) => r.tags.includes('ladera')).slice(0, 4);
            if (fastInfo.noOil) {
                return RECIPES.filter((r) => r.tags.includes('aladora') && !r.tags.includes('shellfish')).slice(0, 4);
            }
            if (fastInfo.allowFish) {
                const fish = RECIPES.filter((r) => r.tags.includes('fish'));
                const rest = RECIPES.filter((r) => !r.tags.includes('fish') && r.tags.includes('ladera'));
                return fish.concat(rest).slice(0, 4);
            }
            return RECIPES.filter((r) => !r.tags.includes('fish')).slice(0, 4);
        }

        function renderRecipes(fastInfo, targetK, calPref) {
            const calName = calPref === 'new' ? 'Νέο' : 'Παλαιό';
            const dateLabel = calPref === 'old'
                ? ctx.formatGreekDate(ctx.civilToJulianKey(targetK), false)
                : ctx.formatGreekDate(targetK, false);

            let modeLabel = 'Οίνος και έλαιον / Νηστίσιμα';
            if (fastInfo) {
                if (fastInfo.noOil) modeLabel = 'Αλάδωτο / Ξηροφαγία';
                else if (fastInfo.allowFish) modeLabel = 'Κατάλυση ιχθύος';
                else if (!fastInfo.noMeat) modeLabel = 'Κατάλυση εις πάντα';
                else if (fastInfo.levelDesc) modeLabel = fastInfo.levelDesc;
            }
            if (statusEl) {
                statusEl.textContent = `${calName} Ημερολόγιο · ${dateLabel} · Ενδεικτική επιλογή για: ${modeLabel}.`;
            }

            const matched = pickMatchingRecipes(fastInfo);
            gridEl.replaceChildren();
            matched.forEach((rec) => {
                const card = createEl('article', 'hub-card');
                const kicker = createEl('span', 'hub-card-kicker', rec.category);
                const h3 = createEl('h3', '', rec.title);
                const ingP = createEl('p', 'muted-sub', '');
                const strong = createEl('strong', '', 'Υλικά: ');
                ingP.append(strong, rec.ingredientsSummary);

                const bar = createEl('div', 'icon-toolbar');
                bar.style.marginTop = '0.55rem';

                const link = createEl('a', 'control-btn mini-save-btn', 'Νηστειολόγιο →');
                link.href = relToRoot('imerologio/nisteies/index.html');

                const addBtn = createEl('button', 'btn-ecclesiastical', 'Προσθήκη στο Πλάνο Ημέρας');
                addBtn.type = 'button';
                const actionStatus = createEl('p', 'moni-action-status', '');
                actionStatus.setAttribute('aria-live', 'polite');

                addBtn.addEventListener('click', () => {
                    const saveRes = saveRecipeToMealPlan(rec, targetK);
                    if (!saveRes || !saveRes.ok) {
                        if (saveRes?.error && saveRes.error !== 'login-required') {
                            actionStatus.textContent = saveRes.error;
                        }
                        return;
                    }
                    const formatted = ctx.formatGreekDate(saveRes.date, false);
                    if (Ico) Ico.setCardStatus(addBtn, `Προστέθηκε (${formatted})`);
                    actionStatus.textContent = `Προστέθηκε στο πλάνο ημέρας (${formatted}).`;
                });

                bar.append(addBtn, link);
                card.append(kicker, h3, ingP, bar, actionStatus);
                gridEl.append(card);
            });
        }

        let fastAbort = null;
        let fastSeq = 0;
        async function refreshBridge() {
            const targetK = ctx.getDate ? ctx.getDate() : ctx.athensDateKey(new Date());
            const calPref = (ctx.getCal && ctx.getCal() === 'new') ? 'new' : 'old';
            const domFallback = inferFastingFromDom(calPref);
            if (domFallback) renderRecipes(domFallback, targetK, calPref);

            if (typeof ctx.fetchDayStatus === 'function') {
                if (fastAbort) fastAbort.abort();
                fastAbort = new AbortController();
                growthFastAbort = fastAbort;
                const mySeq = ++fastSeq;
                try {
                    const res = await ctx.fetchDayStatus(targetK, calPref, fastAbort.signal);
                    if (mySeq !== fastSeq || signal?.aborted) return;
                    const info = ctx.translateFastInfo?.(res);
                    if (info) {
                        renderRecipes(info, targetK, calPref);
                        return;
                    }
                } catch (err) {
                    if (err?.name === 'AbortError' || mySeq !== fastSeq || signal?.aborted) return;
                }
            }
            if (!domFallback) renderRecipes(inferFastingFromDom(calPref), targetK, calPref);
        }

        let bridgeUnsub = null;
        let observer = null;
        if (host.dataset.bridgeBound !== '1') {
            host.dataset.bridgeBound = '1';
            bridgeUnsub = ctx.subscribe?.(() => { refreshBridge(); }) || null;
            observer = new MutationObserver(() => {
                const calPref = (ctx.getCal && ctx.getCal() === 'new') ? 'new' : 'old';
                const targetK = ctx.getDate ? ctx.getDate() : ctx.athensDateKey(new Date());
                const domInfo = inferFastingFromDom(calPref);
                if (domInfo) renderRecipes(domInfo, targetK, calPref);
            });
            ['#oldDayCard [data-day-fast]', '#newDayCard [data-day-fast]'].forEach((sel) => {
                const el = qs(sel);
                if (el) observer.observe(el, { childList: true, subtree: true, characterData: true });
            });
        }

        refreshBridge();
        const bridgeTimer = setTimeout(refreshBridge, 600);
        signal?.addEventListener('abort', () => {
            clearTimeout(bridgeTimer);
            if (bridgeUnsub) {
                try { bridgeUnsub(); } catch (e) {}
                bridgeUnsub = null;
            }
            if (observer) {
                observer.disconnect();
                observer = null;
            }
            host.dataset.bridgeBound = '';
        }, { once: true });
    }

    function mountGrowth() {
        cleanupGrowth();
        growthAbort = new AbortController();
        const signal = growthAbort.signal;
        initHomeDiscovery();
        initPaschaCalculator();
        initCardGenerator(signal);
        initWidgetGenerator();
        initRecipesFastingBridge(signal);
        initIngredientFinder(signal);
        initFastingRecipesBridge(signal);
    }
    mountGrowth();
    if (window.AthosPageNav) {
        window.AthosPageNav.onMount('growth', mountGrowth);
        window.AthosPageNav.onUnmount('growth', cleanupGrowth);
    } else {
        (window.__ATHOS_MOUNTS = window.__ATHOS_MOUNTS || []).push(['growth', mountGrowth]);
        (window.__ATHOS_UNMOUNTS = window.__ATHOS_UNMOUNTS || []).push(['growth', cleanupGrowth]);
    }
})();
