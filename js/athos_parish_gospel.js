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

    // ===== 1. «Πού έχει Ακολουθία Σήμερα;», Παραρτήματα Ενοριών & Οδηγός Μεταδόσεων (/akolouthies/) =====
    function initParishServicesFinder() {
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
            if (acc) acc.writeKey(PARISH_FEEDS_KEY, clean);
            else ctx.safeStorageSet(PARISH_FEEDS_KEY, JSON.stringify(clean));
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

        function renderSchedules() {
            if (!scheduleList) return;
            const feeds = readFeeds();
            const todayK = ctx.getDate ? ctx.getDate() : ctx.athensDateKey(new Date());
            const rStart = activeRange === 'tomorrow' ? ctx.shiftCivilKey(todayK, 1) : todayK;
            const rEnd = activeRange === 'week' ? ctx.shiftCivilKey(todayK, 6) : rStart;

            let occs = [];
            feeds.forEach((f) => {
                const parsed = parseIcsEvents(f.icsText || '', { parishName: f.parishName, area: f.area, url: f.url || '' });
                occs = occs.concat(expandParsedIcsInRange(parsed, rStart, rEnd));
            });

            if (activeType !== 'all') {
                occs = occs.filter((o) => inferServiceKind(o.summary) === activeType);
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
                scheduleList.append(createEl('p', 'live-note', 'Δεν βρέθηκαν ακολουθίες στα εισαγόμενα προγράμματα για τα επιλεγμένα φίλτρα.'));
                return;
            }

            occs.forEach((o) => {
                const card = createEl('article', 'hub-card');
                card.append(createEl('span', 'hub-card-kicker', `${ctx.formatGreekDate(o.date, false)}${o.time ? ` · ${o.time}${o.endTime ? '–' + o.endTime : ''}` : ''} · ${o.parishName}`));
                const h3 = createEl('h3', '', o.cancelled ? `[ΑΚΥΡΩΜΕΝΗ] ${o.summary}` : o.summary);
                if (o.cancelled) h3.style.color = '#d98c8c';
                card.append(h3);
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
                    ? Ico.makeControl({ icon: 'calendar-plus', label: `Προσθήκη ακολουθίας στο Προσωπικό Ημερολόγιο: ${o.summary}`, tooltip: 'Στο Προσωπικό Ημερολόγιο', labeled: true, shortLabel: 'Στο Ημερολόγιό μου' })
                    : createEl('button', 'control-btn', 'Στο Ημερολόγιό μου');
                addCal.addEventListener('click', () => {
                    if (!window.AthosPersonalCalendar) return;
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
                writeFeeds(cur);
                if (icsImportStatus) icsImportStatus.textContent = `Εισήχθησαν ${parsed.baseEvents.length} ακολουθίες/κανόνες RRULE για «${label}» (τοπικά).`;
                renderSchedules();
            } catch (err) {
                if (icsImportStatus) icsImportStatus.textContent = 'Δεν βρέθηκαν έγκυρα VEVENT στο αρχείο .ics.';
            }
            e.target.value = '';
        });

        qs('#parishClearFeedsBtn')?.addEventListener('click', () => {
            writeFeeds([]);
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
            writeFeeds(cur);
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
                pQrBox.replaceChildren(
                    createEl('p', 'fast-main', `Πρόγραμμα: ${pName}`),
                    createEl('p', 'muted-sub', `${svcTitle} (${sTime}–${eTime}) · Εξήχθη σε .ics`),
                    window.AthosQR.createSvg(`https://fyleas.github.io/akolouthies/`, 136)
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
                    if (churchStatus) churchStatus.textContent = `Ορίστηκε προσωρινό σημείο αναφοράς GPS (${userPos.lat.toFixed(3)}, ${userPos.lon.toFixed(3)}). Πατήστε «Αναζήτηση Ναών (OSM)».`;
                },
                () => { if (churchStatus) churchStatus.textContent = 'Δεν δόθηκε πρόσβαση GPS — χρησιμοποιείται η επιλεγμένη πόλη.'; },
                { enableHighAccuracy: false, timeout: 9000 }
            );
        });

        churchSearchBtn?.addEventListener('click', async () => {
            if (!churchList) return;
            const p = PRESET_AREAS[areaSel?.value] || userPos;
            const activePt = userPos.label === 'Θέση GPS συσκευής' ? userPos : p;
            if (churchStatus) churchStatus.textContent = `Αναζήτηση κοντινών Ορθοδόξων ναών από OpenStreetMap (${activePt.label})…`;
            const q = `[out:json][timeout:18];nwr(around:10000,${activePt.lat.toFixed(4)},${activePt.lon.toFixed(4)})["amenity"="place_of_worship"]["religion"="christian"]["denomination"="orthodox"];out center 25;`;
            try {
                const res = await fetch('https://overpass-api.de/api/interpreter', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
                    body: 'data=' + encodeURIComponent(q)
                });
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
                        ? `Βρέθηκαν ${rows.length} ναοί από OpenStreetMap (ODbL). Δεν διατίθενται αυτόματα ωράρια ακολουθιών χωρίς δημοσιευμένο .ics της ενορίας.`
                        : 'Δεν βρέθηκαν καταχωρισμένοι ναοί σε ακτίνα 10 χλμ.';
                }
                rows.forEach((r) => {
                    const card = createEl('article', 'hub-card');
                    card.append(createEl('span', 'hub-card-kicker', `${r.dist.toFixed(1)} χλμ · OpenStreetMap`));
                    card.append(createEl('h3', '', r.name));
                    card.append(createEl('p', 'muted-sub', 'Μη επιβεβαιωμένο ωράριο (απαιτείται επικοινωνία ή αρχείο .ics ενορίας).'));
                    const bar = createEl('div', 'icon-toolbar');
                    const navA = Ico
                        ? Ico.makeControl({ href: `https://www.google.com/maps/dir/?api=1&destination=${r.lat},${r.lon}`, external: true, icon: 'navigation', label: `Οδηγίες Maps: ${r.name}`, tooltip: 'Οδηγίες μετάβασης' })
                        : createEl('a', 'control-btn', 'Maps');
                    bar.append(navA);
                    if (r.website && /^https?:\/\//i.test(r.website)) {
                        const webA = Ico
                            ? Ico.makeControl({ href: r.website, external: true, icon: 'external-link', label: `Επίσημη ιστοσελίδα: ${r.name}`, tooltip: 'Ιστοσελίδα ναού' })
                            : createEl('a', 'control-btn', 'Ιστοσελίδα');
                        bar.append(webA);
                    }
                    card.append(bar);
                    churchList.append(card);
                });
            } catch (err) {
                if (churchStatus) churchStatus.textContent = 'Το Overpass API δεν είναι προσωρινά διαθέσιμο — χρησιμοποιήστε τους επίσημους συνδέσμους ενοριών.';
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
        ctx.subscribe?.(renderSchedules);
        renderSchedules();
    }

    // ===== 2. Clickable Original Greek Gospel Study (/evangelio/) — Patriarchal 1904 Text =====
    function initInteractiveGospel() {
        const app = qs('#gospelInteractiveApp');
        if (!app) return;

        const VOCAB_KEY = 'athos-gospel-vocab-v1';
        const PASSAGES = {
            john1: {
                ref: 'Κατὰ Ἰωάννην Α΄, 1–5 (Πατριαρχικό Κείμενο 1904)',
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
                ref: 'Κατὰ Ματθαῖον Ε΄, 3–6 (Πατριαρχικό Κείμενο 1904)',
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
            }
        };

        const passageSel = qs('#gospelPassageSel');
        const textBox = qs('#gospelTokensHost');
        const inspector = qs('#gospelWordInspector');
        const vocabHost = qs('#gospelVocabList');
        let activeTok = null;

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

        function renderVocab() {
            if (!vocabHost) return;
            const list = readVocab();
            vocabHost.replaceChildren();
            if (!list.length) {
                vocabHost.append(createEl('p', 'live-note', 'Το προσωπικό σας λεξιλόγιο είναι άδειο. Πατήστε οποιαδήποτε λέξη του Ευαγγελίου για ανάλυση και αποθήκευση.'));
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
                    const cur = readVocab();
                    const hit = cur.find((x) => (x.norm || x.lemma) === (v.norm || v.lemma));
                    if (hit) hit.known = !hit.known;
                    writeVocab(cur);
                    renderVocab();
                });
                const rem = Ico ? Ico.makeControl({ icon: 'x', label: `Αφαίρεση: ${v.lemma}`, tooltip: 'Αφαίρεση' }) : createEl('button', 'control-btn mini-save-btn', 'Αφαίρεση');
                rem.addEventListener('click', () => {
                    const cur = readVocab().filter((x) => (x.norm || x.lemma) !== (v.norm || v.lemma));
                    writeVocab(cur);
                    renderVocab();
                });
                acts.append(revBtn, rem);
                row.append(acts);
                grid.append(row);
            });
            vocabHost.append(grid);
        }

        function fillWordPanel(hostEl, tok) {
            hostEl.replaceChildren();
            hostEl.append(createEl('span', 'hub-card-kicker', `${tok.p} · Πατριαρχικό Κείμενο 1904`));
            hostEl.append(createEl('h3', '', `${tok.w.replace(/[.,;·]/g, '')}  —  Λήμμα: ${tok.l}`));
            hostEl.append(createEl('p', 'fast-main', `Γραμματική μορφή: ${tok.g}`));
            hostEl.append(createEl('p', '', `Λεξικογραφική σημασία: ${tok.m}`));
            if (tok.refs) hostEl.append(createEl('p', 'muted-sub', `Σχετικές αναφορές: ${tok.refs}`));

            const bar = createEl('div', 'icon-toolbar');
            const already = readVocab().some((x) => x.lemma === tok.l);
            const saveV = Ico
                ? Ico.makeControl({ icon: already ? 'bookmark-check' : 'bookmark', label: `Αποθήκευση λήμματος στο λεξιλόγιό μου: ${tok.l}`, tooltip: already ? 'Στο λεξιλόγιό σας' : 'Αποθήκευση στο λεξιλόγιο', pressed: already, labeled: true, shortLabel: already ? 'Στο Λεξιλόγιο' : 'Αποθήκευση Λέξης' })
                : createEl('button', 'control-btn', already ? 'Στο Λεξιλόγιο' : 'Αποθήκευση');
            saveV.addEventListener('click', () => {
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
            const lsj = Ico
                ? Ico.makeControl({ href: `https://scaife.perseus.org/search/?q=${encodeURIComponent(tok.l.split(/[ ,]/)[0])}`, external: true, icon: 'external-link', label: `Αναζήτηση στο Perseus/Perseids: ${tok.l}`, tooltip: 'Λεξικό LSJ (Perseids/Perseus)', labeled: true, shortLabel: 'LSJ / Perseus' })
                : createEl('a', 'control-btn', 'LSJ');
            bar.append(saveV, lsj);
            hostEl.append(bar);
        }

        function renderPassage() {
            if (!textBox) return;
            const key = passageSel?.value || 'john1';
            const data = PASSAGES[key] || PASSAGES.john1;
            const hdr = qs('#gospelPassageHeader');
            if (hdr) hdr.textContent = data.ref;
            textBox.replaceChildren();
            data.tokens.forEach((tok, idx) => {
                const b = createEl('button', 'gospel-word-btn', tok.w);
                b.type = 'button';
                b.setAttribute('aria-pressed', activeTok === idx ? 'true' : 'false');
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

        const qParam = new URLSearchParams(window.location.search).get('q');
        if (qParam && passageSel) {
            const ql = qParam.toLowerCase();
            if (ql.includes('λουκ') || ql.includes('luke') || ql.includes('15:11')) passageSel.value = 'luke15';
            else if (ql.includes('ματθ') || ql.includes('matt') || ql.includes('5:3')) passageSel.value = 'beatitudes';
            else if (ql.includes('ιωάν') || ql.includes('john') || ql.includes('1:1')) passageSel.value = 'john1';
            const hdr = qs('#gospelPassageHeader');
            if (hdr && hdr.parentElement && !qs('#gospelQueryNote')) {
                const qNote = createEl('p', 'live-note', `Ζητηθείσα περικοπή: «${qParam.slice(0, 60)}» · Διαθέσιμες αναλύσεις Πατριαρχικού Κειμένου 1904:`);
                qNote.id = 'gospelQueryNote';
                hdr.parentElement.insertBefore(qNote, hdr);
            }
        }

        if (passageSel && window.location.search) {
            const qRef = (new URLSearchParams(window.location.search).get('q') || '').trim();
            if (qRef) {
                if (/Ματθ.*\b5[:.]/.test(qRef)) passageSel.value = 'beatitudes';
                else if (/Ιω[άα]ν.*\b1[:.]/.test(qRef)) passageSel.value = 'john1';
                let qNote = qs('#gospelQueryBanner');
                if (!qNote && passageSel.parentElement) {
                    qNote = createEl('p', 'live-note', '');
                    qNote.id = 'gospelQueryBanner';
                    passageSel.parentElement.parentElement?.insertAdjacentElement('afterend', qNote);
                }
                if (qNote) {
                    const matched = (/Ματθ.*\b5[:.]/.test(qRef) || /Ιω[άα]ν.*\b1[:.]/.test(qRef));
                    qNote.textContent = matched
                        ? `Επιλεγμένη περικοπή αναφοράς: ${qRef}`
                        : `Ζητήθηκε η περικοπή «${qRef}». Προς το παρόν διατίθενται λέξη-προς-λέξη οι κεντρικές ενότητες (Ιωάν. 1:1–5 και Ματθ. 5:3–6) — για το πλήρες ανάγνωσμα ημέρας μεταβείτε στα Ημερήσια Αναγνώσματα.`;
                }
            }
        }
        passageSel?.addEventListener('change', () => { activeTok = null; renderPassage(); });
        window.addEventListener('athos:account-changed', renderVocab);
        renderPassage();
        renderVocab();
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
                    { yr: '963 μ.Χ.', exact: true, title: 'Ίδρυση Ι.Μ. Μεγίστης Λαύρας υπό Οσίου Αθανασίου', moni: 'mones/moni-01/index.html', desc: 'Το αρχαιότερο και πρώτο στην Ιερά Τάξη κοινοβιακό καθίδρυμα του Άθωνα.' },
                    { yr: '972 μ.Χ.', exact: true, title: 'Τυπικό του Ιωάννη Τσιμισκή (Τράγος)', moni: 'agion-oros/index.html', desc: 'Πρώτος καταστατικός χάρτης της Αθωνικής Πολιτείας στις Καρυές.' },
                    { yr: '~972 μ.Χ.', exact: false, title: 'Ίδρυση Ι.Μ. Βατοπεδίου (2η στην Ιερά Τάξη)', moni: 'mones/moni-02/index.html', desc: 'Προσεγγιστική χρονολόγηση βάσει της αγιορείτικης παράδοσης.' },
                    { yr: '~980 μ.Χ.', exact: false, title: 'Ίδρυση Ι.Μ. Ιβήρων (3η στην Ιερά Τάξη)', moni: 'mones/moni-03/index.html', desc: 'Γεωργιανή και βυζαντινή κτιτορική παράδοση (Όσιος Ιωάννης & Ευθύμιος).' }
                ]
            },
            {
                id: '11-12c',
                label: '11ος–12ος αι.',
                title: 'Διακλάδωση & Παν-Ορθόδοξη Ακτινοβολία (11ος–12ος αι.)',
                events: [
                    { yr: '1045 μ.Χ.', exact: true, title: 'Τυπικό Κωνσταντίνου Θ΄ Μονομάχου', moni: 'agion-oros/index.html', desc: 'Θεσμική εδραίωση του Άβατου και της διοίκησης του Αγίου Όρους.' },
                    { yr: '1198 μ.Χ.', exact: true, title: 'Ίδρυση Ι.Μ. Χιλανδαρίου (4η στην Ιερά Τάξη)', moni: 'mones/moni-04/index.html', desc: 'Κτίτορες Άγιος Σάββας και Όσιος Συμεών (Σερβικό μοναστήρι).' }
                ]
            },
            {
                id: '14c',
                label: '14ος αιώνας',
                title: 'Ησυχαστική Αναγέννηση & Νέες Ιδρύσεις (14ος αι.)',
                events: [
                    { yr: '1363 μ.Χ.', exact: true, title: 'Ίδρυση Ι.Μ. Παντοκράτορος (7η στην Ιερά Τάξη)', moni: 'mones/moni-07/index.html', desc: 'Κτιτορικό έργο των αδελφών Αλεξίου & Ιωάννη στη ΒΑ ακτή.' },
                    { yr: '1375 μ.Χ.', exact: true, title: 'Ίδρυση Ι.Μ. Διονυσίου (5η στην Ιερά Τάξη)', moni: 'mones/moni-05/index.html', desc: 'Κτισμένη σε απόκρημνο βράχο υπό Οσίου Διονυσίου.' },
                    { yr: '~1363 μ.Χ.', exact: false, title: 'Εδραίωση Ι.Μ. Κουτλουμουσίου (6η στην Ιερά Τάξη)', moni: 'mones/moni-06/index.html', desc: 'Πλησίον των Καρυών (προσεγγιστική χρονολόγηση).' }
                ]
            },
            {
                id: 'modern',
                label: '20ός αι.–Σήμερα',
                title: 'Αρχειακές Φωτογραφίες, Χάρτες & Ψηφιακές Περιηγήσεις',
                events: [
                    { yr: '1903–1960', exact: false, title: 'Ιστορικό Φωτογραφικό Αρχείο & Χάρτες', moni: 'odoiporiko/xartes/index.html', desc: 'Τεκμήρια από τα προσκυνήματα, 7 χάρτες της Αθωνικής Πολιτείας & Ερήμου.' },
                    { yr: 'Σύγχρονη', exact: false, title: 'Επίσημες Ψηφιακές Περιηγήσεις Κιβωτού & Βατοπαιδίου', moni: 'perihgiseis/index.html', desc: 'Άμεση διασύνδεση με τις επίσημες διαδικτυακές ψηφιακές περιηγήσεις.' }
                ]
            }
        ];

        const bar = createEl('div', 'cal-toolbar');
        bar.style.justifyContent = 'flex-start';
        const bodyHost = createEl('div', 'hub-grid');
        bodyHost.style.marginTop = '0.85rem';
        let activeId = PERIODS[0].id;

        function renderPeriod() {
            const p = PERIODS.find((x) => x.id === activeId) || PERIODS[0];
            bar.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.histPeriod === activeId)));
            bodyHost.replaceChildren();
            p.events.forEach((ev) => {
                const c = createEl('article', 'hub-card');
                c.append(createEl('span', 'hub-card-kicker', `${ev.yr}${ev.exact ? ' (επιβεβαιωμένη χρονολογία)' : ' (προσεγγιστικά)'}`));
                const h3 = createEl('h3', '', ev.title);
                c.append(h3);
                c.append(createEl('p', 'muted-sub', ev.desc));
                const link = createEl('a', 'hub-card-link', 'Σχετικό τεκμήριο / σελίδα →');
                link.href = relToRoot(ev.moni);
                c.append(link);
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
        host.replaceChildren(bar, bodyHost);
        renderPeriod();
    }

    function mountParishGospel() {
        initParishServicesFinder();
        initInteractiveGospel();
        initHistoricalAtlas();
    }
    mountParishGospel();
    if (window.AthosPageNav) window.AthosPageNav.onMount('parish-gospel', mountParishGospel);
    else (window.__ATHOS_MOUNTS = window.__ATHOS_MOUNTS || []).push(['parish-gospel', mountParishGospel]);
})();
