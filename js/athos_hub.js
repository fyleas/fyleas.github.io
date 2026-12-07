/* ===== Ενοποίηση Υπηρεσιών, Ενιαία Αναζήτηση, Ονομαστικό Εορτολόγιο, Νέα, Παρακολούθηση Μονών & Offline ===== */
(function () {
    'use strict';

    const ctx = window.AthosContext;
    const lib = window.AthosLibrary;
    if (!ctx) return;

    const qs = (sel) => document.querySelector(sel);
    let hubAbort = null;
    let swRegistered = false;
    let swRegRef = null;

    function createEl(tag, cls, text) {
        const el = document.createElement(tag);
        if (cls) el.className = cls;
        if (text !== undefined) el.textContent = text;
        return el;
    }

    function normGr(str) {
        return String(str || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f\u1ab0-\u1aff\u1dc0-\u1dff]/g, '')
            .toLowerCase()
            .replace(/ς/g, 'σ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function normalizeEl(str) {
        return normGr(str);
    }

    function haversineKm(lat1, lon1, lat2, lon2) {
        const R = 6371;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
            + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180)
            * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    const SAINT_ALIASES = {
        γιωργοσ: 'γεωργιοσ', γεωργια: 'γεωργιοσ', george: 'γεωργιοσ', georgios: 'γεωργιοσ',
        δημητρησ: 'δημητριοσ', δημητρα: 'δημητριοσ', dimitris: 'δημητριοσ',
        γιαννησ: 'ιωαννου', ιωαννα: 'ιωαννου', john: 'ιωαννου',
        κωστασ: 'κωνσταντινοσ', κωνσταντινα: 'κωνσταντινοσ', costas: 'κωνσταντινοσ',
        νικοσ: 'νικολαοσ', νικολετα: 'νικολαοσ', nick: 'νικολαοσ', nicholas: 'νικολαοσ',
        βασιλησ: 'βασιλειοσ', βασιλικη: 'βασιλειοσ',
        αντωνησ: 'αντωνιοσ', αντωνια: 'αντωνιοσ',
        θανασησ: 'αθανασιοσ', αθανασια: 'αθανασιοσ',
        σπυροσ: 'σπυριδων', παναγιωτησ: 'θεοτοκου', παναγιωτα: 'θεοτοκου', μαρια: 'θεοτοκου', maria: 'θεοτοκου',
        χρηστοσ: ['γεννησισ του κυριου', 'χριστουγενν'], χριστινα: 'χριστινα', ελενη: 'ελενησ', κατερινα: 'αικατερινησ',
        μιχαλησ: 'μιχαηλ', αγγελοσ: 'αρχιστρατηγων', παυλοσ: 'παυλου', πετροσ: 'πετρου'
    };

    function greekStems(nq) {
        const aliasVal = SAINT_ALIASES[nq];
        const hasAlias = Boolean(aliasVal);
        const mappedList = Array.isArray(aliasVal) ? aliasVal : [aliasVal || nq];
        const stems = [nq, ...mappedList];
        const stemSources = hasAlias ? mappedList : [nq];
        stemSources.forEach((w) => {
            if (w.length >= 5) {
                let st = '';
                if (w.endsWith('οσ') || w.endsWith('ου') || w.endsWith('ων')) st = w.slice(0, -2);
                else if (w.endsWith('ασ') || w.endsWith('ησ') || w.endsWith('α') || w.endsWith('η')) st = w.slice(0, -1);
                if (st.length >= 4) stems.push(st);
            }
        });
        return Array.from(new Set(stems)).filter((s) => s.length >= 3);
    }

    function matchGreekQuery(hayRaw, queryRaw) {
        const hay = normGr(hayRaw);
        const q = normGr(queryRaw);
        if (!q) return true;
        if (greekStems(q).some((st) => hay.includes(st))) return true;
        const words = q.split(/\s+/).filter((w) => w.length >= 2);
        if (words.length > 1) {
            return words.every((w) => greekStems(w).some((st) => hay.includes(st)));
        }
        return false;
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
                /* Domain action: feast-add replaces generic save */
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
        if (window.AthosAccount && !window.AthosAccount.requireAuth('follow-monastery')) {
            return false;
        }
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
        let wasConnected = false;
        const cleanup = () => {
            window.removeEventListener('athos:follows-updated', sync);
        };
        const sync = () => {
            if (btn.isConnected) wasConnected = true;
            else if (wasConnected) { cleanup(); return; }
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
        window.addEventListener('athos:follows-updated', sync, hubAbort ? { signal: hubAbort.signal } : undefined);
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
        let wasConnected = false;
        let unsubPlan = null;
        const sync = () => {
            if (btn.isConnected) wasConnected = true;
            else if (wasConnected) {
                if (typeof unsubPlan === 'function') { unsubPlan(); unsubPlan = null; }
                return;
            }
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
        if (plan) {
            unsubPlan = plan.subscribe(sync);
            if (hubAbort && typeof unsubPlan === 'function') {
                hubAbort.signal.addEventListener('abort', () => {
                    if (typeof unsubPlan === 'function') { unsubPlan(); unsubPlan = null; }
                }, { once: true });
            }
        }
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
            /* Generic save removed — monastery cards already have Follow + Trip + Map */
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
                const res = await fetch(relToRoot('data/monasteries.json'), hubAbort ? { signal: hubAbort.signal } : undefined);
                if (hubAbort?.signal?.aborted) return;
                if (res.ok) monData = await res.json();
            } catch (e) {
                if (e?.name === 'AbortError') return;
            }
            if (hubAbort?.signal?.aborted) return;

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
                /* Generic save removed — followed dashboard already has Follow + page link */
                card.append(act);
                panel.append(card);
            });
        }

        window.addEventListener('athos:follows-updated', renderFollowedDashboard, hubAbort ? { signal: hubAbort.signal } : undefined);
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
        let sourcesInitialized = false;
        let newsPayload = window.ATHOS_NEWS || null;

        function initEnabledSources() {
            const savedList = window.AthosCore?.readPrefs?.()?.filters?.newsSources;
            if (Array.isArray(savedList)) {
                enabledSources = new Set(savedList.map(String));
                sourcesInitialized = true;
                return;
            }
            if (newsPayload?.sources) {
                enabledSources = new Set(newsPayload.sources.filter((s) => s.ok && !s.needsReview && s.count > 0).map((s) => s.id));
                sourcesInitialized = true;
            }
        }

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
            if (window.AthosAccount && !window.AthosAccount.isSignedIn()) return;
            const set = getReadSet();
            set.add(id);
            const arr = Array.from(set).slice(-120);
            if (window.AthosAccount) window.AthosAccount.writeKey(READ_KEY, arr, 'follows');
            else ctx.safeStorageSet(READ_KEY, JSON.stringify(arr));
        }

        function renderSourceChecks() {
            if (!sourceBox || !newsPayload?.sources) return;
            if (!sourcesInitialized) initEnabledSources();
            sourceBox.replaceChildren();
            newsPayload.sources.forEach((s) => {
                if (!s.ok) return;
                const lbl = document.createElement('label');
                lbl.className = 'news-source-chk';
                const cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.checked = enabledSources.has(s.id);
                cb.addEventListener('change', () => {
                    sourcesInitialized = true;
                    if (cb.checked) enabledSources.add(s.id);
                    else enabledSources.delete(s.id);
                    if (window.AthosCore?.savePrefs) {
                        const p = window.AthosCore.readPrefs();
                        window.AthosCore.savePrefs({ ...p, filters: { ...(p.filters || {}), newsSources: Array.from(enabledSources) } });
                    }
                    renderItems();
                });
                const span = createEl('span', '', `${s.name} (${s.count})${s.needsReview ? ' · προαιρετική' : ''}`);
                lbl.append(cb, ' ', span);
                sourceBox.append(lbl);
            });
        }

        const prefsFilter = window.AthosCore?.readPrefs?.()?.filters;
        if (unreadToggle && prefsFilter && typeof prefsFilter.newsUnreadOnly === 'boolean') {
            unreadToggle.checked = prefsFilter.newsUnreadOnly;
        }
        let markAllBtn = qs('#newsMarkAllReadBtn');
        if (!markAllBtn && unreadToggle?.parentElement?.parentElement) {
            markAllBtn = createEl('button', 'control-btn', 'Όλα αναγνωσμένα');
            markAllBtn.type = 'button';
            markAllBtn.id = 'newsMarkAllReadBtn';
            markAllBtn.style.marginLeft = '0.5rem';
            unreadToggle.parentElement.parentElement.append(markAllBtn);
        }

        function getFilteredItems(readSet) {
            const onlyUnread = Boolean(unreadToggle?.checked);
            return (newsPayload?.items || []).filter((it) => {
                if (sourcesInitialized && !enabledSources.has(it.sourceId)) return false;
                if (activeTopic !== 'all' && it.topic !== activeTopic) return false;
                if (onlyUnread && readSet.has(it.id)) return false;
                return true;
            });
        }

        if (markAllBtn && !markAllBtn.dataset.bound) {
            markAllBtn.dataset.bound = '1';
            markAllBtn.addEventListener('click', () => {
                if (!newsPayload) return;
                const readSet = getReadSet();
                getFilteredItems(readSet).forEach((it) => readSet.add(it.id));
                const arr = Array.from(readSet).slice(-120);
                if (window.AthosAccount) window.AthosAccount.writeKey(READ_KEY, arr, 'follows');
                else ctx.safeStorageSet(READ_KEY, JSON.stringify(arr));
                renderItems();
            });
        }

        function renderItems() {
            if (!newsPayload) return;
            const readSet = getReadSet();
            const filtered = getFilteredItems(readSet);
            const allMatchingTopicAndSource = (newsPayload.items || []).filter((it) => {
                if (sourcesInitialized && !enabledSources.has(it.sourceId)) return false;
                if (activeTopic !== 'all' && it.topic !== activeTopic) return false;
                return true;
            });
            const unreadCount = allMatchingTopicAndSource.filter((it) => !readSet.has(it.id)).length;

            const dtStr = newsPayload.generatedAt
                ? new Date(newsPayload.generatedAt).toLocaleString('el-GR', { timeZone: 'Europe/Athens' })
                : '—';
            if (statusEl) {
                statusEl.textContent = `Συγκέντρωση ${filtered.length} άρθρων (${unreadCount} νέα / μη αναγνωσμένα · χωρίς διπλές εγγραφές) · Τελευταία ενημέρωση ειδήσεων: ${dtStr}.`;
            }

            listEl.replaceChildren();
            if (!filtered.length) {
                listEl.append(createEl('p', 'live-note', 'Δεν βρέθηκαν άρθρα με τα επιλεγμένα φίλτρα.'));
                return;
            }
            const cleanSnippet = (raw) => String(raw || '')
                .replace(/\[\/?(?:caption|gallery|embed|video|audio|playlist|vc_[^\]]*|wp_[^\]]*|su_[^\]]*)(?:\s+[^\]]*)?\]/gi, ' ')
                .replace(/<[^>]+>/g, ' ')
                .replace(/\s+/g, ' ')
                .trim();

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
                a.textContent = cleanSnippet(it.title);
                a.addEventListener('click', () => {
                    markRead(it.id);
                    card.classList.add('is-read');
                });
                h3.append(a);
                card.append(h3);

                const cleanEx = cleanSnippet(it.excerpt);
                if (cleanEx) card.append(createEl('p', 'muted-sub', cleanEx));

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

                /* Generic save removed — news items have direct link + source follow */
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
        unreadToggle?.addEventListener('change', () => {
            if (window.AthosCore?.readPrefs && window.AthosCore?.savePrefs) {
                const curP = window.AthosCore.readPrefs();
                curP.filters = { ...(curP.filters || {}), newsUnreadOnly: Boolean(unreadToggle.checked) };
                window.AthosCore.savePrefs(curP);
            }
            renderItems();
        });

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
            initEnabledSources();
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

        let activeCat = 'all';
        let extResults = [];
        let extAbort = null;
        let searchSeq = 0;
        let extErrorNote = '';
        const sig = hubAbort ? { signal: hubAbort.signal } : undefined;
        if (hubAbort) {
            hubAbort.signal.addEventListener('abort', () => {
                searchSeq++;
                if (extAbort) { extAbort.abort(); extAbort = null; }
            }, { once: true });
        }

        function safeExternalUrl(rawUrl) {
            try {
                const u = new URL(String(rawUrl || '').trim(), window.location.href);
                return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : '';
            } catch (e) {
                return '';
            }
        }

        try {
            if (input) {
                const p = new URLSearchParams(window.location.search);
                const qParam = p.get('q');
                if (qParam) input.value = qParam;
            }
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

            // 3. Athonite Glossary Terms
            const glossMatches = ATHOS_GLOSSARY.filter((g) => matchGreekQuery(`${g.term} ${g.def}`, qRaw))
                .map((g) => ({
                    id: `gl-${g.id}`,
                    title: `${g.term} — Αγιορείτικο Λεξικό`,
                    desc: g.def,
                    url: g.url || 'odigos/index.html#athosGlossaryBox',
                    cat: 'Λεξικό Όρων Άθωνα'
                }));
            if (glossMatches.length) groups.push({ key: 'glossary', title: 'Αγιορείτικο Λεξικό Όρων', items: glossMatches });

            // 3. Spiritual Posts, Prayers & Videos
            const spMatches = (idx?.spiritual || []).filter((s) => matchGreekQuery(`${s.title} ${s.desc}`, qRaw));
            if (spMatches.length) groups.push({ key: 'spiritual', title: 'Πνευματικός Λόγος, Ύμνοι & Βίντεο', items: spMatches });

            // 4. Photos & Iconography
            const phMatches = (idx?.photos || []).filter((p) => matchGreekQuery(`${p.title} ${p.desc}`, qRaw));
            if (phMatches.length) groups.push({ key: 'photos', title: 'Φωτογραφίες, Αγιογραφίες & Χάρτες', items: phMatches });

            // 5. News Articles
            const newsMatches = (window.ATHOS_NEWS?.items || []).filter((n) => matchGreekQuery(`${n.title} ${n.excerpt} ${n.sourceName}`, qRaw))
                .map((n) => ({ id: `nw-${n.id}`, title: n.title, desc: `${n.sourceName} · ${n.topic}`, url: n.url, external: true, cat: 'Επικαιρότητα' }));
            if (newsMatches.length) groups.push({ key: 'news', title: 'Εκκλησιαστικές Ειδήσεις', items: newsMatches });

            // 6. Pages & Routes
            const pageMatches = (idx?.pages || []).filter((pg) => matchGreekQuery(`${pg.title} ${pg.desc}`, qRaw));
            if (pageMatches.length) groups.push({ key: 'pages', title: 'Ενότητες Ιστοσελίδας', items: pageMatches });

            return groups;
        }

        const ATHOS_GLOSSARY = [
            { id: 'diamonitirio', term: 'Διαμονητήριο', def: 'Η υποχρεωτική γραπτή άδεια εισόδου και διαμονής προσκυνητών στο Άγιον Όρος (συνήθως 4 ημέρες / 3 διανυκτερεύσεις).', url: 'odigos/index.html#pilgrimOfficeApp' },
            { id: 'avaton', term: 'Άβατον', def: 'Ο αρχαίος κανονισμός απαγόρευσης εισόδου γυναικών στη χερσόνησο του Άθωνα.', url: 'index.html#homeSectionC' },
            { id: 'arhontariki', term: 'Αρχονταρίκι', def: 'Ο χώρος υποδοχής, κεράσματος (λουκούμι, νερό, καφές) και συνεννόησης φιλοξενίας σε κάθε Ιερά Μονή.', url: 'mones/index.html' },
            { id: 'katholiko', term: 'Καθολικό', def: 'Ο κεντρικός ναός κάθε Μονής ή Σκήτης, αφιερωμένος στην κύρια πανήγυρή της.', url: 'agion-oros/index.html' },
            { id: 'trapeza', term: 'Τράπεζα', def: 'Η μοναστηριακή τραπεζαρία όπου γευματίζουν μαζί οι πατέρες και οι προσκυνητές με ακρόαση αγιολογικού αναγνώσματος.', url: 'index.html#homeSectionH' },
            { id: 'skiti', term: 'Σκήτη', def: 'Εξαρτημένος μοναστικός οικισμός υπαγόμενος σε μία από τις 20 κυρίαρχες Ιερές Μονές (κοινοβιακή ή ιδιόρρυθμη).', url: 'mones/index.html' },
            { id: 'kelli', term: 'Κελλί / Καλύβα', def: 'Μικρά εξαρτήματα υπαγόμενα σε κυρίαρχες Μονές όπου ζουν συνήθως ολιγομελείς συνοδείες γερόντων.', url: 'agion-oros/index.html' },
            { id: 'protato', term: 'Πρωτάτο & Ιερά Επιστασία', def: 'Το κεντρικό διοικητικό όργανο της Αθωνικής Πολιτείας στις Καρυές· στον ναό του Πρωτάτου φυλάσσεται η εικόνα «Άξιον Εστίν».', url: 'index.html#homeSectionB' },
            { id: 'agrypnia', term: 'Αγρυπνία', def: 'Ολονύκτια ακολουθία μεγάλων εορτών και πανηγύρεων που διαρκεί από το εσπέρας έως τις πρωινές ώρες.', url: 'akolouthies/index.html' },
            { id: 'xerophagia', term: 'Ξηροφαγία', def: 'Αυστηρή νηστεία χωρίς λάδι, κρασί, γαλακτοκομικά και ψάρι — συνήθως ψωμί, όσπρια νερόβραστα, φρούτα και ξηροί καρποί.', url: 'imerologio/nisteies/index.html' },
            { id: 'katalysi', term: 'Κατάλυση (οίνου/ελαίου ή ιχθύος)', def: 'Επιτρεπόμενη άρση μέρους της νηστείας σε δεσποτικές, θεομητορικές ή μεγάλες εορτές βάσει τυπικού.', url: 'imerologio/nisteies/index.html' },
            { id: 'ivyritiki', term: 'Ιβηρίτικη & Βυζαντινή Ώρα', def: 'Παραδοσιακές αγιορείτικες ωρομετρήσεις με αφετηρία τη δύση του ηλίου (Βυζαντινή 00:00) ή την ανατολή (Ιβηρίτικη ~00:00).', url: 'ora-athonos/index.html' },
            { id: 'apodeipno', term: 'Απόδειπνο', def: 'Η βραδινή ακολουθία μετά την τράπεζα, συχνά με τους Χαιρετισμούς της Θεοτόκου και προσκύνηση ιερών λειψάνων.', url: 'imerologio/anagnosmata/index.html' }
        ];

        const RECIPE_INTENT_INDEX = [
            { id: 'rec-1', title: 'Φασολάδα Αλάδωτη', ings: ['φασολ', 'σελιν', 'καροτ', 'ντοματ'], fastTags: ['aladora', 'ladera'], desc: 'Αλάδωτη · ~55′ (κατάλληλη και σε ξηροφαγία)' },
            { id: 'rec-2', title: 'Μοναστηριακά Ρεβίθια Φούρνου', ings: ['ρεβιθ', 'λεμον', 'ελαιολαδ'], fastTags: ['ladera'], desc: 'Κατάλυση οίνου & ελαίου · ~90′' },
            { id: 'rec-3', title: 'Ταχινόσουπα Αγιορείτικη', ings: ['ταχιν', 'ρυζ', 'κριθαρακ', 'λεμον'], fastTags: ['aladora', 'ladera'], desc: 'Αλάδωτο · ~25′' },
            { id: 'rec-4', title: 'Μπακαλιάρος Πλακί', ings: ['μπακαλιαρ', 'ψαρ', 'πατατ'], fastTags: ['fish'], desc: 'Κατάλυση ιχθύος · ~60′' },
            { id: 'rec-5', title: 'Αγιορείτικη Ψαρόσουπα', ings: ['ψαρ', 'πατατ', 'καροτ'], fastTags: ['fish'], desc: 'Κατάλυση ιχθύος · ~50′' },
            { id: 'rec-6', title: 'Χαλβάς με Ταχίνι & Μέλι', ings: ['ταχιν', 'μελ', 'καρυδ', 'χαλβ', 'σιμιγδαλ'], fastTags: ['aladora', 'sweets'], desc: 'Αλάδωτο γλυκό · ~30′' },
            { id: 'rec-7', title: 'Φακές Μοναστηριακές Αλάδωτες', ings: ['φακ', 'ντοματ', 'κρεμμυδ'], fastTags: ['aladora', 'ladera'], desc: 'Αλάδωτο / ξηροφαγία · ~40′' },
            { id: 'rec-8', title: 'Ρύζι με Μανιτάρια', ings: ['ρυζ', 'μανιταρ'], fastTags: ['ladera'], desc: 'Κατάλυση οίνου & ελαίου · ~30′' },
            { id: 'rec-9', title: 'Πατάτες Λεμονάτες Φούρνου', ings: ['πατατ', 'λεμον'], fastTags: ['ladera'], desc: 'Κατάλυση οίνου & ελαίου · ~50′' },
            { id: 'rec-10', title: 'Σπανακόρυζο Μοναστηριακό', ings: ['σπανακ', 'ρυζ'], fastTags: ['ladera'], desc: 'Κατάλυση οίνου & ελαίου · ~35′' },
            { id: 'rec-11', title: 'Καλαμάρι / Χταπόδι με Ρύζι', ings: ['καλαμαρ', 'χταποδ', 'θαλασσιν', 'ρυζ'], fastTags: ['shellfish', 'ladera'], desc: 'Αλάδωτο / Μαλάκια · ~45′' },
            { id: 'rec-12', title: 'Σαλάτα Εποχής & Ελιές', ings: ['σαλατ', 'ελι', 'παξιμαδ'], fastTags: ['aladora', 'ladera'], desc: 'Αλάδωτη ξηροφαγία · ~20′' }
        ];

        const GR_MONTHS = [
            { mm: '01', label: 'Ιανουάριος', keys: ['ιανουαριοσ', 'ιανουαριου', 'γεναρησ', 'γεναρη'] },
            { mm: '02', label: 'Φεβρουάριος', keys: ['φεβρουαριοσ', 'φεβρουαριου', 'φλεβαρησ', 'φλεβαρη'] },
            { mm: '03', label: 'Μάρτιος', keys: ['μαρτιοσ', 'μαρτιου', 'μαρτησ', 'μαρτη'] },
            { mm: '04', label: 'Απρίλιος', keys: ['απριλιοσ', 'απριλιου', 'απριλησ', 'απριλη'] },
            { mm: '05', label: 'Μάιος', keys: ['μαιοσ', 'μαιου', 'μαησ', 'μαη'] },
            { mm: '06', label: 'Ιούνιος', keys: ['ιουνιοσ', 'ιουνιου', 'ιουνησ', 'ιουνη'] },
            { mm: '07', label: 'Ιούλιος', keys: ['ιουλιοσ', 'ιουλιου', 'ιουλησ', 'ιουλη'] },
            { mm: '08', label: 'Αύγουστος', keys: ['αυγουστοσ', 'αυγουστου'] },
            { mm: '09', label: 'Σεπτέμβριος', keys: ['σεπτεμβριοσ', 'σεπτεμβριου', 'σεπτεμβρησ', 'σεπτεμβρη'] },
            { mm: '10', label: 'Οκτώβριος', keys: ['οκτωβριοσ', 'οκτωβριου', 'οκτωβρησ', 'οκτωβρη'] },
            { mm: '11', label: 'Νοέμβριος', keys: ['νοεμβριοσ', 'νοεμβριου', 'νοεμβρησ', 'νοεμβρη'] },
            { mm: '12', label: 'Δεκέμβριος', keys: ['δεκεμβριοσ', 'δεκεμβριου', 'δεκεμβρησ', 'δεκεμβρη'] }
        ];

        function detectSearchIntents(rawQuery) {
            const raw = String(rawQuery || '').trim();
            const qNorm = normGr(raw);
            const intents = [];
            const idx = window.ATHOS_SEARCH_INDEX;
            const places = window.ATHOS_PLACES?.places || [];
            const todayK = ctx.athensDateKey(new Date());
            const curYear = Number(todayK.slice(0, 4));

            // Intent 1: Πανηγύρεις / Εορτές ανά μήνα («πανηγύρεις Ιουνίου», «εορτές Αυγούστου», «γιορτές Δεκεμβρίου»)
            const matchedMonth = GR_MONTHS.find((m) => m.keys.some((k) => new RegExp(`(?:^|\\s)${k}(?:\\s|$)`).test(qNorm)));
            if (matchedMonth && /(πανηγυρ|εορτ|γιορτ|μνημ)/.test(qNorm)) {
                const mmPrefix = `${matchedMonth.mm}-`;
                const edges = window.ATHOS_RELATIONSHIPS?.edges || [];
                const seenFeast = new Set();

                edges.forEach((e) => {
                    const fKey = (e.feastNew && e.feastNew.startsWith(mmPrefix)) ? e.feastNew
                        : (e.feastJulian && e.feastJulian.startsWith(mmPrefix)) ? e.feastJulian : '';
                    if (!fKey) return;
                    const sig = `${e.targetId || e.targetName}|${fKey}`;
                    if (seenFeast.has(sig)) return;
                    seenFeast.add(sig);
                    const civilDate = `${curYear}-${fKey}`;
                    intents.push({
                        id: `int-mf-${sig}`,
                        title: `${e.targetName} — ${e.saintName} (${fKey.slice(3)}/${matchedMonth.mm})`,
                        desc: `Πανήγυρη Μονής · ${e.feastJulian ? `Παλαιό: ${e.feastJulian.slice(3)}/${e.feastJulian.slice(0, 2)}` : matchedMonth.label}`,
                        url: `imerologio/index.html?date=${civilDate}`,
                        cat: `Πανηγύρεις · ${matchedMonth.label}`
                    });
                });

                const fixed = window.ATHOS_EORTOLOGIO?.fixed || {};
                const majorEntries = [];
                Object.keys(fixed).sort().forEach((mmdd) => {
                    if (!mmdd.startsWith(mmPrefix)) return;
                    const list = fixed[mmdd] || [];
                    const major = list.find((s) => !String(s).startsWith('Εορτή:')) || list[0];
                    if (major) majorEntries.push({ mmdd, title: major, isMajor: !String(major).startsWith('Εορτή:') });
                });
                const prioritized = majorEntries.filter((x) => x.isMajor);
                (prioritized.length ? prioritized : majorEntries).slice(0, 6).forEach((fe) => {
                    const civilDate = `${curYear}-${fe.mmdd}`;
                    intents.push({
                        id: `int-cal-${fe.mmdd}`,
                        title: `${fe.title} (${fe.mmdd.slice(3)}/${matchedMonth.mm})`,
                        desc: `Μεγάλη Εορτή ${matchedMonth.label} · Άνοιγμα Ημερολογίου`,
                        url: `imerologio/index.html?date=${civilDate}`,
                        cat: `Εορτολόγιο · ${matchedMonth.label}`
                    });
                });
            }

            // Intent 2: Nameday questions («πότε γιορτάζει ...», «γιορτή ...»)
            if (!matchedMonth) {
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
            }

            // Intent 3: Μονές κοντά σε τόπο («μονές κοντά στις Καρυές», «κοντά στη Δάφνη», «κοντά στην Ουρανούπολη»)
            if (/(κοντα|πλησιον|διπλα)/.test(qNorm) && places.length) {
                const ANCHORS = [
                    { id: 'karyes', name: 'Καρυές', lat: 40.2572, lon: 24.245, rx: /καρυ|πρωτατ/ },
                    { id: 'dafni', name: 'Δάφνη', lat: 40.2144, lon: 24.2194, rx: /δαφν/ },
                    { id: 'ouranoupoli', name: 'Ουρανούπολη', lat: 40.3261, lon: 23.9806, rx: /ουρανουπολ/ },
                    { id: 'ierissos', name: 'Ιερισσός', lat: 40.3992, lon: 23.8764, rx: /ιερισσ/ },
                    { id: 'summit', name: 'Κορυφή Άθωνα', lat: 40.1572, lon: 24.3264, rx: /κορυφ|αθων/ }
                ];
                let anchor = ANCHORS.find((a) => a.rx.test(qNorm));
                if (!anchor) {
                    const matchedPlace = places.find((p) => {
                        const pn = normGr(p.name);
                        return pn.length >= 4 && qNorm.includes(pn.slice(0, Math.min(6, pn.length)));
                    });
                    if (matchedPlace) anchor = matchedPlace;
                }
                if (anchor) {
                    const nearest = places
                        .filter((p) => p.id !== anchor.id && (p.kind === 'monastery' || p.kind === 'skete') && typeof p.lat === 'number' && typeof p.lon === 'number')
                        .map((p) => ({ place: p, distKm: haversineKm(anchor.lat, anchor.lon, p.lat, p.lon) }))
                        .sort((a, b) => a.distKm - b.distKm)
                        .slice(0, 5);
                    nearest.forEach(({ place: pl, distKm }) => {
                        intents.push({
                            id: `int-near-${anchor.id}-${pl.id}`,
                            title: `${pl.name} — ~${distKm.toFixed(1)} χλμ (ενδεικτικά)`,
                            desc: `Απόσταση σε ευθεία γραμμή από ${anchor.name} (ενδεικτικά) · ${pl.desc || ''}`,
                            url: `topothesia/index.html?place=${encodeURIComponent(pl.id)}#locationApp`,
                            cat: `Πλησιέστερες Μονές · ${anchor.name}`
                        });
                    });
                }
            }

            // Intent 4: Τηλέφωνο / Email Μονής («τηλέφωνο Ιβήρων», «email Βατοπεδίου»)
            if (/(τηλεφων|τηλ|επικοινων|email|αρχονταρικ)/.test(qNorm)) {
                const TEL_STOPS = new Set([
                    'τηλεφωνο', 'τηλεφωνα', 'τηλ', 'επικοινωνια', 'email', 'αρχονταρικι',
                    'μονησ', 'μονη', 'ιερασ', 'ιερα', 'ι', 'μ', 'σκητησ', 'σκητη',
                    'του', 'τησ', 'των', 'στο', 'στη', 'στην', 'για', 'ποιο', 'ειναι', 'το', 'τη'
                ]);
                const monTerm = qNorm.split(/\s+/).filter((w) => w && !TEL_STOPS.has(w)).join(' ').trim();
                if (monTerm.length >= 2) {
                    const mergedById = new Map();
                    (idx?.monasteries || []).forEach((m) => mergedById.set(m.id, { ...m }));
                    places.forEach((p) => {
                        if (p.kind !== 'monastery' && p.kind !== 'skete') return;
                        const prev = mergedById.get(p.id) || {};
                        mergedById.set(p.id, {
                            ...prev,
                            id: p.id,
                            name: p.name || prev.name,
                            desc: p.desc || prev.desc,
                            tel: p.tel || prev.tel || '',
                            telephone: prev.telephone || (p.tel ? `+30${String(p.tel).replace(/\s+/g, '')}` : ''),
                            email: p.email || prev.email || '',
                            url: p.url || prev.url || 'mones/index.html'
                        });
                    });
                    Array.from(mergedById.values())
                        .filter((m) => matchGreekQuery(`${m.name} ${m.desc || ''}`, monTerm))
                        .slice(0, 4)
                        .forEach((m) => {
                            intents.push({
                                id: `int-tel-${m.id}`,
                                title: `${m.name} — ${m.tel || m.email || 'Αρχονταρίκι'}`,
                                desc: `${m.email ? `Email: ${m.email} · ` : ''}${m.desc || ''}`,
                                url: m.url,
                                tel: m.tel || '',
                                telephone: m.telephone || '',
                                email: m.email || '',
                                cat: 'Άμεση Ενέργεια · Επικοινωνία Μονής'
                            });
                        });
                }
            }

            // Intent 5: Νηστεία («νηστεία», «νηστεία σήμερα», «τι νηστεία έχουμε αύριο», «νηστεία 2026-12-06»)
            if (/(?:^|\s)νηστει/.test(qNorm)) {
                let targetK = todayK;
                if (/αυριο/.test(qNorm)) targetK = ctx.shiftCivilKey(todayK, 1);
                else if (/μεθαυριο/.test(qNorm)) targetK = ctx.shiftCivilKey(todayK, 2);
                else if (/χθεσ|εχθεσ/.test(qNorm)) targetK = ctx.shiftCivilKey(todayK, -1);
                else {
                    const isoM = qNorm.match(/(\d{4})-(\d{2})-(\d{2})/);
                    const grM = qNorm.match(/(\d{1,2})[/.\-](\d{1,2})(?:[/.\-](\d{2,4}))?/);
                    if (isoM && ctx.isValidDateKey(isoM[0])) targetK = isoM[0];
                    else if (grM) {
                        const yr = grM[3] ? (grM[3].length === 2 ? 2000 + Number(grM[3]) : Number(grM[3])) : curYear;
                        const cand = `${yr}-${String(grM[2]).padStart(2, '0')}-${String(grM[1]).padStart(2, '0')}`;
                        if (ctx.isValidDateKey(cand)) targetK = cand;
                    }
                }
                intents.push({
                    id: `int-fast-${targetK}`,
                    title: `Έλεγχος Νηστείας (${ctx.formatGreekDate(targetK, true)})`,
                    desc: 'Προβολή βαθμίδας νηστείας Παλαιού (Αγιορείτικου) & Νέου ημερολογίου.',
                    url: `imerologio/index.html?date=${targetK}`,
                    cat: 'Άμεση Απάντηση · Νηστειολόγιο',
                    _liveFastDate: targetK
                });
                intents.push({
                    id: 'int-fast-guide',
                    title: 'Νηστειολόγιο & Τυπικό Νηστειών',
                    desc: 'Πλήρης οδηγός νηστειών του έτους, καταλύσεις και αγιορείτικο τυπικό.',
                    url: 'imerologio/nisteies/index.html',
                    cat: 'Άμεση Ενέργεια · Νηστειολόγιο'
                });
            }

            // Intent 6: Βιβλικά χωρία («Ιωάννης 1:1», «Ματθαίος 5:3», «Ασώτου», «Σαμαρείτη»)
            if (typeof ctx.queryReverseReadings === 'function') {
                const readHits = ctx.queryReverseReadings(raw, curYear).slice(0, 3);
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
            const bibleRef = qNorm.match(/(ματθ|μαρκ|λουκ|ιωαν|πραξ|ρωμ|κορ|γαλ|εφεσ|φιλ|κολ|θεσ|τιμ|τιτ|εβρ|ιακ|πετρ|ιουδ|αποκ)\S*\s*\d{1,2}[:.]\d{1,3}/);
            if (bibleRef && !intents.some((x) => x.id.startsWith('int-read-'))) {
                intents.push({
                    id: 'int-evg-1904',
                    title: `Μελέτη Περικοπής 1904: «${raw}»`,
                    desc: 'Άνοιγμα στο Διαδραστικό Ευαγγέλιο (Πατριαρχικό Κείμενο Κωνσταντινουπόλεως 1904).',
                    url: `evangelio/index.html?q=${encodeURIComponent(raw)}`,
                    cat: 'Άμεση Ενέργεια · Πατριαρχικό Κείμενο 1904'
                });
            }

            // Intent 7: Ακολουθίες / Ναοί («ακολουθίες», «ναοί ...», «εκκλησίες ...», «θεία λειτουργία ...»)
            if (/(ναοι|ναοσ|εκκλησι|λειτουργια|ακολουθι)/.test(qNorm)) {
                const place = raw.replace(/^(που εχει|ναοι|ναοσ|εκκλησιεσ|εκκλησια|θεια λειτουργια|ακολουθιεσ|ακολουθια|στη|στην|στο|σε)\s+/gi, '').trim();
                intents.push({
                    id: 'int-parish',
                    title: `Ακολουθίες, Ναοί & Ωράρια${place && !/^(ακολουθι|ναο|εκκλησ)/i.test(normGr(place)) ? ` (${place})` : ''}`,
                    desc: 'Κοντινοί Ορθόδοξοι ναοί, πρόγραμμα ενορίας & επίσημες μεταδόσεις Ακολουθιών.',
                    url: 'akolouthies/index.html',
                    cat: 'Άμεση Ενέργεια · Ακολουθίες & Ναοί'
                });
            }

            // Intent 8: Πανηγύρεις κατά τη διάρκεια του προγραμματισμένου προσκυνήματός μου
            if (/(προσκυνημ|ταξιδ|οσο ειμαι|οταν παω|διαρκεια).*(γιορτ|εορτ|πανηγυρ)|(γιορτ|εορτ|πανηγυρ).*(προσκυνημ|ταξιδ|διαρκεια)/.test(qNorm)) {
                const trip = window.AthosPlan?.getPlan?.();
                if (trip && trip.arrival && trip.departure && window.AthosCompanion?.findFeastsInRange) {
                    const hits = window.AthosCompanion.findFeastsInRange(trip.arrival, trip.departure, null);
                    if (hits.length) {
                        hits.slice(0, 6).forEach((h, idxH) => {
                            intents.push({
                                id: `int-trip-feast-${idxH}-${h.placeId}`,
                                title: `${h.placeName} — ${h.saintName} (${ctx.formatGreekDate(h.civilDate, false)})`,
                                desc: 'Πανήγυρη εντός του προγραμματισμένου σας προσκυνήματος.',
                                url: `mones/${h.placeId || 'moni-01'}/index.html`,
                                cat: 'Άμεση Απάντηση · Εορτές'
                            });
                        });
                    } else {
                        intents.push({
                            id: 'int-trip-feast-none',
                            title: `Δεν βρέθηκε κύρια πανήγυρη (${trip.arrival} – ${trip.departure})`,
                            desc: 'Προβολή όλων των εορτών στο Εκκλησιαστικό Ημερολόγιο.',
                            url: 'imerologio/eortes/index.html',
                            cat: 'Άμεση Απάντηση · Εορτές'
                        });
                    }
                } else {
                    intents.push({
                        id: 'int-trip-feast-set',
                        title: 'Δείτε τις πανηγύρεις των Ιερών Μονών',
                        desc: 'Αναλυτικό εορτολόγιο και πανηγύρεις όλων των Ιερών Μονών και Σκητών.',
                        url: 'imerologio/eortes/index.html',
                        cat: 'Εορτολόγιο & Πανηγύρεις'
                    });
                }
            }

            // Intent 9: Μονές που δεν έχω επισκεφθεί ακόμα
            if (/(δεν εχω επισκεφ|απομεν|δεν πηγα|υπολοιπ|αλλεσ μον)/.test(qNorm) && /μον/.test(qNorm)) {
                const acc = window.AthosAccount;
                const mm = acc?.isSignedIn?.() ? acc.readKey('athos-my-map-v1', { visited: [] }) : { visited: [] };
                const visSet = new Set(Array.isArray(mm?.visited) ? mm.visited : []);
                const unvisited = places.filter((p) => p.kind === 'monastery' && !visSet.has(p.id)).slice(0, 6);
                unvisited.forEach((p) => {
                    const seg = window.AthosTrails?.estimateSegment?.('karyes', p.id, { pace: 'normal' });
                    const distNote = seg?.ok ? ` · ~${seg.km} χλμ. από Καρυές (${window.AthosTrails.formatDuration(seg.safeMin)})` : '';
                    intents.push({
                        id: `int-unvis-${p.id}`,
                        title: `${p.name}${p.rank ? ` (${p.rank})` : ''}`,
                        desc: `${p.desc || 'Μονή που δεν έχει επισημανθεί ως επισκεφθείσα'}${distNote}`,
                        url: p.url || `mones/${p.id}/index.html`,
                        cat: 'Εξατομικευμένες Προτάσεις · Μονές για Επίσκεψη'
                    });
                });
            }

            // Intent 10: Συνταγές βάσει υλικού («συνταγές με φακές», «τι να μαγειρέψω με ...»)
            if (/(συνταγ|μαγειρεψ|φαγητ|φαγω|γευμα)/.test(qNorm)) {
                const matHits = RECIPE_INTENT_INDEX.filter((r) => r.ings.some((tok) => qNorm.includes(tok)));
                const targetList = matHits.length ? matHits : RECIPE_INTENT_INDEX.filter((r) => r.fastTags.includes('aladora')).slice(0, 3);
                targetList.slice(0, 5).forEach((r) => {
                    intents.push({
                        id: `int-rec-${r.id}`,
                        title: `${r.title} — Μοναστηριακή Κουζίνα`,
                        desc: `${r.desc} · Στοιχεία νηστείας ημέρας.`,
                        url: 'imerologio/nisteies/index.html',
                        cat: 'Άμεση Απάντηση · Νηστειολόγιο'
                    });
                });
            }

            // Intent 11: Μονοπάτια Αγίου Όρους («μονοπάτια», «μονοπάτι από Καρυές», «gpx»)
            if (/(μονοπατ|πεζοπορ|διαδρομ|gpx|βατοτητ)/.test(qNorm)) {
                const trailRoutes = Array.isArray(window.ATHOS_FOMA_TRAILS?.routes) ? window.ATHOS_FOMA_TRAILS.routes : [];
                const cleanTokens = qNorm.split(/\s+/).filter((w) => w.length >= 3 && !/^(μονοπατ|πεζοπορ|διαδρομ|απο|προσ|με|gpx|στο|στη)/.test(w));
                const hits = trailRoutes.filter((r) => !cleanTokens.length || cleanTokens.some((tok) => normGr(`${r.from} ${r.to} ${r.statusText}`).includes(tok)));
                if (hits.length) {
                    hits.slice(0, 5).forEach((r) => {
                        intents.push({
                            id: `int-${r.id}`,
                            title: `Μονοπάτι: ${r.from} → ${r.to}`,
                            desc: `${r.statusText || ''} · Διάρκεια: ${r.duration || '—'}`,
                            url: 'index.html#trailsTableSection',
                            cat: 'Πίνακας Μονοπατιών Αγίου Όρους'
                        });
                    });
                } else {
                    intents.push({
                        id: 'int-trails-table',
                        title: 'Πίνακας Μονοπατιών Αγίου Όρους (130 διαδρομές)',
                        desc: 'Κατάσταση βατότητας, διάρκεια, αναλυτικές περιγραφές και ίχνη GPS (.gpx) στη Γ΄ Ενότητα.',
                        url: 'index.html#trailsTableSection',
                        cat: 'Πίνακας Μονοπατιών Αγίου Όρους'
                    });
                }
            }

            // Intent 12: Αγιορείτικο Λεξικό («τι ειναι ...», «τι σημαινει ...» ή ρητό λήμμα)
            ATHOS_GLOSSARY.forEach((g) => {
                const tNorm = normGr(g.term);
                if (qNorm.includes(tNorm.split('/')[0].trim()) || (tNorm.length >= 5 && qNorm.includes(tNorm.slice(0, 6)))) {
                    intents.push({
                        id: `int-gloss-${g.id}`,
                        title: `Ορισμός: «${g.term}»`,
                        desc: g.def,
                        url: g.url,
                        cat: 'Αγιορείτικο Λεξικό'
                    });
                }
            });

            const groups = [];
            if (intents.length) groups.push({ key: 'intent', title: 'Άμεσες Απαντήσεις & Εργαλεία', items: intents });
            return groups;
        }

        window.AthosSearchEngine = { detectSearchIntents, collectLocalMatches, glossary: ATHOS_GLOSSARY };
        if (!app || !input || !outEl) return;

        const smartPromptHost = qs('#searchSmartPrompts');
        if (smartPromptHost && !smartPromptHost.childNodes.length) {
            [
                'Πανηγύρεις Αυγούστου',
                'Μονοπάτια από Καρυές',
                'Αρχονταρίκι',
                'Μονές κοντά στις Καρυές',
                'Νηστεία σήμερα',
                'Μονές που δεν έχω επισκεφθεί'
            ].forEach((promptText) => {
                const chip = createEl('button', 'control-btn mini-save-btn', promptText);
                chip.type = 'button';
                chip.addEventListener('click', () => {
                    input.value = promptText;
                    renderAll();
                }, sig);
                smartPromptHost.append(chip);
            });
        }

        function renderAll() {
            const raw = input.value.trim();
            const qNorm = normGr(raw);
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

            const intentGroups = detectSearchIntents(raw);
            const groups = [...intentGroups, ...collectLocalMatches(qNorm)];
            if (extResults.length) {
                groups.push({ key: 'external', title: 'Εξωτερικοί Βιβλιογραφικοί Κατάλογοι', items: extResults });
            }

            const filtered = activeCat === 'all' ? groups : groups.filter((g) => g.key === activeCat);
            const total = filtered.reduce((acc, g) => acc + g.items.length, 0);
            if (statusEl) {
                const baseMsg = total
                    ? `Βρέθηκαν ${total} αποτελέσματα σε ${filtered.length} κατηγορίες για «${raw}».`
                    : `Δεν βρέθηκαν τοπικά αποτελέσματα για «${raw}».`;
                statusEl.textContent = extErrorNote ? `${baseMsg} (${extErrorNote})` : baseMsg;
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
                    if (it.external) {
                        const safeHref = safeExternalUrl(it.url);
                        a.href = safeHref || '#';
                        if (safeHref) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
                    } else {
                        a.href = relToRoot(it.url);
                    }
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
                    if (it.email) {
                        const mail = createEl('a', 'control-btn mini-save-btn', `Email: ${it.email}`);
                        mail.href = `mailto:${it.email}`;
                        actionRow.append(mail);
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
                    /* Generic save removed — search results have domain-specific actions above */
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
            const capSeq = ++searchSeq;
            const capAbort = extAbort;
            extResults = [];
            extErrorNote = '';
            if (statusEl) statusEl.textContent = `Αναζήτηση βιβλιογραφίας για «${raw}»…`;
            try {
                const fetchJsonWithErr = async (url, label) => {
                    try {
                        const r = await fetch(url, { signal: capAbort.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
                        if (!r.ok) return { ok: false, label, err: `HTTP ${r.status}` };
                        return { ok: true, label, data: await r.json() };
                    } catch (e) {
                        if (e?.name === 'AbortError') return { aborted: true, label };
                        return { ok: false, label, err: 'network' };
                    }
                };
                const [crRes, oaRes] = await Promise.all([
                    fetchJsonWithErr(`https://api.crossref.org/works?query=${encodeURIComponent(raw)}&rows=5&select=DOI,title,published,URL`, 'Crossref'),
                    fetchJsonWithErr(`https://api.openalex.org/works?search=${encodeURIComponent(raw)}&per-page=5&select=id,doi,title,publication_year`, 'OpenAlex')
                ]);
                if (capSeq !== searchSeq || capAbort.signal.aborted || hubAbort?.signal?.aborted) return;
                if (extToggle && !extToggle.checked) return;

                const failedLabels = [crRes, oaRes].filter((x) => !x.aborted && !x.ok).map((x) => x.label);
                if (failedLabels.length) {
                    extErrorNote = `Προσωρινή αδυναμία επικοινωνίας: ${failedLabels.join(' & ')}`;
                }

                const seen = new Set();
                (crRes?.data?.message?.items || []).forEach((it) => {
                    const key = (it.DOI || '').toLowerCase();
                    if (!key || seen.has(key)) return;
                    const extHref = safeExternalUrl(it.URL || `https://doi.org/${it.DOI}`);
                    if (!extHref) return;
                    seen.add(key);
                    extResults.push({
                        id: `cr-${key}`,
                        title: Array.isArray(it.title) ? it.title[0] : (it.title || it.DOI),
                        desc: `Δημοσίευση · ${it.published?.['date-parts']?.[0]?.[0] || ''}`,
                        url: extHref,
                        external: true,
                        libType: 'Βιβλιογραφία',
                        cat: 'Βιβλιογραφία'
                    });
                });
                (oaRes?.data?.results || []).forEach((it) => {
                    const key = (it.doi || it.id || '').toLowerCase();
                    if (!key || seen.has(key)) return;
                    const extHref = safeExternalUrl(it.doi || it.id);
                    if (!extHref) return;
                    seen.add(key);
                    extResults.push({
                        id: `oa-${key}`,
                        title: it.title || it.id,
                        desc: `Δημοσίευση · ${it.publication_year || ''}`,
                        url: extHref,
                        external: true,
                        libType: 'Βιβλιογραφία',
                        cat: 'Βιβλιογραφία'
                    });
                });
            } catch (e) {
                if (e?.name === 'AbortError' || capSeq !== searchSeq) return;
                extErrorNote = 'Προσωρινή αδυναμία επικοινωνίας με εξωτερικούς καταλόγους';
            }
            if (capSeq === searchSeq && !hubAbort?.signal?.aborted) renderAll();
        }

        input.addEventListener('input', () => {
            searchSeq++;
            if (extAbort) { extAbort.abort(); extAbort = null; }
            extResults = [];
            extErrorNote = '';
            renderAll();
        }, sig);
        extBtn?.addEventListener('click', runExternalCatalogSearch, sig);
        extToggle?.addEventListener('change', () => {
            if (extToggle.checked && input.value.trim().length >= 2) {
                runExternalCatalogSearch();
            } else {
                searchSeq++;
                if (extAbort) { extAbort.abort(); extAbort = null; }
                extResults = [];
                extErrorNote = '';
                renderAll();
            }
        }, sig);
        catBtns.forEach((b) => {
            b.addEventListener('click', () => {
                activeCat = b.dataset.searchCat;
                catBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
                renderAll();
            }, sig);
        });

        renderAll();
    }

    // ===== 5. Quick Save removed — domain-specific actions replace generic save =====
    function initQuickSaveButtons() { /* noop: preserved for call-site compatibility */ }

    // ===== 7. «Σήμερα Εορτάζει...» — Elder Simple Mode (Idea #21) =====
    function getTodaySaints() {
        var eo = window.ATHOS_EORTOLOGIO;
        if (!eo) return [];
        var todayK = ctx.athensDateKey(new Date());
        var yr = Number(todayK.slice(0, 4));
        var julK = ctx.civilToJulianKey(todayK);
        var julMmdd = julK.slice(5, 10);
        var saints = [];

        // Fixed Julian feasts for today
        if (eo.fixed && eo.fixed[julMmdd]) {
            eo.fixed[julMmdd].forEach(function (n) { saints.push(n); });
        }

        // Movable feasts for today
        if (eo.movable) {
            var pKey = ctx.orthodoxPaschaCivil(yr);
            var diff = ctx.diffCivilDays(pKey, todayK);
            if (eo.movable[String(diff)]) {
                eo.movable[String(diff)].forEach(function (n) { saints.push(n); });
            }
        }

        // Athonite saints enrichment
        ATHONITE_SAINTS_EXTRA.forEach(function (extra) {
            if (!extra.newOnly && extra.mmdd === julMmdd) {
                extra.names.forEach(function (n) { saints.push(n); });
            }
        });

        return saints;
    }

    function getTodayFastingLabel() {
        var todayK = ctx.athensDateKey(new Date());
        if (typeof ctx.fetchDayStatus !== 'function') return Promise.resolve('Δεν είναι διαθέσιμη η πληροφορία νηστείας.');
        return ctx.fetchDayStatus(todayK, 'old', null).then(function (res) {
            var inf = ctx.translateFastInfo(res);
            if (inf) return inf.levelDesc + (inf.exceptionDesc ? ' (' + inf.exceptionDesc + ')' : '');
            return 'Δεν βρέθηκε πληροφορία νηστείας.';
        }).catch(function () {
            return 'Αδυναμία φόρτωσης νηστείας.';
        });
    }

    function renderElderSimpleMode() {
        var existingHost = qs('#elderSimpleHost');
        var prefs;
        try {
            prefs = window.AthosAccount ? window.AthosAccount.readKey('athos-workspace-prefs-v1', {}) : {};
        } catch (e) {
            prefs = {};
        }
        if (!prefs || !prefs.simpleMode) {
            if (existingHost) {
                var parentWrap = existingHost.parentElement;
                existingHost.remove();
                if (parentWrap) {
                    parentWrap.querySelectorAll('[data-elder-hidden="1"]').forEach(function (el) {
                        el.hidden = false;
                        delete el.dataset.elderHidden;
                    });
                }
            }
            return false;
        }

        var container = qs('#homePersonalCalList');
        if (!container) return false;

        // Find the page-section parent so we toggle its content cleanly without destroying it
        var section = container.closest('.page-section') || container.parentElement;
        if (!section) return false;

        var wrap = section.querySelector('.wrap') || section;
        if (existingHost) existingHost.remove();
        Array.from(wrap.children).forEach(function (child) {
            if (!child.hidden && child.id !== 'homeSimpleBar') {
                child.dataset.elderHidden = '1';
                child.hidden = true;
            }
        });

        var host = createEl('div', '');
        host.id = 'elderSimpleHost';

        var heading = createEl('h2', 'section-heading', 'Σήμερα Εορτάζει...');
        host.append(heading);

        var grid = createEl('div', 'hub-grid');
        grid.id = 'elderSimpleGrid';

        // Card 1: Today's Saint
        var saintCard = createEl('article', 'hub-card');
        saintCard.style.cssText = 'font-size:1.5rem;padding:2rem';
        var saints = getTodaySaints();
        var Ico = window.AthosIcons;
        saintCard.append(createEl('span', 'hub-card-kicker', 'Σημερινός Άγιος'));
        if (Ico) {
            var ico1 = Ico.makeControl({ icon: 'cross', label: 'Σημερινός Άγιος', tooltip: 'Σημερινός Άγιος' });
            ico1.style.pointerEvents = 'none';
            saintCard.append(ico1);
        }
        if (saints.length) {
            saints.forEach(function (s) {
                saintCard.append(createEl('p', '', s));
            });
        } else {
            saintCard.append(createEl('p', '', 'Δεν βρέθηκε εορτή για σήμερα.'));
        }
        grid.append(saintCard);

        // Card 2: Today's Fasting
        var fastCard = createEl('article', 'hub-card');
        fastCard.style.cssText = 'font-size:1.5rem;padding:2rem';
        fastCard.append(createEl('span', 'hub-card-kicker', 'Νηστεία Σήμερα'));
        if (Ico) {
            var ico2 = Ico.makeControl({ icon: 'book-open', label: 'Νηστεία', tooltip: 'Νηστεία Σήμερα' });
            ico2.style.pointerEvents = 'none';
            fastCard.append(ico2);
        }
        var fastText = createEl('p', '', 'Φόρτωση...');
        fastCard.append(fastText);
        grid.append(fastCard);

        getTodayFastingLabel().then(function (label) {
            fastText.textContent = label;
        });

        // Card 3: Next Family Feast
        var feastCard = createEl('article', 'hub-card');
        feastCard.style.cssText = 'font-size:1.5rem;padding:2rem';
        feastCard.append(createEl('span', 'hub-card-kicker', 'Επόμενη Εορτή'));
        if (Ico) {
            var ico3 = Ico.makeControl({ icon: 'star', label: 'Επόμενη Εορτή', tooltip: 'Επόμενη Εορτή' });
            ico3.style.pointerEvents = 'none';
            feastCard.append(ico3);
        }

        var familyFeasts = getUpcomingFamilyFeasts(365);
        if (familyFeasts.length) {
            var next = familyFeasts[0];
            feastCard.append(createEl('h3', '', next.title));
            var daysTxt = next.daysAway === 0 ? 'Σήμερα' : next.daysAway === 1 ? 'Αύριο' : 'Σε ' + next.daysAway + ' ημέρες';
            feastCard.append(createEl('p', '', daysTxt + ' — ' + ctx.formatGreekDate(next.civilKey, true)));
        } else {
            feastCard.append(createEl('p', '', 'Δεν έχετε αποθηκεύσει οικογενειακές εορτές.'));
        }
        grid.append(feastCard);

        host.append(grid);
        wrap.append(host);
        return true;
    }

    // ===== 8. «Αλυσίδα Ονομαστικών Εορτών» — Upcoming Family Feasts (Idea #22) =====
    function getUpcomingFamilyFeasts(daysAhead) {
        var feasts;
        try {
            feasts = window.AthosAccount ? window.AthosAccount.readKey('athos-family-feasts-v1', []) : [];
        } catch (e) {
            feasts = [];
        }
        if (!Array.isArray(feasts) || !feasts.length) return [];

        var todayK = ctx.athensDateKey(new Date());
        var yr = Number(todayK.slice(0, 4));
        var results = [];

        feasts.forEach(function (entry) {
            if (!entry || !entry.title) return;
            var matches = findNamedayMatches(entry.title, entry.year || null);
            if (!matches.length && entry.mmdd) {
                // Fallback: build from stored mmdd
                var calP = entry.cal || 'old';
                var yrList = [yr, yr + 1];
                for (var i = 0; i < yrList.length; i++) {
                    var civ = calP === 'old' ? ctx.julianToCivilKey(yrList[i] + '-' + entry.mmdd) : yrList[i] + '-' + entry.mmdd;
                    if (ctx.isValidDateKey(civ) && civ >= todayK) {
                        results.push({
                            title: entry.title,
                            civilKey: civ,
                            daysAway: ctx.diffCivilDays(todayK, civ),
                            calParam: calP,
                            mmdd: entry.mmdd
                        });
                        break;
                    }
                }
            } else {
                matches.forEach(function (m) {
                    if (m.daysAway >= 0 && m.daysAway <= (daysAhead || 90)) {
                        results.push({
                            title: entry.title + ' — ' + m.names.join(', '),
                            civilKey: m.civilKey,
                            daysAway: m.daysAway,
                            calParam: m.calParam,
                            mmdd: m.mmdd,
                            tradition: m.tradition
                        });
                    }
                });
            }
        });

        results.sort(function (a, b) { return a.daysAway - b.daysAway; });
        // Deduplicate by civilKey+title
        var seen = {};
        return results.filter(function (r) {
            var sig = r.civilKey + '|' + r.title;
            if (seen[sig]) return false;
            seen[sig] = true;
            return true;
        });
    }

    function renderFamilyFeastsPanel() {
        var container = qs('#namedayResults') || qs('#namedaySearchBox');
        if (!container) return;

        // Remove any previous family feasts panel
        var prev = qs('#familyFeastsPanel');
        if (prev) prev.remove();

        var feasts = getUpcomingFamilyFeasts(90);
        if (!feasts.length) return;

        var Ico = window.AthosIcons;
        var panel = createEl('div', 'family-feasts-panel');
        panel.id = 'familyFeastsPanel';
        panel.style.marginTop = '1.25rem';

        panel.append(createEl('h3', 'subsection-heading', 'Οικογενειακές Εορτές — Προσεχείς'));

        var grid = createEl('div', 'hub-grid');
        feasts.slice(0, 8).forEach(function (f) {
            var card = createEl('article', 'hub-card');
            card.style.cssText = 'font-size:1.5rem;padding:2rem';
            var daysTxt = f.daysAway === 0 ? 'Σήμερα' : f.daysAway === 1 ? 'Αύριο' : 'Σε ' + f.daysAway + ' ημέρες';
            card.append(createEl('span', 'hub-card-kicker', daysTxt + (f.tradition ? ' · ' + f.tradition : '')));
            card.append(createEl('h3', '', f.title));
            card.append(createEl('p', 'countdown-date', ctx.formatGreekDate(f.civilKey, true)));

            var actions = createEl('div', 'icon-toolbar');
            actions.style.marginTop = '0.6rem';
            var goCal = Ico
                ? Ico.makeControl({ href: relToRoot('imerologio/index.html') + '?date=' + f.civilKey + '&calendar=' + f.calParam, icon: 'calendar', label: 'Ημερολόγιο: ' + f.title, tooltip: 'Άνοιγμα στο Ημερολόγιο' })
                : createEl('a', 'control-btn', 'Ημερολόγιο');
            if (!Ico) goCal.href = relToRoot('imerologio/index.html') + '?date=' + f.civilKey + '&calendar=' + f.calParam;
            actions.append(goCal);
            card.append(actions);

            grid.append(card);
        });
        panel.append(grid);

        // Insert after nameday search box
        var searchBox = qs('#namedaySearchBox');
        if (searchBox && searchBox.parentNode) {
            searchBox.parentNode.insertBefore(panel, searchBox.nextSibling);
        } else {
            container.parentNode.append(panel);
        }
    }

    // Personal progress tracker panel removed per user request
    function initProgressTracker() {
        var oldHost = qs('#hubProgressTracker');
        if (oldHost) oldHost.remove();
        return;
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

    async function savePackToIdb(rec, scopeArg) {
        try {
            const db = await openOfflineIdb();
            const packId = `pack-${scopeArg || window.AthosAccount?.getScope?.() || 'guest'}`;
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

    async function clearPackFromIdb(scopeArg) {
        try {
            const db = await openOfflineIdb();
            const packId = `pack-${scopeArg || window.AthosAccount?.getScope?.() || 'guest'}`;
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
        const sig = hubAbort ? { signal: hubAbort.signal } : undefined;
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

        if (swSupported && navigator.serviceWorker?.controller && window.AthosAccount) {
            try {
                navigator.serviceWorker.controller.postMessage({ type: 'SET_PACK_SCOPE', scope: window.AthosAccount.getScope() });
            } catch (e) {}
        }
        if (swSupported && !swRegistered) {
            swRegistered = true;
            navigator.serviceWorker.register(relToRoot('sw.js'), { scope: relToRoot('') })
                .then((reg) => {
                    swRegRef = reg;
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
                    swRegistered = false;
                    if (packStatus) packStatus.textContent = `Η λειτουργία εκτός σύνδεσης δεν ενεργοποιήθηκε (${err?.message || 'σφάλμα'}).`;
                });

            navigator.serviceWorker.addEventListener('controllerchange', () => {
                if (userTriggeredUpdate && !reloading) {
                    reloading = true;
                    window.location.reload();
                }
            });
        }

        if (packBox && packStatus) {
            packBox.querySelectorAll('[data-pack-plan-note], .pr-bar-outer').forEach((el) => el.remove());

            const getPlanMoniIds = () => {
                const pids = window.AthosPlan?.getPlan()?.placeIds;
                return Array.isArray(pids) ? pids.filter((pid) => /^(moni|skiti)-\d{2}$/.test(pid)) : [];
            };

            const packPlanNote = createEl('p', 'live-note', '');
            packPlanNote.dataset.packPlanNote = '1';
            packPlanNote.hidden = true;
            packPlanNote.style.marginTop = '0.35rem';

            const barOuter = createEl('div', 'pr-bar-outer', '');
            barOuter.hidden = true;
            barOuter.style.cssText = 'height:8px;border-radius:4px;background:#2a2016;margin-top:0.45rem;overflow:hidden';
            const barInner = createEl('div', 'pr-bar-inner', '');
            barInner.style.cssText = 'height:100%;width:0%;border-radius:4px;background:linear-gradient(90deg,#b99a58,#d4b36c);transition:width 0.35s ease';
            barOuter.append(barInner);

            packStatus.after(packPlanNote, barOuter);

            const setProgress = (pct, visible) => {
                const clamped = Math.max(0, Math.min(100, Math.round(pct)));
                barInner.style.width = clamped + '%';
                if (typeof visible === 'boolean') barOuter.hidden = !visible;
            };

            const updatePlanNote = (savedPlanCount) => {
                const planMonis = getPlanMoniIds();
                const count = planMonis.length;
                if (count > 0) {
                    const label = count === 1 ? '1 επιλεγμένη μονή/σκήτη' : `${count} επιλεγμένες μονές/σκήτες`;
                    const savedNote = typeof savedPlanCount === 'number' && savedPlanCount > 0
                        ? ` (αποθηκευμένες στο πακέτο: ${savedPlanCount})`
                        : '';
                    packPlanNote.textContent = `Σάκκος Προσκυνητή: ${label} από το πρόγραμμα προσκυνήματος περιλαμβάνονται αυτόματα${savedNote}.`;
                    packPlanNote.hidden = false;
                } else {
                    packPlanNote.textContent = '';
                    packPlanNote.hidden = true;
                }
                return count;
            };

            const renderMeta = async () => {
                const acc = window.AthosAccount;
                const capScope = acc ? acc.getScope() : 'guest';
                const capEpoch = acc?.getEpoch ? acc.getEpoch() : 0;
                const isStale = () => Boolean(hubAbort?.signal?.aborted) || Boolean(acc && (acc.getScope() !== capScope || (acc.getEpoch && acc.getEpoch() !== capEpoch)));
                let quotaNote = '';
                try {
                    if (navigator.storage?.estimate) {
                        const est = await navigator.storage.estimate();
                        if (isStale()) return;
                        if (est.quota) {
                            const usedMb = ((est.usage || 0) / 1048576).toFixed(1);
                            const quotaMb = (est.quota / 1048576).toFixed(0);
                            quotaNote = ` [Χρήση αποθήκευσης: ${usedMb} MB από ${quotaMb} MB]`;
                        }
                    }
                } catch (e) {}
                if (isStale()) return;

                try {
                    const meta = window.AthosAccount
                        ? window.AthosAccount.readKey(PACK_META_KEY, null)
                        : JSON.parse(localStorage.getItem(PACK_META_KEY) || 'null');
                    if (meta && meta.count > 0) {
                        const total = meta.total || meta.count;
                        const partStr = meta.partial ? ` (μερική επιτυχία: ${meta.count}/${total})` : `${meta.count}/${total}`;
                        packStatus.textContent = `Αποθηκευμένο πακέτο εκτός σύνδεσης: ${partStr} στοιχεία (${meta.at})${quotaNote}. Ο καιρός και τα πλοία απαιτούν σύνδεση στο διαδίκτυο.`;
                        updatePlanNote(meta.planMoniCount);
                        setProgress((meta.count / total) * 100, true);
                        return;
                    }
                } catch (e) {}

                const planCount = updatePlanNote();
                setProgress(0, planCount > 0);
                packStatus.textContent = swSupported
                    ? `Επιλέξτε «Αποθήκευση για το προσκύνημά μου» για τοπική διατήρηση Μονών, επαφών, χαρτών & εορτολογίου${quotaNote}.`
                    : 'Η αποθήκευση εκτός σύνδεσης διατίθεται κατά την ηλεκτρονική πρόσβαση στην ιστοσελίδα (fyleas.github.io).';
            };
            renderMeta();

            packSaveBtn?.addEventListener('click', async () => {
                if (busy) return;
                if (!swSupported) {
                    packStatus.textContent = 'Μη διαθέσιμο σε τοπικό αρχείο (file://) — ενεργοποιείται αυτόματα στο fyleas.github.io.';
                    return;
                }
                const acc = window.AthosAccount;
                const capScope = acc ? acc.getScope() : 'guest';
                const capEpoch = acc?.getEpoch ? acc.getEpoch() : 0;
                const isStaleScope = () => Boolean(acc && (acc.getScope() !== capScope || (acc.getEpoch && acc.getEpoch() !== capEpoch)));
                const isStale = () => Boolean(hubAbort?.signal?.aborted) || isStaleScope();
                const scopeCacheName = `athos-pilgrim-pack-${String(capScope || 'guest').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'guest'}-v1`;
                busy = true;
                packSaveBtn.disabled = true;
                try {
                    if (navigator.storage?.persist) {
                        await navigator.storage.persist().catch(() => false);
                    }
                    if (isStale()) return;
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
                        'topothesia/index.html',
                        'anagnostirio/index.html',
                        'data/monasteries.json',
                        'data/relationships.json',
                        'data/trails.js',
                        'data/trails.json',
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
                    const planMonis = getPlanMoniIds();
                    planMonis.forEach((pid) => {
                        urls.push(new URL(`mones/${pid}/index.html`, rootUrl).href);
                    });

                    const uniq = Array.from(new Set(urls));
                    updatePlanNote();
                    setProgress(15, true);
                    packStatus.textContent = `Αποθήκευση ${uniq.length} πόρων εκτός σύνδεσης…`;

                    // Persist account-scoped Geo/Eortologio/Trip snapshot to IndexedDB
                    const idbOk = await savePackToIdb({
                        updatedAt: new Date().toISOString(),
                        places: window.ATHOS_PLACES?.places || [],
                        eortologio: window.ATHOS_EORTOLOGIO || null,
                        followed: readFollowedIds(),
                        trip: window.AthosPlan ? window.AthosPlan.getPlan() : null
                    }, capScope);
                    if (isStale()) return;

                    const target = navigator.serviceWorker.controller || swRegRef?.active;
                    let result = null;
                    if (target) {
                        result = await new Promise((resolve) => {
                            const ch = new MessageChannel();
                            const timer = setTimeout(() => {
                                try { ch.port1.close(); } catch (e) {}
                                resolve({ ok: false, count: 0, total: uniq.length, timedOut: true });
                            }, 45000);
                            ch.port1.onmessage = (ev) => {
                                clearTimeout(timer);
                                try { ch.port1.close(); } catch (e) {}
                                resolve(ev.data || { ok: false, count: 0, total: uniq.length });
                            };
                            target.postMessage({ type: 'CACHE_PACK', urls: uniq, scope: capScope }, [ch.port2]);
                        });
                    } else {
                        const cache = await caches.open(scopeCacheName);
                        let ok = 0;
                        let done = 0;
                        for (const u of uniq) {
                            if (isStale()) break;
                            try {
                                const r = await fetch(u, { cache: 'reload' });
                                if (r.ok) { await cache.put(u, r); ok++; }
                            } catch (e) {}
                            done++;
                            setProgress(15 + (done / uniq.length) * 85, true);
                        }
                        result = { ok: ok === uniq.length, partial: ok > 0 && ok < uniq.length, count: ok, total: uniq.length };
                    }
                    if (isStaleScope()) return;

                    if (!result || result.count === 0) {
                        if (window.AthosAccount) window.AthosAccount.removeKey(PACK_META_KEY, capScope);
                        else try { localStorage.removeItem(PACK_META_KEY); } catch (e) {}
                        if (!hubAbort?.signal?.aborted) {
                            setProgress(0, getPlanMoniIds().length > 0);
                            packStatus.textContent = result?.timedOut
                                ? 'Η αποθήκευση εκτός σύνδεσης έληξε (timeout). Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
                                : 'Αποτυχία αποθήκευσης εκτός σύνδεσης (0 πόροι αποθηκεύτηκαν).';
                        }
                    } else {
                        const stamp = new Date().toLocaleString('el-GR');
                        const metaVal = {
                            count: result.count,
                            total: result.total || uniq.length,
                            partial: Boolean(result.partial),
                            idb: idbOk,
                            planMoniCount: planMonis.length,
                            planMoniIds: [...planMonis],
                            followedIds: readFollowedIds(),
                            at: stamp
                        };
                        if (window.AthosAccount) window.AthosAccount.writeKey(PACK_META_KEY, metaVal, null, capScope);
                        else ctx.safeStorageSet(PACK_META_KEY, JSON.stringify(metaVal));
                        window.dispatchEvent(new CustomEvent('athos:offline-pack-updated'));
                        if (!hubAbort?.signal?.aborted) await renderMeta();
                    }
                } catch (e) {
                    if (!isStale()) {
                        setProgress(0, getPlanMoniIds().length > 0);
                        packStatus.textContent = 'Δεν κατέστη δυνατή η αποθήκευση εκτός σύνδεσης σε αυτόν τον browser.';
                    }
                } finally {
                    busy = false;
                    if (!hubAbort?.signal?.aborted) packSaveBtn.disabled = false;
                }
            }, sig);

            packClearBtn?.addEventListener('click', async () => {
                if (busy) return;
                const acc = window.AthosAccount;
                const capScope = acc ? acc.getScope() : 'guest';
                const capEpoch = acc?.getEpoch ? acc.getEpoch() : 0;
                const isStaleScope = () => Boolean(acc && (acc.getScope() !== capScope || (acc.getEpoch && acc.getEpoch() !== capEpoch)));
                const scopeCacheName = `athos-pilgrim-pack-${String(capScope || 'guest').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'guest'}-v1`;
                busy = true;
                try {
                    const target = navigator.serviceWorker.controller || swRegRef?.active;
                    let cacheCleared = true;
                    if (target) {
                        const ack = await new Promise((resolve) => {
                            const ch = new MessageChannel();
                            const timer = setTimeout(() => { try { ch.port1.close(); } catch (e) {} resolve({ ok: false, timedOut: true }); }, 6000);
                            ch.port1.onmessage = (ev) => { clearTimeout(timer); try { ch.port1.close(); } catch (e) {} resolve(ev.data || { ok: false }); };
                            target.postMessage({ type: 'CLEAR_PACK', scope: capScope }, [ch.port2]);
                        });
                        cacheCleared = Boolean(ack?.ok);
                    } else if ('caches' in window) {
                        const okScoped = await caches.delete(scopeCacheName).catch(() => false);
                        const okLegacy = await caches.delete('athos-pilgrim-pack-v1').catch(() => false);
                        cacheCleared = okScoped || okLegacy || !(await caches.has(scopeCacheName).catch(() => false));
                    }
                    await clearPackFromIdb(capScope);
                    if (isStaleScope()) return;
                    if (cacheCleared) {
                        if (window.AthosAccount) window.AthosAccount.removeKey(PACK_META_KEY, capScope);
                        else try { localStorage.removeItem(PACK_META_KEY); } catch (e) {}
                        if (!hubAbort?.signal?.aborted) await renderMeta();
                    } else if (!hubAbort?.signal?.aborted) {
                        packStatus.textContent = 'Δεν επιβεβαιώθηκε η διαγραφή της προσωρινής μνήμης εκτός σύνδεσης.';
                    }
                } finally {
                    busy = false;
                }
            }, sig);
        }
    }

    window.AthosNamedays = {
        resolveCandidates: findNamedayMatches,
        computeConditionalRuleCivil,
        downloadNamedayIcs,
        getUpcomingFamilyFeasts
    };

    // ===== 3b. Homepage Latest Daily News Strip (Section Ι') =====
    function initHomeNewsPreview() {
        const host = qs('#homeNewsPreview');
        if (!host) return;
        const renderPreview = (payload) => {
            const items = Array.isArray(payload?.items) ? payload.items.slice(0, 6) : [];
            host.replaceChildren();
            if (!items.length) {
                host.append(createEl('p', 'live-note', 'Φόρτωση εκκλησιαστικών ειδήσεων…'));
                return;
            }
            const grid = host.classList.contains('hub-grid') ? host : createEl('div', 'hub-grid');
            items.forEach((it) => {
                const card = createEl('article', 'hub-card');
                const dt = it.publishedAt ? new Date(it.publishedAt).toLocaleDateString('el-GR') : '';
                card.append(createEl('span', 'hub-card-kicker', [it.sourceName, it.topic, dt].filter(Boolean).join(' · ')));
                const h3 = document.createElement('h3');
                const a = document.createElement('a');
                a.href = it.url;
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
                a.textContent = it.title;
                h3.append(a);
                card.append(h3);
                if (it.excerpt) {
                    const langNow = (document.documentElement.lang || 'el').toLowerCase().slice(0, 2);
                    const infoLbl = langNow === 'ro' ? '(informații)' : (langNow === 'en' ? '(info)' : '(πληροφορίες)');
                    const srcBtn = createEl('button', 'choice-sources-btn', infoLbl);
                    srcBtn.type = 'button';
                    srcBtn.dataset.homeI18n = 'btnInfo';
                    srcBtn.setAttribute('aria-expanded', 'false');
                    const infoBody = createEl('div', 'choice-info-body');
                    infoBody.hidden = true;
                    infoBody.append(createEl('p', '', it.excerpt));
                    card.append(srcBtn, infoBody);
                }
                grid.append(card);
            });
            if (grid !== host) host.append(grid);
        };
        if (window.ATHOS_NEWS) {
            renderPreview(window.ATHOS_NEWS);
            return;
        }
        fetch(relToRoot('data/news.json'))
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => { if (data) renderPreview(data); })
            .catch(() => {});
    }

    // ===== Interactive Mount Athos Trails Table (#trailsTableSection) =====
    function initTrailsTable() {
        const host = qs('#trailsTableSection');
        const tbody = qs('#trailsTableBody');
        if (!host || !tbody) return;

        const sig = hubAbort ? { signal: hubAbort.signal } : undefined;
        const toggleBtn = qs('#trailsToggleBtn', host);
        const collapsibleBody = qs('#trailsCollapsibleBody', host);
        const searchIn = qs('#trailsSearchInput', host);
        const fromSel = qs('#trailsFromSelect', host);
        const sortSel = qs('#trailsSortSelect', host);
        const gpxChk = qs('#trailsGpxOnly', host);
        const countEl = qs('#trailsCount', host);
        const resetBtn = qs('#trailsResetBtn', host);
        const chipBtns = Array.from(host.querySelectorAll('[data-trail-filter]'));

        let activeFilter = 'all';
        let isOpen = window.location.hash === '#trailsTableSection';
        let expandedId = '';
        let trailsData = window.ATHOS_FOMA_TRAILS || null;

        if (collapsibleBody) collapsibleBody.hidden = !isOpen;
        if (toggleBtn) toggleBtn.setAttribute('aria-expanded', String(isOpen));

        const I18N_TRAILS = {
            el: {
                tiers: { good: 'Καλή', passable: 'Βατή', closed: 'Κλειστή / Παράκαμψη', road: 'Τρακτερόδρομος' },
                allOrigins: (n) => `Όλες οι αφετηρίες (${n})`,
                sortOpts: ['Ταξινόμηση: Α–Ω (Αφετηρία)', 'Διάρκεια: Συντομότερη πρώτα', 'Διάρκεια: Μεγαλύτερη πρώτα', 'Κατάσταση βατότητας'],
                reset: 'Καθαρισμός',
                notesToggle: '(επεξηγήσεις & πηγές)',
                from: 'Από', to: 'Προς', status: 'Κατάσταση', duration: 'Διάρκεια', gpx: 'Ίχνη GPS',
                sourcePrefix: 'Πηγή:', updatedPrefix: 'Τελευταία ενημέρωση FoMA:',
                pdfLabel: 'Αναλυτική περιγραφή (PDF) ↗', gpxLabel: 'Λήψη ίχνους GPS (.gpx) ↗',
                empty: 'Δεν βρέθηκαν μονοπάτια με αυτά τα κριτήρια. Δοκιμάστε «Καθαρισμός» ή άλλο όρο αναζήτησης.',
                foundCount: (f, tot) => `Βρέθηκαν ${f} από ${tot} διαδρομές`,
                shownCount: (v, tot) => `Εμφανίζονται ${v} από ${tot} διαδρομές (πατήστε γραμμή για λεπτομέρειες)`,
                collapse: 'Σύμπτυξη πίνακα (πρώτες 15)',
                showAll: (tot) => `Προβολή όλων των διαδρομών (${tot})`
            },
            en: {
                tiers: { good: 'Good', passable: 'Passable', closed: 'Closed / Detour', road: 'Track / Road' },
                allOrigins: (n) => `All origins (${n})`,
                sortOpts: ['Sort: A–Z (Origin)', 'Duration: Shortest first', 'Duration: Longest first', 'Trail condition'],
                reset: 'Clear',
                notesToggle: '(legend & sources)',
                from: 'From', to: 'To', status: 'Condition', duration: 'Duration', gpx: 'GPS Tracks',
                sourcePrefix: 'Source:', updatedPrefix: 'Latest FoMA report:',
                pdfLabel: 'Detailed guide (PDF) ↗', gpxLabel: 'Download GPS track (.gpx) ↗',
                empty: 'No trails matched your filters. Try clearing filters or changing search terms.',
                foundCount: (f, tot) => `Found ${f} of ${tot} routes`,
                shownCount: (v, tot) => `Showing ${v} of ${tot} routes (tap row for details)`,
                collapse: 'Collapse table (first 15)',
                showAll: (tot) => `Show all routes (${tot})`
            },
            ro: {
                tiers: { good: 'Bună', passable: 'Practicabilă', closed: 'Închisă / Ocolire', road: 'Drum forestier' },
                allOrigins: (n) => `Toate punctele de plecare (${n})`,
                sortOpts: ['Sortare: A–Z (Plecare)', 'Durată: Cele mai scurte', 'Durată: Cele mai lungi', 'Starea traseului'],
                reset: 'Resetează',
                notesToggle: '(legendă și surse)',
                from: 'De la', to: 'Către', status: 'Stare', duration: 'Durată', gpx: 'Urme GPS',
                sourcePrefix: 'Sursă:', updatedPrefix: 'Ultima actualizare FoMA:',
                pdfLabel: 'Descriere detaliată (PDF) ↗', gpxLabel: 'Descarcă urmă GPS (.gpx) ↗',
                empty: 'Nu au fost găsite cărări cu aceste filtre.',
                foundCount: (f, tot) => `Găsite ${f} din ${tot} rute`,
                shownCount: (v, tot) => `Se afișează ${v} din ${tot} rute (atingeți pentru detalii)`,
                collapse: 'Restrânge tabelul (primele 15)',
                showAll: (tot) => `Afișează toate rutele (${tot})`
            }
        };
        const getCurLang = () => {
            const l = (document.documentElement.lang || 'el').toLowerCase().slice(0, 2);
            return I18N_TRAILS[l] ? l : 'el';
        };
        const TIER_ORDER = { good: 1, passable: 2, road: 3, closed: 4 };

        function syncTrailsStaticControls(totalCount) {
            const d = I18N_TRAILS[getCurLang()];
            if (fromSel && fromSel.options[0]) fromSel.options[0].textContent = d.allOrigins(totalCount);
            if (sortSel) {
                Array.from(sortSel.options).forEach((opt, idx) => {
                    if (d.sortOpts[idx]) opt.textContent = d.sortOpts[idx];
                });
            }
            if (resetBtn) resetBtn.textContent = d.reset;
            const notesBtn = host.querySelector('.choice-sources-btn');
            if (notesBtn) notesBtn.textContent = d.notesToggle;
        }

        function safeUrl(raw) {
            try {
                const u = new URL(String(raw || '').trim());
                return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : '';
            } catch (e) {
                return '';
            }
        }

        function buildRowEl(r) {
            const d = I18N_TRAILS[getCurLang()];
            const tr = createEl('tr');
            tr.dataset.trailId = r.id;
            const isExp = expandedId === r.id;
            if (isExp) tr.classList.add('is-expanded');

            const tdFrom = createEl('td', 'feast-inst-cell');
            tdFrom.append(createEl('span', 'feast-cell-label', d.from));
            tdFrom.append(document.createTextNode(r.from || ''));

            const tdTo = createEl('td');
            tdTo.append(createEl('span', 'feast-cell-label', d.to));
            const descHref = safeUrl(r.descUrl);
            if (descHref) {
                const a = createEl('a', '', `${r.to || ''} ↗`);
                a.href = descHref;
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
                tdTo.append(a);
            } else {
                tdTo.append(document.createTextNode(r.to || ''));
            }
            if (r.isEnglishGuide) {
                tdTo.append(document.createTextNode(' '));
                const enTag = createEl('span', 'trail-en-tag', 'EN');
                enTag.title = 'Αναλυτική περιγραφή στα αγγλικά';
                tdTo.append(enTag);
            }

            const tdSt = createEl('td');
            tdSt.append(createEl('span', 'feast-cell-label', d.status));
            const tier = r.statusTier || 'good';
            const badge = createEl('span', `trail-status-badge is-${tier}`, d.tiers[tier] || d.tiers.good);
            tdSt.append(badge, document.createTextNode(' '));
            tdSt.append(createEl('span', 'trail-status-desc', r.statusText || ''));
            if (r.sourceDate) {
                tdSt.append(createEl('span', 'feast-date-sub', `${d.sourcePrefix} ${r.sourceDate}`));
            }
            if (isExp) {
                const detail = createEl('div', 'trail-detail-box');
                const meta = createEl('p', 'muted-sub', `${d.updatedPrefix} ${r.sourceDate || '—'}`);
                detail.append(meta);
                const actions = createEl('div', 'trail-detail-actions');
                if (descHref) {
                    const pdfBtn = createEl('a', 'control-btn', d.pdfLabel);
                    pdfBtn.href = descHref;
                    pdfBtn.target = '_blank';
                    pdfBtn.rel = 'noopener noreferrer';
                    actions.append(pdfBtn);
                }
                const gpxHref = safeUrl(r.gpxUrl);
                if (gpxHref) {
                    const gpxBtn = createEl('a', 'control-btn', d.gpxLabel);
                    gpxBtn.href = gpxHref;
                    gpxBtn.target = '_blank';
                    gpxBtn.rel = 'noopener noreferrer';
                    actions.append(gpxBtn);
                }
                if (actions.childNodes.length) detail.append(actions);
                tdSt.append(detail);
            }

            const tdDur = createEl('td');
            tdDur.append(createEl('span', 'feast-cell-label', d.duration));
            tdDur.append(createEl('strong', '', r.duration || '—'));

            const tdGpx = createEl('td');
            tdGpx.append(createEl('span', 'feast-cell-label', d.gpx));
            const gpxHref = safeUrl(r.gpxUrl);
            if (gpxHref) {
                const ga = createEl('a', 'trail-gpx-btn', 'GPX ↗');
                ga.href = gpxHref;
                ga.target = '_blank';
                ga.rel = 'noopener noreferrer';
                ga.setAttribute('aria-label', `${d.gpx}: ${r.from || ''} - ${r.to || ''}`);
                tdGpx.append(ga);
            } else {
                tdGpx.append(document.createTextNode('—'));
            }

            tr.append(tdFrom, tdTo, tdSt, tdDur, tdGpx);
            tr.addEventListener('click', (e) => {
                if (e.target.closest('a, button')) return;
                expandedId = (expandedId === r.id) ? '' : r.id;
                renderRows();
            });
            return tr;
        }

        function renderRows() {
            const routes = Array.isArray(trailsData?.routes) ? trailsData.routes : [];
            if (!routes.length) return;
            const d = I18N_TRAILS[getCurLang()];
            syncTrailsStaticControls(routes.length);

            const qRaw = (searchIn?.value || '').trim();
            const qNorm = normGr(qRaw);
            const originVal = (fromSel?.value || '').trim();
            const gpxOnly = Boolean(gpxChk?.checked);
            const sortVal = sortSel?.value || 'default';

            let filtered = routes.filter((r) => {
                if (originVal && r.from !== originVal) return false;
                if (activeFilter !== 'all' && r.statusTier !== activeFilter) return false;
                if (gpxOnly && !r.gpxUrl) return false;
                if (qNorm && !matchGreekQuery(`${r.from} ${r.to} ${r.statusText} ${r.duration} ${r.sourceDate}`, qRaw)) return false;
                return true;
            });

            if (sortVal === 'dur-asc') {
                filtered = [...filtered].sort((a, b) => (a.durationMin || 9999) - (b.durationMin || 9999));
            } else if (sortVal === 'dur-desc') {
                filtered = [...filtered].sort((a, b) => (b.durationMin || 0) - (a.durationMin || 0));
            } else if (sortVal === 'status') {
                filtered = [...filtered].sort((a, b) => (TIER_ORDER[a.statusTier] || 9) - (TIER_ORDER[b.statusTier] || 9));
            }

            const hasActiveFilter = Boolean(qNorm || originVal || activeFilter !== 'all' || gpxOnly || sortVal !== 'default');
            if (resetBtn) resetBtn.hidden = !hasActiveFilter;

            if (!isOpen) {
                tbody.replaceChildren();
                if (countEl) countEl.textContent = '';
                return;
            }

            tbody.replaceChildren();
            if (!filtered.length) {
                const tr = createEl('tr');
                const td = createEl('td', '', d.empty);
                td.colSpan = 5;
                tr.append(td);
                tbody.append(tr);
            } else {
                filtered.forEach((r) => tbody.append(buildRowEl(r)));
            }

            if (countEl) {
                countEl.textContent = hasActiveFilter
                    ? d.foundCount(filtered.length, routes.length)
                    : d.shownCount(filtered.length, routes.length);
            }
        }

        chipBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
                activeFilter = btn.dataset.trailFilter || 'all';
                chipBtns.forEach((b) => {
                    const active = b === btn;
                    b.classList.toggle('is-active', active);
                    b.setAttribute('aria-pressed', String(active));
                });
                renderRows();
            }, sig);
        });
        searchIn?.addEventListener('input', renderRows, sig);
        fromSel?.addEventListener('change', renderRows, sig);
        sortSel?.addEventListener('change', renderRows, sig);
        gpxChk?.addEventListener('change', renderRows, sig);
        toggleBtn?.addEventListener('click', () => {
            isOpen = !isOpen;
            if (collapsibleBody) collapsibleBody.hidden = !isOpen;
            toggleBtn.setAttribute('aria-expanded', String(isOpen));
            if (isOpen) renderRows();
            else tbody.replaceChildren();
        }, sig);
        resetBtn?.addEventListener('click', () => {
            if (searchIn) searchIn.value = '';
            if (fromSel) fromSel.value = '';
            if (sortSel) sortSel.value = 'default';
            if (gpxChk) gpxChk.checked = false;
            activeFilter = 'all';
            chipBtns.forEach((b) => {
                const isAll = b.dataset.trailFilter === 'all';
                b.classList.toggle('is-active', isAll);
                b.setAttribute('aria-pressed', String(isAll));
            });
            renderRows();
        }, sig);

        window.addEventListener('athos:home-lang', renderRows, sig);

        if (trailsData && Array.isArray(trailsData.routes)) {
            renderRows();
        } else {
            fetch(relToRoot('data/foma_trails.json'), sig)
                .then((r) => (r.ok ? r.json() : null))
                .then((d) => {
                    if (d && Array.isArray(d.routes)) {
                        trailsData = d;
                        window.ATHOS_FOMA_TRAILS = d;
                        renderRows();
                    }
                })
                .catch(() => {});
        }
    }

    function mountHub() {
        if (hubAbort) hubAbort.abort();
        hubAbort = new AbortController();
        var simpleModeActive = renderElderSimpleMode();
        if (!simpleModeActive) {
            initNamedayFinder();
            renderFamilyFeastsPanel();
        }
        initTrailsTable();
        initFollowMonasteries();
        initNewsReader();
        initHomeNewsPreview();
        initUnifiedSearch();
        initQuickSaveButtons();
        initProgressTracker();
        initServiceWorkerAndOfflinePack();
    }
    function unmountHub() {
        if (hubAbort) {
            hubAbort.abort();
            hubAbort = null;
        }
    }
    mountHub();
    window.addEventListener('athos:date-rollover', renderElderSimpleMode);
    window.addEventListener('athos:account-changed', renderElderSimpleMode);
    if (window.AthosPageNav) {
        window.AthosPageNav.onMount('hub', mountHub);
        window.AthosPageNav.onUnmount?.('hub', unmountHub);
    } else {
        (window.__ATHOS_MOUNTS = window.__ATHOS_MOUNTS || []).push(['hub', mountHub]);
        (window.__ATHOS_UNMOUNTS = window.__ATHOS_UNMOUNTS || []).push(['hub', unmountHub]);
    }
})();
