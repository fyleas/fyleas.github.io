/* ===== Ενοποίηση Υπηρεσιών, Ενιαία Αναζήτηση, Ονομαστικό Εορτολόγιο, Νέα, Παρακολούθηση Μονών & Offline ===== */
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

    const SAINT_ALIASES = {
        γιωργοσ: 'γεωργιοσ', γεωργια: 'γεωργιοσ', george: 'γεωργιοσ', georgios: 'γεωργιοσ',
        δημητρησ: 'δημητριοσ', δημητρα: 'δημητριοσ', dimitris: 'δημητριοσ',
        γιαννησ: 'ιωαννησ', ιωαννα: 'ιωαννησ', john: 'ιωαννησ',
        κωστασ: 'κωνσταντινοσ', κωνσταντινα: 'κωνσταντινοσ', costas: 'κωνσταντινοσ',
        νικοσ: 'νικολαοσ', νικολετα: 'νικολαοσ', nick: 'νικολαοσ', nicholas: 'νικολαοσ',
        βασιλησ: 'βασιλειοσ', βασιλικη: 'βασιλειοσ',
        αντωνησ: 'αντωνιοσ', αντωνια: 'αντωνιοσ',
        θανασησ: 'αθανασιοσ', αθανασια: 'αθανασιοσ',
        σπυροσ: 'σπυριδων', παναγιωτησ: 'παναγια', παναγιωτα: 'παναγια', μαρια: 'θεοτοκου', maria: 'θεοτοκου',
        χρηστοσ: 'χριστοσ', χριστινα: 'χριστινα', ελενη: 'ελενησ', κατερινα: 'αικατερινησ',
        μιχαλησ: 'μιχαηλ', αγγελοσ: 'αρχιστρατηγων', παυλοσ: 'παυλου', πετροσ: 'πετρου'
    };

    function greekStems(nq) {
        const mapped = SAINT_ALIASES[nq] || nq;
        const stems = [nq, mapped];
        [nq, mapped].forEach((w) => {
            if (w.length >= 5) {
                if (w.endsWith('οσ') || w.endsWith('ου') || w.endsWith('ων')) stems.push(w.slice(0, -2));
                else if (w.endsWith('ασ') || w.endsWith('ησ') || w.endsWith('α') || w.endsWith('η')) stems.push(w.slice(0, -1));
            }
        });
        return Array.from(new Set(stems)).filter((s) => s.length >= 3);
    }

    function matchGreekQuery(hayRaw, queryRaw) {
        const hay = normalizeEl(hayRaw);
        const q = normalizeEl(queryRaw);
        if (!q) return true;
        return greekStems(q).some((st) => hay.includes(st));
    }

    const ATHONITE_SAINTS_EXTRA = [
        { mmdd: '07-05', oldOnly: true, names: ['Όσιος Αθανάσιος ο εν τω Άθω (ιδρυτής Μεγίστης Λαύρας)'] },
        { mmdd: '06-29', oldOnly: true, names: ['Όσιος Παΐσιος ο Αγιορείτης'] },
        { mmdd: '07-12', newOnly: true, names: ['Όσιος Παΐσιος ο Αγιορείτης'] },
        { mmdd: '06-12', oldOnly: false, names: ['Όσιος Πέτρος ο Αθωνίτης'] },
        { mmdd: '07-14', oldOnly: false, names: ['Όσιος Νικόδημος ο Αγιορείτης'] },
        { mmdd: '09-11', oldOnly: true, names: ['Όσιος Σιλουανός ο Αθωνίτης'] }
    ];

    function computeConditionalRuleCivil(ruleId, calParam, baseYr) {
        const pascha = ctx.orthodoxPaschaCivil(baseYr);
        if (ruleId === 'st-george') {
            const fixedCivil = calParam === 'old' ? ctx.julianToCivilKey(`${baseYr}-04-23`) : `${baseYr}-04-23`;
            if (fixedCivil < pascha) return { civilKey: ctx.shiftCivilKey(pascha, 1), shiftedByPascha: true };
            return { civilKey: fixedCivil, shiftedByPascha: false };
        }
        return null;
    }

    function siteRootUrl() {
        const rootRel = document.body?.dataset.siteRoot || './';
        try {
            return new URL(rootRel, window.location.href).href;
        } catch (e) {
            return './';
        }
    }

    function relToRoot(pathFromRoot) {
        return (document.body?.dataset.siteRoot || './') + pathFromRoot.replace(/^\/+/, '');
    }

    // ===== 1. Nameday & Feast Resolver (Fixed + Movable + St. George Rule + Julian Dec/Jan Crossover) =====
    function findNamedayMatches(query, year) {
        const eo = window.ATHOS_EORTOLOGIO;
        const clean = String(query || '').trim();
        const nq = normalizeEl(clean);
        if (!eo || nq.length < 2) return [];

        const todayK = ctx.athensDateKey(new Date());
        const baseYear = year || Number(todayK.slice(0, 4));
        const results = [];
        const seenKey = new Set();

        function pushMatch(item) {
            const sig = `${item.civilKey}|${item.calParam}|${normalizeEl(item.names[0] || '')}`;
            if (seenKey.has(sig)) return;
            seenKey.add(sig);
            results.push(item);
        }

        const yrList = year ? [year] : [baseYear - 1, baseYear, baseYear + 1];

        // Movable feasts (Orthodox Paschalion)
        if (eo.movable) {
            Object.entries(eo.movable).forEach(([offsetStr, names]) => {
                const matched = (names || []).filter((n) => matchGreekQuery(n, clean));
                if (!matched.length) return;
                for (const yr of yrList) {
                    const pKey = ctx.orthodoxPaschaCivil(yr);
                    const civilKey = ctx.shiftCivilKey(pKey, Number(offsetStr));
                    if (!year && civilKey < todayK) continue;
                    pushMatch({
                        names: matched,
                        allNames: names,
                        civilKey,
                        oldKey: ctx.civilToJulianKey(civilKey),
                        mmdd: '',
                        kind: 'movable',
                        ruleId: `pascha:${offsetStr}`,
                        tradition: 'Κοινό Πασχάλιο (Κινητή Εορτή)',
                        calParam: 'old',
                        daysAway: ctx.diffCivilDays(todayK, civilKey)
                    });
                    break;
                }
            });
        }

        // Fixed dates + Movable St. George conditional rule + Dec/Jan Julian crossover
        if (eo.fixed) {
            Object.entries(eo.fixed).forEach(([mmdd, names]) => {
                const matched = (names || []).filter((n) => matchGreekQuery(n, clean));
                if (!matched.length) return;

                if (mmdd === '04-23') {
                    ['new', 'old'].forEach((calP) => {
                        for (const yr of yrList) {
                            const info = computeConditionalRuleCivil('st-george', calP, yr);
                            if (!info || (!year && info.civilKey < todayK)) continue;
                            pushMatch({
                                names: matched,
                                allNames: names,
                                civilKey: info.civilKey,
                                oldKey: calP === 'old' ? ctx.civilToJulianKey(info.civilKey) : '04-23',
                                mmdd: '04-23',
                                kind: 'movable',
                                ruleId: 'st-george',
                                tradition: `${calP === 'old' ? 'Παλαιό Ιουλιανό' : 'Νέο Ημερολόγιο'}${info.shiftedByPascha ? ' (μετάθεση λόγω Πάσχα)' : ''}`,
                                calParam: calP,
                                daysAway: ctx.diffCivilDays(todayK, info.civilKey)
                            });
                            break;
                        }
                    });
                    return;
                }

                // New calendar civil date
                for (const yr of yrList) {
                    const nc = (mmdd === '02-29' && !((yr % 4 === 0 && yr % 100 !== 0) || yr % 400 === 0)) ? `${yr}-02-28` : `${yr}-${mmdd}`;
                    if (!ctx.isValidDateKey(nc) || (!year && nc < todayK)) continue;
                    pushMatch({
                        names: matched,
                        allNames: names,
                        civilKey: nc,
                        oldKey: mmdd,
                        mmdd,
                        kind: 'fixed',
                        ruleId: '',
                        tradition: 'Νέο Εκκλησιαστικό Ημερολόγιο',
                        calParam: 'new',
                        daysAway: ctx.diffCivilDays(todayK, nc)
                    });
                    break;
                }

                // Old Julian MM-DD mapped across year boundaries cleanly (e.g. Julian 12-25 -> Jan 7 next civil yr)
                for (const yr of yrList) {
                    const oc = ctx.julianToCivilKey(`${yr}-${mmdd}`);
                    if (!ctx.isValidDateKey(oc) || (!year && oc < todayK)) continue;
                    pushMatch({
                        names: matched,
                        allNames: names,
                        civilKey: oc,
                        oldKey: ctx.civilToJulianKey(oc),
                        mmdd,
                        kind: 'fixed',
                        ruleId: '',
                        tradition: 'Παλαιό Ιουλιανό (Αγιορείτικο)',
                        calParam: 'old',
                        daysAway: ctx.diffCivilDays(todayK, oc)
                    });
                    break;
                }
            });
        }

        // Curated Athonite saints enrichment
        ATHONITE_SAINTS_EXTRA.forEach((extra) => {
            const matched = extra.names.filter((n) => matchGreekQuery(n, clean));
            if (!matched.length) return;
            if (!extra.oldOnly) {
                for (const yr of yrList) {
                    const nc = `${yr}-${extra.mmdd}`;
                    if (!ctx.isValidDateKey(nc) || (!year && nc < todayK)) continue;
                    pushMatch({ names: matched, allNames: extra.names, civilKey: nc, oldKey: extra.mmdd, mmdd: extra.mmdd, kind: 'fixed', ruleId: '', tradition: 'Αγιορείτικο Αγιολόγιο (Νέο)', calParam: 'new', daysAway: ctx.diffCivilDays(todayK, nc) });
                    break;
                }
            }
            if (!extra.newOnly) {
                for (const yr of yrList) {
                    const oc = ctx.julianToCivilKey(`${yr}-${extra.mmdd}`);
                    if (!ctx.isValidDateKey(oc) || (!year && oc < todayK)) continue;
                    pushMatch({ names: matched, allNames: extra.names, civilKey: oc, oldKey: ctx.civilToJulianKey(oc), mmdd: extra.mmdd, kind: 'fixed', ruleId: '', tradition: 'Αγιορείτικο Αγιολόγιο (Παλαιό)', calParam: 'old', daysAway: ctx.diffCivilDays(todayK, oc) });
                    break;
                }
            }
        });

        return results.sort((a, b) => a.daysAway - b.daysAway);
    }

    function downloadNamedayIcs(match) {
        const dStart = match.civilKey.replace(/-/g, '');
        const dEnd = ctx.shiftCivilKey(match.civilKey, 1).replace(/-/g, '');
        const title = `Εορτή: ${match.names.join(', ')}`;
        const desc = `${match.tradition} | Όλες οι μνήμες: ${(match.allNames || match.names).join(', ')}`;
        const ics = [
            'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Agioritiko Proskynima//Namedays//EL', 'CALSCALE:GREGORIAN',
            'BEGIN:VEVENT',
            `UID:nameday-${match.calParam}-${dStart}@fyleas.github.io`,
            `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d{3}/g, '')}`,
            `DTSTART;VALUE=DATE:${dStart}`,
            `DTEND;VALUE=DATE:${dEnd}`,
            `SUMMARY:${title.replace(/[,;\\]/g, ' ')}`,
            `DESCRIPTION:${desc.replace(/[,;\\]/g, ' ')}`,
            'END:VEVENT', 'END:VCALENDAR'
        ].join('\r\n');
        const blob = new Blob([ics + '\r\n'], { type: 'text/calendar;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `eortologio-${match.civilKey}.ics`;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    }

    function initNamedayFinder() {
        const box = qs('#namedaySearchBox');
        const input = qs('#namedayQuery');
        const status = qs('#namedayStatus');
        const out = qs('#namedayResults');
        if (!box || !input || !out) return;

        function render(q) {
            const clean = String(q || '').trim();
            out.replaceChildren();
            if (normalizeEl(clean).length < 2) {
                if (status) status.textContent = 'Πληκτρολογήστε όνομα ή εορτή (τουλάχιστον 2 χαρακτήρες, χωρίς να απαιτούνται τόνοι).';
                return;
            }
            const matches = findNamedayMatches(clean);
            if (!matches.length) {
                if (status) status.textContent = `Δεν βρέθηκαν εορτές για «${clean}» στο τοπικό εορτολόγιο.`;
                return;
            }
            const shown = matches.slice(0, 12);
            if (status) status.textContent = `Βρέθηκαν ${matches.length} ημερομηνίες εορτασμού (εμφάνιση των ${shown.length} προσεχέστερων).`;

            shown.forEach((m) => {
                const card = createEl('article', 'hub-card');
                const daysTxt = m.daysAway === 0 ? 'Σήμερα' : m.daysAway === 1 ? 'Αύριο' : `Σε ${m.daysAway} ημέρες`;
                card.append(createEl('span', 'hub-card-kicker', `${m.tradition} · ${daysTxt}`));
                card.append(createEl('h3', '', m.names.join(', ')));
                card.append(createEl('p', 'countdown-date', m.calParam === 'old'
                    ? `${ctx.formatGreekDate(m.civilKey, true)} (Παλαιό: ${ctx.formatGreekDate(m.oldKey, false)})`
                    : ctx.formatGreekDate(m.civilKey, true)));
                if (m.allNames && m.allNames.length > m.names.length) {
                    card.append(createEl('p', 'muted-sub', `Συνεορτάζονται: ${m.allNames.join(', ')}`));
                }
                const actions = createEl('div', 'hero-cta-row');
                actions.style.justifyContent = 'flex-start';
                actions.style.marginTop = '0.5rem';

                const Ico = window.AthosIcons;
                actions.className = 'icon-toolbar';
                actions.style.marginTop = '0.6rem';
                const goCal = Ico
                    ? Ico.makeControl({ href: `${relToRoot('imerologio/index.html')}?date=${m.civilKey}&calendar=${m.calParam}`, icon: 'calendar', label: `Ημερολόγιο: ${m.names[0]}`, tooltip: 'Άνοιγμα στο Ημερολόγιο' })
                    : createEl('a', 'control-btn', 'Ημερολόγιο');
                if (!Ico) goCal.href = `${relToRoot('imerologio/index.html')}?date=${m.civilKey}&calendar=${m.calParam}`;
                const goRead = Ico
                    ? Ico.makeControl({ href: `${relToRoot('imerologio/anagnosmata/index.html')}?date=${m.civilKey}&calendar=${m.calParam}`, icon: 'book-open', label: `Αναγνώσματα: ${m.names[0]}`, tooltip: 'Ημερήσια Αναγνώσματα' })
                    : createEl('a', 'control-btn', 'Αναγνώσματα');
                if (!Ico) goRead.href = `${relToRoot('imerologio/anagnosmata/index.html')}?date=${m.civilKey}&calendar=${m.calParam}`;
                const icsBtn = Ico
                    ? Ico.makeControl({ icon: 'download', label: `Λήψη .ics: ${m.names[0]}`, tooltip: 'Εξαγωγή στο ημερολόγιο (.ics)' })
                    : createEl('button', 'control-btn', '.ics');
                icsBtn.type = 'button';
                icsBtn.addEventListener('click', () => downloadNamedayIcs(m));

                actions.append(goCal, goRead, icsBtn);
                if (lib) {
                    actions.append(lib.makeSaveBtn(() => ({
                        id: `nameday-${m.calParam}-${m.civilKey}-${m.names[0]}`,
                        type: 'Άγιος / Συναξάρι',
                        title: `Εορτή: ${m.names.join(', ')} (${m.tradition})`,
                        url: `imerologio/index.html?date=${m.civilKey}&calendar=${m.calParam}`,
                        civilDate: m.civilKey,
                        calendar: m.calParam,
                        source: 'Ελληνικό Ονομαστικό Εορτολόγιο'
                    }), 'icon-btn mini-save-btn', { labeled: false }));
                }
                card.append(actions);
                out.append(card);
            });
        }

        input.addEventListener('input', () => render(input.value));
        document.querySelectorAll('[data-nameday-preset]').forEach((btn) => {
            btn.addEventListener('click', () => {
                input.value = btn.dataset.namedayPreset;
                render(input.value);
            });
        });
        render(input.value);
    }

    // ===== 2. Follow Monasteries («Ακολουθώ μία Ιερά Μονή») =====
    const FOLLOW_KEY = 'athos-followed-monasteries-v1';

    function readFollowedIds() {
        try {
            const arr = window.AthosAccount
                ? window.AthosAccount.readKey(FOLLOW_KEY, [])
                : JSON.parse(localStorage.getItem(FOLLOW_KEY) || '[]');
            return Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : [];
        } catch (e) {
            return [];
        }
    }

    function toggleFollowId(id) {
        const list = readFollowedIds();
        const idx = list.indexOf(id);
        let followed = false;
        if (idx >= 0) {
            list.splice(idx, 1);
        } else {
            list.unshift(id);
            followed = true;
        }
        const trimmed = list.slice(0, 26);
        if (window.AthosAccount) window.AthosAccount.writeKey(FOLLOW_KEY, trimmed, 'follows');
        else ctx.safeStorageSet(FOLLOW_KEY, JSON.stringify(trimmed));
        window.dispatchEvent(new CustomEvent('athos:follows-updated'));
        return followed;
    }

    function makeFollowBtn(id, cls, opts) {
        const o = opts || {};
        const Ico = window.AthosIcons;
        const labeled = Boolean(o.labeled);
        const btn = createEl('button', cls || `icon-btn${labeled ? ' icon-btn-labeled' : ''} follow-moni-btn`, '');
        if (!btn.classList.contains('icon-btn')) btn.classList.add('icon-btn');
        if (!btn.classList.contains('follow-moni-btn')) btn.classList.add('follow-moni-btn');
        if (labeled) btn.classList.add('icon-btn-labeled');
        btn.type = 'button';
        const sync = () => {
            const on = readFollowedIds().includes(id);
            btn.setAttribute('aria-pressed', on ? 'true' : 'false');
            btn.classList.toggle('is-active', on);
            if (Ico) {
                const m = Ico.metaFor('follow', on, o.subject || '');
                btn.dataset.tooltip = m.tooltip;
                btn.title = m.tooltip;
                btn.setAttribute('aria-label', m.label);
                Ico.setIconElement(btn, m.icon, { size: o.size || 20, visibleText: labeled ? m.shortLabel : '', label: m.label });
            } else {
                btn.textContent = on ? 'Ακολουθείται' : 'Ακολουθώ';
            }
        };
        sync();
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const nowOn = toggleFollowId(id);
            if (Ico) {
                Ico.setCardStatus(btn, nowOn ? 'Ακολουθείτε ενημερώσεις εντός σελίδας' : 'Αφαιρέθηκε από τις παρακολουθήσεις');
            }
        });
        window.addEventListener('athos:follows-updated', sync);
        return btn;
    }

    function makeTripToggleBtn(placeId, labelName, cls, opts) {
        const o = opts || {};
        const Ico = window.AthosIcons;
        const labeled = Boolean(o.labeled);
        const extraCls = cls ? ` ${cls}` : '';
        const btn = createEl('button', `icon-btn${labeled ? ' icon-btn-labeled' : ''} trip-moni-btn${extraCls}`, '');
        btn.type = 'button';
        const plan = window.AthosPlan;
        const sync = () => {
            const on = plan ? plan.hasPlace(placeId) : false;
            btn.setAttribute('aria-pressed', on ? 'true' : 'false');
            btn.classList.toggle('is-active', on);
            if (Ico) {
                const m = Ico.metaFor('trip', on, labelName || '');
                btn.dataset.tooltip = m.tooltip;
                btn.title = m.tooltip;
                btn.setAttribute('aria-label', m.label);
                Ico.setIconElement(btn, m.icon, { size: o.size || 20, visibleText: labeled ? m.shortLabel : '', label: m.label });
            } else {
                btn.textContent = on ? 'Στο πρόγραμμα' : 'Στο πρόγραμμα';
            }
        };
        sync();
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (plan) {
                const res = plan.togglePlace(placeId, { name: labelName || placeId });
                if (Ico) {
                    const isAdded = typeof res?.active === 'boolean' ? res.active : plan.hasPlace(placeId);
                    Ico.setCardStatus(btn, isAdded ? 'Προστέθηκε στο πρόγραμμα προσκυνήματος' : 'Αφαιρέθηκε από το πρόγραμμα');
                }
            }
        });
        if (plan) plan.subscribe(sync);
        return btn;
    }

    function initFollowMonasteries() {
        const Ico = window.AthosIcons;
        // Inject Follow, Save, Trip & Map unified icon actions in single bottom toolbar
        document.querySelectorAll('[data-follow-moni]').forEach((host) => {
            const mid = host.dataset.followMoni;
            if (!mid) return;
            const actions = host.querySelector('.moni-card-actions') || host;
            const titleTxt = host.querySelector('h2, h3, .card-title')?.textContent?.trim() || '';
            if (!host.querySelector('.follow-moni-btn')) {
                actions.append(makeFollowBtn(mid, 'icon-btn follow-moni-btn', { subject: titleTxt }));
            }
            if (lib && host.hasAttribute('data-save-host') && !host.querySelector('.save-lib-btn')) {
                actions.append(lib.makeSaveBtn(() => ({
                    id: host.dataset.saveId || mid,
                    type: host.dataset.saveType || 'Μονή / Σκήτη',
                    title: host.dataset.saveTitle || titleTxt || mid,
                    url: host.dataset.saveUrl || (window.location.pathname + window.location.search),
                    source: host.dataset.saveSource || 'Κατάλογος Αγίου Όρους',
                    note: host.dataset.saveNote || ''
                }), 'icon-btn save-lib-btn', { labeled: false }));
            }
            if (window.AthosPlan && !host.querySelector('.trip-moni-btn')) {
                actions.append(makeTripToggleBtn(mid, titleTxt, ''));
            }
            if (!host.querySelector('.map-moni-link') && !window.location.pathname.includes('/topothesia/')) {
                const mapHref = `${relToRoot('topothesia/index.html')}?place=${encodeURIComponent(mid)}#locationApp`;
                const mapA = Ico
                    ? Ico.makeControl({ href: mapHref, icon: 'map-pin', label: `Προβολή στον χάρτη: ${titleTxt || mid}`, tooltip: 'Προβολή στον χάρτη', className: 'map-moni-link' })
                    : createEl('a', 'control-btn map-moni-link', 'Χάρτης');
                if (!Ico) mapA.href = mapHref;
                actions.append(mapA);
            }
        });

        const panel = qs('#followedMonasteriesBox');
        if (!panel) return;

        async function renderFollowedDashboard() {
            const ids = readFollowedIds();
            panel.replaceChildren();
            if (!ids.length) {
                panel.append(createEl('p', 'live-note', 'Δεν έχετε επιλέξει ακόμη Μονές προς παρακολούθηση. Πατήστε το εικονίδιο καμπάνας («Ακολουθώ») σε οποιαδήποτε Ιερά Μονή ή Σκήτη για να συγκεντρώνετε εδώ τα στοιχεία, τις ειδήσεις και τα τεκμήριά της.'));
                return;
            }

            let monData = null;
            try {
                const res = await fetch(relToRoot('data/monasteries.json'));
                if (res.ok) monData = await res.json();
            } catch (e) {}

            const allInstitutions = monData
                ? [...(monData.monasteries || []), ...(monData.sketes || [])]
                : (window.ATHOS_SEARCH_INDEX?.monasteries || []);

            const newsItems = window.ATHOS_NEWS?.items || [];
            const photos = window.ATHOS_SEARCH_INDEX?.photos || [];

            ids.forEach((mid) => {
                const info = allInstitutions.find((m) => m.id === mid);
                if (!info) return;
                const card = createEl('article', 'hub-card followed-moni-card');
                card.append(createEl('span', 'hub-card-kicker', info.rank ? `Τάξις ${info.rank} · Παρακολουθείται` : 'Ιερά Σκήτη · Παρακολουθείται'));

                const h3 = document.createElement('h3');
                const a = document.createElement('a');
                a.href = relToRoot(`mones/${mid}/index.html`);
                a.textContent = info.name;
                h3.append(a);
                card.append(h3);

                if (info.desc) card.append(createEl('p', '', info.desc));
                if (info.telephone || info.email) {
                    const cLine = [info.telephone ? `Τηλ: ${info.telephone}` : '', info.email ? `Email: ${info.email}` : ''].filter(Boolean).join(' · ');
                    card.append(createEl('p', 'muted-sub', cLine));
                }

                // Related verified RSS headlines for this monastery
                const mNameNorm = normalizeEl(info.name);
                const relNews = newsItems.filter((n) => n.monasteryId === mid || (mNameNorm.length > 4 && normalizeEl(n.title).includes(mNameNorm))).slice(0, 2);
                if (relNews.length) {
                    const ul = createEl('ul', 'saints-list');
                    relNews.forEach((n) => {
                        const li = document.createElement('li');
                        const na = createEl('a', '', n.title);
                        na.href = n.url;
                        na.target = '_blank';
                        na.rel = 'noopener noreferrer';
                        li.append(na, createEl('span', 'muted-sub', ` (${n.sourceName})`));
                        ul.append(li);
                    });
                    card.append(ul);
                }

                // Matching photo count in our archive
                const matchingPhotos = photos.filter((p) => mNameNorm.length > 4 && normalizeEl(p.title).includes(mNameNorm)).length;
                if (matchingPhotos) {
                    const pLink = createEl('a', 'hub-card-link', `Σχετικές φωτογραφίες στο Οδοιπορικό (${matchingPhotos}) →`);
                    pLink.href = `${relToRoot('anazitisi/index.html')}?q=${encodeURIComponent(info.name)}`;
                    card.append(pLink);
                }

                const act = createEl('div', 'icon-toolbar');
                const goUrl = relToRoot(`mones/${mid}/index.html`);
                const goA = Ico
                    ? Ico.makeControl({ href: goUrl, icon: 'book-open', label: `Σελίδα: ${info.name}`, tooltip: 'Σελίδα καθιδρύματος' })
                    : createEl('a', 'control-btn', 'Σελίδα');
                if (!Ico) goA.href = goUrl;
                act.append(goA, makeFollowBtn(mid, 'icon-btn follow-moni-btn', { subject: info.name }));
                if (lib) {
                    act.append(lib.makeSaveBtn(() => ({
                        id: mid,
                        type: 'Μονή / Σκήτη',
                        title: info.name,
                        url: `mones/${mid}/index.html`,
                        source: 'Κατάλογος Ιερών Μονών',
                        note: info.desc || ''
                    }), 'icon-btn mini-save-btn', { labeled: false }));
                }
                card.append(act);
                panel.append(card);
            });
        }

        window.addEventListener('athos:follows-updated', renderFollowedDashboard);
        renderFollowedDashboard();
    }

    // ===== 3. Aggregated News Reader (/epikairotita/) =====
    function initNewsReader() {
        const container = qs('#newsReaderApp');
        const listEl = qs('#newsReaderList');
        const statusEl = qs('#newsReaderStatus');
        const unreadToggle = qs('#newsUnreadOnly');
        const topicBtns = Array.from(document.querySelectorAll('[data-news-topic]'));
        const sourceBox = qs('#newsSourceToggles');
        if (!container || !listEl) return;

        const READ_KEY = 'athos-news-read-v1';
        let activeTopic = 'all';
        let enabledSources = new Set();
        let newsPayload = window.ATHOS_NEWS || null;

        function getReadSet() {
            try {
                const a = window.AthosAccount
                    ? window.AthosAccount.readKey(READ_KEY, [])
                    : JSON.parse(localStorage.getItem(READ_KEY) || '[]');
                return new Set(Array.isArray(a) ? a : []);
            } catch (e) {
                return new Set();
            }
        }

        function markRead(id) {
            const set = getReadSet();
            set.add(id);
            const arr = Array.from(set).slice(-120);
            if (window.AthosAccount) window.AthosAccount.writeKey(READ_KEY, arr, 'follows');
            else ctx.safeStorageSet(READ_KEY, JSON.stringify(arr));
        }

        function renderSourceChecks() {
            if (!sourceBox || !newsPayload?.sources) return;
            sourceBox.replaceChildren();
            newsPayload.sources.forEach((s) => {
                if (!s.ok) return;
                if (!s.needsReview && !enabledSources.has(s.id) && enabledSources.size === 0) {
                    // Default enable all verified clean sources (not needsReview unless toggled)
                }
                const lbl = document.createElement('label');
                lbl.className = 'news-source-chk';
                const cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.checked = enabledSources.has(s.id);
                cb.addEventListener('change', () => {
                    if (cb.checked) enabledSources.add(s.id);
                    else enabledSources.delete(s.id);
                    renderItems();
                });
                const span = createEl('span', '', `${s.name} (${s.count})${s.needsReview ? ' · προαιρετική' : ''}`);
                lbl.append(cb, ' ', span);
                sourceBox.append(lbl);
            });
        }

        function renderItems() {
            if (!newsPayload) return;
            const readSet = getReadSet();
            const onlyUnread = Boolean(unreadToggle?.checked);
            const filtered = (newsPayload.items || []).filter((it) => {
                if (enabledSources.size && !enabledSources.has(it.sourceId)) return false;
                if (activeTopic !== 'all' && it.topic !== activeTopic) return false;
                if (onlyUnread && readSet.has(it.id)) return false;
                return true;
            });

            const dtStr = newsPayload.generatedAt
                ? new Date(newsPayload.generatedAt).toLocaleString('el-GR', { timeZone: 'Europe/Athens' })
                : '—';
            if (statusEl) {
                statusEl.textContent = `Συγκέντρωση ${filtered.length} άρθρων (χωρίς διπλές εγγραφές) · Τελευταία ενημέρωση ευρετηρίου RSS: ${dtStr}.`;
            }

            listEl.replaceChildren();
            if (!filtered.length) {
                listEl.append(createEl('p', 'live-note', 'Δεν βρέθηκαν άρθρα με τα επιλεγμένα φίλτρα.'));
                return;
            }
            filtered.forEach((it) => {
                const isRead = readSet.has(it.id);
                const card = createEl('article', `hub-card news-item-card${isRead ? ' is-read' : ''}`);
                const pubStr = it.publishedAt ? new Date(it.publishedAt).toLocaleDateString('el-GR') : '';
                card.append(createEl('span', 'hub-card-kicker', [it.sourceName, it.topic, pubStr, isRead ? 'Αναγνωσμένο' : 'Νέο'].filter(Boolean).join(' · ')));

                const h3 = document.createElement('h3');
                const a = document.createElement('a');
                a.href = it.url;
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
                a.textContent = it.title;
                a.addEventListener('click', () => {
                    markRead(it.id);
                    card.classList.add('is-read');
                });
                h3.append(a);
                card.append(h3);

                if (it.excerpt) card.append(createEl('p', 'muted-sub', it.excerpt));

                const actions = createEl('div', 'icon-toolbar');
                const Ico = window.AthosIcons;
                const openA = Ico
                    ? Ico.makeControl({ href: it.url, external: true, icon: 'external-link', label: `Ανάγνωση στην πηγή: ${it.title}`, tooltip: 'Ανάγνωση στην εξωτερική πηγή' })
                    : createEl('a', 'control-btn', 'Ανάγνωση');
                if (!Ico) { openA.href = it.url; openA.target = '_blank'; openA.rel = 'noopener noreferrer'; }
                openA.addEventListener('click', () => markRead(it.id));
                actions.append(openA);

                if (it.monasteryId) {
                    const mUrl = relToRoot(`mones/${it.monasteryId}/index.html`);
                    const mA = Ico
                        ? Ico.makeControl({ href: mUrl, icon: 'landmark', label: 'Σελίδα σχετικής Μονής', tooltip: 'Σχετική Ιερά Μονή' })
                        : createEl('a', 'control-btn', 'Σχετική Μονή');
                    if (!Ico) mA.href = mUrl;
                    actions.append(mA);
                }

                if (lib) {
                    actions.append(lib.makeSaveBtn(() => ({
                        id: `news-${it.id}`,
                        type: 'Επικαιρότητα',
                        title: it.title,
                        url: it.url,
                        civilDate: it.publishedAt ? it.publishedAt.slice(0, 10) : '',
                        source: it.sourceName,
                        note: it.excerpt || ''
                    }), 'icon-btn mini-save-btn', { labeled: false }));
                }
                card.append(actions);
                listEl.append(card);
            });
        }

        topicBtns.forEach((b) => {
            b.addEventListener('click', () => {
                activeTopic = b.dataset.newsTopic;
                topicBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
                renderItems();
            });
        });
        unreadToggle?.addEventListener('change', renderItems);

        async function boot() {
            if (!newsPayload) {
                try {
                    const r = await fetch(relToRoot('data/news.json'));
                    if (r.ok) newsPayload = await r.json();
                } catch (e) {}
            }
            if (!newsPayload) {
                if (statusEl) statusEl.textContent = 'Το τοπικό αρχείο ειδήσεων δεν είναι διαθέσιμο.';
                return;
            }
            (newsPayload.sources || []).forEach((s) => {
                if (s.ok && !s.needsReview && s.count > 0) enabledSources.add(s.id);
            });
            renderSourceChecks();
            renderItems();
        }
        boot();
    }

    // ===== 4. Unified Mount Athos Search (/anazitisi/) =====
    function initUnifiedSearch() {
        const app = qs('#unifiedSearchApp');
        const input = qs('#unifiedSearchInput');
        const extToggle = qs('#unifiedExtCheck');
        const extBtn = qs('#unifiedExtBtn');
        const statusEl = qs('#unifiedSearchStatus');
        const outEl = qs('#unifiedSearchResults');
        const catBtns = Array.from(document.querySelectorAll('[data-search-cat]'));
        if (!app || !input || !outEl) return;

        let activeCat = 'all';
        let extResults = [];
        let extAbort = null;

        try {
            const p = new URLSearchParams(window.location.search);
            const qParam = p.get('q');
            if (qParam) input.value = qParam;
        } catch (e) {}

        function collectLocalMatches(qRaw) {
            const idx = window.ATHOS_SEARCH_INDEX;
            const groups = [];

            // 1. Monasteries & Sketes
            const monMatches = (idx?.monasteries || []).filter((m) => matchGreekQuery(`${m.name} ${m.desc} ${m.tel || ''}`, qRaw));
            if (monMatches.length) groups.push({ key: 'monasteries', title: 'Ιερές Μονές & Σκήτες', items: monMatches });

            // 2. Namedays & Feasts
            const feastMatches = findNamedayMatches(qRaw).slice(0, 12).map((f) => ({
                id: `nd-${f.calParam}-${f.civilKey}`,
                title: `${f.names.join(', ')} (${ctx.formatGreekDate(f.civilKey, false)})`,
                desc: `${f.tradition} — Όλες οι μνήμες: ${(f.allNames || f.names).join(', ')}`,
                url: `imerologio/index.html?date=${f.civilKey}&calendar=${f.calParam}`,
                cat: 'Αγιολόγιο & Εορτές',
                mmdd: (f.calParam === 'old' && f.oldKey ? f.oldKey : f.civilKey).slice(5, 10),
                calParam: f.calParam,
                feastName: f.names.join(', ')
            }));
            if (feastMatches.length) groups.push({ key: 'feasts', title: 'Εορτές, Άγιοι & Ονόματα', items: feastMatches });

            // 3. Spiritual Posts, Prayers & Videos
            const spMatches = (idx?.spiritual || []).filter((s) => matchGreekQuery(`${s.title} ${s.desc}`, qRaw));
            if (spMatches.length) groups.push({ key: 'spiritual', title: 'Πνευματικός Λόγος, Ύμνοι & Βίντεο', items: spMatches });

            // 4. Photos & Iconography
            const phMatches = (idx?.photos || []).filter((p) => matchGreekQuery(`${p.title} ${p.desc}`, qRaw));
            if (phMatches.length) groups.push({ key: 'photos', title: 'Φωτογραφίες, Αγιογραφίες & Χάρτες', items: phMatches });

            // 5. News Articles
            const newsMatches = (window.ATHOS_NEWS?.items || []).filter((n) => matchGreekQuery(`${n.title} ${n.excerpt} ${n.sourceName}`, qRaw))
                .map((n) => ({ id: `nw-${n.id}`, title: n.title, desc: `${n.sourceName} · ${n.topic}`, url: n.url, external: true, cat: 'Επικαιρότητα' }));
            if (newsMatches.length) groups.push({ key: 'news', title: 'Εκκλησιαστικές Ειδήσεις (RSS)', items: newsMatches });

            // 6. Pages & Routes
            const pageMatches = (idx?.pages || []).filter((pg) => matchGreekQuery(`${pg.title} ${pg.desc}`, qRaw));
            if (pageMatches.length) groups.push({ key: 'pages', title: 'Ενότητες Ιστοσελίδας', items: pageMatches });

            return groups;
        }

        function renderAll() {
            const raw = input.value.trim();
            const qNorm = normalizeEl(raw);
            outEl.replaceChildren();

            if (qNorm.length < 2) {
                if (statusEl) statusEl.textContent = 'Πληκτρολογήστε όρο (π.χ. Λαύρα, Βατοπέδι, Αθανάσιος, χάρτες, βίντεο) για αναζήτηση σε όλο το περιεχόμενο.';
                const pages = window.ATHOS_SEARCH_INDEX?.pages || [];
                const sec = createEl('section', 'search-group');
                sec.append(createEl('h2', 'subsection-heading', `Όλες οι ενότητες της ιστοσελίδας (${pages.length})`));
                const list = createEl('div', 'reading-list');
                pages.forEach((pg) => {
                    const a = createEl('a', 'reading-item');
                    a.href = relToRoot(pg.url);
                    a.append(createEl('span', '', pg.title), createEl('span', 'reading-item-cta', 'Μετάβαση →'));
                    list.append(a);
                });
                sec.append(list);
                outEl.append(sec);
                return;
            }

            const matched = (qNorm) => {
                // Smart deterministic task intents BEFORE generic keyword groups
                const intents = [];
                const idx = window.ATHOS_SEARCH_INDEX;

                // Intent 1: Nameday questions («πότε γιορτάζει ...», «γιορτή ...»)
                const ndAsk = qNorm.match(/(?:ποτε γιορταζει|γιορτη|ονομαστικη)\s+(?:ο|η|το|τον|την|του|τησ)?\s*(.+)$/);
                if (ndAsk && ndAsk[1] && ndAsk[1].trim().length >= 2) {
                    const who = ndAsk[1].trim();
                    const hits = findNamedayMatches(who).slice(0, 4);
                    hits.forEach((f) => {
                        intents.push({
                            id: `int-nd-${f.calParam}-${f.civilKey}`,
                            title: `Ονομαστική Εορτή «${f.names.join(', ')}» — ${ctx.formatGreekDate(f.civilKey, true)}`,
                            desc: `${f.tradition} · Άμεσο άνοιγμα Ημερολογίου`,
                            url: `imerologio/index.html?date=${f.civilKey}&calendar=${f.calParam}`,
                            cat: 'Άμεση Απάντηση · Εορτολόγιο'
                        });
                    });
                }

                // Intent 2: Fasting queries («νηστεία σήμερα», «τι νηστεία έχουμε αύριο», «νηστεία 2026-12-06», «νηστεία 06/12/2026»)
                if (/(?:^|\s)νηστει/.test(qNorm)) {
                    const todayK = ctx.athensDateKey(new Date());
                    let targetK = todayK;
                    if (/αυριο/.test(qNorm)) targetK = ctx.shiftCivilKey(todayK, 1);
                    else if (/μεθαυριο/.test(qNorm)) targetK = ctx.shiftCivilKey(todayK, 2);
                    else if (/χθεσ|εχθεσ/.test(qNorm)) targetK = ctx.shiftCivilKey(todayK, -1);
                    else {
                        const isoM = qNorm.match(/(\d{4})-(\d{2})-(\d{2})/);
                        const grM = qNorm.match(/(\d{1,2})[/.\-](\d{1,2})(?:[/.\-](\d{2,4}))?/);
                        if (isoM && ctx.isValidDateKey(isoM[0])) targetK = isoM[0];
                        else if (grM) {
                            const yr = grM[3] ? (grM[3].length === 2 ? 2000 + Number(grM[3]) : Number(grM[3])) : Number(todayK.slice(0, 4));
                            const cand = `${yr}-${String(grM[2]).padStart(2, '0')}-${String(grM[1]).padStart(2, '0')}`;
                            if (ctx.isValidDateKey(cand)) targetK = cand;
                        }
                    }
                    intents.push({
                        id: `int-fast-${targetK}`,
                        title: `Έλεγχος Νηστείας (${ctx.formatGreekDate(targetK, true)})`,
                        desc: 'Προβολή βαθμίδας νηστείας Παλαιού (Αγιορείτικου) & Νέου ημερολογίου από OCMA / Orthocal.',
                        url: `imerologio/index.html?date=${targetK}`,
                        cat: 'Άμεση Απάντηση · Νηστειολόγιο',
                        _liveFastDate: targetK
                    });
                }

                // Intent 3: Monastery Telephone / Email
                if (/(τηλεφων|τηλ|επικοινων|email|αρχονταρικ)/.test(qNorm)) {
                    const TEL_STOPS = new Set(['τηλεφωνο', 'τηλεφωνα', 'τηλ', 'επικοινωνια', 'email', 'αρχονταρικι', 'μονησ', 'μονη', 'ιερασ', 'ιερα', 'ι', 'μ', 'του', 'τησ', 'στο', 'στη', 'για']);
                    const monTerm = qNorm.split(/\s+/).filter((w) => w && !TEL_STOPS.has(w)).join(' ').trim();
                    if (monTerm.length >= 2) {
                        (idx?.monasteries || []).filter((m) => matchGreekQuery(`${m.name} ${m.desc}`, monTerm)).slice(0, 3).forEach((m) => {
                            intents.push({
                                id: `int-tel-${m.id}`,
                                title: `${m.name} — ${m.tel || 'Αρχονταρίκι'}`,
                                desc: `${m.email ? `Email: ${m.email} · ` : ''}${m.desc}`,
                                url: m.url,
                                tel: m.tel || '',
                                telephone: m.telephone || '',
                                cat: 'Άμεση Ενέργεια · Επικοινωνία Μονής'
                            });
                        });
                    }
                }

                // Intent 4: Biblical Verse & Parable Lookup («Κατά Ιωάννην 3:16», «Ασώτου», «Σαμαρείτη», «Ακάθιστος»)
                if (typeof ctx.queryReverseReadings === 'function') {
                    const readHits = ctx.queryReverseReadings(raw, Number(ctx.athensDateKey(new Date()).slice(0, 4))).slice(0, 3);
                    if (readHits.length && readHits.length <= 5 && qNorm.length >= 4) {
                        readHits.forEach((rh) => {
                            intents.push({
                                id: `int-read-${rh.id}`,
                                title: `${rh.title} (${rh.ref})`,
                                desc: `Ανάγνωση: Παλαιό ${ctx.formatGreekDate(rh.civilOld, false)} · Άνοιγμα στα Αναγνώσματα & Ευαγγέλιο 1904`,
                                url: `imerologio/anagnosmata/index.html?date=${rh.civilOld}`,
                                cat: 'Άμεση Απάντηση · Αντίστροφη Αναζήτηση Αναγνωσμάτων'
                            });
                        });
                    }
                }
                const bibleRef = qNorm.match(/(ματθ|μαρκ|λουκ|ιωαν|πραξ|ρωμ|κορ|εφεσ|φιλ|εβρ)\S*\s*\d{1,2}[:.]\d{1,3}/);
                if (bibleRef && !intents.some((x) => x.id.startsWith('int-read-'))) {
                    intents.push({
                        id: 'int-evg-1904',
                        title: `Μελέτη Περικοπής 1904: «${raw}»`,
                        desc: 'Άνοιγμα στο Διαδραστικό Ευαγγέλιο (Πατριαρχικό Κείμενο Κωνσταντινουπόλεως 1904).',
                        url: `evangelio/index.html?q=${encodeURIComponent(raw)}`,
                        cat: 'Άμεση Ενέργεια · Πατριαρχικό Κείμενο 1904'
                    });
                }

                // Intent 5: Nearby Churches / Parish Locator («ναοί ...», «εκκλησίες ...», «θεία λειτουργία ...»)
                if (/(ναοι|ναοσ|εκκλησι|λειτουργια)/.test(qNorm)) {
                    const place = raw.replace(/^(που εχει|ναοι|ναοσ|εκκλησιεσ|εκκλησια|θεια λειτουργια|στη|στην|στο|σε)\s+/gi, '').trim();
                    intents.push({
                        id: 'int-parish',
                        title: `Αναζήτηση Ναών & Ωραρίων${place ? ` (${place})` : ''}`,
                        desc: 'Χάρτης ενοριών OpenStreetMap, φόρτωση .ics ενορίας & επίσημες μεταδόσεις Ακολουθιών.',
                        url: 'akolouthies/index.html',
                        cat: 'Άμεση Ενέργεια · Ακολουθίες & Ναοί'
                    });
                }

                const groups = [];
                if (intents.length) groups.push({ key: 'intent', title: 'Άμεσες Απαντήσεις & Ενέργειες', items: intents });
                return groups;
            };

            const intentGroups = matched(qNorm);
            const groups = [...intentGroups, ...collectLocalMatches(qNorm)];
            if (extResults.length) {
                groups.push({ key: 'external', title: 'Εξωτερικοί Επιστημονικοί Κατάλογοι (Crossref & OpenAlex)', items: extResults });
            }

            const filtered = activeCat === 'all' ? groups : groups.filter((g) => g.key === activeCat);
            const total = filtered.reduce((acc, g) => acc + g.items.length, 0);
            if (statusEl) {
                statusEl.textContent = total
                    ? `Βρέθηκαν ${total} αποτελέσματα σε ${filtered.length} κατηγορίες για «${raw}».`
                    : `Δεν βρέθηκαν τοπικά αποτελέσματα για «${raw}».`;
            }

            filtered.forEach((g) => {
                const sec = createEl('section', 'search-group');
                sec.style.marginBottom = '1.5rem';
                sec.append(createEl('h2', 'subsection-heading', `${g.title} (${g.items.length})`));
                const grid = createEl('div', 'hub-grid');
                g.items.slice(0, 18).forEach((it) => {
                    const card = createEl('article', 'hub-card');
                    if (it.cat) card.append(createEl('span', 'hub-card-kicker', it.cat));
                    const h3 = document.createElement('h3');
                    const a = document.createElement('a');
                    a.href = it.external ? it.url : relToRoot(it.url);
                    if (it.external) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
                    a.textContent = it.title;
                    h3.append(a);
                    card.append(h3);
                    if (it.desc) {
                        const dP = createEl('p', 'muted-sub', it.desc);
                        card.append(dP);
                        if (it._liveFastDate && typeof ctx.fetchDayStatus === 'function') {
                            ctx.fetchDayStatus(it._liveFastDate, 'old', null).then((res) => {
                                const inf = ctx.translateFastInfo(res);
                                if (inf) dP.textContent = `Παλαιό: ${inf.levelDesc} (${inf.exceptionDesc})`;
                            }).catch(() => {});
                        }
                    }
                    const Ico = window.AthosIcons;
                    const actionRow = createEl('div', 'icon-toolbar');
                    if (it.telephone) {
                        const dial = createEl('a', 'control-btn mini-save-btn', `Κλήση ${it.tel || it.telephone}`);
                        dial.href = `tel:${it.telephone}`;
                        actionRow.append(dial);
                    }
                    if (g.key === 'monasteries' && it.id && window.AthosPlan) {
                        actionRow.append(makeTripToggleBtn(it.id, it.name || it.title, 'mini-save-btn'));
                        const mHref = `${relToRoot('topothesia/index.html')}?place=${encodeURIComponent(it.id)}#locationApp`;
                        const mLink = Ico
                            ? Ico.makeControl({ href: mHref, icon: 'map-pin', label: `Προβολή στον χάρτη: ${it.title}`, tooltip: 'Προβολή στον χάρτη' })
                            : createEl('a', 'control-btn mini-save-btn', 'Χάρτης');
                        if (!Ico) mLink.href = mHref;
                        actionRow.append(mLink);
                    }
                    if (g.key === 'feasts' && it.mmdd) {
                        const already = window.AthosWorkspace ? window.AthosWorkspace.hasPersonalFeast(it.mmdd, it.calParam) : false;
                        const meta = Ico ? Ico.metaFor('feast', already, it.feastName || it.title) : null;
                        const addF = Ico
                            ? Ico.makeControl({ icon: meta.icon, label: meta.label, tooltip: meta.tooltip, pressed: already })
                            : createEl('button', 'control-btn mini-save-btn', already ? 'Στις εορτές' : 'Στις εορτές');
                        addF.type = 'button';
                        addF.addEventListener('click', () => {
                            if (window.AthosWorkspace) {
                                window.AthosWorkspace.addPersonalFeast({ title: it.feastName || it.title, mmdd: it.mmdd, cal: it.calParam });
                            }
                            if (Ico) {
                                const onM = Ico.metaFor('feast', true, it.feastName || it.title);
                                addF.classList.add('is-active');
                                addF.setAttribute('aria-pressed', 'true');
                                addF.dataset.tooltip = onM.tooltip;
                                addF.setAttribute('aria-label', onM.label);
                                Ico.setIconElement(addF, onM.icon, { label: onM.label });
                                Ico.setCardStatus(addF, 'Προστέθηκε στις προσωπικές εορτές');
                            } else {
                                addF.textContent = 'Στις εορτές';
                            }
                        });
                        actionRow.append(addF);
                    }
                    if (lib) {
                        const saveBtn = lib.makeSaveBtn(() => ({
                            id: `search-${it.id || it.title.slice(0, 24)}`,
                            type: it.libType || 'Σημείωση',
                            title: it.title,
                            url: it.external ? it.url : it.url,
                            source: g.title,
                            note: it.desc || ''
                        }), 'icon-btn mini-save-btn', { labeled: false });
                        actionRow.append(saveBtn);
                    }
                    if (actionRow.childNodes.length) card.append(actionRow);
                    grid.append(card);
                });
                sec.append(grid);
                outEl.append(sec);
            });
        }

        async function runExternalCatalogSearch() {
            const raw = input.value.trim();
            if (raw.length < 2) return;
            if (extAbort) extAbort.abort();
            extAbort = new AbortController();
            extResults = [];
            if (statusEl) statusEl.textContent = `Ερώτημα σε Crossref & OpenAlex για «${raw}»…`;
            try {
                const [crRes, oaRes] = await Promise.all([
                    fetch(`https://api.crossref.org/works?query=${encodeURIComponent(raw)}&rows=5&select=DOI,title,published,URL`, { signal: extAbort.signal, credentials: 'omit' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
                    fetch(`https://api.openalex.org/works?search=${encodeURIComponent(raw)}&per-page=5&select=id,doi,title,publication_year`, { signal: extAbort.signal, credentials: 'omit' }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
                ]);
                const seen = new Set();
                (crRes?.message?.items || []).forEach((it) => {
                    const key = (it.DOI || '').toLowerCase();
                    if (!key || seen.has(key)) return;
                    seen.add(key);
                    extResults.push({
                        id: `cr-${key}`,
                        title: Array.isArray(it.title) ? it.title[0] : (it.title || it.DOI),
                        desc: `Crossref · ${it.published?.['date-parts']?.[0]?.[0] || ''}`,
                        url: it.URL || `https://doi.org/${it.DOI}`,
                        external: true,
                        libType: 'Βιβλιογραφία',
                        cat: 'Crossref'
                    });
                });
                (oaRes?.results || []).forEach((it) => {
                    const key = (it.doi || it.id || '').toLowerCase();
                    if (!key || seen.has(key)) return;
                    seen.add(key);
                    extResults.push({
                        id: `oa-${key}`,
                        title: it.title || it.id,
                        desc: `OpenAlex · ${it.publication_year || ''}`,
                        url: it.doi || it.id,
                        external: true,
                        libType: 'Βιβλιογραφία',
                        cat: 'OpenAlex'
                    });
                });
            } catch (e) {}
            renderAll();
        }

        input.addEventListener('input', () => {
            extResults = [];
            renderAll();
        });
        extBtn?.addEventListener('click', runExternalCatalogSearch);
        extToggle?.addEventListener('change', () => {
            if (extToggle.checked && input.value.trim().length >= 2) runExternalCatalogSearch();
            else { extResults = []; renderAll(); }
        });
        catBtns.forEach((b) => {
            b.addEventListener('click', () => {
                activeCat = b.dataset.searchCat;
                catBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
                renderAll();
            });
        });

        renderAll();
    }

    // ===== 5. One-Click "Save to Library" Buttons on Static Pages =====
    function initQuickSaveButtons() {
        if (!lib) return;
        document.querySelectorAll('[data-save-host]').forEach((host) => {
            if (host.querySelector('.save-lib-btn')) return;
            const targetRow = host.querySelector('.moni-card-actions, .hero-cta-row') || host;
            const inCompact = targetRow.classList.contains('icon-toolbar') || targetRow.classList.contains('moni-card-actions');
            const btn = lib.makeSaveBtn(() => ({
                id: host.dataset.saveId || window.location.pathname,
                type: host.dataset.saveType || 'Σημείωση',
                title: host.dataset.saveTitle || document.title,
                url: host.dataset.saveUrl || (window.location.pathname + window.location.search),
                source: host.dataset.saveSource || 'Αγιορείτικο Προσκύνημα',
                note: host.dataset.saveNote || ''
            }), inCompact ? 'icon-btn save-lib-btn' : 'icon-btn icon-btn-labeled save-lib-btn', { labeled: !inCompact });
            targetRow.append(btn);
        });
    }

    // ===== 6. IndexedDB Offline Store (athos-offline-v1) & Hardened Service Worker / Pack Builder =====
    function openOfflineIdb() {
        return new Promise((resolve, reject) => {
            if (!('indexedDB' in window)) { reject(new Error('no-idb')); return; }
            const req = window.indexedDB.open('athos-offline-v1', 1);
            req.onupgradeneeded = () => {
                const db = req.result;
                if (!db.objectStoreNames.contains('packs')) db.createObjectStore('packs', { keyPath: 'id' });
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error || new Error('idb-err'));
        });
    }

    async function savePackToIdb(rec) {
        try {
            const db = await openOfflineIdb();
            const packId = `pack-${window.AthosAccount?.getScope?.() || 'guest'}`;
            return await new Promise((resolve) => {
                const tx = db.transaction('packs', 'readwrite');
                tx.objectStore('packs').put({ id: packId, schemaVersion: 2, ...rec });
                tx.oncomplete = () => { db.close(); resolve(true); };
                tx.onerror = () => { db.close(); resolve(false); };
            });
        } catch (e) {
            return false;
        }
    }

    async function clearPackFromIdb() {
        try {
            const db = await openOfflineIdb();
            const packId = `pack-${window.AthosAccount?.getScope?.() || 'guest'}`;
            return await new Promise((resolve) => {
                const tx = db.transaction('packs', 'readwrite');
                tx.objectStore('packs').delete(packId);
                tx.oncomplete = () => { db.close(); resolve(true); };
                tx.onerror = () => { db.close(); resolve(false); };
            });
        } catch (e) {
            return false;
        }
    }

    function initServiceWorkerAndOfflinePack() {
        const swSupported = 'serviceWorker' in navigator && window.location.protocol !== 'file:';
        const packBox = qs('#offlinePackBox');
        const packStatus = qs('#offlinePackStatus');
        const packSaveBtn = qs('#offlinePackSaveBtn');
        const packClearBtn = qs('#offlinePackClearBtn');
        const PACK_META_KEY = 'athos-offline-pack-v1';
        let regRef = null;
        let userTriggeredUpdate = false;
        let reloading = false;
        let busy = false;

        function showUpdateNotice(reg) {
            if (qs('#swUpdateBanner')) return;
            const bar = createEl('div', 'sw-update-banner');
            bar.id = 'swUpdateBanner';
            bar.setAttribute('role', 'status');
            const msg = createEl('span', '', 'Υπάρχει νεότερη έκδοση της εφαρμογής.');
            const upd = createEl('button', 'control-btn', 'Ενημέρωση τώρα');
            upd.type = 'button';
            upd.addEventListener('click', () => {
                upd.disabled = true;
                userTriggeredUpdate = true;
                if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
                else window.location.reload();
            });
            bar.append(msg, upd);
            document.body.prepend(bar);
        }

        if (swSupported) {
            navigator.serviceWorker.register(relToRoot('sw.js'), { scope: relToRoot('') })
                .then((reg) => {
                    regRef = reg;
                    if (reg.waiting) showUpdateNotice(reg);
                    reg.addEventListener('updatefound', () => {
                        const nw = reg.installing;
                        if (!nw) return;
                        nw.addEventListener('statechange', () => {
                            if (nw.state === 'installed' && navigator.serviceWorker.controller) {
                                showUpdateNotice(reg);
                            }
                        });
                    });
                })
                .catch((err) => {
                    if (packStatus) packStatus.textContent = `Το Service Worker δεν εγκαταστάθηκε (${err?.message || 'σφάλμα'}).`;
                });

            navigator.serviceWorker.addEventListener('controllerchange', () => {
                if (userTriggeredUpdate && !reloading) {
                    reloading = true;
                    window.location.reload();
                }
            });
        }

        if (packBox && packStatus) {
            const renderMeta = async () => {
                let quotaNote = '';
                try {
                    if (navigator.storage?.estimate) {
                        const est = await navigator.storage.estimate();
                        if (est.quota) {
                            const usedMb = ((est.usage || 0) / 1048576).toFixed(1);
                            const quotaMb = (est.quota / 1048576).toFixed(0);
                            quotaNote = ` [Χρήση αποθήκευσης: ${usedMb} MB από ${quotaMb} MB]`;
                        }
                    }
                } catch (e) {}

                try {
                    const meta = window.AthosAccount
                        ? window.AthosAccount.readKey(PACK_META_KEY, null)
                        : JSON.parse(localStorage.getItem(PACK_META_KEY) || 'null');
                    if (meta && meta.count > 0) {
                        const partStr = meta.partial ? ` (μερική επιτυχία: ${meta.count}/${meta.total})` : `${meta.count}/${meta.total || meta.count}`;
                        packStatus.textContent = `Αποθηκευμένο πακέτο εκτός σύνδεσης: ${partStr} πόροι (${meta.at})${meta.idb ? ' · IndexedDB ✓' : ''}${quotaNote}. Ο καιρός και τα πλοία απαιτούν ζωντανή σύνδεση.`;
                        return;
                    }
                } catch (e) {}

                packStatus.textContent = swSupported
                    ? `Επιλέξτε «Αποθήκευση για το προσκύνημά μου» για τοπική διατήρηση Μονών, επαφών, χαρτών & εορτολογίου${quotaNote}.`
                    : 'Η εγκατάσταση εκτός σύνδεσης μέσω Service Worker απαιτεί φόρτωση μέσω HTTPS/HTTP (π.χ. fyleas.github.io).';
            };
            renderMeta();

            packSaveBtn?.addEventListener('click', async () => {
                if (busy) return;
                if (!swSupported) {
                    packStatus.textContent = 'Μη διαθέσιμο σε τοπικό αρχείο (file://) — ενεργοποιείται αυτόματα στο fyleas.github.io.';
                    return;
                }
                busy = true;
                packSaveBtn.disabled = true;
                try {
                    if (navigator.storage?.persist) {
                        await navigator.storage.persist().catch(() => false);
                    }
                    const rootUrl = siteRootUrl();
                    const urls = [
                        '',
                        'index.html',
                        'css/style.css',
                        'js/site.js',
                        'js/athos_live.js',
                        'js/athos_hub.js',
                        'js/athos_location.js',
                        'js/athos_qr.js',
                        'imerologio/index.html',
                        'imerologio/nisteies/index.html',
                        'imerologio/anagnosmata/index.html',
                        'mones/index.html',
                        'odigos/index.html',
                        'odoiporiko/xartes/index.html',
                        'proskynima/index.html',
                        'topothesia/index.html',
                        'anagnostirio/index.html',
                        'data/monasteries.json',
                        'data/relationships.json',
                        'data/athos_places.js',
                        'data/eortologio-gr.js'
                    ].map((p) => new URL(p, rootUrl).href);

                    document.querySelectorAll('[data-plan-moni]:checked').forEach((cb) => {
                        const link = cb.closest('label')?.querySelector('a')?.getAttribute('href');
                        if (link) {
                            try { urls.push(new URL(link, window.location.href).href); } catch (e) {}
                        }
                    });
                    readFollowedIds().forEach((mid) => {
                        urls.push(new URL(`mones/${mid}/index.html`, rootUrl).href);
                    });
                    (window.AthosPlan?.getPlan().placeIds || []).forEach((pid) => {
                        if (/^(moni|skiti)-\d{2}$/.test(pid)) {
                            urls.push(new URL(`mones/${pid}/index.html`, rootUrl).href);
                        }
                    });

                    const uniq = Array.from(new Set(urls));
                    packStatus.textContent = `Αποθήκευση ${uniq.length} πόρων εκτός σύνδεσης…`;

                    // Persist account-scoped Geo/Eortologio/Trip snapshot to IndexedDB
                    const idbOk = await savePackToIdb({
                        updatedAt: new Date().toISOString(),
                        places: window.ATHOS_PLACES?.places || [],
                        eortologio: window.ATHOS_EORTOLOGIO || null,
                        followed: readFollowedIds(),
                        trip: window.AthosPlan ? window.AthosPlan.getPlan() : null
                    });

                    const target = navigator.serviceWorker.controller || regRef?.active;
                    let result = null;
                    if (target) {
                        result = await new Promise((resolve) => {
                            const ch = new MessageChannel();
                            const timer = setTimeout(() => {
                                try { ch.port1.close(); } catch (e) {}
                                resolve({ ok: false, count: 0, total: uniq.length, timedOut: true });
                            }, 15000);
                            ch.port1.onmessage = (ev) => {
                                clearTimeout(timer);
                                try { ch.port1.close(); } catch (e) {}
                                resolve(ev.data || { ok: false, count: 0, total: uniq.length });
                            };
                            target.postMessage({ type: 'CACHE_PACK', urls: uniq }, [ch.port2]);
                        });
                    } else {
                        const cache = await caches.open('athos-pilgrim-pack-v1');
                        let ok = 0;
                        for (const u of uniq) {
                            try {
                                const r = await fetch(u, { cache: 'reload' });
                                if (r.ok) { await cache.put(u, r); ok++; }
                            } catch (e) {}
                        }
                        result = { ok: ok === uniq.length, partial: ok > 0 && ok < uniq.length, count: ok, total: uniq.length };
                    }

                    if (!result || result.count === 0) {
                        if (window.AthosAccount) window.AthosAccount.removeKey(PACK_META_KEY);
                        else try { localStorage.removeItem(PACK_META_KEY); } catch (e) {}
                        packStatus.textContent = result?.timedOut
                            ? 'Η αποθήκευση εκτός σύνδεσης έληξε (timeout). Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
                            : 'Αποτυχία αποθήκευσης εκτός σύνδεσης (0 πόροι αποθηκεύτηκαν).';
                    } else {
                        const stamp = new Date().toLocaleString('el-GR');
                        const metaVal = {
                            count: result.count,
                            total: result.total || uniq.length,
                            partial: Boolean(result.partial),
                            idb: idbOk,
                            at: stamp
                        };
                        if (window.AthosAccount) window.AthosAccount.writeKey(PACK_META_KEY, metaVal);
                        else ctx.safeStorageSet(PACK_META_KEY, JSON.stringify(metaVal));
                        await renderMeta();
                    }
                } catch (e) {
                    packStatus.textContent = 'Δεν κατέστη δυνατή η αποθήκευση εκτός σύνδεσης σε αυτόν τον browser.';
                } finally {
                    busy = false;
                    packSaveBtn.disabled = false;
                }
            });

            packClearBtn?.addEventListener('click', async () => {
                if (busy) return;
                busy = true;
                try {
                    if (window.AthosAccount) window.AthosAccount.removeKey(PACK_META_KEY);
                    else try { localStorage.removeItem(PACK_META_KEY); } catch (e) {}
                    await clearPackFromIdb();
                    const target = navigator.serviceWorker.controller || regRef?.active;
                    if (target) {
                        await new Promise((resolve) => {
                            const ch = new MessageChannel();
                            const timer = setTimeout(() => { try { ch.port1.close(); } catch (e) {} resolve(false); }, 5000);
                            ch.port1.onmessage = () => { clearTimeout(timer); try { ch.port1.close(); } catch (e) {} resolve(true); };
                            target.postMessage({ type: 'CLEAR_PACK' }, [ch.port2]);
                        });
                    } else if ('caches' in window) {
                        await caches.delete('athos-pilgrim-pack-v1').catch(() => false);
                    }
                    await renderMeta();
                } finally {
                    busy = false;
                }
            });
        }
    }

    window.AthosNamedays = {
        resolveCandidates: findNamedayMatches,
        computeConditionalRuleCivil,
        downloadNamedayIcs
    };

    function mountHub() {
        initNamedayFinder();
        initFollowMonasteries();
        initNewsReader();
        initUnifiedSearch();
        initQuickSaveButtons();
    }
    mountHub();
    initServiceWorkerAndOfflinePack();
    if (window.AthosPageNav) window.AthosPageNav.onMount('hub', mountHub);
    else (window.__ATHOS_MOUNTS = window.__ATHOS_MOUNTS || []).push(['hub', mountHub]);
})();
