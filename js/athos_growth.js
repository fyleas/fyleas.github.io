/* ===== Growth Utilities: Seasonal Spotlight, Pascha Calculator, Canvas Cards, Widgets & Fasting Recipes ===== */
(function () {
    'use strict';

    const ctx = window.AthosContext;
    const lib = window.AthosLibrary;
    if (!ctx) return;

    const qs = (sel) => document.querySelector(sel);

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
                desc = `Καθαρά Δευτέρα: ${ctx.formatGreekDate(lentStart, false)} · Άγιον Πάσχα: ${ctx.formatGreekDate(pascha, false)}. Ημερήσιο νηστειολόγιο και αλάδωτες αγιορείτικες συνταγές.`;
                targetUrl = 'syntages/index.html';
                targetLabel = 'Νηστίσιμες Αγιορείτικες Συνταγές →';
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
    function initCardGenerator() {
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
        window.addEventListener('athos:account-changed', syncFeastPrefillBtn);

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

    // ===== 5. Monastic Fasting Recipes Connected to Calendar + Personal Favorites (/syntages/) =====
    function initRecipesFastingBridge() {
        const app = qs('#recipesApp');
        const badgeEl = qs('#recipeTodayStatus');
        const filterBtns = Array.from(document.querySelectorAll('[data-recipe-cat]'));
        const cards = Array.from(document.querySelectorAll('.recipe-card'));
        if (!app || !cards.length) return;

        const FAV_REC_KEY = 'athos-fav-recipes-v1';
        const acc = window.AthosAccount;
        const readFavs = () => {
            const arr = acc ? acc.readKey(FAV_REC_KEY, []) : JSON.parse(localStorage.getItem(FAV_REC_KEY) || '[]');
            return Array.isArray(arr) ? arr : [];
        };
        const writeFavs = (arr) => {
            const clean = Array.from(new Set(arr)).slice(0, 30);
            if (acc) acc.writeKey(FAV_REC_KEY, clean, 'follows');
            else ctx.safeStorageSet(FAV_REC_KEY, JSON.stringify(clean));
        };

        let activeCat = 'all';
        function applyFilter() {
            const favSet = new Set(readFavs());
            cards.forEach((c) => {
                const cats = (c.dataset.recipeTags || '').split(',');
                const rid = c.dataset.saveId || '';
                const ok = activeCat === 'all' || (activeCat === 'fav' ? favSet.has(rid) : cats.includes(activeCat));
                c.hidden = !ok;
            });
            filterBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.recipeCat === activeCat)));
        }

        // Inject unified heart favorite toggle on every recipe card inside a compact .icon-toolbar
        const Ico = window.AthosIcons;
        cards.forEach((c) => {
            const rid = c.dataset.saveId || '';
            if (!rid || c.querySelector('.fav-recipe-btn')) return;
            const titleTxt = c.querySelector('h2, h3')?.textContent?.trim() || 'Συνταγή';
            const toolbar = c.querySelector('.icon-toolbar, .moni-card-actions, .hero-cta-row') || createEl('div', 'icon-toolbar');
            if (!toolbar.parentElement) c.append(toolbar);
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
                writeFavs(cur);
                syncBtn();
                applyFilter();
            });
            toolbar.append(btn);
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

        // Connect live to chosen/today date's day-of-week + seasonal fasting period
        if (badgeEl) {
            const targetK = ctx.getDate ? ctx.getDate() : ctx.athensDateKey(new Date());
            const dow = new Date(`${targetK}T12:00:00Z`).getUTCDay();
            if (dow === 3 || dow === 5) {
                badgeEl.textContent = `Ημερομηνία (${ctx.formatGreekDate(targetK, false)}, Τετάρτη/Παρασκευή): προτείνεται φίλτρο «Αλάδωτα / Ξηροφαγία» βάσει κοινού τυπικού.`;
            } else if (dow === 6 || dow === 0) {
                badgeEl.textContent = `Ημερομηνία (${ctx.formatGreekDate(targetK, false)}, Σάββατο/Κυριακή): συνήθως κατάλυση οίνου & ελαίου (ή ιχθύος σε εορτές) — ελέγξτε το Διπλό Ημερολόγιο.`;
            } else {
                badgeEl.textContent = `Ημερομηνία (${ctx.formatGreekDate(targetK, false)}): ελέγξτε την ένδειξη ημέρας στο Διπλό Ημερολόγιο και επιλέξτε παρακάτω κατηγορία.`;
            }
        }
        window.addEventListener('athos:account-changed', () => applyFilter());
        applyFilter();
    }

    initHomeDiscovery();
    initPaschaCalculator();
    initCardGenerator();
    initWidgetGenerator();
    initRecipesFastingBridge();
})();
