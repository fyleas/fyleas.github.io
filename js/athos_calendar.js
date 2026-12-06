/* ===== AthosPersonalCalendar: Πλήρες Προσωπικό Ημερολόγιο (CRUD, Επαναλήψεις, Εξαιρέσεις, .ics, Ορατό σε /proskynitari/, /imerologio/ & Αρχική) ===== */
(function () {
    'use strict';

    const ctx = window.AthosContext;
    const acc = window.AthosAccount;
    if (!ctx || !acc) return;

    const EVENTS_KEY = 'athos-personal-events-v1';
    const NOTES_KEY = 'athos-personal-event-notes-v1';
    const TOMB_KEY = 'athos-ws-tombstones-v1';

    const ALLOWED_CATEGORIES = {
        appointment: 'Προσωπικό ραντεβού',
        pilgrimage: 'Προγραμματισμένο προσκύνημα',
        reminder: 'Προσωπική υπενθύμιση',
        anniversary: 'Προσωπική επέτειος',
        feast: 'Ονομαστική / Τοπική εορτή',
        custom: 'Άλλη καταχώριση'
    };

    const ALLOWED_COLORS = ['#b99a58', '#9e3942', '#3a7d5c', '#3b6ea5', '#7d5ba6'];
    const MONTHS_GR = ['Ιανουάριος', 'Φεβρουάριος', 'Μάρτιος', 'Απρίλιος', 'Μάιος', 'Ιούνιος', 'Ιούλιος', 'Αύγουστος', 'Σεπτέμβριος', 'Οκτώβριος', 'Νοέμβριος', 'Δεκέμβριος'];
    const qs = (sel) => document.querySelector(sel);

    function createEl(tag, cls, text) {
        const el = document.createElement(tag);
        if (cls) el.className = cls;
        if (text !== undefined) el.textContent = text;
        return el;
    }

    function isLeapYear(y) {
        return (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
    }

    function daysInCivilMonth(y, m) {
        if (m === 2) return isLeapYear(y) ? 29 : 28;
        if ([4, 6, 9, 11].includes(m)) return 30;
        return 31;
    }

    function isStrictlyValidCivilDate(key) {
        if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
        const [y, m, d] = key.split('-').map(Number);
        if (y < 1925 || y > 2099 || m < 1 || m > 12 || d < 1) return false;
        return d <= daysInCivilMonth(y, m);
    }

    function pad2(n) { return String(n).padStart(2, '0'); }

    function validateIanaTz(candidate) {
        const tz = String(candidate || '').trim().slice(0, 48);
        if (!tz) return 'Europe/Athens';
        try {
            new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date());
            return tz;
        } catch (e) {
            return 'Europe/Athens';
        }
    }

    function isValidTime(t) {
        if (typeof t !== 'string' || !/^\d{2}:\d{2}$/.test(t)) return false;
        const [hh, mm] = t.split(':').map(Number);
        return hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59;
    }

    function readRawEvents() {
        const arr = acc.readKey(EVENTS_KEY, []);
        return Array.isArray(arr) ? arr.filter((e) => e && typeof e === 'object' && e.id && isStrictlyValidCivilDate(e.date)) : [];
    }

    function readLocalNotes() {
        const map = acc.readKey(NOTES_KEY, {});
        return map && typeof map === 'object' && !Array.isArray(map) ? map : {};
    }

    let calAbort = null;
    let calUnsubAccount = null;
    let calObserver = null;
    const calTimers = new Set();

    function trackCalTimer(fn, ms) {
        const id = setTimeout(() => {
            calTimers.delete(id);
            fn();
        }, ms);
        calTimers.add(id);
        return id;
    }

    function cleanupCalendarModule() {
        if (calAbort) {
            calAbort.abort();
            calAbort = null;
        }
        if (calUnsubAccount) {
            try { calUnsubAccount(); } catch (e) {}
            calUnsubAccount = null;
        }
        if (calObserver) {
            try { calObserver.disconnect(); } catch (e) {}
            calObserver = null;
        }
        calTimers.forEach((id) => clearTimeout(id));
        calTimers.clear();
    }

    function writeLocalNote(eventId, noteText) {
        const notes = readLocalNotes();
        const clean = String(noteText || '').trim().slice(0, 500);
        if (clean) notes[eventId] = clean;
        else delete notes[eventId];
        return acc.writeKey(NOTES_KEY, notes); // Intentionally NO dirtySlot — notes stay local-only!
    }

    function recordEventTombstone(evId) {
        if (!evId) return;
        const t = acc.readKey(TOMB_KEY, {});
        const clean = t && typeof t === 'object' ? { ...t } : {};
        const arr = Array.isArray(clean.eventIds) ? clean.eventIds : [];
        if (!arr.includes(evId)) arr.unshift(evId);
        clean.eventIds = arr.slice(0, 80);
        acc.writeKey(TOMB_KEY, clean);
    }

    function sanitizeEvent(raw, prevRev) {
        const title = String(raw?.title || '').trim().slice(0, 90);
        if (!title || !isStrictlyValidCivilDate(raw?.date)) return null;
        const id = String(raw.id || `ev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`).slice(0, 48);
        const allDay = raw.allDay !== false;
        const startTime = !allDay && isValidTime(raw.startTime) ? raw.startTime : '09:00';
        const endTime = !allDay && isValidTime(raw.endTime) ? raw.endTime : '10:00';
        const category = ALLOWED_CATEGORIES[raw.category] ? raw.category : 'custom';
        const color = ALLOWED_COLORS.includes(raw.color) ? raw.color : '#b99a58';
        const recurrence = ['none', 'weekly', 'monthly', 'yearly'].includes(raw.recurrence) ? raw.recurrence : 'none';
        const exceptions = Array.isArray(raw.exceptions)
            ? Array.from(new Set(raw.exceptions.filter(isStrictlyValidCivilDate))).slice(0, 40)
            : [];
        const rawOv = raw.overrides && typeof raw.overrides === 'object' && !Array.isArray(raw.overrides) ? raw.overrides : {};
        const overrides = {};
        Object.keys(rawOv).filter(isStrictlyValidCivilDate).slice(0, 20).forEach((dk) => {
            const ov = rawOv[dk];
            if (ov && typeof ov === 'object') {
                overrides[dk] = {
                    title: String(ov.title || title).trim().slice(0, 90),
                    allDay: typeof ov.allDay === 'boolean' ? ov.allDay : allDay,
                    startTime: isValidTime(ov.startTime) ? ov.startTime : startTime,
                    endTime: isValidTime(ov.endTime) ? ov.endTime : endTime,
                    color: ALLOWED_COLORS.includes(ov.color) ? ov.color : color
                };
            }
        });
        const tz = validateIanaTz(raw.tz);
        const endDate = isStrictlyValidCivilDate(raw.endDate) && raw.endDate >= raw.date ? raw.endDate : '';
        const nextRev = (Number(prevRev) || Number(raw.updatedRev) || 0) + 1;
        const prevEvent = arguments.length > 2 ? arguments[2] : null;
        const prevFr = prevEvent?.fieldRevs && typeof prevEvent.fieldRevs === 'object' ? prevEvent.fieldRevs : {};
        const normEndDate = endDate;
        const normStart = allDay ? '' : startTime;
        const normEnd = allDay ? '' : endTime;
        const fieldRevs = {
            title: prevEvent && prevEvent.title === title ? (Number(prevFr.title) || 1) : nextRev,
            date: prevEvent && prevEvent.date === raw.date && (prevEvent.endDate || '') === normEndDate ? (Number(prevFr.date) || 1) : nextRev,
            time: prevEvent && Boolean(prevEvent.allDay) === allDay && (prevEvent.startTime || '') === normStart && (prevEvent.endTime || '') === normEnd ? (Number(prevFr.time) || 1) : nextRev,
            meta: prevEvent && prevEvent.category === category && prevEvent.color === color && prevEvent.recurrence === recurrence ? (Number(prevFr.meta) || 1) : nextRev
        };
        return {
            id,
            title,
            date: raw.date,
            endDate: normEndDate,
            allDay,
            startTime: normStart,
            endTime: normEnd,
            tz,
            category,
            color,
            recurrence,
            exceptions,
            overrides,
            sourceRef: typeof raw.sourceRef === 'string' ? raw.sourceRef.slice(0, 64) : '',
            updatedRev: nextRev,
            fieldRevs
        };
    }

    function writeEvents(list) {
        if (!acc.requireAuth('calendar-write')) {
            return { ok: false, error: 'Απαιτείται σύνδεση Google για αποθήκευση στο προσωπικό ημερολόγιο.' };
        }
        const rawArr = Array.isArray(list) ? list : [];
        if (rawArr.length > 150) {
            return { ok: false, error: 'Το προσωπικό ημερολόγιο επιτρέπει έως 150 καταχωρίσεις. Διαγράψτε παλαιότερη καταχώριση πριν προσθέσετε νέα.' };
        }
        const clean = rawArr;
        const res = acc.writeKey(EVENTS_KEY, clean, 'calendar');
        if (!res || !res.ok) {
            return { ok: false, error: res?.error || 'Αποτυχία αποθήκευσης καταχώρισης.' };
        }
        window.dispatchEvent(new CustomEvent('athos:calendar-updated', { detail: clean }));
        return res;
    }

    function saveEvent(raw, localNoteText) {
        if (!acc.requireAuth('calendar-write')) {
            return { ok: false, error: 'Απαιτείται σύνδεση Google για αποθήκευση στο προσωπικό ημερολόγιο.' };
        }
        const existingList = readRawEvents();
        const idx = raw.id ? existingList.findIndex((e) => e.id === raw.id) : -1;
        if (idx < 0 && existingList.length >= 150) {
            return { ok: false, error: 'Το προσωπικό ημερολόγιο έφτασε το όριο των 150 καταχωρίσεων. Διαγράψτε παλαιότερη καταχώριση πριν προσθέσετε νέα.' };
        }
        if (raw.endDate && isStrictlyValidCivilDate(raw.endDate) && isStrictlyValidCivilDate(raw.date) && raw.endDate < raw.date) {
            return { ok: false, error: 'Η ημερομηνία λήξης δεν μπορεί να προηγείται της ημερομηνίας έναρξης.' };
        }
        const clean = sanitizeEvent(raw, idx >= 0 ? existingList[idx].updatedRev : 0, idx >= 0 ? existingList[idx] : null);
        if (!clean) return { ok: false, error: 'Ελέγξτε τον τίτλο και την ημερομηνία (έγκυρη πολιτική ημερομηνία).' };
        if (!clean.allDay && (!clean.endDate || clean.endDate === clean.date) && clean.endTime < clean.startTime) {
            return { ok: false, error: 'Η ώρα λήξης δεν μπορεί να είναι νωρίτερα από την ώρα έναρξης την ίδια ημέρα (ορίστε επόμενη ημερομηνία λήξης).' };
        }
        if (idx >= 0) existingList[idx] = clean;
        else existingList.unshift(clean);
        const res = writeEvents(existingList);
        if (!res || !res.ok) return { ...res, ok: false };
        if (localNoteText !== undefined) writeLocalNote(clean.id, localNoteText);
        return { ...res, event: clean };
    }

    function deleteSeries(evId) {
        if (!acc.requireAuth('calendar-delete')) {
            return { ok: false, error: 'Απαιτείται σύνδεση Google για διαγραφή καταχώρισης.' };
        }
        const next = readRawEvents().filter((e) => e.id !== evId);
        const res = writeEvents(next);
        if (!res || !res.ok) return { ...res, ok: false };
        recordEventTombstone(evId);
        writeLocalNote(evId, '');
        return res;
    }

    function deleteOccurrence(evId, civilDate) {
        if (!acc.requireAuth('calendar-delete')) {
            return { ok: false, error: 'Απαιτείται σύνδεση Google για διαγραφή εμφάνισης.' };
        }
        if (!isStrictlyValidCivilDate(civilDate)) return { ok: false, error: 'Μη έγκυρη ημερομηνία.' };
        const list = readRawEvents();
        const idx = list.findIndex((e) => e.id === evId);
        if (idx < 0) return { ok: false, error: 'Δεν βρέθηκε η καταχώριση.' };
        const ev = { ...list[idx] };
        if (ev.recurrence === 'none') return deleteSeries(evId);
        const ex = Array.isArray(ev.exceptions) ? [...ev.exceptions] : [];
        if (!ex.includes(civilDate)) {
            if (ex.length >= 40) {
                return { ok: false, error: 'Έχετε φτάσει το όριο των 40 εξαιρέσεων για αυτή τη σειρά. Διαγράψτε τη σειρά ή δημιουργήστε νέα καταχώριση.' };
            }
            ex.push(civilDate);
        }
        ev.exceptions = ex;
        ev.updatedRev = (Number(ev.updatedRev) || 0) + 1;
        list[idx] = ev;
        return writeEvents(list);
    }

    function saveOccurrenceOverride(evId, occDate, patch) {
        if (!acc.requireAuth('calendar-write')) {
            return { ok: false, error: 'Απαιτείται σύνδεση Google για ενημέρωση εμφάνισης.' };
        }
        if (!isStrictlyValidCivilDate(occDate)) return { ok: false, error: 'Μη έγκυρη ημερομηνία.' };
        const list = readRawEvents();
        const idx = list.findIndex((e) => e.id === evId);
        if (idx < 0) return { ok: false, error: 'Δεν βρέθηκε η καταχώριση.' };
        const ev = { ...list[idx], overrides: { ...(list[idx].overrides || {}) } };
        if (!Object.prototype.hasOwnProperty.call(ev.overrides, occDate) && Object.keys(ev.overrides).length >= 20) {
            return { ok: false, error: 'Έχετε φτάσει το όριο των 20 εξατομικεύσεων για αυτή τη σειρά.' };
        }
        ev.overrides[occDate] = {
            title: String(patch.title || ev.title).trim().slice(0, 90),
            allDay: typeof patch.allDay === 'boolean' ? patch.allDay : ev.allDay,
            startTime: !patch.allDay && isValidTime(patch.startTime) ? patch.startTime : ev.startTime,
            endTime: !patch.allDay && isValidTime(patch.endTime) ? patch.endTime : ev.endTime,
            color: ALLOWED_COLORS.includes(patch.color) ? patch.color : ev.color
        };
        ev.updatedRev = (Number(ev.updatedRev) || 0) + 1;
        list[idx] = ev;
        return writeEvents(list);
    }

    // Recurrence expansion inside closed civil date range [startKey, endKey]
    // Leap-day & month-end policy: monthly clamps to last day of target month; yearly Feb 29 maps to Feb 28 in non-leap years.
    function getOccurrencesInRange(startKey, endKey, filterOpts) {
        if (!isStrictlyValidCivilDate(startKey) || !isStrictlyValidCivilDate(endKey) || endKey < startKey) return [];
        const events = readRawEvents();
        const notes = readLocalNotes();
        const out = [];
        const span = Math.min(400, ctx.diffCivilDays(startKey, endKey));

        for (let offset = 0; offset <= span; offset++) {
            const cKey = ctx.shiftCivilKey(startKey, offset);
            const [cy, cm, cd] = cKey.split('-').map(Number);

            events.forEach((ev) => {
                if (filterOpts?.category && filterOpts.category !== 'all' && ev.category !== filterOpts.category) return;
                if (cKey < ev.date) return;
                if (Array.isArray(ev.exceptions) && ev.exceptions.includes(cKey)) return;

                let match = false;
                if (ev.recurrence === 'none') {
                    if (ev.endDate) match = (cKey >= ev.date && cKey <= ev.endDate);
                    else match = (cKey === ev.date);
                } else if (ev.recurrence === 'weekly') {
                    const diff = ctx.diffCivilDays(ev.date, cKey);
                    match = diff >= 0 && (diff % 7 === 0);
                } else if (ev.recurrence === 'monthly') {
                    const bd = Number(ev.date.slice(8, 10));
                    const targetDay = Math.min(bd, daysInCivilMonth(cy, cm));
                    match = (cd === targetDay);
                } else if (ev.recurrence === 'yearly') {
                    const bm = Number(ev.date.slice(5, 7));
                    const bd = Number(ev.date.slice(8, 10));
                    const targetDay = (bm === 2 && bd === 29 && !isLeapYear(cy)) ? 28 : bd;
                    match = (cm === bm && cd === targetDay);
                }
                if (!match) return;

                const ov = ev.overrides?.[cKey];
                const mergedTitle = ov?.title || ev.title;
                if (filterOpts?.query) {
                    const qLow = filterOpts.query.trim().toLowerCase();
                    if (qLow && !mergedTitle.toLowerCase().includes(qLow)) return;
                }
                out.push({
                    id: ev.id,
                    occurrenceDate: cKey,
                    baseDate: ev.date,
                    title: mergedTitle,
                    allDay: ov ? Boolean(ov.allDay) : ev.allDay,
                    startTime: ov ? (ov.startTime || '') : (ev.startTime || ''),
                    endTime: ov ? (ov.endTime || '') : (ev.endTime || ''),
                    tz: ev.tz || 'Europe/Athens',
                    category: ev.category,
                    categoryLabel: ALLOWED_CATEGORIES[ev.category] || 'Καταχώριση',
                    color: ov?.color || ev.color,
                    recurrence: ev.recurrence,
                    isOverride: Boolean(ov),
                    localNote: notes[ev.id] || ''
                });
            });
        }
        return out.sort((a, b) => a.occurrenceDate.localeCompare(b.occurrenceDate) || (a.startTime || '').localeCompare(b.startTime || ''));
    }

    function buildIcsContent(eventsList) {
        const list = Array.isArray(eventsList) ? eventsList : readRawEvents();
        if (!list.length) return '';
        const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
        const escI = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
        const hhmmss = (t, def) => (isValidTime(t) ? t : def).replace(':', '') + '00';
        const lines = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//Agioritiko Proskynima//Personal Calendar//EL',
            'CALSCALE:GREGORIAN'
        ];
        list.forEach((ev) => {
            if (!ev || !isStrictlyValidCivilDate(ev.date)) return;
            const uid = `athos-ev-${ev.id}@fyleas.github.io`;
            const tz = validateIanaTz(ev.tz);
            const dStr = ev.date.replace(/-/g, '');
            const baseSt = hhmmss(ev.startTime, '09:00');
            const baseEt = hhmmss(ev.endTime, '10:00');

            lines.push('BEGIN:VEVENT');
            lines.push(`UID:${uid}`);
            lines.push(`DTSTAMP:${stamp}`);
            if (ev.allDay) {
                const endKey = ev.endDate && ev.endDate >= ev.date ? ev.endDate : ev.date;
                const endNext = ctx.shiftCivilKey(endKey, 1).replace(/-/g, '');
                lines.push(`DTSTART;VALUE=DATE:${dStr}`);
                lines.push(`DTEND;VALUE=DATE:${endNext}`);
            } else {
                let endKey = ev.recurrence === 'none' && ev.endDate && ev.endDate >= ev.date ? ev.endDate : ev.date;
                if (endKey === ev.date && baseEt < baseSt) endKey = ctx.shiftCivilKey(ev.date, 1);
                lines.push(`DTSTART;TZID=${tz}:${dStr}T${baseSt}`);
                lines.push(`DTEND;TZID=${tz}:${endKey.replace(/-/g, '')}T${baseEt}`);
            }

            if (ev.recurrence === 'weekly') {
                lines.push('RRULE:FREQ=WEEKLY');
            } else if (ev.recurrence === 'monthly') {
                const bd = Number(ev.date.slice(8, 10));
                if (bd >= 29) {
                    const daysRange = [];
                    for (let d = 28; d <= bd; d++) daysRange.push(d);
                    lines.push(`RRULE:FREQ=MONTHLY;BYMONTHDAY=${daysRange.join(',')};BYSETPOS=-1`);
                } else {
                    lines.push('RRULE:FREQ=MONTHLY');
                }
            } else if (ev.recurrence === 'yearly') {
                const bm = Number(ev.date.slice(5, 7));
                const bd = Number(ev.date.slice(8, 10));
                if (bm === 2 && bd === 29) {
                    lines.push('RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=28,29;BYSETPOS=-1');
                } else {
                    lines.push('RRULE:FREQ=YEARLY');
                }
            }

            const exSet = new Set(Array.isArray(ev.exceptions) ? ev.exceptions.filter(isStrictlyValidCivilDate) : []);
            if (exSet.size) {
                const exVals = Array.from(exSet).map((d) => ev.allDay ? d.replace(/-/g, '') : `${d.replace(/-/g, '')}T${baseSt}`);
                lines.push(`EXDATE${ev.allDay ? ';VALUE=DATE' : `;TZID=${tz}`}:${exVals.join(',')}`);
            }
            lines.push(`SUMMARY:${escI(ev.title)}`);
            lines.push(`CATEGORIES:${escI(ALLOWED_CATEGORIES[ev.category] || 'Personal')}`);
            lines.push('END:VEVENT');

            if (ev.recurrence !== 'none' && ev.overrides && typeof ev.overrides === 'object') {
                Object.keys(ev.overrides).sort().forEach((occDate) => {
                    if (!isStrictlyValidCivilDate(occDate) || exSet.has(occDate)) return;
                    const ov = ev.overrides[occDate];
                    if (!ov || typeof ov !== 'object') return;
                    const ovAllDay = typeof ov.allDay === 'boolean' ? ov.allDay : Boolean(ev.allDay);
                    const occStr = occDate.replace(/-/g, '');
                    lines.push('BEGIN:VEVENT');
                    lines.push(`UID:${uid}`);
                    lines.push(`DTSTAMP:${stamp}`);
                    lines.push(`RECURRENCE-ID${ev.allDay ? `;VALUE=DATE:${occStr}` : `;TZID=${tz}:${occStr}T${baseSt}`}`);
                    if (ovAllDay) {
                        lines.push(`DTSTART;VALUE=DATE:${occStr}`);
                        lines.push(`DTEND;VALUE=DATE:${ctx.shiftCivilKey(occDate, 1).replace(/-/g, '')}`);
                    } else {
                        const ovSt = hhmmss(ov.startTime, ev.startTime || '09:00');
                        const ovEt = hhmmss(ov.endTime, ev.endTime || '10:00');
                        const ovEndKey = ovEt < ovSt ? ctx.shiftCivilKey(occDate, 1) : occDate;
                        lines.push(`DTSTART;TZID=${tz}:${occStr}T${ovSt}`);
                        lines.push(`DTEND;TZID=${tz}:${ovEndKey.replace(/-/g, '')}T${ovEt}`);
                    }
                    lines.push(`SUMMARY:${escI(ov.title || ev.title)}`);
                    lines.push(`CATEGORIES:${escI(ALLOWED_CATEGORIES[ev.category] || 'Personal')}`);
                    lines.push('END:VEVENT');
                });
            }
        });
        lines.push('END:VCALENDAR');
        return lines.join('\r\n') + '\r\n';
    }

    function exportEventsToIcs(eventsList) {
        const icsText = buildIcsContent(eventsList);
        if (!icsText) return false;
        const blob = new Blob([icsText], { type: 'text/calendar;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'to-imerologio-mou.ics';
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1500);
        return true;
    }

    // ===== Workspace Full Personal Calendar UI (/proskynitari/) =====
    function initWorkspaceCalendarUI(signal) {
        const app = qs('#wsPersonalCalApp');
        if (!app) return;

        // Gate: require Google sign-in for the personal calendar editor
        function renderCalGate() {
            if (acc.isSignedIn()) {
                const gate = qs('#wsCalGuestGate');
                if (gate) gate.hidden = true;
                app.querySelectorAll(':scope > *:not(#wsCalGuestGate)').forEach((el) => { el.hidden = false; });
                renderCalendar();
                return;
            }
            // Hide all calendar controls, show sign-in prompt
            app.querySelectorAll(':scope > *:not(#wsCalGuestGate)').forEach((el) => { el.hidden = true; });
            let gate = qs('#wsCalGuestGate');
            if (!gate) {
                gate = document.createElement('div');
                gate.id = 'wsCalGuestGate';
                gate.className = 'live-note';
                gate.style.textAlign = 'center';
                gate.style.padding = '1.5rem';
                gate.innerHTML = '<p style="margin:0 0 0.75rem"><strong>Προσωπικό Ημερολόγιο</strong></p><p>Συνδεθείτε με τον λογαριασμό Google σας για δημιουργία και διαχείριση προσωπικών γεγονότων.</p>';
                const gBtn = document.createElement('button');
                gBtn.type = 'button';
                gBtn.className = 'btn-ecclesiastical';
                gBtn.textContent = 'Σύνδεση με Google';
                gBtn.style.marginTop = '0.75rem';
                gBtn.addEventListener('click', async () => {
                    gBtn.textContent = 'Άνοιγμα σύνδεσης…';
                    try { await acc.signInWithGoogle(); }
                    catch (err) { gBtn.textContent = 'Σύνδεση με Google'; }
                });
                gate.append(gBtn);
                app.prepend(gate);
            }
            gate.hidden = false;
        }
        if (calUnsubAccount) {
            try { calUnsubAccount(); } catch (e) {}
        }
        calUnsubAccount = acc.subscribe(() => renderCalGate());

        let viewMode = 'month'; // month | week | agenda
        let anchorDate = ctx.athensDateKey(new Date());
        let catFilter = 'all';
        let searchQuery = '';
        let editingId = '';
        let editingOccDate = '';
        let editingSeriesDate = '';

        const statusEl = qs('#wsCalStatus');
        const monthLbl = qs('#wsCalMonthTitle');
        const gridHost = qs('#wsCalViewHost');
        const formBox = qs('#wsCalFormCard');
        const titleIn = qs('#wsEvTitle');
        const dateIn = qs('#wsEvDate');
        const endDateIn = qs('#wsEvEndDate');
        const allDayCb = qs('#wsEvAllDay');
        const timeRow = qs('#wsEvTimeRow');
        const startIn = qs('#wsEvStartTime');
        const endIn = qs('#wsEvEndTime');
        const catSel = qs('#wsEvCategory');
        const recSel = qs('#wsEvRecurrence');
        const colorSel = qs('#wsEvColor');
        const noteIn = qs('#wsEvLocalNote');
        const saveBtn = qs('#wsEvSaveBtn');
        const cancelEditBtn = qs('#wsEvCancelEditBtn');
        const scopeRow = qs('#wsEvEditScopeRow');
        const scopeSel = qs('#wsEvEditScope');

        function setDefaultForm(dateOverride) {
            editingId = '';
            editingOccDate = '';
            editingSeriesDate = '';
            if (formBox) delete formBox.dataset.seriesDate;
            if (titleIn) titleIn.value = '';
            if (dateIn) dateIn.value = dateOverride && isStrictlyValidCivilDate(dateOverride) ? dateOverride : anchorDate;
            if (endDateIn) endDateIn.value = '';
            if (allDayCb) allDayCb.checked = true;
            if (timeRow) timeRow.hidden = true;
            if (startIn) startIn.value = '09:00';
            if (endIn) endIn.value = '10:00';
            if (catSel) catSel.value = 'appointment';
            if (recSel) recSel.value = 'none';
            if (colorSel) colorSel.value = '#b99a58';
            if (noteIn) noteIn.value = '';
            if (scopeRow) scopeRow.hidden = true;
            if (saveBtn) saveBtn.textContent = 'Προσθήκη στο ημερολόγιο';
            if (cancelEditBtn) cancelEditBtn.hidden = true;
        }

        function loadIntoForm(occ) {
            const raw = readRawEvents().find((e) => e.id === occ.id);
            if (!raw) return;
            editingId = raw.id;
            editingOccDate = occ.occurrenceDate;
            editingSeriesDate = raw.date;
            if (formBox) formBox.dataset.seriesDate = raw.date;
            if (titleIn) titleIn.value = occ.title;
            if (dateIn) dateIn.value = occ.occurrenceDate;
            if (endDateIn) endDateIn.value = raw.endDate || '';
            if (allDayCb) allDayCb.checked = occ.allDay;
            if (timeRow) timeRow.hidden = occ.allDay;
            if (startIn) startIn.value = occ.startTime || '09:00';
            if (endIn) endIn.value = occ.endTime || '10:00';
            if (catSel) catSel.value = raw.category || 'custom';
            if (recSel) recSel.value = raw.recurrence || 'none';
            if (colorSel) colorSel.value = occ.color || raw.color || '#b99a58';
            if (noteIn) noteIn.value = readLocalNotes()[raw.id] || '';
            if (scopeRow) scopeRow.hidden = raw.recurrence === 'none';
            if (scopeSel) scopeSel.value = 'series';
            if (saveBtn) saveBtn.textContent = 'Ενημέρωση καταχώρισης';
            if (cancelEditBtn) cancelEditBtn.hidden = false;
            formBox?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }

        function buildEventCard(occ) {
            const card = createEl('article', 'hub-card');
            card.style.borderLeft = `4px solid ${occ.color}`;
            const timeLabel = occ.allDay ? 'Ολοήμερο' : `${occ.startTime}–${occ.endTime}`;
            const recBadge = occ.recurrence !== 'none' ? ` · Επανάληψη (${occ.recurrence === 'weekly' ? 'Εβδ.' : occ.recurrence === 'monthly' ? 'Μην.' : 'Ετήσια'})` : '';
            card.append(createEl('span', 'hub-card-kicker', `${ctx.formatGreekDate(occ.occurrenceDate, false)} · ${timeLabel} · ${occ.categoryLabel}${recBadge}`));
            card.append(createEl('h3', '', occ.title));
            if (occ.localNote) {
                const pNote = createEl('p', 'muted-sub', `Τοπική σημείωση: ${occ.localNote}`);
                card.append(pNote);
            }
            const act = createEl('div', 'hero-cta-row');
            act.style.justifyContent = 'flex-start';
            act.style.marginTop = '0.45rem';
            const editB = createEl('button', 'control-btn mini-save-btn', 'Επεξεργασία');
            editB.type = 'button';
            editB.addEventListener('click', () => loadIntoForm(occ));
            act.append(editB);

            if (occ.recurrence !== 'none') {
                const delOne = createEl('button', 'control-btn mini-save-btn', 'Διαγραφή ημέρας');
                delOne.type = 'button';
                delOne.addEventListener('click', () => {
                    const res = deleteOccurrence(occ.id, occ.occurrenceDate);
                    if (!res || !res.ok) {
                        if (statusEl) statusEl.textContent = res?.error || 'Αποτυχία διαγραφής εμφάνισης.';
                        return;
                    }
                    renderCalendar();
                });
                act.append(delOne);
            }
            const delAll = createEl('button', 'control-btn mini-save-btn', occ.recurrence !== 'none' ? 'Διαγραφή σειράς' : 'Διαγραφή');
            delAll.type = 'button';
            delAll.addEventListener('click', () => {
                const res = deleteSeries(occ.id);
                if (!res || !res.ok) {
                    if (statusEl) statusEl.textContent = res?.error || 'Αποτυχία διαγραφής καταχώρισης.';
                    return;
                }
                renderCalendar();
            });
            act.append(delAll);
            card.append(act);
            return card;
        }

        function renderCalendar() {
            if (!gridHost) return;
            const [y, m] = anchorDate.split('-').map(Number);
            const filterOpts = { category: catFilter, query: searchQuery };
            const allRaw = readRawEvents();

            if (statusEl) {
                const scopeNote = acc.isSignedIn() ? 'Αποθήκευση στον προσωπικό λογαριασμό σας.' : 'Απαιτείται σύνδεση Google για προσωπικές καταχωρίσεις.';
                statusEl.textContent = `${allRaw.length} αποθηκευμένες προσωπικές καταχωρίσεις · Οι πολιτικές ημερομηνίες παραμένουν σταθερές ανεξαρτήτως Παλαιού/Νέου εορτολογίου. ${scopeNote}`;
            }

            gridHost.replaceChildren();

            if (viewMode === 'month') {
                const lastD = daysInCivilMonth(y, m);
                const startK = `${y}-${pad2(m)}-01`;
                const endK = `${y}-${pad2(m)}-${pad2(lastD)}`;
                if (monthLbl) monthLbl.textContent = `${MONTHS_GR[m - 1]} ${y} (Προσωπικό Ημερολόγιο)`;
                const occs = getOccurrencesInRange(startK, endK, filterOpts);
                const byDate = new Map();
                occs.forEach((o) => {
                    if (!byDate.has(o.occurrenceDate)) byDate.set(o.occurrenceDate, []);
                    byDate.get(o.occurrenceDate).push(o);
                });

                const firstDow = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
                const wkHdr = createEl('div', 'cal-weekdays');
                ['Δε', 'Τρ', 'Τε', 'Πε', 'Πα', 'Σα', 'Κυ'].forEach((w) => wkHdr.append(createEl('div', '', w)));
                gridHost.append(wkHdr);
                const grid = createEl('div', 'cal-month-grid');
                for (let i = 0; i < firstDow; i++) grid.append(createEl('div', 'cal-cell cal-empty', ''));

                const todayK = ctx.athensDateKey(new Date());
                for (let d = 1; d <= lastD; d++) {
                    const cK = `${y}-${pad2(m)}-${pad2(d)}`;
                    const dayOccs = byDate.get(cK) || [];
                    const btn = createEl('button', `cal-cell${cK === todayK ? ' is-today' : ''}${cK === anchorDate ? ' is-selected' : ''}`);
                    btn.type = 'button';
                    btn.dataset.wsCalDay = cK;
                    const top = createEl('span', 'cal-day-top');
                    top.append(createEl('strong', 'cal-day-num', String(d)));
                    if (dayOccs.length) {
                        const cnt = createEl('span', 'ws-cal-dot-count', `${dayOccs.length}`);
                        cnt.style.backgroundColor = dayOccs[0].color;
                        top.append(cnt);
                    }
                    btn.append(top);
                    dayOccs.slice(0, 2).forEach((o) => {
                        const chip = createEl('span', 'ws-cal-chip', o.title);
                        chip.style.borderLeftColor = o.color;
                        btn.append(chip);
                    });
                    btn.addEventListener('click', () => {
                        anchorDate = cK;
                        if (dateIn && !editingId) dateIn.value = cK;
                        renderCalendar();
                        if (window.innerWidth <= 768 && window.AthosUI?.openSheet) {
                            window.AthosUI.openSheet({
                                title: `${ctx.formatGreekDate(cK, true)}`,
                                buildBody: (bEl, closeSheet) => {
                                    bEl.append(createEl('p', 'muted-sub', `Παλαιό: ${ctx.formatGreekDate(ctx.civilToJulianKey(cK), false)} (οι προσωπικές καταχωρίσεις μένουν στην πολιτική ημερομηνία).`));
                                    if (!dayOccs.length) {
                                        bEl.append(createEl('p', 'live-note', 'Καμία προσωπική καταχώριση για αυτή την ημέρα.'));
                                    } else {
                                        dayOccs.forEach((o) => bEl.append(buildEventCard(o)));
                                    }
                                    const addBtn = createEl('button', 'btn-ecclesiastical', '+ Νέα καταχώριση για την ημέρα');
                                    addBtn.type = 'button';
                                    addBtn.style.marginTop = '0.75rem';
                                    addBtn.addEventListener('click', () => {
                                        closeSheet();
                                        setDefaultForm(cK);
                                        formBox?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                                        titleIn?.focus();
                                    });
                                    bEl.append(addBtn);
                                }
                            });
                        }
                    });
                    grid.append(btn);
                }
                gridHost.append(grid);

                const dayListTitle = createEl('h3', 'subsection-heading', `Καταχωρίσεις ${MONTHS_GR[m - 1]} ${y} (${occs.length})`);
                dayListTitle.style.marginTop = '1rem';
                gridHost.append(dayListTitle);
                if (!occs.length) {
                    gridHost.append(createEl('p', 'live-note', 'Δεν υπάρχουν προσωπικές καταχωρίσεις για αυτόν τον μήνα. Κάντε κλικ σε μια ημέρα ή συμπληρώστε τη φόρμα.'));
                } else {
                    const listGrid = createEl('div', 'hub-grid');
                    occs.forEach((o) => listGrid.append(buildEventCard(o)));
                    gridHost.append(listGrid);
                }
            } else if (viewMode === 'week') {
                const startK = anchorDate;
                const endK = ctx.shiftCivilKey(startK, 6);
                if (monthLbl) monthLbl.textContent = `Εβδομάδα ${ctx.formatGreekDate(startK, false)} – ${ctx.formatGreekDate(endK, false)}`;
                const occs = getOccurrencesInRange(startK, endK, filterOpts);
                const listGrid = createEl('div', 'hub-grid');
                if (!occs.length) {
                    gridHost.append(createEl('p', 'live-note', 'Καμία προσωπική καταχώριση σε αυτή την εβδομάδα.'));
                } else {
                    occs.forEach((o) => listGrid.append(buildEventCard(o)));
                    gridHost.append(listGrid);
                }
            } else {
                const startK = ctx.shiftCivilKey(ctx.athensDateKey(new Date()), -3);
                const endK = ctx.shiftCivilKey(ctx.athensDateKey(new Date()), 90);
                if (monthLbl) monthLbl.textContent = 'Ατζέντα Επόμενων 90 Ημερών';
                const occs = getOccurrencesInRange(startK, endK, filterOpts);
                const listGrid = createEl('div', 'hub-grid');
                if (!occs.length) {
                    gridHost.append(createEl('p', 'live-note', 'Δεν βρέθηκαν επερχόμενες καταχωρίσεις με τα τρέχοντα φίλτρα.'));
                } else {
                    occs.forEach((o) => listGrid.append(buildEventCard(o)));
                    gridHost.append(listGrid);
                }
            }
        }

        document.querySelectorAll('[data-ws-cal-view]').forEach((b) => {
            b.addEventListener('click', () => {
                viewMode = b.dataset.wsCalView;
                document.querySelectorAll('[data-ws-cal-view]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
                renderCalendar();
            }, { signal });
        });

        qs('#wsCalPrevBtn')?.addEventListener('click', () => {
            if (viewMode === 'week') anchorDate = ctx.shiftCivilKey(anchorDate, -7);
            else {
                let [y, m] = anchorDate.split('-').map(Number);
                m--; if (m < 1) { m = 12; y--; }
                anchorDate = `${Math.max(1925, y)}-${pad2(m)}-01`;
            }
            renderCalendar();
        }, { signal });
        qs('#wsCalNextBtn')?.addEventListener('click', () => {
            if (viewMode === 'week') anchorDate = ctx.shiftCivilKey(anchorDate, 7);
            else {
                let [y, m] = anchorDate.split('-').map(Number);
                m++; if (m > 12) { m = 1; y++; }
                anchorDate = `${Math.min(2099, y)}-${pad2(m)}-01`;
            }
            renderCalendar();
        }, { signal });
        qs('#wsCalTodayBtn')?.addEventListener('click', () => {
            anchorDate = ctx.athensDateKey(new Date());
            renderCalendar();
        }, { signal });
        qs('#wsCalCatFilter')?.addEventListener('change', (e) => { catFilter = e.target.value || 'all'; renderCalendar(); }, { signal });
        qs('#wsCalSearch')?.addEventListener('input', (e) => { searchQuery = e.target.value || ''; renderCalendar(); }, { signal });
        qs('#wsCalIcsBtn')?.addEventListener('click', () => exportEventsToIcs(), { signal });
        qs('#wsCalPrintBtn')?.addEventListener('click', () => window.print(), { signal });

        allDayCb?.addEventListener('change', () => {
            if (timeRow) timeRow.hidden = allDayCb.checked;
        }, { signal });

        saveBtn?.addEventListener('click', () => {
            const isSeriesEdit = Boolean(editingId && scopeSel?.value !== 'occurrence');
            const orig = isSeriesEdit ? readRawEvents().find((e) => e.id === editingId) : null;
            const userDate = dateIn?.value || '';
            const resolvedDate = (orig && userDate === editingOccDate)
                ? (editingSeriesDate || formBox?.dataset.seriesDate || orig.date)
                : userDate;
            const payload = {
                id: editingId || undefined,
                title: titleIn?.value || '',
                date: resolvedDate,
                endDate: endDateIn?.value || '',
                allDay: allDayCb ? allDayCb.checked : true,
                startTime: startIn?.value || '09:00',
                endTime: endIn?.value || '10:00',
                category: catSel?.value || 'custom',
                recurrence: recSel?.value || 'none',
                color: colorSel?.value || '#b99a58',
                ...(orig ? {
                    exceptions: orig.exceptions,
                    overrides: orig.overrides,
                    sourceRef: orig.sourceRef
                } : {})
            };

            if (editingId && scopeSel?.value === 'occurrence' && editingOccDate) {
                const res = saveOccurrenceOverride(editingId, editingOccDate, payload);
                if (!res || !res.ok) {
                    if (statusEl) statusEl.textContent = res?.error || 'Αποτυχία ενημέρωσης εμφάνισης.';
                    return;
                }
            } else {
                const res = saveEvent(payload, noteIn?.value || '');
                if (!res || !res.ok) {
                    if (statusEl) statusEl.textContent = res?.error || 'Αποτυχία αποθήκευσης καταχώρισης.';
                    return;
                }
            }
            setDefaultForm(payload.date);
            anchorDate = payload.date;
            renderCalendar();
        }, { signal });

        cancelEditBtn?.addEventListener('click', () => setDefaultForm(anchorDate), { signal });

        window.addEventListener('athos:calendar-updated', () => { if (acc.isSignedIn()) renderCalendar(); }, { signal });

        // Reset editor form on account change to prevent stale data from previous user
        window.addEventListener('athos:account-changed', () => {
            setDefaultForm(ctx.athensDateKey(new Date()));
            renderCalGate();
            if (acc.isSignedIn()) renderCalendar();
        }, { signal });

        setDefaultForm(anchorDate);
        renderCalGate();
    }

    function renderHomePersonalCalWidget() {
        const host = qs('#homePersonalCalList');
        if (!host) return;
        const todayK = ctx.athensDateKey(new Date());
        const endK = ctx.shiftCivilKey(todayK, 14);
        const occs = getOccurrencesInRange(todayK, endK, {});
        host.replaceChildren();
        if (!occs.length) {
            host.append(createEl('p', 'live-note', 'Δεν έχετε προσεχείς προσωπικές καταχωρίσεις για τις επόμενες 14 ημέρες.'));
            return;
        }
        occs.slice(0, 4).forEach((o) => {
            const card = createEl('article', 'hub-card');
            card.style.borderLeft = `4px solid ${o.color}`;
            card.append(createEl('span', 'hub-card-kicker', `${ctx.formatGreekDate(o.occurrenceDate, false)} · ${o.allDay ? 'Ολοήμερο' : `${o.startTime}`}`));
            card.append(createEl('h3', '', o.title));
            card.append(createEl('p', 'muted-sub', o.categoryLabel));
            host.append(card);
        });
    }

    window.AthosPersonalCalendar = {
        ALLOWED_CATEGORIES,
        ALLOWED_COLORS,
        isStrictlyValidCivilDate,
        readRawEvents,
        writeEvents,
        saveEvent,
        deleteSeries,
        deleteOccurrence,
        saveOccurrenceOverride,
        getOccurrencesInRange,
        buildIcsContent,
        exportEventsToIcs
    };

    /* ===== Feast Preparation Organizer (Checklist UI) ===== */
    const FEAST_CL_KEY = 'athos-feast-checklists-v1';
    const FEAST_FEASTS_KEY = 'athos-personal-feasts-v1';
    const DEFAULT_TASKS = [
        'Προετοιμασία κάρτας ευχών',
        'Τηλεφωνική επικοινωνία',
        'Προγραμματισμός επίσκεψης στον ναό'
    ];
    const ADVANCE_OPTIONS = [3, 5, 7, 14, 30];

    function readFeastChecklists() {
        const raw = acc.readKey(FEAST_CL_KEY, {});
        return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    }

    function writeFeastChecklists(data) {
        if (!acc.requireAuth('feast-checklist')) {
            return { ok: false, error: 'Απαιτείται σύνδεση Google για αποθήκευση λιστών εορτών.' };
        }
        const res = acc.writeKey(FEAST_CL_KEY, data, null);
        if (!res || !res.ok) {
            return { ok: false, error: res?.error || 'Αποτυχία αποθήκευσης λίστας εορτής.' };
        }
        return res;
    }

    function feastDaysRemaining(mmdd) {
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const y = today.getFullYear();
        const [mm, dd] = mmdd.split('-').map(Number);
        let target = new Date(y, mm - 1, dd);
        if (target < today) target = new Date(y + 1, mm - 1, dd);
        const diff = Math.round((target - today) / 86400000);
        return diff;
    }

    function feastAutoReset(checklists) {
        let changed = false;
        const todayKey = ctx.athensDateKey(new Date());
        const y = Number(todayKey.slice(0, 4));
        Object.keys(checklists).forEach((fid) => {
            const f = checklists[fid];
            if (!f || !f.date) return;
            const [mm, dd] = f.date.split('-').map(Number);
            if (!mm || !dd) return;
            const thisYearOcc = `${y}-${pad2(mm)}-${pad2(dd)}`;
            if (!isStrictlyValidCivilDate(thisYearOcc)) return;
            const nextOcc = thisYearOcc < todayKey ? `${y + 1}-${pad2(mm)}-${pad2(dd)}` : thisYearOcc;
            // Only reset ONCE per passed occurrence cycle so tasks planned for next year stay checked (16.1)
            if (thisYearOcc < todayKey && f.lastResetOccurrence !== thisYearOcc) {
                f.lastResetOccurrence = thisYearOcc;
                f.activeOccurrence = nextOcc;
                if (Array.isArray(f.tasks) && f.tasks.some((t) => t.done)) {
                    f.tasks.forEach((t) => { t.done = false; });
                }
                changed = true;
            }
        });
        return changed;
    }

    function generateFeastId(name, mmdd) {
        const slug = name.toLowerCase().replace(/[^α-ωa-z0-9]/gi, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 30);
        return `feast-${slug}-${mmdd}`;
    }

    function generateTaskId() {
        return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    }

    function exportFeastToIcs(feast) {
        if (!feast || !feast.date) return;
        const [mm, dd] = feast.date.split('-').map(Number);
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const y = today.getFullYear();
        let target = new Date(y, mm - 1, dd);
        if (target < today) target = new Date(y + 1, mm - 1, dd);
        const dCivil = `${target.getFullYear()}-${pad2(target.getMonth() + 1)}-${pad2(target.getDate())}`;
        const dStr = dCivil.replace(/-/g, '');
        const dEndStr = ctx.shiftCivilKey(dCivil, 1).replace(/-/g, '');
        const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '');
        const escI = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
        const taskList = (feast.tasks || []).map((t) => `${t.done ? '☑' : '☐'} ${t.text}`).join('\n');
        const lines = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//Agioritiko Proskynima//Feast Organizer//EL',
            'CALSCALE:GREGORIAN',
            'BEGIN:VEVENT',
            `UID:athos-feast-${String(feast.id || feast.date).replace(/[^a-zA-Z0-9_-]/g, '-')}@fyleas.github.io`,
            `DTSTAMP:${stamp}`,
            `DTSTART;VALUE=DATE:${dStr}`,
            `DTEND;VALUE=DATE:${dEndStr}`,
            'RRULE:FREQ=YEARLY',
            `SUMMARY:${escI(feast.name)}`,
            `DESCRIPTION:${escI(taskList + (feast.notes ? '\n\nΣημειώσεις: ' + feast.notes : ''))}`,
        ];
        if (feast.advanceDays) {
            lines.push(`BEGIN:VALARM`, `TRIGGER:-P${feast.advanceDays}D`, `ACTION:DISPLAY`, `DESCRIPTION:Προετοιμασία: ${escI(feast.name)}`, `END:VALARM`);
        }
        lines.push('END:VEVENT', 'END:VCALENDAR');
        const blob = new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `eorti-${feast.date}.ics`;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    }

    function initFeastOrganizer(signal) {
        const app = qs('#feastOrganizerApp');
        if (!app) return;

        let checklists = readFeastChecklists();
        if (acc.isSignedIn() && feastAutoReset(checklists)) writeFeastChecklists(checklists);

        let selectedFeast = null;
        let feastStatusMsg = '';

        function save() {
            const res = writeFeastChecklists(checklists);
            if (!res || !res.ok) {
                feastStatusMsg = res?.error || 'Απαιτείται σύνδεση Google για αποθήκευση.';
                return res || { ok: false };
            }
            feastStatusMsg = 'Αποθηκεύτηκε τοπικά στον browser του λογαριασμού σας.';
            return res;
        }

        function render() {
            checklists = readFeastChecklists();
            app.replaceChildren();

            // --- Header ---
            const header = createEl('div', 'hero-cta-row');
            header.style.justifyContent = 'space-between';
            header.style.marginBottom = '0.5rem';
            const title = createEl('h2', 'section-title', 'Οργανωτής Εορτών & Λίστα Ενεργειών');
            title.style.fontSize = '1.3rem';
            title.style.margin = '0';
            header.append(title);
            const addBtn = createEl('button', 'btn-ecclesiastical', '+ Νέα Εορτή');
            addBtn.type = 'button';
            addBtn.addEventListener('click', () => {
                if (!acc.requireAuth('feast-checklist')) {
                    feastStatusMsg = 'Συνδεθείτε με Google για δημιουργία και αποθήκευση εορτών.';
                    render();
                    return;
                }
                selectedFeast = '__new__';
                render();
            });
            header.append(addBtn);
            app.append(header);

            const localScopeNote = createEl(
                'p',
                'muted-sub',
                feastStatusMsg || 'Οι λίστες προετοιμασίας εορτών αποθηκεύονται τοπικά στον browser του συνδεδεμένου λογαριασμού σας (δεν συγχρονίζονται στο cloud).'
            );
            localScopeNote.style.marginBottom = '0.85rem';
            app.append(localScopeNote);

            // --- Upcoming Feasts Panel ---
            const feastIds = Object.keys(checklists);
            const sorted = feastIds
                .filter((fid) => checklists[fid] && checklists[fid].date)
                .map((fid) => ({ fid, ...checklists[fid], remaining: feastDaysRemaining(checklists[fid].date) }))
                .sort((a, b) => a.remaining - b.remaining)
                .slice(0, 5);

            if (sorted.length) {
                const upcomingHost = createEl('div', 'hub-grid');
                upcomingHost.style.marginBottom = '1rem';
                sorted.forEach((f) => {
                    const card = createEl('article', 'hub-card');
                    card.style.cursor = 'pointer';
                    if (f.remaining < 3) {
                        card.style.borderLeft = '4px solid #c0392b';
                    } else if (f.remaining < 7) {
                        card.style.borderLeft = '4px solid #b99a58';
                    } else {
                        card.style.borderLeft = '4px solid #3a7d5c';
                    }
                    if (selectedFeast === f.fid) card.style.outline = '2px solid #b99a58';

                    const tasks = Array.isArray(f.tasks) ? f.tasks : [];
                    const done = tasks.filter((t) => t.done).length;

                    card.append(createEl('span', 'hub-card-kicker', `${f.date} · σε ${f.remaining} ημέρ${f.remaining === 1 ? 'α' : 'ες'}`));
                    card.append(createEl('h3', '', f.name));
                    const info = createEl('p', 'muted-sub', `${done}/${tasks.length} ενέργειες`);
                    card.append(info);

                    // Mini progress bar
                    if (tasks.length) {
                        const pBar = createEl('div', '');
                        pBar.style.cssText = 'height:4px;background:#333;border-radius:2px;margin-top:0.35rem;overflow:hidden';
                        const pFill = createEl('div', '');
                        pFill.style.cssText = `height:100%;width:${Math.round((done / tasks.length) * 100)}%;background:#b99a58;border-radius:2px;transition:width 0.3s`;
                        pBar.append(pFill);
                        card.append(pBar);
                    }

                    card.addEventListener('click', () => { selectedFeast = f.fid; render(); });
                    upcomingHost.append(card);
                });
                app.append(upcomingHost);
            } else {
                const empty = createEl('p', 'live-note centered', 'Δεν έχετε καταχωρημένες εορτές. Πατήστε «+ Νέα Εορτή» για να ξεκινήσετε.');
                empty.style.marginBottom = '1rem';
                app.append(empty);
            }

            // --- Detail Panel (selected feast) ---
            if (selectedFeast && selectedFeast !== '__new__' && checklists[selectedFeast]) {
                renderDetailPanel(selectedFeast);
            }

            // --- New Feast Form ---
            if (selectedFeast === '__new__') {
                renderNewFeastForm();
            }
        }

        function renderDetailPanel(fid) {
            const feast = checklists[fid];
            if (!feast) return;
            const panel = createEl('div', 'planner-card');
            panel.style.marginTop = '0.75rem';
            panel.style.padding = '1rem';

            // Header row
            const hdrRow = createEl('div', 'hero-cta-row');
            hdrRow.style.justifyContent = 'space-between';
            hdrRow.style.marginBottom = '0.75rem';
            const h3 = createEl('h3', '', feast.name);
            h3.style.margin = '0';
            hdrRow.append(h3);
            const remaining = feastDaysRemaining(feast.date);
            const badge = createEl('span', 'hub-card-kicker', `${feast.date} · σε ${remaining} ημέρ${remaining === 1 ? 'α' : 'ες'} · Πρ. ${feast.advanceDays || 7} ημ.`);
            hdrRow.append(badge);
            panel.append(hdrRow);

            // Progress bar
            const tasks = Array.isArray(feast.tasks) ? feast.tasks : [];
            const done = tasks.filter((t) => t.done).length;
            const pBarOuter = createEl('div', '');
            pBarOuter.style.cssText = 'height:8px;background:#333;border-radius:4px;margin-bottom:1rem;overflow:hidden';
            const pBarInner = createEl('div', '');
            pBarInner.style.cssText = `height:100%;width:${tasks.length ? Math.round((done / tasks.length) * 100) : 0}%;background:#b99a58;border-radius:4px;transition:width 0.3s`;
            pBarOuter.append(pBarInner);
            panel.append(pBarOuter);
            panel.append(createEl('p', 'muted-sub', `${done}/${tasks.length} ενέργειες ολοκληρώθηκαν`));

            // Checklist
            const listEl = createEl('div', '');
            listEl.style.marginTop = '0.75rem';
            tasks.forEach((task, idx) => {
                const row = createEl('div', '');
                row.style.cssText = 'display:flex;align-items:center;gap:0.5rem;padding:0.35rem 0;border-bottom:1px solid #2a2a2a';

                const cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.checked = task.done;
                cb.style.cssText = 'width:18px;height:18px;accent-color:#b99a58;cursor:pointer;flex-shrink:0';
                cb.addEventListener('change', () => {
                    const prev = checklists[fid].tasks[idx].done;
                    checklists[fid].tasks[idx].done = cb.checked;
                    const res = save();
                    if (!res.ok) checklists[fid].tasks[idx].done = prev;
                    render();
                });
                row.append(cb);

                const label = createEl('span', '', task.text);
                label.style.flex = '1';
                if (task.done) {
                    label.style.textDecoration = 'line-through';
                    label.style.opacity = '0.6';
                }
                row.append(label);

                const delBtn = createEl('button', 'control-btn', '✕');
                delBtn.type = 'button';
                delBtn.style.cssText = 'padding:0.15rem 0.4rem;font-size:0.85rem;color:#c0392b;min-width:auto';
                delBtn.title = 'Διαγραφή ενέργειας';
                delBtn.addEventListener('click', () => {
                    const removed = checklists[fid].tasks.splice(idx, 1);
                    const res = save();
                    if (!res.ok) checklists[fid].tasks.splice(idx, 0, ...removed);
                    render();
                });
                row.append(delBtn);
                listEl.append(row);
            });
            panel.append(listEl);

            // Add task row
            const addRow = createEl('div', 'bm-form-row');
            addRow.style.marginTop = '0.75rem';
            const taskInput = document.createElement('input');
            taskInput.type = 'text';
            taskInput.className = 'search-input';
            taskInput.placeholder = 'Νέα ενέργεια…';
            taskInput.style.flex = '1';
            taskInput.maxLength = 120;
            const addTaskBtn = createEl('button', 'btn-ecclesiastical', 'Προσθήκη ενέργειας');
            addTaskBtn.type = 'button';
            const doAddTask = () => {
                const text = taskInput.value.trim();
                if (!text) return;
                if (!checklists[fid].tasks) checklists[fid].tasks = [];
                checklists[fid].tasks.push({ id: generateTaskId(), text, done: false });
                const res = save();
                if (!res.ok) checklists[fid].tasks.pop();
                render();
            };
            addTaskBtn.addEventListener('click', doAddTask);
            taskInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') doAddTask(); });
            addRow.append(taskInput, addTaskBtn);
            panel.append(addRow);

            // Notes textarea
            const notesLabel = createEl('label', 'muted-sub', 'Σημειώσεις:');
            notesLabel.style.display = 'block';
            notesLabel.style.marginTop = '1rem';
            notesLabel.htmlFor = 'feastNotes_' + fid;
            panel.append(notesLabel);
            const notesTa = document.createElement('textarea');
            notesTa.id = 'feastNotes_' + fid;
            notesTa.className = 'search-input';
            notesTa.style.cssText = 'width:100%;min-height:60px;resize:vertical;margin-top:0.35rem';
            notesTa.value = feast.notes || '';
            notesTa.maxLength = 500;
            let notesTimer = null;
            notesTa.addEventListener('input', () => {
                if (notesTimer) {
                    clearTimeout(notesTimer);
                    calTimers.delete(notesTimer);
                }
                notesTimer = trackCalTimer(() => {
                    notesTimer = null;
                    if (!checklists[fid]) return;
                    const prevNotes = checklists[fid].notes;
                    checklists[fid].notes = notesTa.value.trim();
                    const res = save();
                    if (!res.ok) checklists[fid].notes = prevNotes;
                }, 600);
            });
            panel.append(notesTa);

            // Action buttons
            const actRow = createEl('div', 'hero-cta-row');
            actRow.style.justifyContent = 'flex-start';
            actRow.style.marginTop = '1rem';
            actRow.style.gap = '0.5rem';
            const icsBtn = createEl('button', 'control-btn', 'Εξαγωγή .ics');
            icsBtn.type = 'button';
            icsBtn.addEventListener('click', () => exportFeastToIcs(feast));
            actRow.append(icsBtn);
            const delFeastBtn = createEl('button', 'control-btn', 'Διαγραφή εορτής');
            delFeastBtn.type = 'button';
            delFeastBtn.style.color = '#c0392b';
            delFeastBtn.addEventListener('click', () => {
                const backup = checklists[fid];
                delete checklists[fid];
                const res = save();
                if (!res.ok) {
                    checklists[fid] = backup;
                    render();
                    return;
                }
                selectedFeast = null;
                render();
            });
            actRow.append(delFeastBtn);
            const closeBtn = createEl('button', 'control-btn', 'Κλείσιμο');
            closeBtn.type = 'button';
            closeBtn.addEventListener('click', () => { selectedFeast = null; render(); });
            actRow.append(closeBtn);
            panel.append(actRow);

            app.append(panel);
        }

        function renderNewFeastForm() {
            const form = createEl('div', 'planner-card');
            form.style.marginTop = '0.75rem';
            form.style.padding = '1rem';

            const h3 = createEl('h3', '', 'Προσθήκη Νέας Εορτής');
            h3.style.marginTop = '0';
            form.append(h3);

            // Quick-add from personal calendar
            const rawEvents = readRawEvents();
            const feasts = rawEvents.filter((e) => e.category === 'feast' || e.category === 'anniversary');
            if (feasts.length) {
                form.append(createEl('p', 'muted-sub', 'Γρήγορη προσθήκη από το Προσωπικό Ημερολόγιο:'));
                const quickRow = createEl('div', 'cal-toolbar');
                quickRow.style.cssText = 'justify-content:flex-start;flex-wrap:wrap;gap:0.35rem;margin:0.5rem 0 1rem';
                feasts.slice(0, 8).forEach((ev) => {
                    const qBtn = createEl('button', 'control-btn', ev.title);
                    qBtn.type = 'button';
                    qBtn.addEventListener('click', () => {
                        const mmdd = ev.date.slice(5); // "YYYY-MM-DD" → "MM-DD"
                        const fid = generateFeastId(ev.title, mmdd);
                        if (!checklists[fid]) {
                            checklists[fid] = {
                                name: ev.title,
                                date: mmdd,
                                advanceDays: 7,
                                tasks: DEFAULT_TASKS.map((t) => ({ id: generateTaskId(), text: t, done: false })),
                                notes: ''
                            };
                            const res = save();
                            if (!res.ok) {
                                delete checklists[fid];
                                render();
                                return;
                            }
                        }
                        selectedFeast = fid;
                        render();
                    });
                    quickRow.append(qBtn);
                });
                form.append(quickRow);
            }

            // Manual entry
            form.append(createEl('p', 'muted-sub', 'Χειροκίνητη καταχώριση:'));

            const nameRow = createEl('div', 'bm-form-row');
            nameRow.style.marginTop = '0.5rem';
            const nameLabel = createEl('label', '', 'Όνομα εορτής:');
            nameLabel.style.minWidth = '120px';
            const nameIn = document.createElement('input');
            nameIn.type = 'text';
            nameIn.className = 'search-input';
            nameIn.placeholder = 'π.χ. Εορτή Νικολάου';
            nameIn.maxLength = 90;
            nameIn.style.flex = '1';
            nameRow.append(nameLabel, nameIn);
            form.append(nameRow);

            const dateRow = createEl('div', 'bm-form-row');
            dateRow.style.marginTop = '0.5rem';
            const dateLabel = createEl('label', '', 'Ημερομηνία (ΜΜ-ΗΗ):');
            dateLabel.style.minWidth = '120px';
            const dateIn = document.createElement('input');
            dateIn.type = 'text';
            dateIn.className = 'search-input';
            dateIn.placeholder = 'π.χ. 12-06';
            dateIn.maxLength = 5;
            dateIn.pattern = '\\d{2}-\\d{2}';
            dateIn.style.maxWidth = '120px';
            dateRow.append(dateLabel, dateIn);
            form.append(dateRow);

            const advRow = createEl('div', 'bm-form-row');
            advRow.style.marginTop = '0.5rem';
            const advLabel = createEl('label', '', 'Ημέρες προετοιμασίας:');
            advLabel.style.minWidth = '120px';
            const advSel = document.createElement('select');
            advSel.className = 'cal-select';
            ADVANCE_OPTIONS.forEach((n) => {
                const opt = document.createElement('option');
                opt.value = String(n);
                opt.textContent = `${n} ημέρες`;
                if (n === 7) opt.selected = true;
                advSel.append(opt);
            });
            advRow.append(advLabel, advSel);
            form.append(advRow);

            const statusMsg = createEl('p', 'live-note', '');
            statusMsg.style.marginTop = '0.5rem';

            const btnRow = createEl('div', 'hero-cta-row');
            btnRow.style.justifyContent = 'flex-start';
            btnRow.style.marginTop = '0.75rem';
            btnRow.style.gap = '0.5rem';
            const saveNewBtn = createEl('button', 'btn-ecclesiastical', 'Αποθήκευση');
            saveNewBtn.type = 'button';
            saveNewBtn.addEventListener('click', () => {
                const name = nameIn.value.trim();
                const dateVal = dateIn.value.trim();
                if (!name) { statusMsg.textContent = 'Εισάγετε όνομα εορτής.'; return; }
                if (!/^\d{2}-\d{2}$/.test(dateVal)) { statusMsg.textContent = 'Εισάγετε ημερομηνία σε μορφή ΜΜ-ΗΗ (π.χ. 12-06).'; return; }
                const [mm, dd] = dateVal.split('-').map(Number);
                const dt = new Date(2024, mm - 1, dd);
                if (mm < 1 || mm > 12 || dd < 1 || dt.getMonth() !== mm - 1 || dt.getDate() !== dd) { statusMsg.textContent = 'Μη έγκυρη ημερομηνία.'; return; }
                const fid = generateFeastId(name, dateVal);
                const prev = checklists[fid];
                checklists[fid] = {
                    name,
                    date: dateVal,
                    advanceDays: Number(advSel.value) || 7,
                    tasks: DEFAULT_TASKS.map((t) => ({ id: generateTaskId(), text: t, done: false })),
                    notes: ''
                };
                const res = save();
                if (!res.ok) {
                    if (prev) checklists[fid] = prev;
                    else delete checklists[fid];
                    statusMsg.textContent = res.error || 'Απαιτείται σύνδεση Google για αποθήκευση.';
                    return;
                }
                selectedFeast = fid;
                render();
            });
            btnRow.append(saveNewBtn);
            const cancelBtn = createEl('button', 'control-btn', 'Ακύρωση');
            cancelBtn.type = 'button';
            cancelBtn.addEventListener('click', () => { selectedFeast = null; render(); });
            btnRow.append(cancelBtn);
            form.append(btnRow, statusMsg);

            app.append(form);
        }

        // Listen for account changes
        window.addEventListener('athos:account-changed', () => {
            feastStatusMsg = '';
            checklists = readFeastChecklists();
            if (acc.isSignedIn() && feastAutoReset(checklists)) writeFeastChecklists(checklists);
            selectedFeast = null;
            render();
        }, { signal });

        render();
    }

    /* ===== Calendar Layers: Unified data-layer toggle system for /imerologio/ ===== */
    const LAYERS_PREF_KEY = 'athos-workspace-prefs-v1';
    const LAYER_DEFS = [
        { id: 'oldCalendar',  label: 'Παλαιό Ημερολόγιο',    color: '#b99a58', dotClass: 'layer-dot-feast' },
        { id: 'newCalendar',  label: 'Νέο Ημερολόγιο',       color: '#b99a58', dotClass: 'layer-dot-feast' },
        { id: 'personal',     label: 'Προσωπικά γεγονότα',   color: '#3a7d5c', dotClass: 'layer-dot-personal' },
        { id: 'meals',        label: 'Γεύματα',              color: '#3b6ea5', dotClass: 'layer-dot-meal' },
        { id: 'trips',        label: 'Προσκυνήματα',         color: '#9e3942', dotClass: 'layer-dot-trip' },
        { id: 'feasts',       label: 'Προετοιμασία εορτών',  color: '#7d5ba6', dotClass: 'layer-dot-feast' },
    ];
    const DEFAULT_LAYERS = {
        oldCalendar: true,
        newCalendar: false,
        personal: true,
        meals: true,
        trips: true,
        feasts: true
    };

    function readLayerPrefs() {
        const prefs = acc.readKey(LAYERS_PREF_KEY, {});
        const saved = prefs && typeof prefs === 'object' && prefs.calendarLayers ? prefs.calendarLayers : {};
        const merged = { ...DEFAULT_LAYERS };
        Object.keys(merged).forEach(function (k) {
            if (typeof saved[k] === 'boolean') merged[k] = saved[k];
        });
        return merged;
    }

    function saveLayerPrefs(layers) {
        const prefs = acc.readKey(LAYERS_PREF_KEY, {});
        const clean = prefs && typeof prefs === 'object' ? { ...prefs } : {};
        clean.calendarLayers = layers;
        return acc.writeKey(LAYERS_PREF_KEY, clean, 'preferences');
    }

    function getPersonalEventsForDate(dateKey) {
        if (!isStrictlyValidCivilDate(dateKey)) return [];
        return getOccurrencesInRange(dateKey, dateKey, {});
    }

    function getMealForDate(dateKey) {
        const plan = acc.readKey('athos-meal-plan-v1', null);
        if (!plan || typeof plan !== 'object') return null;
        // athos_growth.js stores days: [{ date, recipeId, title }]
        if (Array.isArray(plan.days)) {
            const matches = plan.days.filter((d) => d && d.date === dateKey);
            if (matches.length) return matches;
        }
        // Fallback object formats if present
        if (plan[dateKey]) return plan[dateKey];
        if (plan.meals && typeof plan.meals === 'object') return plan.meals[dateKey] || null;
        return null;
    }

    function getTripForDate(dateKey) {
        const trip = window.AthosPlan ? window.AthosPlan.getPlan() : acc.readKey('athos-pilgrimage-plan-v1', null);
        if (!trip || typeof trip !== 'object') return null;
        // Check itinerary items first
        if (Array.isArray(trip.itinerary)) {
            const item = trip.itinerary.find(function (d) { return d && d.date === dateKey; });
            if (item) return { ...trip, activeItem: item };
        }
        if (Array.isArray(trip.days)) {
            const day = trip.days.find(function (d) { return d && d.date === dateKey; });
            if (day) return { ...trip, activeItem: day };
        }
        // Check AthosPlan arrival/departure or fallback startDate/endDate range
        const start = trip.arrival || trip.startDate || trip.departureDate || '';
        const end = trip.departure || trip.endDate || trip.returnDate || start;
        if (start && end && dateKey >= start && dateKey <= end) return trip;
        return null;
    }

    function getFeastPrepsForDate(dateKey) {
        const checklists = readFeastChecklists();
        if (!checklists || typeof checklists !== 'object') return [];
        const results = [];
        const y = Number(String(dateKey || '').slice(0, 4)) || new Date().getFullYear();
        const years = [y - 1, y, y + 1];
        Object.keys(checklists).forEach(function (fid) {
            var f = checklists[fid];
            if (!f || !f.date) return;
            var parts = f.date.split('-').map(Number);
            if (parts.length < 2) return;
            var mm = parts[0], dd = parts[1];
            var advDays = f.advanceDays || 7;
            for (var yi = 0; yi < years.length; yi++) {
                var targetFull = years[yi] + '-' + pad2(mm) + '-' + pad2(dd);
                if (isStrictlyValidCivilDate(targetFull)) {
                    var windowStart = ctx.shiftCivilKey(targetFull, -advDays);
                    if (dateKey >= windowStart && dateKey <= targetFull) {
                        results.push(f);
                        break;
                    }
                }
            }
        });
        return results;
    }

    function getLayerDotsForDate(dateKey, layers) {
        var dots = [];
        if ((layers.oldCalendar || layers.newCalendar) && typeof window.EORTOLOGIO_GR !== 'undefined') {
            dots.push({ color: '#b99a58', cls: 'layer-dot-feast' }); // always has saints
        }
        if (layers.personal) {
            var evts = getPersonalEventsForDate(dateKey);
            if (evts.length) dots.push({ color: '#3a7d5c', cls: 'layer-dot-personal' });
        }
        if (layers.meals) {
            var meal = getMealForDate(dateKey);
            if (meal) dots.push({ color: '#3b6ea5', cls: 'layer-dot-meal' });
        }
        if (layers.trips) {
            var trip = getTripForDate(dateKey);
            if (trip) dots.push({ color: '#9e3942', cls: 'layer-dot-trip' });
        }
        if (layers.feasts) {
            var preps = getFeastPrepsForDate(dateKey);
            if (preps.length) dots.push({ color: '#7d5ba6', cls: 'layer-dot-feastprep' });
        }
        return dots;
    }

    function renderLayerDayDetail(dateKey, layers, host) {
        host.replaceChildren();
        host.hidden = false;
        var heading = createEl('h3', 'subsection-heading', ctx.formatGreekDate(dateKey, true));
        heading.style.marginBottom = '0.75rem';
        host.append(heading);

        var anyContent = false;

        // Saints (from calendars)
        if (layers.oldCalendar || layers.newCalendar) {
            var julKey = ctx.civilToJulianKey ? ctx.civilToJulianKey(dateKey) : dateKey;
            if (layers.oldCalendar && typeof window.EORTOLOGIO_GR !== 'undefined') {
                var sec = createEl('div', '');
                sec.style.marginBottom = '0.65rem';
                sec.append(createEl('span', 'hub-card-kicker', 'Παλαιό Ημερολόγιο (Ιουλιανό)'));
                var oldCard = qs('#oldDayCard');
                if (oldCard) {
                    var saintsList = oldCard.querySelector('[data-day-saints]');
                    if (saintsList && saintsList.children.length) {
                        var cloned = saintsList.cloneNode(true);
                        sec.append(cloned);
                        anyContent = true;
                    }
                }
                host.append(sec);
            }
            if (layers.newCalendar) {
                var sec2 = createEl('div', '');
                sec2.style.marginBottom = '0.65rem';
                sec2.append(createEl('span', 'hub-card-kicker', 'Νέο Ημερολόγιο'));
                var newCard = qs('#newDayCard');
                if (newCard) {
                    var saintsList2 = newCard.querySelector('[data-day-saints]');
                    if (saintsList2 && saintsList2.children.length) {
                        var cloned2 = saintsList2.cloneNode(true);
                        sec2.append(cloned2);
                        anyContent = true;
                    }
                }
                host.append(sec2);
            }
        }

        // Personal events
        if (layers.personal) {
            var evts = getPersonalEventsForDate(dateKey);
            if (evts.length) {
                var sec3 = createEl('div', '');
                sec3.style.marginBottom = '0.65rem';
                sec3.style.borderLeft = '3px solid #3a7d5c';
                sec3.style.paddingLeft = '0.65rem';
                sec3.append(createEl('span', 'hub-card-kicker', 'Προσωπικά γεγονότα (' + evts.length + ')'));
                evts.forEach(function (occ) {
                    var row = createEl('div', '');
                    row.style.padding = '0.25rem 0';
                    var time = occ.allDay ? 'Ολοήμερο' : (occ.startTime + '–' + occ.endTime);
                    row.append(createEl('strong', '', occ.title));
                    row.append(createEl('span', 'muted-sub', ' · ' + time + ' · ' + occ.categoryLabel));
                    sec3.append(row);
                });
                host.append(sec3);
                anyContent = true;
            }
        }

        // Meals
        if (layers.meals) {
            var meal = getMealForDate(dateKey);
            if (meal) {
                var sec4 = createEl('div', '');
                sec4.style.marginBottom = '0.65rem';
                sec4.style.borderLeft = '3px solid #3b6ea5';
                sec4.style.paddingLeft = '0.65rem';
                sec4.append(createEl('span', 'hub-card-kicker', 'Γεύματα'));
                var mealItems = Array.isArray(meal) ? meal : [meal];
                mealItems.forEach(function (mItem) {
                    var mealText = typeof mItem === 'string'
                        ? mItem
                        : (mItem.title || mItem.description || mItem.name || mItem.recipeId || '');
                    if (mealText) sec4.append(createEl('p', '', mealText));
                });
                host.append(sec4);
                anyContent = true;
            }
        }

        // Trip
        if (layers.trips) {
            var trip = getTripForDate(dateKey);
            if (trip) {
                var sec5 = createEl('div', '');
                sec5.style.marginBottom = '0.65rem';
                sec5.style.borderLeft = '3px solid #9e3942';
                sec5.style.paddingLeft = '0.65rem';
                sec5.append(createEl('span', 'hub-card-kicker', 'Προσκύνημα'));
                var activeItem = trip.activeItem;
                var places = window.ATHOS_PLACES?.places || [];
                var monNames = [];
                if (Array.isArray(trip.monis) && trip.monis.length) {
                    monNames = trip.monis;
                } else if (Array.isArray(trip.placeIds) && trip.placeIds.length) {
                    monNames = trip.placeIds.map(function (pid) {
                        var found = places.find(function (pl) { return pl.id === pid; });
                        return found ? found.name : pid;
                    });
                }
                var tripLabel = activeItem
                    ? (activeItem.title || activeItem.name || activeItem.placeName || activeItem.placeId || 'Στάση προσκυνήματος')
                    : (trip.title || trip.name || trip.monastery || trip.location || 'Ημέρα προσκυνήματος');
                sec5.append(createEl('p', '', typeof tripLabel === 'string' ? tripLabel : 'Ημέρα προσκυνήματος'));
                if (monNames.length) {
                    sec5.append(createEl('p', 'muted-sub', 'Μονές: ' + monNames.slice(0, 5).join(', ') + (monNames.length > 5 ? '…' : '')));
                }
                if (activeItem?.notes || trip.notes) {
                    sec5.append(createEl('p', 'muted-sub', activeItem?.notes || trip.notes));
                }
                host.append(sec5);
                anyContent = true;
            }
        }

        // Feast preparations
        if (layers.feasts) {
            var preps = getFeastPrepsForDate(dateKey);
            if (preps.length) {
                var sec6 = createEl('div', '');
                sec6.style.marginBottom = '0.65rem';
                sec6.style.borderLeft = '3px solid #7d5ba6';
                sec6.style.paddingLeft = '0.65rem';
                sec6.append(createEl('span', 'hub-card-kicker', 'Προετοιμασία εορτών'));
                preps.forEach(function (f) {
                    var row = createEl('div', '');
                    row.style.padding = '0.25rem 0';
                    var remaining = feastDaysRemaining(f.date);
                    row.append(createEl('strong', '', f.name));
                    row.append(createEl('span', 'muted-sub', ' · σε ' + remaining + ' ημέρ' + (remaining === 1 ? 'α' : 'ες')));
                    if (Array.isArray(f.tasks)) {
                        var done = f.tasks.filter(function (t) { return t.done; }).length;
                        row.append(createEl('span', 'muted-sub', ' · ' + done + '/' + f.tasks.length + ' ενέργειες'));
                    }
                    sec6.append(row);
                });
                host.append(sec6);
                anyContent = true;
            }
        }

        if (!anyContent) {
            host.append(createEl('p', 'live-note', 'Δεν υπάρχουν δεδομένα για τα ενεργά επίπεδα σε αυτή την ημερομηνία.'));
        }
    }

    function initCalendarLayers(signal) {
        var panel = qs('#calendarLayersPanel');
        if (!panel) return;
        panel.replaceChildren();

        var layers = readLayerPrefs();
        var selectedDate = ctx.athensDateKey(new Date());

        // Build toggle bar
        var bar = createEl('div', 'cal-toolbar');
        bar.style.marginBottom = '0.65rem';
        bar.setAttribute('role', 'group');
        bar.setAttribute('aria-label', 'Επίπεδα ημερολογίου');

        var heading = createEl('h2', 'section-title', 'Επίπεδα Ημερολογίου');
        heading.style.fontSize = '1.2rem';
        heading.style.marginBottom = '0.5rem';
        panel.append(heading);

        LAYER_DEFS.forEach(function (def) {
            var label = createEl('label', 'layer-toggle-label');
            label.style.cssText = 'display:inline-flex;align-items:center;gap:0.35rem;padding:0.3rem 0.6rem;cursor:pointer;border-radius:4px;border:1px solid #333;margin:0.15rem';

            var cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.checked = layers[def.id];
            cb.style.cssText = 'accent-color:' + def.color + ';width:16px;height:16px;cursor:pointer';
            cb.setAttribute('aria-label', def.label);

            var dot = createEl('span', '');
            dot.style.cssText = 'width:10px;height:10px;border-radius:50%;background:' + def.color + ';display:inline-block;flex-shrink:0';

            var text = createEl('span', '', def.label);
            text.style.fontSize = '0.85rem';

            label.append(cb, dot, text);
            bar.append(label);

            cb.addEventListener('change', function () {
                layers[def.id] = cb.checked;
                saveLayerPrefs(layers);
                refreshLayerDots();
                refreshDayDetail();
            });
        });
        panel.append(bar);

        // Legend
        var legend = createEl('div', '');
        legend.style.cssText = 'display:flex;flex-wrap:wrap;gap:0.65rem;margin-bottom:0.75rem;font-size:0.82rem;color:#aaa';
        var legendItems = [
            { color: '#b99a58', label: 'Εκκλησιαστική εορτή' },
            { color: '#3a7d5c', label: 'Προσωπικό γεγονός' },
            { color: '#3b6ea5', label: 'Γεύμα' },
            { color: '#9e3942', label: 'Προσκύνημα' },
            { color: '#7d5ba6', label: 'Προετοιμασία εορτής' },
        ];
        legendItems.forEach(function (li) {
            var item = createEl('span', '');
            item.style.cssText = 'display:inline-flex;align-items:center;gap:0.25rem';
            var d = createEl('span', '');
            d.style.cssText = 'width:8px;height:8px;border-radius:50%;background:' + li.color;
            item.append(d, document.createTextNode(li.label));
            legend.append(item);
        });
        panel.append(legend);

        // Day detail host
        var detailHost = createEl('div', 'hub-card');
        detailHost.id = 'calLayerDayDetail';
        detailHost.style.cssText = 'margin-top:0.75rem;padding:1rem';
        detailHost.hidden = true;
        panel.append(detailHost);

        function refreshLayerDots() {
            var grid = qs('#monthGrid');
            if (!grid) return;
            grid.querySelectorAll('.cal-cell[data-date]').forEach(function (cell) {
                var dk = cell.dataset.date;
                // Remove old layer dot wrapper rows and dots
                cell.querySelectorAll('.layer-dots-row, .layer-dot').forEach(function (d) { d.remove(); });
                var dots = getLayerDotsForDate(dk, layers);
                if (dots.length) {
                    var dotsRow = createEl('div', 'layer-dots-row');
                    dotsRow.style.cssText = 'display:flex;gap:2px;justify-content:center;margin-top:2px';
                    dots.forEach(function (dot) {
                        var el = createEl('span', 'layer-dot');
                        el.style.cssText = 'width:6px;height:6px;border-radius:50%;background:' + dot.color;
                        dotsRow.append(el);
                    });
                    cell.append(dotsRow);
                }
            });
        }

        function refreshDayDetail() {
            renderLayerDayDetail(selectedDate, layers, detailHost);
        }

        // Listen for calendar grid clicks to update layer detail
        document.addEventListener('click', function (e) {
            var cell = e.target.closest('.cal-cell[data-date]');
            if (!cell) return;
            selectedDate = cell.dataset.date;
            refreshDayDetail();
        }, { signal });

        // Re-apply dots when the calendar month changes
        if (calObserver) {
            try { calObserver.disconnect(); } catch (e) {}
            calObserver = null;
        }
        var observer = new MutationObserver(function () {
            trackCalTimer(refreshLayerDots, 120);
        });
        var gridEl = qs('#monthGrid');
        if (gridEl) {
            observer.observe(gridEl, { childList: true });
            calObserver = observer;
        }

        // Also refresh when personal data changes
        window.addEventListener('athos:calendar-updated', function () {
            refreshLayerDots();
            refreshDayDetail();
        }, { signal });
        window.addEventListener('athos:account-changed', function () {
            layers = readLayerPrefs();
            refreshLayerDots();
            refreshDayDetail();
        }, { signal });

        // Initial render
        trackCalTimer(function () {
            refreshLayerDots();
            refreshDayDetail();
        }, 300);
    }

    function mountCalendarModule() {
        cleanupCalendarModule();
        calAbort = new AbortController();
        const signal = calAbort.signal;

        window.addEventListener('athos:calendar-updated', renderHomePersonalCalWidget, { signal });
        window.addEventListener('athos:account-changed', renderHomePersonalCalWidget, { signal });

        initWorkspaceCalendarUI(signal);
        initFeastOrganizer(signal);
        initCalendarLayers(signal);
        renderHomePersonalCalWidget();
    }

    mountCalendarModule();
    if (window.AthosPageNav) {
        window.AthosPageNav.onMount('calendar', mountCalendarModule);
        window.AthosPageNav.onUnmount('calendar', cleanupCalendarModule);
    } else {
        (window.__ATHOS_MOUNTS = window.__ATHOS_MOUNTS || []).push(['calendar', mountCalendarModule]);
        (window.__ATHOS_UNMOUNTS = window.__ATHOS_UNMOUNTS || []).push(['calendar', cleanupCalendarModule]);
    }
})();
