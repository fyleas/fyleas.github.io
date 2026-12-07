/*
 * Fyleas Next-Generation Growth Modules:
 * 1. «Πού έχει Ακολουθία Σήμερα;» + Client ICS RRULE/EXDATE/CANCELLED Parser + Parish Schedule QR/Print + Broadcast Guide
 * 2. Clickable Word-Level Interactive Gospel Study (Patriarchal 1904 Edition + Personal Vocabulary)
 * 3. Interactive Historical Atlas of Mount Athos (Verified Milestones & Archive Links)
 */
(function () {
    'use strict';

    const ctx = window.AthosContext;
    const lib = window.AthosLibrary;
    const acc = window.AthosAccount;
    const Ico = window.AthosIcons;
    if (!ctx) return;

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

    function pad2(n) {
        return String(n).padStart(2, '0');
    }

    function escIcs(s) {
        return String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
    }

    // ===== RFC 5545 Client-Side iCalendar (.ics) Parser & RRULE/EXDATE/RECURRENCE-ID Expander =====
    function parseIcsDateToken(rawVal) {
        const val = String(rawVal || '').trim();
        const mDate = val.match(/^(\d{4})(\d{2})(\d{2})$/);
        if (mDate) {
            return { dateKey: `${mDate[1]}-${mDate[2]}-${mDate[3]}`, time: '', allDay: true };
        }
        const mDt = val.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})/);
        if (mDt) {
            return {
                dateKey: `${mDt[1]}-${mDt[2]}-${mDt[3]}`,
                time: `${mDt[4]}:${mDt[5]}`,
                allDay: false,
                utc: val.endsWith('Z')
            };
        }
        return null;
    }

    function unfoldIcsLines(text) {
        return String(text || '')
            .replace(/\r+\n/g, '\n')
            .replace(/\r/g, '\n')
            .replace(/\n[ \t]/g, '')
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean);
    }

    function parseIcsEvents(icsText, metaSource) {
        const lines = unfoldIcsLines(icsText);
        const rawEvents = [];
        let cur = null;

        lines.forEach((ln) => {
            if (ln === 'BEGIN:VEVENT') {
                cur = { exdates: new Set() };
                return;
            }
            if (ln === 'END:VEVENT') {
                if (cur && cur.uid && cur.start) rawEvents.push(cur);
                cur = null;
                return;
            }
            if (!cur) return;
            const sep = ln.indexOf(':');
            if (sep <= 0) return;
            const left = ln.slice(0, sep);
            const val = ln.slice(sep + 1);
            const prop = left.split(';')[0].toUpperCase();
            const unesc = val.replace(/\\n/gi, ' ').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\').trim();

            if (prop === 'UID') cur.uid = unesc;
            else if (prop === 'SUMMARY') cur.summary = unesc;
            else if (prop === 'LOCATION') cur.location = unesc;
            else if (prop === 'DESCRIPTION') cur.description = unesc.slice(0, 260);
            else if (prop === 'STATUS') cur.status = unesc.toUpperCase();
            else if (prop === 'RRULE') {
                cur.rrule = {};
                val.split(';').forEach((kv) => {
                    const [k, v] = kv.split('=');
                    if (k && v) cur.rrule[k.toUpperCase()] = v.toUpperCase();
                });
            } else if (prop === 'DTSTART') {
                cur.start = parseIcsDateToken(val);
                const tzMatch = left.match(/TZID=([^;]+)/i);
                if (tzMatch) cur.tz = tzMatch[1];
            } else if (prop === 'DTEND') {
                cur.end = parseIcsDateToken(val);
            } else if (prop === 'RECURRENCE-ID') {
                cur.recurrenceId = parseIcsDateToken(val)?.dateKey || '';
            } else if (prop === 'EXDATE') {
                val.split(',').forEach((tok) => {
                    const p = parseIcsDateToken(tok);
                    if (p?.dateKey) cur.exdates.add(p.dateKey);
                });
            }
        });

        const baseEvents = new Map();
        const overrides = new Map();
        rawEvents.forEach((ev) => {
            if (ev.recurrenceId) {
                overrides.set(`${ev.uid}||${ev.recurrenceId}`, ev);
            } else {
                baseEvents.set(ev.uid, ev);
            }
        });

        return { baseEvents: Array.from(baseEvents.values()), overrides, source: metaSource || {} };
    }

    function expandParsedIcsInRange(parsed, rangeStart, rangeEnd) {
        const DOW_TO_ICS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
        const occs = [];
        const dedup = new Set();

        const emitOcc = (base, dateKey, ov) => {
            const k = `${base.uid}||${dateKey}`;
            if (dedup.has(k)) return;
            dedup.add(k);
            const ev = ov || base;
            const startTok = ev.start || base.start;
            const endTok = ev.end || base.end;
            occs.push({
                id: k,
                uid: base.uid,
                date: dateKey,
                time: startTok?.time || '',
                endTime: endTok?.time || '',
                allDay: Boolean(startTok?.allDay),
                tz: ev.tz || base.tz || parsed.source.tz || 'Europe/Athens',
                summary: ev.summary || base.summary || 'Εκκλησιαστική Ακολουθία',
                location: ev.location || base.location || parsed.source.parishName || '',
                description: ev.description || base.description || '',
                cancelled: (ev.status === 'CANCELLED'),
                parishName: parsed.source.parishName || 'Εισαγμένη Ενορία (.ics)',
                sourceUrl: parsed.source.url || '',
                area: parsed.source.area || ''
            });
        };

        const daysSpan = Math.min(35, Math.max(0, ctx.diffCivilDays(rangeStart, rangeEnd)));

        (parsed.baseEvents || []).forEach((ev) => {
            if (!ev.start?.dateKey) return;
            if (!ev.rrule) {
                const dk = ev.start.dateKey;
                if (dk >= rangeStart && dk <= rangeEnd && !ev.exdates.has(dk)) {
                    emitOcc(ev, dk, parsed.overrides.get(`${ev.uid}||${dk}`));
                }
                return;
            }
            const freq = ev.rrule.FREQ;
            const byDay = ev.rrule.BYDAY ? ev.rrule.BYDAY.split(',').map((s) => s.replace(/^[-+]?\d+/, '')) : null;
            const untilTok = ev.rrule.UNTIL ? parseIcsDateToken(ev.rrule.UNTIL)?.dateKey : null;
            const baseDow = DOW_TO_ICS[new Date(`${ev.start.dateKey}T12:00:00Z`).getUTCDay()];
            const baseMmdd = ev.start.dateKey.slice(5, 10);
            const baseDd = ev.start.dateKey.slice(8, 10);

            for (let i = 0; i <= daysSpan; i++) {
                const dk = ctx.shiftCivilKey(rangeStart, i);
                if (dk < ev.start.dateKey) continue;
                if (untilTok && dk > untilTok) continue;
                if (ev.exdates.has(dk)) continue;

                const dow = DOW_TO_ICS[new Date(`${dk}T12:00:00Z`).getUTCDay()];
                let match = false;
                if (freq === 'DAILY') match = true;
                else if (freq === 'WEEKLY') match = byDay ? byDay.includes(dow) : (dow === baseDow);
                else if (freq === 'MONTHLY') match = dk.slice(8, 10) === baseDd;
                else if (freq === 'YEARLY') match = dk.slice(5, 10) === baseMmdd;

                if (match) emitOcc(ev, dk, parsed.overrides.get(`${ev.uid}||${dk}`));
            }
        });

        return occs.sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
    }

    let parishGospelAbort = null;
    let parishCtxUnsub = null;

    function unmountParishGospel() {
        if (parishGospelAbort) {
            parishGospelAbort.abort();
            parishGospelAbort = null;
        }
        if (typeof parishCtxUnsub === 'function') {
            try { parishCtxUnsub(); } catch (e) {}
            parishCtxUnsub = null;
        }
    }

    // ===== 1. «Πού έχει Ακολουθία Σήμερα;», Παραρτήματα Ενοριών & Οδηγός Μεταδόσεων (/akolouthies/) =====
    function initParishServicesFinder(signal) {
        const app = qs('#parishApp');
        if (!app) return;

        const PARISH_FEEDS_KEY = 'athos-parish-feeds-v1';
        const PRESET_AREAS = {
            thessaloniki: { label: 'Θεσσαλονίκη', lat: 40.6401, lon: 22.9444 },
            athens: { label: 'Αθήνα', lat: 37.9838, lon: 23.7275 },
            volos: { label: 'Νέα Ιωνία Βόλου', lat: 39.3736, lon: 22.9288 },
            ouranoupoli: { label: 'Ουρανούπολη', lat: 40.3261, lon: 23.9806 }
        };

        const areaSel = qs('#parishAreaSel');
        const rangeBtns = Array.from(document.querySelectorAll('[data-parish-range]'));
        const typeBtns = Array.from(document.querySelectorAll('[data-parish-type]'));
        const icsFileIn = qs('#parishIcsFile');
        const icsParishName = qs('#parishIcsName');
        const icsImportStatus = qs('#parishIcsStatus');
        const scheduleList = qs('#parishScheduleList');
        const scheduleCount = qs('#parishScheduleCount');
        const churchSearchBtn = qs('#parishOsmSearchBtn');
        const churchStatus = qs('#parishOsmStatus');
        const churchList = qs('#parishOsmResults');
        const gpsBtn = qs('#parishGpsBtn');
        const timeFromIn = qs('#parishTimeFrom');
        const timeToIn = qs('#parishTimeTo');
        const feastMatchOnlyIn = qs('#parishFeastMatchOnly');

        let activeRange = 'today';
        let activeType = 'all';
        let userPos = { ...PRESET_AREAS.thessaloniki };

        const readFeeds = () => {
            try {
                const raw = acc ? acc.readKey(PARISH_FEEDS_KEY, []) : JSON.parse(localStorage.getItem(PARISH_FEEDS_KEY) || '[]');
                return Array.isArray(raw) ? raw : [];
            } catch (e) {
                return [];
            }
        };
        const writeFeeds = (arr) => {
            const clean = Array.isArray(arr) ? arr.slice(0, 12) : [];
            if (acc) return acc.writeKey(PARISH_FEEDS_KEY, clean);
            return ctx.safeStorageSet(PARISH_FEEDS_KEY, JSON.stringify(clean));
        };

        function inferServiceKind(summary) {
            const s = String(summary || '').toLowerCase();
            if (s.includes('λειτουργ')) return 'liturgy';
            if (s.includes('εσπεριν')) return 'vespers';
            if (s.includes('αγρυπν')) return 'vigil';
            if (s.includes('όρθρ') || s.includes('ορθρ')) return 'matins';
            if (s.includes('παράκλησ') || s.includes('παρακλησ')) return 'paraklesis';
            return 'other';
        }

        const FEAST_STOP_WORDS = new Set([
            'αγιος', 'αγιου', 'αγια', 'αγιας', 'αγιων', 'οσιος', 'οσιου', 'οσιας', 'οσιων',
            'μαρτυς', 'μαρτυρος', 'μαρτυρων', 'ιερομαρτυρος', 'οσιομαρτυρος',
            'αποστολος', 'αποστολου', 'προφητης', 'προφητου', 'ιερος', 'ιερου',
            'ναος', 'ναου', 'μονη', 'μονης', 'εορτη', 'μνημη', 'μεγας', 'μεγαλου', 'μεγαλης',
            'κυριου', 'θεου', 'πατρος', 'ημων'
        ]);

        function normalizeGr(s) {
            return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        }

        function extractFeastTokens(text) {
            return normalizeGr(text)
                .split(/[^a-zα-ω0-9]+/i)
                .filter((t) => t.length >= 4 && !FEAST_STOP_WORDS.has(t));
        }

        function tokensMatchText(tokens, normalizedTarget) {
            if (!tokens.length || !normalizedTarget) return false;
            return tokens.some((tok) => {
                const stem = tok.length >= 6 ? tok.slice(0, tok.length - 2) : tok;
                return stem.length >= 4 && normalizedTarget.includes(stem);
            });
        }

        function matchFeastForOccurrence(occ, todayK, personalFeasts) {
            const occText = normalizeGr(`${occ.summary || ''} ${occ.location || ''} ${occ.parishName || ''}`);
            const occYear = occ.date.slice(0, 4);
            const occMmdd = occ.date.slice(5);

            for (const f of personalFeasts) {
                if (!f) continue;
                if (f.mmdd) {
                    const fCivil = (f.cal === 'old' && ctx.julianToCivilKey)
                        ? ctx.julianToCivilKey(`${occYear}-${f.mmdd}`)
                        : `${occYear}-${f.mmdd}`;
                    if (fCivil === occ.date || f.mmdd === occMmdd) {
                        return { matched: true, label: f.title || 'Προσωπική εορτή' };
                    }
                }
                if (f.title && tokensMatchText(extractFeastTokens(f.title), occText)) {
                    return { matched: true, label: f.title };
                }
            }

            const fixed = window.ATHOS_EORTOLOGIO?.fixed || {};
            const candidateFeasts = [
                ...(Array.isArray(fixed[occMmdd]) ? fixed[occMmdd] : []),
                ...(todayK && todayK.slice(5) !== occMmdd && Array.isArray(fixed[todayK.slice(5)]) ? fixed[todayK.slice(5)] : [])
            ];
            for (const feastTitle of candidateFeasts) {
                if (tokensMatchText(extractFeastTokens(feastTitle), occText)) {
                    return { matched: true, label: feastTitle };
                }
            }
            return { matched: false, label: '' };
        }

        function matchesTimeWindow(occ, fromTime, toTime) {
            if (!occ.time) return true; // all-day events are not filtered out by time window
            const from = fromTime || '00:00';
            const to = toTime || '23:59';
            if (from <= to) return occ.time >= from && occ.time <= to;
            return occ.time >= from || occ.time <= to;
        }

        function renderSchedules() {
            if (!scheduleList) return;
            const feeds = readFeeds();
            const todayK = ctx.getDate ? ctx.getDate() : ctx.athensDateKey(new Date());
            const rStart = activeRange === 'tomorrow' ? ctx.shiftCivilKey(todayK, 1) : todayK;
            const rEnd = activeRange === 'week' ? ctx.shiftCivilKey(todayK, 6) : rStart;
            const fromTime = timeFromIn?.value || '00:00';
            const toTime = timeToIn?.value || '23:59';
            const feastOnly = Boolean(feastMatchOnlyIn?.checked);
            const rawPersonalFeasts = acc ? acc.readKey('athos-personal-feasts-v1', []) : [];
            const personalFeasts = Array.isArray(rawPersonalFeasts) ? rawPersonalFeasts : [];

            let occs = [];
            feeds.forEach((f) => {
                const parsed = parseIcsEvents(f.icsText || '', { parishName: f.parishName, area: f.area, url: f.url || '' });
                occs = occs.concat(expandParsedIcsInRange(parsed, rStart, rEnd));
            });

            if (activeType !== 'all') {
                occs = occs.filter((o) => inferServiceKind(o.summary) === activeType);
            }
            occs = occs.filter((o) => matchesTimeWindow(o, fromTime, toTime));
            occs = occs.map((o) => ({ ...o, feastMatch: matchFeastForOccurrence(o, todayK, personalFeasts) }));
            if (feastOnly) {
                occs = occs.filter((o) => o.feastMatch.matched);
            }
            occs.sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));

            scheduleList.replaceChildren();
            if (!feeds.length) {
                if (scheduleCount) {
                    scheduleCount.textContent = `Δεν έχει εισαχθεί ακόμη δημόσιο πρόγραμμα (.ics) ενορίας (${PRESET_AREAS[areaSel?.value]?.label || userPos.label}) — η απουσία αρχείου δεν σημαίνει ότι δεν τελείται ακολουθία.`;
                }
                const emptyCard = createEl('article', 'hub-card');
                emptyCard.append(createEl('span', 'hub-card-kicker', 'Μη επιβεβαιωμένο δημοσιευμένο πρόγραμμα'));
                emptyCard.append(createEl('h3', '', 'Χρειάζεται επιβεβαιωμένη πηγή ενορίας ή αρχείο .ics'));
                emptyCard.append(createEl('p', 'muted-sub', 'Δεν εφευρίσκουμε ωράρια ακολουθιών. Εισαγάγετε ένα δημόσιο αρχείο .ics ενορίας παρακάτω, δημιουργήστε εβδομαδιαίο πρόγραμμα ενορίας ή συμβουλευτείτε τους επίσημους ιστότοπους ενοριών και τον χάρτη ναών.'));
                scheduleList.append(emptyCard);
                return;
            }

            if (scheduleCount) {
                scheduleCount.textContent = `Επιβεβαιωμένες ακολουθίες από εισαγόμενα προγράμματα (${feeds.length} ενορίες): ${occs.length} καταχωρίσεις (${rStart} – ${rEnd}).`;
            }
            if (!occs.length) {
                const reasons = [];
                if (fromTime !== '00:00' || toTime !== '23:59') reasons.push(`χρονικό παράθυρο ${fromTime}–${toTime}`);
                if (feastOnly) reasons.push('συσχέτιση με σημερινή / προσωπική εορτή');
                if (activeType !== 'all') reasons.push('επιλεγμένο είδος ακολουθίας');
                const reasonText = reasons.length
                    ? `Δεν βρέθηκαν ακολουθίες στα εισαγόμενα προγράμματα για τα ενεργά φίλτρα (${reasons.join(', ')}) στο διάστημα ${rStart} – ${rEnd}.`
                    : `Δεν βρέθηκαν ακολουθίες στα εισαγόμενα προγράμματα για το διάστημα ${rStart} – ${rEnd}.`;
                scheduleList.append(createEl('p', 'live-note', reasonText));
                return;
            }

            occs.forEach((o) => {
                const card = createEl('article', 'hub-card');
                card.append(createEl('span', 'hub-card-kicker', `${ctx.formatGreekDate(o.date, false)}${o.time ? ` · ${o.time}${o.endTime ? '–' + o.endTime : ''}` : ''} · ${o.parishName}`));
                const h3 = createEl('h3', '', o.cancelled ? `[ΑΚΥΡΩΜΕΝΗ] ${o.summary}` : o.summary);
                if (o.cancelled) h3.style.color = '#d98c8c';
                card.append(h3);
                if (o.feastMatch?.matched) {
                    card.append(createEl('p', 'fast-main', `Συμπίπτει με εορτή${o.feastMatch.label ? `: ${o.feastMatch.label}` : ''}`));
                }
                if (o.location) card.append(createEl('p', 'muted-sub', `Τόπος: ${o.location} (Ζώνη: ${o.tz})`));
                if (o.description) card.append(createEl('p', 'live-note', o.description));

                const row = createEl('div', 'icon-toolbar');
                const readHref = `${relToRoot('imerologio/anagnosmata/index.html')}?date=${o.date}&calendar=${ctx.getCal() || 'new'}`;
                const readA = Ico
                    ? Ico.makeControl({ href: readHref, icon: 'book-open', label: `Αναγνώσματα ημέρας: ${o.date}`, tooltip: 'Αναγνώσματα & Συναξάρι ημέρας', labeled: true, shortLabel: 'Αναγνώσματα' })
                    : createEl('a', 'control-btn', 'Αναγνώσματα');
                if (!Ico) readA.href = readHref;
                row.append(readA);

                const addCal = Ico
                    ? Ico.makeControl({ icon: 'calendar-plus', label: `Αποθήκευση στο Ημερολόγιό μου: ${o.summary}`, tooltip: 'Αποθήκευση στο Ημερολόγιό μου', labeled: true, shortLabel: 'Αποθήκευση στο Ημερολόγιό μου' })
                    : createEl('button', 'control-btn', 'Αποθήκευση στο Ημερολόγιό μου');
                addCal.addEventListener('click', () => {
                    if (acc && typeof acc.requireAuth === 'function' && !acc.requireAuth()) return;
                    if (!window.AthosPersonalCalendar?.saveEvent) {
                        if (Ico) Ico.setCardStatus(addCal, 'Μη διαθέσιμο Προσωπικό Ημερολόγιο');
                        return;
                    }
                    const r = window.AthosPersonalCalendar.saveEvent({
                        title: `${o.summary} (${o.parishName})`,
                        date: o.date,
                        allDay: !o.time,
                        startTime: o.time || '',
                        endTime: o.endTime || '',
                        category: 'church'
                    });
                    if (Ico) Ico.setCardStatus(addCal, r?.ok ? 'Αποθηκεύτηκε στο Προσωπικό Ημερολόγιο ✓' : 'Σφάλμα');
                });
                row.append(addCal);
                card.append(row, createEl('p', 'moni-action-status', ''));
                scheduleList.append(card);
            });
        }

        // Import public .ics file locally
        icsFileIn?.addEventListener('change', async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            if (f.size > 1024 * 1024) {
                if (icsImportStatus) icsImportStatus.textContent = 'Το αρχείο .ics υπερβαίνει το όριο 1 MB.';
                return;
            }
            try {
                const txt = await f.text();
                const label = (icsParishName?.value || '').trim() || f.name.replace(/\.ics$/i, '');
                const parsed = parseIcsEvents(txt, { parishName: label });
                if (!parsed.baseEvents.length) throw new Error('empty');
                const cur = readFeeds().filter((x) => x.parishName !== label);
                cur.unshift({ parishName: label, area: areaSel?.value || 'local', icsText: txt, importedAt: new Date().toISOString() });
                const res = writeFeeds(cur);
                if (res?.ok === false) {
                    if (res.error === 'login-required') acc?.requireAuth?.();
                    if (icsImportStatus) {
                        icsImportStatus.textContent = res.error === 'login-required'
                            ? 'Συνδεθείτε με Google για αποθήκευση προγραμμάτων.'
                            : (res.error || 'Αδυναμία αποθήκευσης προγράμματος ενορίας.');
                    }
                    renderSchedules();
                } else {
                    if (icsImportStatus) icsImportStatus.textContent = `Εισήχθησαν ${parsed.baseEvents.length} ακολουθίες/κανόνες RRULE για «${label}» (τοπικά).`;
                    renderSchedules();
                }
            } catch (err) {
                if (icsImportStatus) icsImportStatus.textContent = 'Δεν βρέθηκαν έγκυρα VEVENT στο αρχείο .ics.';
            }
            e.target.value = '';
        });

        qs('#parishClearFeedsBtn')?.addEventListener('click', () => {
            const res = writeFeeds([]);
            if (res?.ok === false) {
                if (res.error === 'login-required') acc?.requireAuth?.();
                if (icsImportStatus) {
                    icsImportStatus.textContent = res.error === 'login-required'
                        ? 'Συνδεθείτε με Google για διαχείριση προγραμμάτων.'
                        : (res.error || 'Αδυναμία καθαρισμού προγραμμάτων.');
                }
                return;
            }
            if (icsImportStatus) icsImportStatus.textContent = 'Καθαρίστηκαν τα εισαγόμενα προγράμματα ενοριών.';
            renderSchedules();
        });

        // Free Parish Weekly Schedule Builder + Printable QR Code + ICS Download
        const pForm = qs('#parishCreatorForm');
        const pQrBox = qs('#parishQrOut');
        const pBuilderStatus = qs('#parishBuilderStatus');
        pForm?.addEventListener('submit', (e) => {
            e.preventDefault();
            const pName = (qs('#pfParishName')?.value || '').trim();
            const svcTitle = (qs('#pfServiceTitle')?.value || '').trim() || 'Όρθρος & Θεία Λειτουργία';
            const dayCode = qs('#pfDayCode')?.value || 'SU';
            const sTime = qs('#pfStartTime')?.value || '07:30';
            const eTime = qs('#pfEndTime')?.value || '10:15';
            if (!pName) {
                if (pBuilderStatus) pBuilderStatus.textContent = 'Συμπληρώστε την ονομασία της ενορίας / ναού.';
                return;
            }
            const todayK = ctx.athensDateKey(new Date());
            const dStr = todayK.replace(/-/g, '');
            const st = sTime.replace(':', '') + '00';
            const et = eTime.replace(':', '') + '00';
            const uid = `parish-${Date.now()}@fyleas.github.io`;
            const ics = [
                'BEGIN:VCALENDAR',
                'VERSION:2.0',
                'PRODID:-//Agioritiko Proskynima//Parish Schedule//EL',
                'CALSCALE:GREGORIAN',
                'BEGIN:VEVENT',
                `UID:${uid}`,
                `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d{3}/g, '')}`,
                `DTSTART;TZID=Europe/Athens:${dStr}T${st}`,
                `DTEND;TZID=Europe/Athens:${dStr}T${et}`,
                `RRULE:FREQ=WEEKLY;BYDAY=${dayCode}`,
                `SUMMARY:${escIcs(svcTitle)}`,
                `LOCATION:${escIcs(pName)}`,
                'END:VEVENT',
                'END:VCALENDAR'
            ].join('\r\n');

            const cur = readFeeds().filter((x) => x.parishName !== pName);
            cur.unshift({ parishName: pName, area: areaSel?.value || 'custom', icsText: ics, importedAt: new Date().toISOString() });
            const res = writeFeeds(cur);
            if (res?.ok === false) {
                if (res.error === 'login-required') acc?.requireAuth?.();
                if (pBuilderStatus) {
                    pBuilderStatus.textContent = res.error === 'login-required'
                        ? 'Συνδεθείτε με Google για αποθήκευση προγράμματος.'
                        : (res.error || 'Αδυναμία αποθήκευσης προγράμματος.');
                }
                return;
            }
            renderSchedules();

            const blob = new Blob([ics + '\r\n'], { type: 'text/calendar;charset=utf-8' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `programma-${pName.slice(0, 24).replace(/\s+/g, '-').toLowerCase()}.ics`;
            document.body.append(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(a.href), 1500);

            if (pQrBox && window.AthosQR) {
                const curHref = (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost')
                    ? `https://fyleas.github.io${window.location.pathname}${window.location.search}`
                    : window.location.href;
                pQrBox.replaceChildren(
                    createEl('p', 'fast-main', `Πρόγραμμα: ${pName}`),
                    createEl('p', 'muted-sub', `${svcTitle} (${sTime}–${eTime}) · Εξήχθη σε .ics`),
                    window.AthosQR.createSvg(curHref, 136),
                    createEl('p', 'muted-sub', `Σύνδεσμος: ${pName}`)
                );
            }
            if (pBuilderStatus) pBuilderStatus.textContent = `Δημιουργήθηκε το πρόγραμμα για «${pName}», αποθηκεύτηκε τοπικά στη λίστα & κατέβηκε το .ics.`;
        });

        // Live Broadcast Guide Filters (No fake LIVE badges, no YouTube Data API)
        const bcBtns = Array.from(document.querySelectorAll('[data-broadcast-cat]'));
        const bcCards = Array.from(document.querySelectorAll('[data-broadcast-item]'));
        bcBtns.forEach((b) => {
            b.addEventListener('click', () => {
                const cat = b.dataset.broadcastCat;
                bcBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
                bcCards.forEach((c) => {
                    c.hidden = !(cat === 'all' || c.dataset.broadcastItem === cat);
                });
            });
        });

        document.querySelectorAll('[data-broadcast-remind]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const title = btn.dataset.broadcastRemind || 'Ορθόδοξη Μετάδοση';
                if (!window.AthosPersonalCalendar) return;
                const r = window.AthosPersonalCalendar.saveEvent({
                    title: `Μετάδοση: ${title}`,
                    date: ctx.athensDateKey(new Date()),
                    allDay: false,
                    startTime: '08:00',
                    endTime: '10:00',
                    category: 'feast'
                });
                if (Ico) Ico.setCardStatus(btn, r?.ok ? 'Προστέθηκε υπενθύμιση στο Ημερολόγιό σας' : 'Σφάλμα');
            });
        });

        // Local Overpass Nearby Orthodox Churches Finder (sorted by local Haversine distance)
        function haversineKm(aLat, aLon, bLat, bLon) {
            const R = 6371, r = (x) => x * Math.PI / 180;
            const dLat = r(bLat - aLat), dLon = r(bLon - aLon);
            const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(aLat)) * Math.cos(r(bLat)) * Math.sin(dLon / 2) ** 2;
            return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
        }

        gpsBtn?.addEventListener('click', () => {
            if (!('geolocation' in navigator)) {
                if (churchStatus) churchStatus.textContent = 'Το GPS δεν υποστηρίζεται — επιλέξτε περιοχή από τη λίστα.';
                return;
            }
            if (churchStatus) churchStatus.textContent = 'Ανάγνωση θέσης συσκευής (χωρίς αποθήκευση ιστορικού)…';
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    userPos = { label: 'Θέση GPS συσκευής', lat: pos.coords.latitude, lon: pos.coords.longitude };
                    if (churchStatus) churchStatus.textContent = `Ορίστηκε προσωρινό σημείο αναφοράς GPS (${userPos.lat.toFixed(3)}, ${userPos.lon.toFixed(3)}). Πατήστε «Αναζήτηση Ναών».`;
                },
                () => { if (churchStatus) churchStatus.textContent = 'Δεν δόθηκε πρόσβαση GPS — χρησιμοποιείται η επιλεγμένη πόλη.'; },
                { enableHighAccuracy: false, timeout: 9000 }
            );
        });

        let parishOsmAbort = null;
        signal?.addEventListener('abort', () => {
            if (parishOsmAbort) parishOsmAbort.abort();
        }, { once: true });

        churchSearchBtn?.addEventListener('click', async () => {
            if (!churchList) return;
            const p = PRESET_AREAS[areaSel?.value] || userPos;
            const activePt = userPos.label === 'Θέση GPS συσκευής' ? userPos : p;
            if (parishOsmAbort) parishOsmAbort.abort();
            parishOsmAbort = new AbortController();
            if (churchStatus) churchStatus.textContent = `Αναζήτηση κοντινών Ορθοδόξων ναών (${activePt.label})…`;
            const q = `[out:json][timeout:18];nwr(around:10000,${activePt.lat.toFixed(4)},${activePt.lon.toFixed(4)})["amenity"="place_of_worship"]["religion"="christian"]["denomination"~"^(orthodox|greek_orthodox)$"];out center 25;`;
            try {
                const res = await fetch('https://overpass-api.de/api/interpreter', {
                    method: 'POST',
                    signal: parishOsmAbort.signal,
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
                    body: 'data=' + encodeURIComponent(q)
                });
                if (signal?.aborted) return;
                if (!res.ok) throw new Error('overpass');
                const d = await res.json();
                const rows = (d.elements || []).map((el) => {
                    const lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon;
                    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
                    return {
                        name: el.tags?.['name:el'] || el.tags?.name || 'Ορθόδοξος Ναός',
                        dist: haversineKm(activePt.lat, activePt.lon, lat, lon),
                        lat, lon,
                        website: el.tags?.website || el.tags?.['contact:website'] || ''
                    };
                }).filter(Boolean).sort((a, b) => a.dist - b.dist).slice(0, 15);
                churchList.replaceChildren();
                if (churchStatus) {
                    churchStatus.textContent = rows.length
                        ? `Βρέθηκαν ${rows.length} ναοί. Τα ωράρια ακολουθιών προβάλλουν εφόσον έχει προστεθεί πρόγραμμα της ενορίας.`
                        : 'Δεν βρέθηκαν καταχωρισμένοι ναοί σε ακτίνα 10 χλμ.';
                }
                rows.forEach((r) => {
                    const card = createEl('article', 'hub-card');
                    card.append(createEl('span', 'hub-card-kicker', `${r.dist.toFixed(1)} χλμ`));
                    card.append(createEl('h3', '', r.name));
                    card.append(createEl('p', 'muted-sub', 'Μη επιβεβαιωμένο ωράριο (επικοινωνήστε με την ενορία ή φορτώστε το πρόγραμμά της).'));
                    const bar = createEl('div', 'icon-toolbar');
                    let navA;
                    if (Ico) {
                        navA = Ico.makeControl({ href: `https://www.google.com/maps/dir/?api=1&destination=${r.lat},${r.lon}`, external: true, icon: 'navigation', label: `Οδηγίες Maps: ${r.name}`, tooltip: 'Οδηγίες μετάβασης' });
                    } else {
                        navA = createEl('a', 'control-btn', 'Maps');
                        navA.href = `https://www.google.com/maps/dir/?api=1&destination=${r.lat},${r.lon}`;
                        navA.target = '_blank';
                        navA.rel = 'noopener noreferrer';
                    }
                    bar.append(navA);
                    if (r.website && /^https?:\/\//i.test(r.website)) {
                        let webA;
                        if (Ico) {
                            webA = Ico.makeControl({ href: r.website, external: true, icon: 'external-link', label: `Επίσημη ιστοσελίδα: ${r.name}`, tooltip: 'Ιστοσελίδα ναού' });
                        } else {
                            webA = createEl('a', 'control-btn', 'Ιστοσελίδα');
                            webA.href = r.website;
                            webA.target = '_blank';
                            webA.rel = 'noopener noreferrer';
                        }
                        bar.append(webA);
                    }
                    card.append(bar);
                    churchList.append(card);
                });
            } catch (err) {
                if (err?.name === 'AbortError') return;
                if (churchStatus) churchStatus.textContent = 'Η αναζήτηση ναών δεν είναι προσωρινά διαθέσιμη — χρησιμοποιήστε τους επίσημους συνδέσμους ενοριών.';
            }
        });

        areaSel?.addEventListener('change', () => {
            if (PRESET_AREAS[areaSel.value]) userPos = { ...PRESET_AREAS[areaSel.value] };
            renderSchedules();
        });
        rangeBtns.forEach((b) => b.addEventListener('click', () => {
            activeRange = b.dataset.parishRange;
            rangeBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
            renderSchedules();
        }));
        typeBtns.forEach((b) => b.addEventListener('click', () => {
            activeType = b.dataset.parishType;
            typeBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
            renderSchedules();
        }));
        timeFromIn?.addEventListener('change', renderSchedules);
        timeToIn?.addEventListener('change', renderSchedules);
        feastMatchOnlyIn?.addEventListener('change', renderSchedules);
        parishCtxUnsub = ctx.subscribe?.(renderSchedules) || null;
        renderSchedules();
    }

    // ===== 2. Clickable Original Greek Gospel Study (/evangelio/) — Patriarchal 1904 Text =====
    function initInteractiveGospel(signal) {
        const app = qs('#gospelInteractiveApp');
        if (!app) return;

        const VOCAB_KEY = 'athos-gospel-vocab-v1';
        const PASSAGES = {
            john1: {
                ref: 'Κατὰ Ἰωάννην Α΄, 1, 3α — Επιλεγμένο απόσπασμα Προλόγου (Πατριαρχικό Κείμενο 1904)',
                scopeNote: 'Εύρος διαδραστικής ανάλυσης: στίχος 1 και στίχος 3α (για ολόκληρο το κείμενο επιλέξτε το Ιερό Ευαγγέλιο ή την ενότητα «Ιερά Κείμενα και Ακολουθίες» παρακάτω).',
                tokens: [
                    { w: 'Ἐν', l: 'ἐν', p: 'Πρόθεση', g: '+ Δοτική · δηλώνει κατάσταση / σφαίρα', m: 'Μέσα σε, εντός (χωρίς χρονική έναρξη· προαιώνια συνύπαρξη)', refs: 'Γεν. Α΄,1 · Πρβλ. Ιω. ΙΖ΄,5' },
                    { w: 'ἀρχῇ', l: 'ἀρχή, -ῆς (ἡ)', p: 'Ουσιαστικό θηλυκό', g: 'Δοτική ενικού', m: 'Πηγή, αρχή κάθε κτίσεως, προαιώνια ύπαρξη προ του χρόνου', refs: 'Γεν. Α΄,1 · Α΄ Ιω. Α΄,1' },
                    { w: 'ἦν', l: 'εἰμί', p: 'Ρήμα', g: 'Παρατατικός οριστικής, γ΄ ενικό', m: 'Υπήρχε διαρκώς και προαιωνίως (αντίθεση με το «ἐγένετο» = έγινε)', refs: 'Ιω. Α΄,2, 4, 8, 9 · Η΄,58' },
                    { w: 'ὁ', l: 'ὁ, ἡ, τό', p: 'Οριστικό άρθρο', g: 'Ονομαστική ενικού αρσενικού', m: 'Ορίζει το πρόσωπο του Λόγου', refs: 'Ιω. Α΄,1' },
                    { w: 'Λόγος,', l: 'Λόγος, -ου (ὁ)', p: 'Ουσιαστικό αρσενικό', g: 'Ονομαστική ενικού (υποκείμενο)', m: 'Ο προαιώνιος Υιός και Λόγος του Θεού (Δημιουργός & Αποκάλυψη του Πατρός)', refs: 'Ιω. Α΄,14 · Αποκ. ΙΘ΄,13 · Ψαλμ. ΛΒ΄,6' },
                    { w: 'καὶ', l: 'καί', p: 'Σύνδεσμος παρατακτικός', g: 'Συμπλεκτικός', m: 'Και', refs: 'Κατά Ιωάννην 1:1–5' },
                    { w: 'ὁ', l: 'ὁ, ἡ, τό', p: 'Οριστικό άρθρο', g: 'Ονομαστική ενικού αρσενικού', m: 'Ο', refs: 'Ιω. Α΄,1β' },
                    { w: 'Λόγος', l: 'Λόγος, -ου (ὁ)', p: 'Ουσιαστικό αρσενικό', g: 'Ονομαστική ενικού', m: 'Ο Λόγος', refs: 'Ιω. Α΄,1β' },
                    { w: 'ἦν', l: 'εἰμί', p: 'Ρήμα', g: 'Παρατατικός οριστικής, γ΄ ενικό', m: 'Ήταν / συνυπήρχε αιωνίως', refs: 'Ιω. Α΄,1β' },
                    { w: 'πρὸς', l: 'πρός', p: 'Πρόθεση', g: '+ Αιτιατική (πρόσωπο)', m: 'Προς, σε προσωπική κοινωνία και αγάπη μετά', refs: 'Ιω. Α΄,2 · Α΄ Ιω. Α΄,2' },
                    { w: 'τὸν', l: 'ὁ, ἡ, τό', p: 'Οριστικό άρθρο', g: 'Αιτιατική ενικού αρσενικού', m: 'Τον (υπόσταση του Πατρός)', refs: 'Ιω. Α΄,1β' },
                    { w: 'Θεόν,', l: 'Θεός, -οῦ (ὁ)', p: 'Ουσιαστικό αρσενικό', g: 'Αιτιατική ενικού', m: 'Τον Θεό Πατέρα (με το άρθρο «τὸν Θεόν» δηλώνεται το Πρόσωπο του Πατρός)', refs: 'Ιω. Α΄,18 · Γ΄,16' },
                    { w: 'καὶ', l: 'καί', p: 'Σύνδεσμος', g: 'Συμπλεκτικός', m: 'Και', refs: 'Ιω. Α΄,1γ' },
                    { w: 'Θεὸς', l: 'Θεός, -οῦ (ὁ)', p: 'Ουσιαστικό αρσενικό', g: 'Ονομαστική ενικού (κατηγορούμενο χωρίς άρθρο)', m: 'Θεός κατά τη φύση/ουσία (η ανυπαρξία άρθρου στον Ιωάννη αποδίδει θεία φύση χωρίς σύγχυση προσώπων)', refs: 'Ιω. Κ΄,28 · Ρωμ. Θ΄,5' },
                    { w: 'ἦν', l: 'εἰμί', p: 'Ρήμα', g: 'Παρατατικός, γ΄ ενικό', m: 'Ήταν', refs: 'Ιω. Α΄,1γ' },
                    { w: 'ὁ', l: 'ὁ, ἡ, τό', p: 'Άρθρο', g: 'Ονομαστική ενικού αρσενικού', m: 'Ο (υποκείμενο)', refs: 'Ιω. Α΄,1γ' },
                    { w: 'Λόγος.', l: 'Λόγος, -ου (ὁ)', p: 'Ουσιαστικό αρσενικό', g: 'Ονομαστική ενικού', m: 'Ο Λόγος', refs: 'Ιω. Α΄,1γ' },
                    { w: 'πάντα', l: 'πᾶς, πᾶσα, πᾶν', p: 'Επιθετική αντωνυμία', g: 'Ονομαστική πληθυντικού ουδετέρου', m: 'Τα πάντα, όλη η δημιουργία', refs: 'Ιω. Α΄,3 · Κολ. Α΄,16' },
                    { w: 'δι’', l: 'διά', p: 'Πρόθεση', g: '+ Γενική (αίτιο/μέσο)', m: 'Δια μέσου (του Λόγου)', refs: 'Εβρ. Α΄,2' },
                    { w: 'αὐτοῦ', l: 'αὐτός, -ή, -ό', p: 'Αναφορική/προσωπική αντωνυμία', g: 'Γενική ενικού αρσενικού', m: 'Αυτού (του Λόγου)', refs: 'Ιω. Α΄,3' },
                    { w: 'ἐγένετο,', l: 'γίγνομαι / γίνομαι', p: 'Ρήμα αποθετικό', g: 'Αόριστος β΄ οριστικής, γ΄ ενικό', m: 'Έγινε, ήλθε εις το είναι εκ του μηδενός (διαφορά από το «ἦν»)', refs: 'Γεν. Α΄,3 · Ιω. Α΄,14' }
                ]
            },
            beatitudes: {
                ref: 'Κατὰ Ματθαῖον Ε΄, 3–4 — Πρώτοι δύο Μακαρισμοί (Πατριαρχικό Κείμενο 1904)',
                scopeNote: 'Εύρος διαδραστικής ανάλυσης: στίχοι 3–4 (για ολόκληρο το κεφάλαιο επιλέξτε «Κατὰ Ματθαῖον» παραπάνω ή την Καινή Διαθήκη παρακάτω).',
                tokens: [
                    { w: 'Μακάριοι', l: 'μακάριος, -α, -ον', p: 'Επίθετο', g: 'Ονομαστική πληθυντικού αρσενικού', m: 'Ευλογημένοι, αληθινά ευτυχείς εν Θεώ', refs: 'Ψαλμ. Α΄,1 · Λουκ. ΣΤ΄,20' },
                    { w: 'οἱ', l: 'ὁ, ἡ, τό', p: 'Άρθρο', g: 'Ονομαστική πληθ. αρσ.', m: 'Εκείνοι που', refs: 'Ματθ. Ε΄,3' },
                    { w: 'πτωχοὶ', l: 'πτωχός, -ή, -όν', p: 'Επίθετο', g: 'Ονομαστική πληθυντικού αρσενικού', m: 'Ταπεινοί, όσοι αναγνωρίζουν την απόλυτη ανάγκη τους για τον Θεό', refs: 'Ησ. ΞΑ΄,1 · Λουκ. Δ΄,18' },
                    { w: 'τῷ', l: 'τό', p: 'Άρθρο', g: 'Δοτική ενικού ουδετέρου (της αναφοράς)', m: 'Ως προς το', refs: 'Ματθ. Ε΄,3' },
                    { w: 'πνεύματι,', l: 'πνεῦμα, -ατος (τό)', p: 'Ουσιαστικό ουδέτερο', g: 'Δοτική ενικού', m: 'Κατά το πνεύμα / την εσωτερική διάθεση (ταπείνωση καρδίας)', refs: 'Ψαλμ. Ν΄,19' },
                    { w: 'ὅτι', l: 'ὅτι', p: 'Σύνδεσμος αιτιολογικός', g: 'Αιτιολογικός', m: 'Διότι', refs: 'Ματθ. Ε΄,3' },
                    { w: 'αὐτῶν', l: 'αὐτός', p: 'Αντωνυμία', g: 'Γενική κτητική πληθ.', m: 'Δική τους είναι', refs: 'Ματθ. Ε΄,3' },
                    { w: 'ἐστιν', l: 'εἰμί', p: 'Ρήμα', g: 'Ενεστώτας οριστικής, γ΄ ενικό', m: 'Είναι (ήδη παρούσα πραγματικότητα)', refs: 'Ματθ. Ε΄,3' },
                    { w: 'ἡ', l: 'ἡ', p: 'Άρθρο', g: 'Ονομαστική ενικού θηλυκού', m: 'Η', refs: 'Ματθ. Ε΄,3' },
                    { w: 'βασιλεία', l: 'βασιλεία, -ας (ἡ)', p: 'Ουσιαστικό θηλυκό', g: 'Ονομαστική ενικού', m: 'Βασιλεία, κυριαρχία αγάπης και χάριτος του Θεού', refs: 'Ματθ. ΣΤ΄,10 · Λουκ. ΙΖ΄,21' },
                    { w: 'τῶν', l: 'ὁ, ἡ, τό', p: 'Άρθρο', g: 'Γενική πληθ.', m: 'Των', refs: 'Ματθ. Ε΄,3' },
                    { w: 'οὐρανῶν.', l: 'οὐρανός, -οῦ (ὁ)', p: 'Ουσιαστικό αρσενικό', g: 'Γενική πληθυντικού', m: 'Ουρανών (σεβασμός αντί του ονόματος του Θεού στο κατά Ματθαίον)', refs: 'Ματθ. Γ΄,2 · Δ΄,17' },
                    { w: 'μακάριοι', l: 'μακάριος, -α, -ον', p: 'Επίθετο', g: 'Ονομαστική πληθ.', m: 'Ευλογημένοι', refs: 'Ματθ. Ε΄,4' },
                    { w: 'οἱ', l: 'ὁ', p: 'Άρθρο', g: 'Ονομαστική πληθ.', m: 'Όσοι', refs: 'Ματθ. Ε΄,4' },
                    { w: 'πενθοῦντες,', l: 'πενθέω', p: 'Μετοχή ενεστώτα', g: 'Ονομαστική πληθυντικού αρσενικού', m: 'Όσοι πενθούν (το κατά Θεόν πένθος μετανοίας)', refs: 'Β΄ Κορ. Ζ΄,10 · Ιακ. Δ΄,9' },
                    { w: 'ὅτι', l: 'ὅτι', p: 'Σύνδεσμος', g: 'Αιτιολογικός', m: 'Διότι', refs: 'Ματθ. Ε΄,4' },
                    { w: 'αὐτοὶ', l: 'αὐτός', p: 'Αντωνυμία', g: 'Ονομαστική πληθ.', m: 'Αυτοί (εμφατικά)', refs: 'Ματθ. Ε΄,4' },
                    { w: 'παρακληθήσονται.', l: 'παρακαλέω', p: 'Ρήμα', g: 'Μέλλοντας παθητικός, γ΄ πληθυντικό', m: 'Θα παρηγορηθούν από τον Θεό («θεϊκό παθητικό»)', refs: 'Ησ. ΞΑ΄,2 · Ιω. ΙΔ΄,16' }
                ]
            },
            john3: {
                ref: 'Κατὰ Ἰωάννην Γ΄, 16–17 (Πατριαρχικό Κείμενο 1904)',
                scopeNote: 'Εύρος διαδραστικής ανάλυσης: στίχοι 16–17 (διάλογος Κυρίου και Νικοδήμου).',
                tokens: [
                    { w: 'Οὕτω', l: 'οὕτως', p: 'Επίρρημα τροπικό', g: 'Τροπικό επίρρημα', m: 'Τόσο πολύ, κατά τέτοιον τρόπο', refs: 'Ιω. Γ΄,16' },
                    { w: 'γὰρ', l: 'γάρ', p: 'Σύνδεσμος αιτιολογικός', g: 'Επεξηγηματικός/αιτιολογικός', m: 'Διότι, πράγματι', refs: 'Ιω. Γ΄,16' },
                    { w: 'ἠγάπησεν', l: 'ἀγαπάω', p: 'Ρήμα', g: 'Αόριστος α΄ οριστικής, γ΄ ενικό', m: 'Αγάπησε έμπρακτα και θυσιαστικά (απόλυτη κίνηση αγάπης του Πατρός)', refs: 'Α΄ Ιω. Δ΄,9–10 · Ρωμ. Ε΄,8' },
                    { w: 'ὁ', l: 'ὁ, ἡ, τό', p: 'Οριστικό άρθρο', g: 'Ονομαστική ενικού αρσενικού', m: 'Ο', refs: 'Ιω. Γ΄,16' },
                    { w: 'Θεὸς', l: 'Θεός, -οῦ (ὁ)', p: 'Ουσιαστικό αρσενικό', g: 'Ονομαστική ενικού', m: 'Ο Θεός Πατήρ', refs: 'Ιω. Α΄,1 · Γ΄,16' },
                    { w: 'τὸν', l: 'ὁ, ἡ, τό', p: 'Οριστικό άρθρο', g: 'Αιτιατική ενικού αρσενικού', m: 'Τον', refs: 'Ιω. Γ΄,16' },
                    { w: 'κόσμον,', l: 'κόσμος, -ου (ὁ)', p: 'Ουσιαστικό αρσενικό', g: 'Αιτιατική ενικού', m: 'Τον κόσμο, την πεπτωκυία ανθρωπότητα και κτίση', refs: 'Ιω. Α΄,10 · ΙΒ΄,47' },
                    { w: 'ὥστε', l: 'ὥστε', p: 'Σύνδεσμος συμπερασματικός', g: 'Αποτελεσματικός', m: 'Ώστε, σε σημείο που', refs: 'Ιω. Γ΄,16' },
                    { w: 'τὸν', l: 'ὁ, ἡ, τό', p: 'Οριστικό άρθρο', g: 'Αιτιατική ενικού αρσενικού', m: 'Τον', refs: 'Ιω. Γ΄,16' },
                    { w: 'Υἱὸν', l: 'υἱός, -οῦ (ὁ)', p: 'Ουσιαστικό αρσενικό', g: 'Αιτιατική ενικού', m: 'Τον Υιό Του (τον Κύριο Ιησού Χριστό)', refs: 'Ιω. Α΄,14, 18' },
                    { w: 'αὐτοῦ', l: 'αὐτός, -ή, -ό', p: 'Αντωνυμία', g: 'Γενική κτητική ενικού', m: 'Του (του Θεού Πατρός)', refs: 'Ιω. Γ΄,16' },
                    { w: 'τὸν', l: 'ὁ, ἡ, τό', p: 'Οριστικό άρθρο', g: 'Αιτιατική ενικού αρσενικού', m: 'Τον', refs: 'Ιω. Γ΄,16' },
                    { w: 'μονογενῆ', l: 'μονογενής, -ές', p: 'Επίθετο', g: 'Αιτιατική ενικού αρσενικού', m: 'Μονογενή, μοναδικό κατά τη θεία φύση εκ του Πατρός', refs: 'Ιω. Α΄,14, 18 · Α΄ Ιω. Δ΄,9' },
                    { w: 'ἔδωκεν,', l: 'δίδωμι', p: 'Ρήμα', g: 'Αόριστος α΄ οριστικής, γ΄ ενικό', m: 'Έδωσε, παρέδωσε εις σταυρική θυσία υπέρ της ζωής του κόσμου', refs: 'Ρωμ. Η΄,32 · Γαλ. Α΄,4' },
                    { w: 'ἵνα', l: 'ἵνα', p: 'Σύνδεσμος τελικός', g: 'Τελικός (+ υποτακτική)', m: 'Για να, με σκοπό να', refs: 'Ιω. Γ΄,16' },
                    { w: 'πᾶς', l: 'πᾶς, πᾶσα, πᾶν', p: 'Επιθετική αντωνυμία', g: 'Ονομαστική ενικού αρσενικού', m: 'Καθένας, όποιος', refs: 'Ιω. ΣΤ΄,40' },
                    { w: 'ὁ', l: 'ὁ, ἡ, τό', p: 'Άρθρο', g: 'Ονομαστική ενικού αρσενικού', m: 'Εκείνος που', refs: 'Ιω. Γ΄,16' },
                    { w: 'πιστεύων', l: 'πιστεύω', p: 'Μετοχή ενεστώτα', g: 'Ονομαστική ενικού αρσενικού', m: 'Ο πιστεύων διαρκώς (ζωντανή εμπιστοσύνη καρδίας)', refs: 'Ιω. Γ΄,36 · Ε΄,24' },
                    { w: 'εἰς', l: 'εἰς', p: 'Πρόθεση', g: '+ Αιτιατική', m: 'Προς, μέσα σε (προσωπική ένωση πίστεως με τον Χριστό)', refs: 'Ιω. ΙΔ΄,1' },
                    { w: 'αὐτὸν', l: 'αὐτός, -ή, -ό', p: 'Αντωνυμία', g: 'Αιτιατική ενικού αρσενικού', m: 'Αυτόν (τον Υιό)', refs: 'Ιω. Γ΄,16' },
                    { w: 'μὴ', l: 'μή', p: 'Αρνητικό μόριο', g: 'Άρνηση υποτακτικής', m: 'Να μην', refs: 'Ιω. Γ΄,16' },
                    { w: 'ἀπόληται,', l: 'ἀπόλλυμι', p: 'Ρήμα μέσο', g: 'Αόριστος β΄ υποτακτικής, γ΄ ενικό', m: 'Χαθεί αιωνίως, αποκοπεί από τη ζωή του Θεού', refs: 'Ιω. Ι΄,28' },
                    { w: 'ἀλλ’', l: 'ἀλλά', p: 'Σύνδεσμος αντιθετικός', g: 'Ισχυρά αντίθεση', m: 'Αλλά', refs: 'Ιω. Γ΄,16' },
                    { w: 'ἔχῃ', l: 'ἔχω', p: 'Ρήμα', g: 'Ενεστώτας υποτακτικής, γ΄ ενικό', m: 'Να έχει διαρκώς (παρούσα και αιώνια μέθεξη)', refs: 'Ιω. Ε΄,24 · ΙΖ΄,3' },
                    { w: 'ζωὴν', l: 'ζωή, -ῆς (ἡ)', p: 'Ουσιαστικό θηλυκό', g: 'Αιτιατική ενικού', m: 'Ζωή, τη θεία και άφθαρτη ζωή', refs: 'Ιω. Α΄,4 · ΙΔ΄,6' },
                    { w: 'αἰώνιον.', l: 'αἰώνιος, -ον', p: 'Επίθετο δικατάληκτο', g: 'Αιτιατική ενικού θηλυκού', m: 'Αιώνια (όχι απλώς ατελεύτητη, αλλά ζωή της Βασιλείας του Θεού)', refs: 'Ιω. ΙΖ΄,3' },
                    { w: 'οὐ', l: 'οὐ', p: 'Αρνητικό μόριο', g: 'Άρνηση οριστικής', m: 'Δεν', refs: 'Ιω. Γ΄,17' },
                    { w: 'γὰρ', l: 'γάρ', p: 'Σύνδεσμος αιτιολογικός', g: 'Αιτιολογικός', m: 'Διότι', refs: 'Ιω. Γ΄,17' },
                    { w: 'ἀπέστειλεν', l: 'ἀποστέλλω', p: 'Ρήμα', g: 'Αόριστος α΄ οριστικής, γ΄ ενικό', m: 'Απέστειλε με ιερή αποστολή', refs: 'Α΄ Ιω. Δ΄,14' },
                    { w: 'ὁ', l: 'ὁ, ἡ, τό', p: 'Άρθρο', g: 'Ονομαστική ενικού αρσενικού', m: 'Ο', refs: 'Ιω. Γ΄,17' },
                    { w: 'Θεὸς', l: 'Θεός, -οῦ (ὁ)', p: 'Ουσιαστικό αρσενικό', g: 'Ονομαστική ενικού', m: 'Ο Θεός', refs: 'Ιω. Γ΄,17' },
                    { w: 'τὸν', l: 'ὁ, ἡ, τό', p: 'Άρθρο', g: 'Αιτιατική ενικού αρσενικού', m: 'Τον', refs: 'Ιω. Γ΄,17' },
                    { w: 'Υἱὸν', l: 'υἱός, -οῦ (ὁ)', p: 'Ουσιαστικό αρσενικό', g: 'Αιτιατική ενικού', m: 'Υιό', refs: 'Ιω. Γ΄,17' },
                    { w: 'αὐτοῦ', l: 'αὐτός, -ή, -ό', p: 'Αντωνυμία', g: 'Γενική ενικού', m: 'Του', refs: 'Ιω. Γ΄,17' },
                    { w: 'εἰς', l: 'εἰς', p: 'Πρόθεση', g: '+ Αιτιατική', m: 'Μέσα στον', refs: 'Ιω. Γ΄,17' },
                    { w: 'τὸν', l: 'ὁ, ἡ, τό', p: 'Άρθρο', g: 'Αιτιατική ενικού αρσενικού', m: 'Τον', refs: 'Ιω. Γ΄,17' },
                    { w: 'κόσμον', l: 'κόσμος, -ου (ὁ)', p: 'Ουσιαστικό αρσενικό', g: 'Αιτιατική ενικού', m: 'Κόσμο', refs: 'Ιω. Γ΄,17' },
                    { w: 'ἵνα', l: 'ἵνα', p: 'Σύνδεσμος τελικός', g: 'Τελικός', m: 'Για να', refs: 'Ιω. Γ΄,17' },
                    { w: 'κρίνῃ', l: 'κρίνω', p: 'Ρήμα', g: 'Αόριστος α΄ υποτακτικής, γ΄ ενικό', m: 'Καταδικάσει, κρίνει καταδικαστικά', refs: 'Ιω. ΙΒ΄,47' },
                    { w: 'τὸν', l: 'ὁ, ἡ, τό', p: 'Άρθρο', g: 'Αιτιατική ενικού αρσενικού', m: 'Τον', refs: 'Ιω. Γ΄,17' },
                    { w: 'κόσμον,', l: 'κόσμος, -ου (ὁ)', p: 'Ουσιαστικό αρσενικό', g: 'Αιτιατική ενικού', m: 'Κόσμο', refs: 'Ιω. Γ΄,17' },
                    { w: 'ἀλλ’', l: 'ἀλλά', p: 'Σύνδεσμος αντιθετικός', g: 'Αντιθετικός', m: 'Αλλά', refs: 'Ιω. Γ΄,17' },
                    { w: 'ἵνα', l: 'ἵνα', p: 'Σύνδεσμος τελικός', g: 'Τελικός', m: 'Για να', refs: 'Ιω. Γ΄,17' },
                    { w: 'σωθῇ', l: 'σῴζω', p: 'Ρήμα παθητικό', g: 'Αόριστος α΄ υποτακτικής παθητικής, γ΄ ενικό', m: 'Σωθεί, θεραπευθεί και λυτρωθεί', refs: 'Ιω. Ι΄,9 · Α΄ Τιμ. Β΄,4' },
                    { w: 'ὁ', l: 'ὁ, ἡ, τό', p: 'Άρθρο', g: 'Ονομαστική ενικού αρσενικού', m: 'Ο', refs: 'Ιω. Γ΄,17' },
                    { w: 'κόσμος', l: 'κόσμος, -ου (ὁ)', p: 'Ουσιαστικό αρσενικό', g: 'Ονομαστική ενικού', m: 'Κόσμος', refs: 'Ιω. Γ΄,17' },
                    { w: 'δι’', l: 'διά', p: 'Πρόθεση', g: '+ Γενική', m: 'Δια μέσου', refs: 'Ιω. Α΄,3 · Γ΄,17' },
                    { w: 'αὐτοῦ.', l: 'αὐτός, -ή, -ό', p: 'Αντωνυμία', g: 'Γενική ενικού αρσενικού', m: 'Αυτού (του Υιού)', refs: 'Ιω. Γ΄,17' }
                ]
            },
            luke18: {
                ref: 'Κατὰ Λουκᾶν ΙΗ΄, 13 (Προσευχὴ Τελώνου)',
                scopeNote: 'Εύρος διαδραστικής ανάλυσης: στίχος 13β (η ταπεινή προσευχή του Τελώνου).',
                fullUrl: 'https://onlinechapel.goarch.org/biblegreek/',
                fullLabel: 'Πλήρες ΙΗ΄ Κεφάλαιο (GOARCH / Πατριαρχικό Κείμενο 1904) ↗',
                tokens: [
                    { w: 'Ὁ', l: 'ὁ, ἡ, τό', p: 'Οριστικό άρθρο', g: 'Ονομαστική ενικού αρσενικού (αντί κλητικής)', m: 'Ο (σημιτική χρήση ονομαστικής σε επίκληση)', refs: 'Λουκ. ΙΗ΄,13' },
                    { w: 'Θεός,', l: 'Θεός, -οῦ (ὁ)', p: 'Ουσιαστικό αρσενικό', g: 'Ονομαστική ενικού (σε λειτουργία κλητικής)', m: 'Θεέ μου, Κύριε (επίκληση ελέους)', refs: 'Ψαλμ. Ν΄,3 · Λουκ. ΙΗ΄,13' },
                    { w: 'ἱλάσθητί', l: 'ἱλάσκομαι', p: 'Ρήμα αποθετικό', g: 'Αόριστος α΄ προστακτικής παθητικής, β΄ ενικό', m: 'Συγχώρησε, δείξε ιλασμό και ευσπλαχνία (εκ του ἱλαστήριον)', refs: 'Ψαλμ. ΚΔ΄,11 · Εβρ. Β΄,17' },
                    { w: 'μοι', l: 'ἐγώ', p: 'Προσωπική αντωνυμία', g: 'Δοτική ενικού (εγκλιτική)', m: 'Σε εμένα', refs: 'Λουκ. ΙΗ΄,13' },
                    { w: 'τῷ', l: 'ὁ, ἡ, τό', p: 'Οριστικό άρθρο', g: 'Δοτική ενικού αρσενικού', m: 'Τον (κατ’ εξοχήν)', refs: 'Λουκ. ΙΗ΄,13' },
                    { w: 'ἁμαρτωλῷ.', l: 'ἁμαρτωλός, -όν', p: 'Επίθετο (ουσιαστικοποιημένο)', g: 'Δοτική ενικού αρσενικού', m: 'Τον αμαρτωλό (με το άρθρο «τῷ» δηλώνεται βαθιά αυτογνωσία: «εγώ ο αμαρτωλός»)', refs: 'Α΄ Τιμ. Α΄,15 · Λουκ. Ε΄,8' }
                ]
            },
            matt11: {
                ref: 'Κατὰ Ματθαῖον ΙΑ΄, 28–29 (Πατριαρχικό Κείμενο 1904)',
                scopeNote: 'Εύρος διαδραστικής ανάλυσης: στίχοι 28–29 (πρόσκληση του Κυρίου προς τους κοπιώντες).',
                fullUrl: 'https://onlinechapel.goarch.org/biblegreek/',
                fullLabel: 'Πλήρες ΙΑ΄ Κεφάλαιο (GOARCH / Πατριαρχικό Κείμενο 1904) ↗',
                tokens: [
                    { w: 'Δεῦτε', l: 'δεῦτε', p: 'Επίρρημα (προτρεπτικό)', g: 'Πληθυντικός προτροπής', m: 'Ελάτε, προσέλθετε', refs: 'Ματθ. Δ΄,19 · ΚΕ΄,34' },
                    { w: 'πρός', l: 'πρός', p: 'Πρόθεση', g: '+ Αιτιατική', m: 'Κοντά σε, προς', refs: 'Ματθ. ΙΑ΄,28' },
                    { w: 'με', l: 'ἐγώ', p: 'Προσωπική αντωνυμία', g: 'Αιτιατική ενικού (εγκλιτική)', m: 'Εμένα (τον Χριστό)', refs: 'Ιω. Ζ΄,37' },
                    { w: 'πάντες', l: 'πᾶς, πᾶσα, πᾶν', p: 'Επιθετική αντωνυμία', g: 'Κλητική / Ονομαστική πληθ. αρσ.', m: 'Όλοι ανεξαιρέτως', refs: 'Ματθ. ΙΑ΄,28' },
                    { w: 'οἱ', l: 'ὁ, ἡ, τό', p: 'Άρθρο', g: 'Ονομαστική πληθ. αρσ.', m: 'Όσοι', refs: 'Ματθ. ΙΑ΄,28' },
                    { w: 'κοπιῶντες', l: 'κοπιάω', p: 'Μετοχή ενεστώτα', g: 'Ονομαστική πληθ. αρσ.', m: 'Κουράζεστε και μοχθείτε (ενεργητικός κόπος της ζωής και του Νόμου)', refs: 'Ψαλμ. ΠΘ΄,10' },
                    { w: 'καὶ', l: 'καί', p: 'Σύνδεσμος', g: 'Συμπλεκτικός', m: 'Και', refs: 'Ματθ. ΙΑ΄,28' },
                    { w: 'πεφορτισμένοι,', l: 'φορτίζω', p: 'Μετοχή παρακειμένου παθητικού', g: 'Ονομαστική πληθ. αρσ.', m: 'Είστε φορτωμένοι με βάρη (αμαρτίες, μέριμνες, νομικά φορτία)', refs: 'Λουκ. ΙΑ΄,46 · Ψαλμ. ΛΖ΄,5' },
                    { w: 'κἀγὼ', l: 'καί + ἐγώ', p: 'Κράση (σύνδεσμος + αντωνυμία)', g: 'Ονομαστική ενικού', m: 'Και εγώ (εμφατικά)', refs: 'Ματθ. ΙΑ΄,28' },
                    { w: 'ἀναπαύσω', l: 'ἀναπαύω', p: 'Ρήμα', g: 'Μέλλοντας οριστικής, α΄ ενικό', m: 'Θα αναπαύσω, θα χαρίσω ειρήνη και ανάπαυση ψυχής', refs: 'Ιερ. ΣΤ΄,16 · Εβρ. Δ΄,9' },
                    { w: 'ὑμᾶς.', l: 'σύ', p: 'Προσωπική αντωνυμία', g: 'Αιτιατική πληθυντικού', m: 'Εσάς', refs: 'Ματθ. ΙΑ΄,28' },
                    { w: 'ἄρατε', l: 'αἴρω', p: 'Ρήμα', g: 'Αόριστος α΄ προστακτικής, β΄ πληθυντικό', m: 'Σηκώστε, αναλάβετε με προθυμία', refs: 'Ματθ. ΙΣΤ΄,24' },
                    { w: 'τὸν', l: 'ὁ, ἡ, τό', p: 'Άρθρο', g: 'Αιτιατική ενικού αρσενικού', m: 'Τον', refs: 'Ματθ. ΙΑ΄,29' },
                    { w: 'ζυγόν', l: 'ζυγός, -οῦ (ὁ)', p: 'Ουσιαστικό αρσενικό', g: 'Αιτιατική ενικού', m: 'Τον ζυγό (τη μαθητεία, υπακοή και το θέλημα του Χριστού)', refs: 'Σειρ. ΝΑ΄,26' },
                    { w: 'μου', l: 'ἐγώ', p: 'Αντωνυμία', g: 'Γενική κτητική ενικού', m: 'Μου (τον δικό Μου)', refs: 'Ματθ. ΙΑ΄,29' },
                    { w: 'ἐφ’', l: 'ἐπί', p: 'Πρόθεση', g: '+ Αιτιατική', m: 'Επάνω σε', refs: 'Ματθ. ΙΑ΄,29' },
                    { w: 'ὑμᾶς', l: 'σύ', p: 'Αντωνυμία', g: 'Αιτιατική πληθυντικού', m: 'Εσάς', refs: 'Ματθ. ΙΑ΄,29' },
                    { w: 'καὶ', l: 'καί', p: 'Σύνδεσμος', g: 'Συμπλεκτικός', m: 'Και', refs: 'Ματθ. ΙΑ΄,29' },
                    { w: 'μάθετε', l: 'μανθάνω', p: 'Ρήμα', g: 'Αόριστος β΄ προστακτικής, β΄ πληθυντικό', m: 'Μάθετε, γίνετε μαθητές', refs: 'Φιλιπ. Β΄,5' },
                    { w: 'ἀπ’', l: 'ἀπό', p: 'Πρόθεση', g: '+ Γενική', m: 'Από', refs: 'Ματθ. ΙΑ΄,29' },
                    { w: 'ἐμοῦ,', l: 'ἐγώ', p: 'Αντωνυμία', g: 'Γενική ενικού (ορθότονη)', m: 'Εμένα (ως διδάσκαλο και υπόδειγμα)', refs: 'Ιω. ΙΓ΄,15' },
                    { w: 'ὅτι', l: 'ὅτι', p: 'Σύνδεσμος αιτιολογικός', g: 'Αιτιολογικός', m: 'Διότι', refs: 'Ματθ. ΙΑ΄,29' },
                    { w: 'πρᾷός', l: 'πρᾷος, -εῖα, -ον', p: 'Επίθετο', g: 'Ονομαστική ενικού αρσενικού', m: 'Πράος, γαλήνιος, ανεξίκακος και γεμάτος αγάπη', refs: 'Ματθ. Ε΄,5 · ΚΑ΄,5' },
                    { w: 'εἰμι', l: 'εἰμί', p: 'Ρήμα', g: 'Ενεστώτας οριστικής, α΄ ενικό', m: 'Είμαι', refs: 'Ματθ. ΙΑ΄,29' },
                    { w: 'καὶ', l: 'καί', p: 'Σύνδεσμος', g: 'Συμπλεκτικός', m: 'Και', refs: 'Ματθ. ΙΑ΄,29' },
                    { w: 'ταπεινὸς', l: 'ταπεινός, -ή, -όν', p: 'Επίθετο', g: 'Ονομαστική ενικού αρσενικού', m: 'Ταπεινός (θεία κένωση και καταδεκτική αγάπη)', refs: 'Φιλιπ. Β΄,8' },
                    { w: 'τῇ', l: 'ὁ, ἡ, τό', p: 'Άρθρο', g: 'Δοτική ενικού θηλυκού', m: 'Κατά την', refs: 'Ματθ. ΙΑ΄,29' },
                    { w: 'καρδίᾳ,', l: 'καρδία, -ας (ἡ)', p: 'Ουσιαστικό θηλυκό', g: 'Δοτική ενικού (της αναφοράς)', m: 'Καρδιά, στο βάθος της υπάρξεως', refs: 'Ματθ. Ε΄,8' },
                    { w: 'καὶ', l: 'καί', p: 'Σύνδεσμος', g: 'Συμπλεκτικός', m: 'Και', refs: 'Ματθ. ΙΑ΄,29' },
                    { w: 'εὑρήσετε', l: 'εὑρίσκω', p: 'Ρήμα', g: 'Μέλλοντας οριστικής, β΄ πληθυντικό', m: 'Θα βρείτε', refs: 'Ιερ. ΣΤ΄,16' },
                    { w: 'ἀνάπαυσιν', l: 'ἀνάπαυσις, -εως (ἡ)', p: 'Ουσιαστικό θηλυκό', g: 'Αιτιατική ενικού', m: 'Ανάπαυση, ειρήνευση και ανακούφιση', refs: 'Ιερ. ΣΤ΄,16' },
                    { w: 'ταῖς', l: 'ὁ, ἡ, τό', p: 'Άρθρο', g: 'Δοτική πληθυντικού θηλυκού', m: 'Στις', refs: 'Ματθ. ΙΑ΄,29' },
                    { w: 'ψυχαῖς', l: 'ψυχή, -ῆς (ἡ)', p: 'Ουσιαστικό θηλυκό', g: 'Δοτική πληθυντικού', m: 'Ψυχές', refs: 'Ματθ. ΙΑ΄,29' },
                    { w: 'ὑμῶν.', l: 'σύ', p: 'Αντωνυμία', g: 'Γενική κτητική πληθυντικού', m: 'Σας', refs: 'Ματθ. ΙΑ΄,29' }
                ]
            }
        };

        const passageSel = qs('#gospelPassageSel');
        const textBox = qs('#gospelTokensHost');
        const inspector = qs('#gospelWordInspector');
        const vocabHost = qs('#gospelVocabList');
        let activeTok = null;

        if (passageSel) {
            Object.keys(PASSAGES).forEach((k) => {
                if (!Array.from(passageSel.options).some((opt) => opt.value === k)) {
                    const opt = document.createElement('option');
                    opt.value = k;
                    opt.textContent = PASSAGES[k].ref;
                    passageSel.append(opt);
                }
            });
        }

        const readVocab = () => {
            try {
                const raw = acc ? acc.readKey(VOCAB_KEY, []) : JSON.parse(localStorage.getItem(VOCAB_KEY) || '[]');
                return Array.isArray(raw) ? raw : [];
            } catch (e) {
                return [];
            }
        };
        const writeVocab = (arr) => {
            const clean = Array.isArray(arr) ? arr.slice(0, 60) : [];
            if (acc) acc.writeKey(VOCAB_KEY, clean, 'reading');
            else ctx.safeStorageSet(VOCAB_KEY, JSON.stringify(clean));
        };

        function syncVocabMarkers() {
            if (!textBox) return;
            const saved = readVocab();
            textBox.querySelectorAll('.gospel-word-btn').forEach((b) => {
                const lemma = b.dataset.lemma || '';
                const word = (b.dataset.word || b.textContent || '').replace(/[.,;·]/g, '');
                const isKnown = Boolean(lemma && saved.some((x) => x.lemma === lemma && x.known === true));
                b.classList.toggle('is-vocab-known', isKnown);
                if (isKnown) {
                    b.title = 'Γνωστή λέξη από το λεξιλόγιό σας';
                    b.setAttribute('aria-label', `${word} (Γνωστή λέξη από το λεξιλόγιό σας)`);
                } else {
                    b.removeAttribute('title');
                    b.removeAttribute('aria-label');
                }
            });
        }

        function renderVocab() {
            if (!vocabHost) {
                syncVocabMarkers();
                return;
            }
            const list = readVocab();
            vocabHost.replaceChildren();
            if (!list.length) {
                vocabHost.append(createEl('p', 'live-note', 'Το προσωπικό σας λεξιλόγιο είναι άδειο. Πατήστε οποιαδήποτε λέξη του Ευαγγελίου για ανάλυση και αποθήκευση.'));
                syncVocabMarkers();
                return;
            }
            const grid = createEl('div', 'reading-list');
            list.forEach((v) => {
                const row = createEl('div', 'reading-item');
                row.style.flexWrap = 'wrap';
                row.style.gap = '0.45rem';
                const txtEl = createEl('span', '', `${v.lemma} — ${v.gloss} (${v.grammar})`);
                if (v.known) txtEl.style.opacity = '0.78';
                row.append(txtEl);
                const acts = createEl('div', 'icon-toolbar');
                acts.style.marginLeft = 'auto';
                const revBtn = createEl('button', 'control-btn mini-save-btn', v.known ? 'Γνωστή ✓' : 'Επανάληψη ↻');
                revBtn.type = 'button';
                revBtn.setAttribute('aria-pressed', String(Boolean(v.known)));
                revBtn.addEventListener('click', () => {
                    if (acc && typeof acc.requireAuth === 'function' && !acc.requireAuth()) return;
                    const cur = readVocab();
                    const hit = cur.find((x) => (x.norm || x.lemma) === (v.norm || v.lemma));
                    if (hit) hit.known = !hit.known;
                    writeVocab(cur);
                    renderVocab();
                });
                const rem = Ico ? Ico.makeControl({ icon: 'x', label: `Αφαίρεση: ${v.lemma}`, tooltip: 'Αφαίρεση' }) : createEl('button', 'control-btn mini-save-btn', 'Αφαίρεση');
                rem.addEventListener('click', () => {
                    if (acc && typeof acc.requireAuth === 'function' && !acc.requireAuth()) return;
                    const cur = readVocab().filter((x) => (x.norm || x.lemma) !== (v.norm || v.lemma));
                    writeVocab(cur);
                    renderVocab();
                });
                acts.append(revBtn, rem);
                row.append(acts);
                grid.append(row);
            });
            vocabHost.append(grid);
            syncVocabMarkers();
        }

        function fillWordPanel(hostEl, tok) {
            hostEl.replaceChildren();
            hostEl.append(createEl('span', 'hub-card-kicker', 'Πατριαρχικό Κείμενο 1904 · Γλωσσική & Ερμηνευτική Ανάλυση'));
            hostEl.append(createEl('h3', '', `${tok.w.replace(/[.,;·]/g, '')}  —  Λήμμα: ${tok.l}`));
            hostEl.append(createEl('p', 'fast-main', `Γραμματική ανάλυση: ${tok.p} · ${tok.g} · Λήμμα: ${tok.l}`));
            hostEl.append(createEl('p', '', `Λεξικογραφική / Ερμηνευτική σημείωση: ${tok.m}`));
            if (tok.refs) hostEl.append(createEl('p', 'muted-sub', `Παράλληλες αναφορές: ${tok.refs}`));

            const bar = createEl('div', 'icon-toolbar');
            const already = readVocab().some((x) => x.lemma === tok.l);
            if (already) {
                hostEl.append(createEl('p', 'live-note', 'Αποθηκευμένη στο προσωπικό σας λεξιλόγιο'));
            }
            const saveV = Ico
                ? Ico.makeControl({ icon: already ? 'bookmark-check' : 'bookmark', label: `Αποθήκευση λήμματος στο λεξιλόγιό μου: ${tok.l}`, tooltip: already ? 'Στο λεξιλόγιό σας' : 'Αποθήκευση στο λεξιλόγιο', pressed: already, labeled: true, shortLabel: already ? 'Στο Λεξιλόγιο' : 'Αποθήκευση Λέξης' })
                : createEl('button', 'control-btn', already ? 'Στο Λεξιλόγιο' : 'Αποθήκευση');
            saveV.addEventListener('click', () => {
                if (acc && typeof acc.requireAuth === 'function' && !acc.requireAuth()) return;
                const cur = readVocab();
                if (!cur.some((x) => x.lemma === tok.l)) {
                    cur.unshift({ lemma: tok.l, word: tok.w, grammar: tok.g, gloss: tok.m });
                    writeVocab(cur);
                    renderVocab();
                }
                if (lib) {
                    lib.save({ id: `vocab-${tok.l}`, type: 'Σημείωση', title: `Ευαγγέλιο: ${tok.l}`, url: 'evangelio/index.html', source: 'Διαδραστική Μελέτη Ευαγγελίου', note: `${tok.g} — ${tok.m}` });
                }
                fillWordPanel(hostEl, tok);
            });
            bar.append(saveV);
            hostEl.append(bar);
        }

        const gospelCache = new Map();
        const BOOK_META = {
            'book:matt': { slug: 'matt', title: 'Κατὰ Ματθαῖον (Πλήρες · 28 Κεφάλαια)', maxCh: 28 },
            'book:mark': { slug: 'mark', title: 'Κατὰ Μάρκον (Πλήρες · 16 Κεφάλαια)', maxCh: 16 },
            'book:luke': { slug: 'luke', title: 'Κατὰ Λουκᾶν (Πλήρες · 24 Κεφάλαια)', maxCh: 24 },
            'book:john': { slug: 'john', title: 'Κατὰ Ἰωάννην (Πλήρες · 21 Κεφάλαια)', maxCh: 21 },
            'book-matt': { slug: 'matt', title: 'Κατὰ Ματθαῖον (Πλήρες · 28 Κεφάλαια)', maxCh: 28 },
            'book-mark': { slug: 'mark', title: 'Κατὰ Μάρκον (Πλήρες · 16 Κεφάλαια)', maxCh: 16 },
            'book-luke': { slug: 'luke', title: 'Κατὰ Λουκᾶν (Πλήρες · 24 Κεφάλαια)', maxCh: 24 },
            'book-john': { slug: 'john', title: 'Κατὰ Ἰωάννην (Πλήρες · 21 Κεφάλαια)', maxCh: 21 }
        };

        function decodeMorphGreek(morphCode) {
            const raw = String(morphCode || '').trim();
            if (!raw) return { pos: 'Ελληνική λέξη (ΚΔ 1904)', grammar: 'Πατριαρχικό Κείμενο Κωνσταντινουπόλεως 1904' };
            const posMap = {
                N: 'Ουσιαστικό', V: 'Ρήμα', A: 'Επίθετο', T: 'Οριστικό Άρθρο',
                P: 'Προσωπική Αντωνυμία', D: 'Δεικτική Αντωνυμία', R: 'Αναφορική Αντωνυμία',
                I: 'Ερωτηματική Αντωνυμία', X: 'Αόριστη Αντωνυμία', F: 'Αυτοπαθής Αντωνυμία',
                C: 'Αλληλοπαθής Αντωνυμία', PREP: 'Πρόθεση', CONJ: 'Σύνδεσμος',
                ADV: 'Επίρρημα', PRT: 'Μόριο', INJ: 'Επιφώνημα', HEB: 'Εβραϊκός όρος',
                ARAM: 'Αραμαϊκός όρος', COND: 'Υποθετικό'
            };
            const caseMap = { N: 'Ονομαστική', G: 'Γενική', D: 'Δοτική', A: 'Αιτιατική', V: 'Κλητική' };
            const numMap = { S: 'Ενικός', P: 'Πληθυντικός' };
            const genMap = { M: 'Αρσενικό', F: 'Θηλυκό', N: 'Ουδέτερο' };
            const tenseMap = { P: 'Ενεστώτας', I: 'Παρατατικός', F: 'Μέλλοντας', A: 'Αόριστος', '2A': 'Αόριστος β΄', R: 'Παρακείμενος', '2R': 'Παρακείμενος β΄', L: 'Υπερσυντέλικος' };
            const voiceMap = { A: 'Ενεργητική', M: 'Μέση', P: 'Παθητική', E: 'Μέση/Παθητική', O: 'Αποθετικό' };
            const moodMap = { I: 'Οριστική', S: 'Υποτακτική', O: 'Ευκτική', M: 'Προστακτική', N: 'Απαρέμφατο', P: 'Μετοχή' };

            const parts = raw.split('-');
            const pos = posMap[parts[0]] || parts[0];
            if (parts[0] === 'V' && parts[1]) {
                let code = parts[1];
                let t = '';
                if (/^[2]/.test(code)) { t = tenseMap[code.slice(0, 2)] || code.slice(0, 2); code = code.slice(2); }
                else if (code.length) { t = tenseMap[code[0]] || code[0]; code = code.slice(1); }
                const v = code.length ? (voiceMap[code[0]] || '') : '';
                const m = code.length > 1 ? (moodMap[code[1]] || '') : '';
                const extra = parts[2] ? parts[2].replace(/1S/, 'α΄ ενικό').replace(/2S/, 'β΄ ενικό').replace(/3S/, 'γ΄ ενικό').replace(/1P/, 'α΄ πληθ.').replace(/2P/, 'β΄ πληθ.').replace(/3P/, 'γ΄ πληθ.') : '';
                return { pos, grammar: [t, m, v, extra].filter(Boolean).join(' · ') || raw };
            }
            const tail = parts[parts.length - 1] || '';
            const c = caseMap[tail[0]] || '';
            const n = numMap[tail[1]] || '';
            const g = genMap[tail[2]] || '';
            const desc = [c, n, g].filter(Boolean).join(' ') || 'Πατριαρχικό Κείμενο 1904';
            return { pos, grammar: desc };
        }

        async function loadGospelBook(slug) {
            if (gospelCache.has(slug)) return gospelCache.get(slug);
            const res = await fetch(relToRoot(`data/gospel1904/${slug}.json`));
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const json = await res.json();
            gospelCache.set(slug, json);
            return json;
        }

        let chapWrap = qs('#gospelChapterWrap');
        if (!chapWrap && passageSel && passageSel.parentElement && passageSel.parentElement.parentElement) {
            chapWrap = createEl('span', 'cal-controls-group');
            chapWrap.id = 'gospelChapterWrap';
            chapWrap.hidden = true;
            passageSel.parentElement.parentElement.insertBefore(chapWrap, passageSel.parentElement.nextSibling);
        }
        if (chapWrap && !qs('#gospelChapterSel')) {
            const prevC = createEl('button', 'control-btn', '← Κεφ.');
            prevC.type = 'button';
            prevC.id = 'gospelPrevChapBtn';
            const chapSel = document.createElement('select');
            chapSel.id = 'gospelChapterSel';
            chapSel.className = 'cal-select';
            chapSel.setAttribute('aria-label', 'Επιλογή κεφαλαίου Ευαγγελίου');
            const nextC = createEl('button', 'control-btn', 'Κεφ. →');
            nextC.type = 'button';
            nextC.id = 'gospelNextChapBtn';
            chapWrap.append(prevC, chapSel, nextC);

            prevC.addEventListener('click', () => {
                const n = Number(chapSel.value) || 1;
                if (n > 1) { chapSel.value = String(n - 1); renderPassage(); }
            });
            nextC.addEventListener('click', () => {
                const n = Number(chapSel.value) || 1;
                if (n < chapSel.options.length) { chapSel.value = String(n + 1); renderPassage(); }
            });
            chapSel.addEventListener('change', () => renderPassage());
        }

        let qUnmatched = false;
        let qRef = '';

        async function renderPassage() {
            if (!textBox) return;
            const key = passageSel?.value || 'john1';
            const bookMeta = BOOK_META[key];

            if (bookMeta) {
                if (chapWrap) chapWrap.hidden = false;
                const chapSel = qs('#gospelChapterSel');
                if (chapSel && (chapSel.dataset.book !== key || !chapSel.options.length)) {
                    chapSel.dataset.book = key;
                    chapSel.replaceChildren();
                    for (let ch = 1; ch <= bookMeta.maxCh; ch++) {
                        chapSel.append(new Option(`Κεφάλαιο ${ch}`, String(ch)));
                    }
                    chapSel.value = chapSel.dataset.pendingChap || '1';
                    chapSel.dataset.pendingChap = '';
                }
                const chNum = chapSel ? (chapSel.value || '1') : '1';
                const hdr = qs('#gospelPassageHeader');
                if (hdr) hdr.textContent = `${bookMeta.title} — Κεφάλαιο ${chNum}`;
                let scopeEl = qs('#gospelScopeNote');
                if (!scopeEl && hdr && hdr.parentElement) {
                    scopeEl = createEl('p', 'live-note');
                    scopeEl.id = 'gospelScopeNote';
                    hdr.insertAdjacentElement('afterend', scopeEl);
                }
                if (scopeEl) {
                    scopeEl.replaceChildren(document.createTextNode('Πλήρες Πατριαρχικό Κείμενο Καινής Διαθήκης 1904 (Αντωνιάδη). Κάντε κλικ σε οποιαδήποτε λέξη για μορφολογική & ερμηνευτική ανάλυση.'));
                }
                textBox.textContent = 'Φόρτωση κεφαλαίου…';
                try {
                    const bookJson = await loadGospelBook(bookMeta.slug);
                    const chObj = bookJson?.chapters?.[chNum];
                    textBox.replaceChildren();
                    if (!chObj) {
                        textBox.textContent = 'Δεν βρέθηκαν στίχοι για αυτό το κεφάλαιο.';
                        return;
                    }
                    const savedVocab = readVocab();
                    let firstTok = null;
                    let flatIdx = 0;
                    Object.keys(chObj).sort((a, b) => Number(a) - Number(b)).forEach((vNum) => {
                        const vSpan = createEl('span', 'gospel-verse-num', `${vNum} `);
                        textBox.append(vSpan);
                        (chObj[vNum] || []).forEach((tuple) => {
                            const [surface, strongId, morphCode] = tuple;
                            const cleanW = String(surface || '').replace(/[.,;·᾽']/g, '');
                            const parsedM = decodeMorphGreek(morphCode);
                            const tok = {
                                w: surface,
                                l: cleanW || surface,
                                p: parsedM.pos,
                                g: parsedM.grammar,
                                m: `${bookMeta.title}, Κεφ. ${chNum}:${vNum} — Πατριαρχικό Κείμενο Κωνσταντινουπόλεως 1904.`,
                                refs: `${bookJson.title || bookMeta.title} ${chNum}:${vNum}`
                            };
                            if (!firstTok) firstTok = tok;
                            const curIdx = flatIdx++;
                            const b = createEl('button', 'gospel-word-btn', surface);
                            b.type = 'button';
                            b.dataset.lemma = tok.l;
                            b.dataset.word = surface;
                            b.setAttribute('aria-pressed', 'false');
                            if (savedVocab.some((x) => x.lemma === tok.l && x.known === true)) {
                                b.classList.add('is-vocab-known');
                            }
                            b.addEventListener('click', () => {
                                activeTok = curIdx;
                                textBox.querySelectorAll('.gospel-word-btn').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
                                if (inspector) fillWordPanel(inspector, tok);
                                if (window.innerWidth <= 768 && window.AthosUI?.openSheet) {
                                    window.AthosUI.openSheet({
                                        title: `Λέξη: ${cleanW}`,
                                        buildBody: (bEl) => fillWordPanel(bEl, tok)
                                    });
                                }
                            });
                            textBox.append(b, ' ');
                        });
                    });
                    if (inspector && firstTok) fillWordPanel(inspector, firstTok);
                } catch (err) {
                    textBox.textContent = 'Αδυναμία φόρτωσης κειμένου κεφαλαίου.';
                }
                return;
            }

            if (chapWrap) chapWrap.hidden = true;
            const data = PASSAGES[key] || PASSAGES.john1;
            const hdr = qs('#gospelPassageHeader');
            if (hdr) {
                hdr.textContent = qUnmatched
                    ? `Διαθέσιμο δείγμα: ${data.ref}`
                    : data.ref;
            }
            let scopeEl = qs('#gospelScopeNote');
            if (!scopeEl && hdr && hdr.parentElement) {
                scopeEl = createEl('p', 'live-note');
                scopeEl.id = 'gospelScopeNote';
                hdr.insertAdjacentElement('afterend', scopeEl);
            }
            if (scopeEl) {
                scopeEl.replaceChildren();
                scopeEl.append(document.createTextNode(`${data.scopeNote} `));
                const sacredLink = createEl('a', '', 'Ιερά Κείμενα & Ακολουθίες');
                sacredLink.href = '#sacredTextsSection';
                const dailyLink = createEl('a', '', 'Ημερήσια Αναγνώσματα');
                dailyLink.href = relToRoot('imerologio/anagnosmata/index.html');
                scopeEl.append(sacredLink, ' · ', dailyLink);
            }
            textBox.replaceChildren();
            const savedVocab = readVocab();
            data.tokens.forEach((tok, idx) => {
                const b = createEl('button', 'gospel-word-btn', tok.w);
                b.type = 'button';
                b.dataset.lemma = tok.l;
                b.dataset.word = tok.w;
                b.setAttribute('aria-pressed', activeTok === idx ? 'true' : 'false');
                if (savedVocab.some((x) => x.lemma === tok.l && x.known === true)) {
                    b.classList.add('is-vocab-known');
                    b.title = 'Γνωστή λέξη από το λεξιλόγιό σας';
                    b.setAttribute('aria-label', `${tok.w.replace(/[.,;·]/g, '')} (Γνωστή λέξη από το λεξιλόγιό σας)`);
                }
                b.addEventListener('click', () => {
                    activeTok = idx;
                    textBox.querySelectorAll('.gospel-word-btn').forEach((x, j) => x.setAttribute('aria-pressed', String(j === idx)));
                    if (inspector) fillWordPanel(inspector, tok);
                    if (window.innerWidth <= 768 && window.AthosUI?.openSheet) {
                        window.AthosUI.openSheet({
                            title: `Λέξη: ${tok.l}`,
                            buildBody: (bEl) => fillWordPanel(bEl, tok)
                        });
                    }
                });
                textBox.append(b, ' ');
            });
            if (inspector && data.tokens.length) fillWordPanel(inspector, data.tokens[4] || data.tokens[0]);
        }

        if (window.location.search) {
            qRef = (new URLSearchParams(window.location.search).get('q') || '').trim().slice(0, 120);
            if (qRef) {
                const qNorm = qRef.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                const qLower = qNorm.toLowerCase();
                const isBeatitudes = qLower === 'beatitudes'
                    || /μακαρισμ/i.test(qNorm)
                    || /^(?=.*(?:ματθ|matt)).*(?:\b5\s*[:,.]\s*[34](?!\d)|(?:^|[^a-zα-ω])ε[΄'’ʹʹ]?\s*[,.:]?\s*[34](?!\d))/i.test(qNorm);
                const isMatt11 = qLower === 'matt11'
                    || /^(?=.*(?:ματθ|matt)).*(?:\b11\s*[:,.]\s*2[89](?!\d)|(?:^|[^a-zα-ω])ια[΄'’ʹʹ]?\s*[,.:]?\s*2[89](?!\d))/i.test(qNorm);
                const isJohn1 = qLower === 'john1'
                    || /^(?=.*(?:(?:^|[^a-zα-ω])ιω\.?(?=$|[^a-zα-ω])|ιωαν|john)).*(?:\b1\s*[:,.]\s*[13](?!\d)|(?:^|[^a-zα-ω])α[΄'’ʹʹ]?\s*[,.:]?\s*[13](?!\d))/i.test(qNorm);
                const isJohn3 = qLower === 'john3'
                    || /^(?=.*(?:(?:^|[^a-zα-ω])ιω\.?(?=$|[^a-zα-ω])|ιωαν|john)).*(?:\b3\s*[:,.]\s*1[67](?!\d)|(?:^|[^a-zα-ω])γ[΄'’ʹʹ]?\s*[,.:]?\s*1[67](?!\d))/i.test(qNorm);
                const isLuke18 = qLower === 'luke18'
                    || /^(?=.*(?:λουκ|λκ\.?(?=$|[^a-zα-ω])|luke)).*(?:\b18\s*[:,.]\s*13(?!\d)|(?:^|[^a-zα-ω])ιη[΄'’ʹʹ]?\s*[,.:]?\s*13(?!\d))/i.test(qNorm);

                let matchedFull = false;
                if (passageSel) {
                    if (isBeatitudes) passageSel.value = 'beatitudes';
                    else if (isMatt11) passageSel.value = 'matt11';
                    else if (isJohn3) passageSel.value = 'john3';
                    else if (isJohn1) passageSel.value = 'john1';
                    else if (isLuke18) passageSel.value = 'luke18';
                    else {
                        let bookKey = '';
                        if (/ματθ|μτ\.|matt/i.test(qNorm)) bookKey = 'book:matt';
                        else if (/μαρκ|μκ\.|mark/i.test(qNorm)) bookKey = 'book:mark';
                        else if (/λουκ|λκ\.|luke/i.test(qNorm)) bookKey = 'book:luke';
                        else if (/ιωαν|ιω\.|john/i.test(qNorm)) bookKey = 'book:john';
                        if (bookKey && BOOK_META[bookKey]) {
                            passageSel.value = bookKey;
                            const mCh = qNorm.match(/\b(\d{1,2})\b/);
                            const chapSel = qs('#gospelChapterSel');
                            if (chapSel && mCh) {
                                const wantedCh = Math.min(BOOK_META[bookKey].maxCh, Math.max(1, Number(mCh[1])));
                                chapSel.dataset.pendingChap = String(wantedCh);
                            }
                            matchedFull = true;
                        }
                    }
                }
                qUnmatched = !isBeatitudes && !isMatt11 && !isJohn1 && !isJohn3 && !isLuke18 && !matchedFull;

                let qBanner = qs('#gospelQueryBanner');
                if (!qBanner) {
                    qBanner = createEl('p', 'live-note', '');
                    qBanner.id = 'gospelQueryBanner';
                    const toolbarParent = passageSel?.parentElement?.parentElement;
                    const hdrEl = qs('#gospelPassageHeader');
                    if (toolbarParent) {
                        toolbarParent.insertAdjacentElement('afterend', qBanner);
                    } else if (hdrEl?.parentElement) {
                        hdrEl.parentElement.insertBefore(qBanner, hdrEl);
                    }
                }
                if (qBanner) {
                    qBanner.replaceChildren();
                    if (!qUnmatched) {
                        qBanner.textContent = `Επιλεγμένη περικοπή αναφοράς: ${qRef}`;
                    } else {
                        qBanner.textContent = `Δεν εντοπίστηκε ευαγγελική παραπομπή για «${qRef}» — επιλέξτε Ευαγγέλιο και κεφάλαιο παραπάνω.`;
                    }
                }
            }
        }
        passageSel?.addEventListener('change', () => {
            const v = passageSel.value || '';
            if (v.startsWith('sacred:')) {
                const cat = v.split(':')[1] || 'nt';
                const sec = qs('#sacredTextsSection');
                const tabBtn = qs(`[data-sacred-cat="${cat}"]`);
                if (tabBtn) tabBtn.click();
                if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
                return;
            }
            qUnmatched = false;
            activeTok = null;
            renderPassage();
        });
        window.addEventListener('athos:account-changed', renderVocab, { signal });
        renderPassage();
        renderVocab();
    }

    // ===== 2b. Sacred Texts & Liturgical Hymns (NT, OT LXX, Psalter, Akathist) =====
    function initSacredTextsSection(signal) {
        const host = qs('#sacredTextsSection');
        if (!host) return;

        const bookSel = qs('#sacredBookSel');
        const chapSel = qs('#sacredChapSel');
        const prevBtn = qs('#sacredPrevChap');
        const nextBtn = qs('#sacredNextChap');
        const outEl = qs('#sacredTextOutput');
        const titleEl = qs('#sacredReaderTitle');
        const catTabs = Array.from(host.querySelectorAll('[data-sacred-cat]'));
        const viewBtns = Array.from(host.querySelectorAll('[data-sacred-view]'));
        if (!bookSel || !outEl) return;

        const cache = new Map();
        let catalog = null;
        const initCat = new URLSearchParams(window.location.search).get('cat');
        let activeCat = (initCat && ['nt', 'ot', 'psalter', 'akathist'].includes(initCat)) ? initCat : 'nt';
        let viewMode = 'both'; // 'both' | 'orig' | 'trans'

        async function fetchJson(relPath) {
            if (cache.has(relPath)) return cache.get(relPath);
            const res = await fetch(relToRoot(relPath));
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            cache.set(relPath, data);
            return data;
        }

        function setViewButtons() {
            viewBtns.forEach((b) => {
                const act = b.dataset.sacredView === viewMode;
                b.classList.toggle('is-active', act);
                b.setAttribute('aria-pressed', String(act));
            });
        }

        function setCatTabs() {
            catTabs.forEach((b) => {
                const act = b.dataset.sacredCat === activeCat;
                b.classList.toggle('is-active', act);
                b.setAttribute('aria-selected', String(act));
            });
        }

        function updateChapNavVisibility(showChap) {
            if (chapSel) chapSel.hidden = !showChap;
            if (prevBtn) prevBtn.hidden = !showChap;
            if (nextBtn) nextBtn.hidden = !showChap;
        }

        async function renderSelection() {
            if (!catalog) return;
            if (activeCat === 'akathist') {
                updateChapNavVisibility(false);
                qs('#sacredViewModeBar')?.setAttribute('hidden', '');
                outEl.textContent = 'Φόρτωση Χαιρετισμών της Θεοτόκου…';
                try {
                    const ak = await fetchJson('data/texts/akathist.json');
                    const picked = bookSel.value || 'all';
                    if (titleEl) {
                        const optLbl = bookSel.options[bookSel.selectedIndex]?.textContent || ak.title;
                        titleEl.textContent = `Χαιρετισμοί της Θεοτόκου — ${optLbl}`;
                    }
                    outEl.replaceChildren();
                    const noteP = createEl('p', 'live-note', ak.note || '');
                    outEl.append(noteP);
                    (ak.staseis || []).forEach((st) => {
                        if (picked !== 'all' && st.id !== picked) return;
                        const secHead = createEl('h4', 'sacred-subhead', st.title);
                        outEl.append(secHead);
                        if (st.text) {
                            const card = createEl('div', 'sacred-oikos-card');
                            st.text.split('\n').forEach((ln) => {
                                card.append(createEl('p', 'sacred-oikos-line', ln));
                            });
                            outEl.append(card);
                        }
                        (st.items || []).forEach((item) => {
                            const card = createEl('div', 'sacred-oikos-card');
                            card.append(createEl('span', 'hub-card-kicker', `Οίκος ${item.letter}΄`));
                            String(item.text || '').split('\n').forEach((ln) => {
                                const trimmed = ln.trim();
                                if (!trimmed) return;
                                const isRefrain = /^Χαῖρε,\s*Νύμφη|^Ἀλληλού/i.test(trimmed);
                                card.append(createEl('p', isRefrain ? 'sacred-oikos-refrain' : 'sacred-oikos-line', trimmed));
                            });
                            outEl.append(card);
                        });
                    });
                } catch (e) {
                    outEl.textContent = 'Αδυναμία φόρτωσης Ακαθίστου Ύμνου.';
                }
                return;
            }

            qs('#sacredViewModeBar')?.removeAttribute('hidden');
            updateChapNavVisibility(true);

            if (activeCat === 'psalter') {
                outEl.textContent = 'Φόρτωση Ψαλτηρίου…';
                try {
                    const psData = await fetchJson('data/texts/psalter.json');
                    const kathId = bookSel.value || 'all';
                    const kath = (psData.kathismata || []).find((k) => String(k[0]) === kathId);
                    const minP = kath ? kath[2] : 1;
                    const maxP = kath ? kath[3] : 151;
                    const expectedTag = `ps:${kathId}`;
                    if (chapSel && chapSel.dataset.scope !== expectedTag) {
                        chapSel.dataset.scope = expectedTag;
                        chapSel.replaceChildren();
                        for (let p = minP; p <= maxP; p++) {
                            if (psData.chapters?.[String(p)]) {
                                chapSel.append(new Option(`Ψαλμός ${p} (Ο΄)`, String(p)));
                            }
                        }
                    }
                    const pKey = chapSel?.value || String(minP);
                    const verses = psData.chapters?.[pKey];
                    if (titleEl) {
                        const kTitle = kath ? `${kath[1]} · ` : '';
                        titleEl.textContent = `Ψαλτήριον του Δαυίδ — ${kTitle}Ψαλμός ${pKey} (Ο΄)`;
                    }
                    renderVersesList(verses, psData.origSource, psData.transSource);
                } catch (e) {
                    outEl.textContent = 'Αδυναμία φόρτωσης Ψαλτηρίου.';
                }
                return;
            }

            // nt or ot
            const bookId = bookSel.value;
            if (!bookId) return;
            const list = catalog[activeCat] || [];
            const meta = list.find((b) => b.id === bookId) || list[0];
            if (!meta) return;

            const scopeTag = `${activeCat}:${meta.id}`;
            if (chapSel && chapSel.dataset.scope !== scopeTag) {
                chapSel.dataset.scope = scopeTag;
                chapSel.replaceChildren();
                for (let ch = 1; ch <= meta.chapters; ch++) {
                    chapSel.append(new Option(`Κεφάλαιο ${ch}`, String(ch)));
                }
            }
            const chKey = chapSel?.value || '1';
            if (titleEl) {
                titleEl.textContent = `${meta.title} — Κεφάλαιο ${chKey}`;
            }
            outEl.textContent = 'Φόρτωση κειμένου…';
            try {
                const bookJson = await fetchJson(`data/texts/${activeCat}/${meta.id}.json`);
                const verses = bookJson.chapters?.[chKey];
                renderVersesList(verses, bookJson.origSource, bookJson.transSource);
            } catch (e) {
                outEl.textContent = 'Αδυναμία φόρτωσης βιβλίου.';
            }
        }

        function renderVersesList(verses, origSrc, transSrc) {
            outEl.replaceChildren();
            if (!verses) {
                outEl.textContent = 'Δεν βρέθηκαν στίχοι για αυτήν την επιλογή.';
                return;
            }
            const srcP = createEl('p', 'muted-sub', `${origSrc || ''}${transSrc ? ' · ' + transSrc : ''}`);
            srcP.style.marginBottom = '0.75rem';
            outEl.append(srcP);

            const wrap = createEl('div', 'sacred-verses-wrap');
            let hasAnyTrans = false;
            Object.keys(verses).sort((a, b) => Number(a) - Number(b)).forEach((vKey) => {
                const pair = verses[vKey] || ['', ''];
                const origTxt = pair[0] || '';
                const transTxt = pair[1] || '';
                if (transTxt) hasAnyTrans = true;
                const row = createEl('div', 'sacred-verse-row');
                const num = createEl('span', 'sacred-verse-num', vKey);
                const col = createEl('div', 'sacred-verse-col');
                if (viewMode === 'both' || viewMode === 'orig') {
                    col.append(createEl('p', 'sacred-verse-orig', origTxt));
                }
                if ((viewMode === 'both' || viewMode === 'trans') && transTxt) {
                    col.append(createEl('p', 'sacred-verse-trans', transTxt));
                } else if (viewMode === 'trans' && !transTxt) {
                    col.append(createEl('p', 'sacred-verse-orig', origTxt));
                }
                row.append(num, col);
                wrap.append(row);
            });
            if ((viewMode === 'trans' || viewMode === 'both') && !hasAnyTrans) {
                outEl.append(createEl('p', 'live-note', 'Το βιβλίο αυτό ανήκει στα Δευτεροκανονικά των Εβδομήκοντα (Ο΄) και παρουσιάζεται στο αυθεντικό ελληνικό κείμενο.'));
            }
            outEl.append(wrap);
        }

        function populateBooksForCategory() {
            if (!catalog || !bookSel) return;
            bookSel.replaceChildren();
            if (activeCat === 'akathist') {
                [
                    ['all', 'Όλος ο Ακάθιστος Ύμνος (Κοντάκιον & 24 Οίκοι)'],
                    ['prooimion', 'Κοντάκιον & Προοίμιον (Τῇ ὑπερμάχῳ)'],
                    ['stasi-1', 'Στάσις Α΄ (Οίκοι Α΄–Ζ΄)'],
                    ['stasi-2', 'Στάσις Β΄ (Οίκοι Η΄–Μ΄)'],
                    ['stasi-3', 'Στάσις Γ΄ (Οίκοι Ν΄–Σ΄)'],
                    ['stasi-4', 'Στάσις Δ΄ (Οίκοι Τ΄–Ω΄)'],
                ].forEach(([val, lbl]) => bookSel.append(new Option(lbl, val)));
                return;
            }
            if (activeCat === 'psalter') {
                bookSel.append(new Option('Όλοι οι Ψαλμοί (1–151 Ο΄)', 'all'));
                (catalog.psalter?.kathismata || []).forEach((k) => {
                    bookSel.append(new Option(`${k[1]} (Ψαλμοί ${k[2]}–${k[3]})`, String(k[0])));
                });
                return;
            }
            (catalog[activeCat] || []).forEach((b) => {
                bookSel.append(new Option(`${b.title} (${b.chapters} κεφ.)`, b.id));
            });
        }

        catTabs.forEach((btn) => {
            btn.addEventListener('click', () => {
                activeCat = btn.dataset.sacredCat || 'nt';
                setCatTabs();
                populateBooksForCategory();
                if (chapSel) chapSel.dataset.scope = '';
                renderSelection();
            }, { signal });
        });

        viewBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
                viewMode = btn.dataset.sacredView || 'both';
                setViewButtons();
                renderSelection();
            }, { signal });
        });

        bookSel.addEventListener('change', () => {
            if (chapSel) chapSel.dataset.scope = '';
            renderSelection();
        }, { signal });

        chapSel?.addEventListener('change', () => renderSelection(), { signal });
        prevBtn?.addEventListener('click', () => {
            if (!chapSel) return;
            if (chapSel.selectedIndex > 0) {
                chapSel.selectedIndex -= 1;
                renderSelection();
            }
        }, { signal });
        nextBtn?.addEventListener('click', () => {
            if (!chapSel) return;
            if (chapSel.selectedIndex < chapSel.options.length - 1) {
                chapSel.selectedIndex += 1;
                renderSelection();
            }
        }, { signal });

        fetchJson('data/texts/catalog.json')
            .then((catData) => {
                catalog = catData;
                setCatTabs();
                setViewButtons();
                populateBooksForCategory();
                return renderSelection();
            })
            .catch(() => {
                outEl.textContent = 'Αδυναμία φόρτωσης καταλόγου Ιερών Κειμένων.';
            });
    }

    // ===== 3. Interactive Historical Atlas of Mount Athos (/agion-oros/) =====
    function initHistoricalAtlas() {
        const host = qs('#athosHistoryAtlas');
        if (!host) return;

        const PERIODS = [
            {
                id: '10c',
                label: '10ος αιώνας',
                title: 'Η οργάνωση της Αθωνικής Κοινοβιακής Πολιτείας (10ος αι.)',
                events: [
                    { yr: '963 μ.Χ.', exact: true, title: 'Ίδρυση Ι.Μ. Μεγίστης Λαύρας υπό Οσίου Αθανασίου', moni: 'mones/moni-01/index.html', linkLabel: 'Επικοινωνία Μονής →', extUrl: 'https://www.mountathos.org/el-GR/Athonikos-Leimon.aspx', extLabel: 'Αθωνικός Λειμών (Κιβωτός) ↗', history: 'Ο Όσιος Αθανάσιος ο Αθωνίτης ίδρυσε τη Μεγίστη Λαύρα το 963 μ.Χ. με χορηγία του αυτοκράτορα Νικηφόρου Φωκά, καθιερώνοντας το κοινοβιακό σύστημα στον Άθωνα.', desc: 'Το αρχαιότερο και πρώτο στην Ιερά Τάξη κοινοβιακό καθίδρυμα του Άθωνα.' },
                    { yr: '972 μ.Χ.', exact: true, title: 'Τυπικό του Ιωάννη Τσιμισκή (Τράγος)', moni: 'piges/index.html', linkLabel: 'Πηγές & Ιστορικά Τεκμήρια →', extUrl: 'https://www.mountathos.org/el-GR/History.aspx', extLabel: 'Ιστορία Αγίου Όρους (Κιβωτός) ↗', history: 'Ο πρώτος σωζόμενος καταστατικός χάρτης (Τυπικό) του Αγίου Όρους, γραμμένος σε περγαμηνή από δέρμα τράγου, που ρύθμισε τη διοίκηση του Πρώτου και των μονών.', desc: 'Πρώτος καταστατικός χάρτης της Αθωνικής Πολιτείας στις Καρυές.' },
                    { yr: '~972 μ.Χ.', exact: false, title: 'Ίδρυση Ι.Μ. Βατοπεδίου (2η στην Ιερά Τάξη)', moni: 'mones/moni-02/index.html', linkLabel: 'Επικοινωνία Μονής →', extUrl: 'https://www.vatopedi.gr/', extLabel: 'Επίσημη Ιστορία Ι.Μ. Βατοπεδίου ↗', history: 'Ιδρύθηκε περί το 972–985 μ.Χ. από τους τρεις ευγενείς Αδριανουπολίτες μοναχούς Αθανάσιο, Νικόλαο και Αντώνιο, μαθητές του Οσίου Αθανασίου, επί ερειπίων παλαιοχριστιανικού ναού.', desc: 'Προσεγγιστική χρονολόγηση βάσει της αγιορείτικης παράδοσης.' },
                    { yr: '~980 μ.Χ.', exact: false, title: 'Ίδρυση Ι.Μ. Ιβήρων (3η στην Ιερά Τάξη)', moni: 'mones/moni-03/index.html', linkLabel: 'Επικοινωνία Μονής →', extUrl: 'https://www.mountathos.org/el-GR/Athonikos-Leimon.aspx', extLabel: 'Αθωνικός Λειμών (Κιβωτός) ↗', history: 'Ιδρύθηκε περί το 980 μ.Χ. από τους Οσίους Ιωάννη και Ευθύμιο τους Ιβηρίτες και τον Ιωάννη Τορνίκιο, στη θέση της αρχαιότερης Μονής Κλήμεντος.', desc: 'Γεωργιανή και βυζαντινή κτιτορική παράδοση (Όσιος Ιωάννης & Ευθύμιος).' }
                ]
            },
            {
                id: '11-12c',
                label: '11ος–12ος αι.',
                title: 'Διακλάδωση & Παν-Ορθόδοξη Ακτινοβολία (11ος–12ος αι.)',
                events: [
                    { yr: '1045 μ.Χ.', exact: true, title: 'Τυπικό Κωνσταντίνου Θ΄ Μονομάχου', moni: 'piges/index.html', linkLabel: 'Πηγές & Ιστορικά Τεκμήρια →', extUrl: 'https://www.mountathos.org/el-GR/History.aspx', extLabel: 'Ιστορία Αγίου Όρους (Κιβωτός) ↗', history: 'Το δεύτερο Τυπικό του Αγίου Όρους (1045 μ.Χ.) που καθιέρωσε επίσημα την ονομασία «Άγιον Όρος» και το Άβατο.', desc: 'Θεσμική εδραίωση του Άβατου και της διοίκησης του Αγίου Όρους.' },
                    { yr: '1198 μ.Χ.', exact: true, title: 'Ίδρυση Ι.Μ. Χιλανδαρίου (4η στην Ιερά Τάξη)', moni: 'mones/moni-04/index.html', linkLabel: 'Επικοινωνία Μονής →', extUrl: 'https://www.mountathos.org/el-GR/Athonikos-Leimon.aspx', extLabel: 'Αθωνικός Λειμών (Κιβωτός) ↗', history: 'Ανακαινίστηκε το 1198 μ.Χ. με χρυσόβουλο του Αλεξίου Γ΄ Αγγέλου από τον Άγιο Σάββα και τον πατέρα του Όσιο Συμεών (Στέφανο Νεμάνια).', desc: 'Κτίτορες Άγιος Σάββας και Όσιος Συμεών (Σερβικό μοναστήρι).' }
                ]
            },
            {
                id: '14c',
                label: '14ος αιώνας',
                title: 'Ησυχαστική Αναγέννηση & Νέες Ιδρύσεις (14ος αι.)',
                events: [
                    { yr: '1363 μ.Χ.', exact: true, title: 'Ίδρυση Ι.Μ. Παντοκράτορος (7η στην Ιερά Τάξη)', moni: 'mones/moni-07/index.html', linkLabel: 'Επικοινωνία Μονής →', extUrl: 'https://pantokrator.gr/', extLabel: 'Ιστορία Ι.Μ. Παντοκράτορος ↗', history: 'Ιδρύθηκε το 1363 μ.Χ. από τον μέγα στρατοπεδάρχη Αλέξιο και τον μέγα πριμικήριο Ιωάννη, αδελφούς εκ Κωνσταντινουπόλεως.', desc: 'Κτιτορικό έργο των αδελφών Αλεξίου & Ιωάννη στη ΒΑ ακτή.' },
                    { yr: '1375 μ.Χ.', exact: true, title: 'Ίδρυση Ι.Μ. Διονυσίου (5η στην Ιερά Τάξη)', moni: 'mones/moni-05/index.html', linkLabel: 'Επικοινωνία Μονής →', extUrl: 'https://www.mountathos.org/el-GR/Athonikos-Leimon.aspx', extLabel: 'Αθωνικός Λειμών (Κιβωτός) ↗', history: 'Ιδρύθηκε το 1375 μ.Χ. από τον Όσιο Διονύσιο εκ Κορησού Καστοριάς με χορηγία του αυτοκράτορα Τραπεζούντας Αλεξίου Γ΄ Κομνηνού.', desc: 'Κτισμένη σε απόκρημνο βράχο υπό Οσίου Διονυσίου.' },
                    { yr: '~1363 μ.Χ.', exact: false, title: 'Εδραίωση Ι.Μ. Κουτλουμουσίου (6η στην Ιερά Τάξη)', moni: 'mones/moni-06/index.html', linkLabel: 'Επικοινωνία Μονής →', extUrl: 'https://www.mountathos.org/el-GR/Athonikos-Leimon.aspx', extLabel: 'Αθωνικός Λειμών (Κιβωτός) ↗', history: 'Ανακαινίστηκε τον 14ο αιώνα με τη συνδρομή των ηγεμόνων της Βλαχίας και του Οσίου Χαρίτωνος του εκ Κουτλουμουσίου.', desc: 'Πλησίον των Καρυών (προσεγγιστική χρονολόγηση).' }
                ]
            },
            {
                id: 'modern',
                label: '20ός αι.–Σήμερα',
                title: 'Αρχειακές Φωτογραφίες, Χάρτες & Ψηφιακές Περιηγήσεις',
                events: [
                    { yr: '1903–1960', exact: false, title: 'Ιστορικό Φωτογραφικό Αρχείο & Χάρτες', moni: 'odoiporiko/xartes/index.html', linkLabel: 'Άνοιγμα Χαρτών & Αρχείου →', history: 'Συλλογή ιστορικών χαρτών και αρχειακών τεκμηρίων της Αθωνικής Πολιτείας και της Ερήμου του Άθωνα.', desc: 'Τεκμήρια από τα προσκυνήματα, 7 χάρτες της Αθωνικής Πολιτείας & Ερήμου.' },
                    { yr: 'Σύγχρονη', exact: false, title: 'Επίσημες Ψηφιακές Περιηγήσεις Κιβωτού & Βατοπαιδίου', moni: 'perihgiseis/index.html', linkLabel: 'Άνοιγμα Ψηφιακών Περιηγήσεων →', history: 'Ψηφιακή πρόσβαση στα επίσημα προσκυνητάρια της Ιεράς Κοινότητας (Αθωνική Ψηφιακή Κιβωτός).', desc: 'Άμεση διασύνδεση με τις επίσημες διαδικτυακές ψηφιακές περιηγήσεις.' }
                ]
            }
        ];

        const bar = createEl('div', 'cal-toolbar');
        bar.style.justifyContent = 'flex-start';
        const periodHeading = createEl('h3', 'subsection-heading', '');
        periodHeading.style.marginTop = '0.75rem';
        const bodyHost = createEl('div', 'hub-grid');
        bodyHost.style.marginTop = '0.65rem';
        let activeId = PERIODS[0].id;

        function renderPeriod() {
            const p = PERIODS.find((x) => x.id === activeId) || PERIODS[0];
            bar.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.histPeriod === activeId)));
            periodHeading.textContent = p.title;
            bodyHost.replaceChildren();
            p.events.forEach((ev) => {
                const c = createEl('article', 'hub-card');
                c.append(createEl('span', 'hub-card-kicker', `${ev.yr}${ev.exact ? ' (επιβεβαιωμένη χρονολογία)' : ' (προσεγγιστικά)'}`));
                const h3 = createEl('h3', '', ev.title);
                c.append(h3);
                const srcBtn = createEl('button', 'choice-sources-btn', '(πληροφορίες)');
                srcBtn.type = 'button';
                srcBtn.setAttribute('aria-expanded', 'false');
                const infoBody = createEl('div', 'choice-info-body');
                infoBody.hidden = true;
                infoBody.append(createEl('p', 'muted-sub', ev.desc));
                c.append(srcBtn, infoBody);
                if (ev.history) {
                    const det = document.createElement('details');
                    det.style.margin = '0.45rem 0';
                    const sum = createEl('summary', 'control-btn', 'Ιστορικό Τεκμήριο & Ίδρυση');
                    sum.style.display = 'inline-block';
                    sum.style.cursor = 'pointer';
                    const histP = createEl('p', 'live-note', ev.history);
                    histP.style.marginTop = '0.45rem';
                    det.append(sum, histP);
                    c.append(det);
                }
                const linksWrap = createEl('div', 'icon-toolbar');
                if (ev.extUrl) {
                    const extA = createEl('a', 'control-btn', ev.extLabel || 'Ιστορική Πηγή ↗');
                    extA.href = ev.extUrl;
                    extA.target = '_blank';
                    extA.rel = 'noopener noreferrer';
                    linksWrap.append(extA);
                }
                const link = createEl('a', 'hub-card-link', ev.linkLabel || 'Περισσότερα →');
                link.href = relToRoot(ev.moni);
                linksWrap.append(link);
                c.append(linksWrap);
                bodyHost.append(c);
            });
        }

        PERIODS.forEach((p) => {
            const b = createEl('button', 'control-btn', p.label);
            b.type = 'button';
            b.dataset.histPeriod = p.id;
            b.addEventListener('click', () => { activeId = p.id; renderPeriod(); });
            bar.append(b);
        });
        host.replaceChildren(bar, periodHeading, bodyHost);
        renderPeriod();
    }

    function mountParishGospel() {
        unmountParishGospel();
        parishGospelAbort = new AbortController();
        initParishServicesFinder(parishGospelAbort.signal);
        initInteractiveGospel(parishGospelAbort.signal);
        initSacredTextsSection(parishGospelAbort.signal);
        initHistoricalAtlas();
    }
    mountParishGospel();
    if (window.AthosPageNav) {
        window.AthosPageNav.onMount('parish-gospel', mountParishGospel);
        window.AthosPageNav.onUnmount('parish-gospel', unmountParishGospel);
    } else {
        (window.__ATHOS_MOUNTS = window.__ATHOS_MOUNTS || []).push(['parish-gospel', mountParishGospel]);
        (window.__ATHOS_UNMOUNTS = window.__ATHOS_UNMOUNTS || []).push(['parish-gospel', unmountParishGospel]);
    }
})();
