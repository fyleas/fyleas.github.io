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

    function writeLocalNote(eventId, noteText) {
        const notes = readLocalNotes();
        const clean = String(noteText || '').trim().slice(0, 500);
        if (clean) notes[eventId] = clean;
        else delete notes[eventId];
        acc.writeKey(NOTES_KEY, notes); // Intentionally NO dirtySlot — notes stay local-only!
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
        return {
            id,
            title,
            date: raw.date,
            endDate,
            allDay,
            startTime: allDay ? '' : startTime,
            endTime: allDay ? '' : endTime,
            tz,
            category,
            color,
            recurrence,
            exceptions,
            overrides,
            sourceRef: typeof raw.sourceRef === 'string' ? raw.sourceRef.slice(0, 64) : '',
            updatedRev: (Number(prevRev) || Number(raw.updatedRev) || 0) + 1
        };
    }

    function writeEvents(list) {
        if (!acc.isSignedIn()) {
            return { ok: false, error: 'login-required' };
        }
        const clean = (Array.isArray(list) ? list : []).slice(0, 150);
        const res = acc.writeKey(EVENTS_KEY, clean, 'calendar');
        window.dispatchEvent(new CustomEvent('athos:calendar-updated', { detail: clean }));
        return res;
    }

    function saveEvent(raw, localNoteText) {
        const existingList = readRawEvents();
        const idx = raw.id ? existingList.findIndex((e) => e.id === raw.id) : -1;
        const clean = sanitizeEvent(raw, idx >= 0 ? existingList[idx].updatedRev : 0);
        if (!clean) return { ok: false, error: 'Ελέγξτε τον τίτλο και την ημερομηνία (έγκυρη πολιτική ημερομηνία).' };
        if (idx >= 0) existingList[idx] = clean;
        else existingList.unshift(clean);
        const res = writeEvents(existingList);
        if (localNoteText !== undefined) writeLocalNote(clean.id, localNoteText);
        return { ...res, event: clean };
    }

    function deleteSeries(evId) {
        const next = readRawEvents().filter((e) => e.id !== evId);
        recordEventTombstone(evId);
        writeLocalNote(evId, '');
        return writeEvents(next);
    }

    function deleteOccurrence(evId, civilDate) {
        if (!isStrictlyValidCivilDate(civilDate)) return { ok: false };
        const list = readRawEvents();
        const idx = list.findIndex((e) => e.id === evId);
        if (idx < 0) return { ok: false };
        const ev = { ...list[idx] };
        if (ev.recurrence === 'none') return deleteSeries(evId);
        const ex = Array.isArray(ev.exceptions) ? [...ev.exceptions] : [];
        if (!ex.includes(civilDate)) ex.push(civilDate);
        ev.exceptions = ex.slice(0, 40);
        ev.updatedRev = (Number(ev.updatedRev) || 0) + 1;
        list[idx] = ev;
        return writeEvents(list);
    }

    function saveOccurrenceOverride(evId, occDate, patch) {
        if (!isStrictlyValidCivilDate(occDate)) return { ok: false };
        const list = readRawEvents();
        const idx = list.findIndex((e) => e.id === evId);
        if (idx < 0) return { ok: false };
        const ev = { ...list[idx], overrides: { ...(list[idx].overrides || {}) } };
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

    function exportEventsToIcs(eventsList) {
        const list = Array.isArray(eventsList) ? eventsList : readRawEvents();
        if (!list.length) return false;
        const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
        const escI = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
        const lines = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//Agioritiko Proskynima//Personal Calendar//EL',
            'CALSCALE:GREGORIAN'
        ];
        list.forEach((ev) => {
            lines.push('BEGIN:VEVENT');
            lines.push(`UID:athos-ev-${ev.id}@fyleas.github.io`);
            lines.push(`DTSTAMP:${stamp}`);
            const dStr = ev.date.replace(/-/g, '');
            if (ev.allDay) {
                const endNext = ctx.shiftCivilKey(ev.endDate || ev.date, 1).replace(/-/g, '');
                lines.push(`DTSTART;VALUE=DATE:${dStr}`);
                lines.push(`DTEND;VALUE=DATE:${endNext}`);
            } else {
                const tz = ev.tz || 'Europe/Athens';
                const st = (ev.startTime || '09:00').replace(':', '') + '00';
                const et = (ev.endTime || '10:00').replace(':', '') + '00';
                lines.push(`DTSTART;TZID=${tz}:${dStr}T${st}`);
                lines.push(`DTEND;TZID=${tz}:${dStr}T${et}`);
            }
            if (ev.recurrence === 'weekly') lines.push('RRULE:FREQ=WEEKLY');
            else if (ev.recurrence === 'monthly') lines.push('RRULE:FREQ=MONTHLY');
            else if (ev.recurrence === 'yearly') lines.push('RRULE:FREQ=YEARLY');
            if (Array.isArray(ev.exceptions) && ev.exceptions.length) {
                const exVals = ev.exceptions.map((d) => ev.allDay ? d.replace(/-/g, '') : `${d.replace(/-/g, '')}T${(ev.startTime || '09:00').replace(':', '')}00`);
                lines.push(`EXDATE${ev.allDay ? ';VALUE=DATE' : `;TZID=${ev.tz || 'Europe/Athens'}`}:${exVals.join(',')}`);
            }
            lines.push(`SUMMARY:${escI(ev.title)}`);
            lines.push(`CATEGORIES:${escI(ALLOWED_CATEGORIES[ev.category] || 'Personal')}`);
            lines.push('END:VEVENT');
        });
        lines.push('END:VCALENDAR');
        const blob = new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' });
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
    function initWorkspaceCalendarUI() {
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
        acc.subscribe(() => renderCalGate());

        let viewMode = 'month'; // month | week | agenda
        let anchorDate = ctx.athensDateKey(new Date());
        let catFilter = 'all';
        let searchQuery = '';
        let editingId = '';
        let editingOccDate = '';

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
                    deleteOccurrence(occ.id, occ.occurrenceDate);
                    renderCalendar();
                });
                act.append(delOne);
            }
            const delAll = createEl('button', 'control-btn mini-save-btn', occ.recurrence !== 'none' ? 'Διαγραφή σειράς' : 'Διαγραφή');
            delAll.type = 'button';
            delAll.addEventListener('click', () => {
                deleteSeries(occ.id);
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
            });
        });

        qs('#wsCalPrevBtn')?.addEventListener('click', () => {
            if (viewMode === 'week') anchorDate = ctx.shiftCivilKey(anchorDate, -7);
            else {
                let [y, m] = anchorDate.split('-').map(Number);
                m--; if (m < 1) { m = 12; y--; }
                anchorDate = `${Math.max(1925, y)}-${pad2(m)}-01`;
            }
            renderCalendar();
        });
        qs('#wsCalNextBtn')?.addEventListener('click', () => {
            if (viewMode === 'week') anchorDate = ctx.shiftCivilKey(anchorDate, 7);
            else {
                let [y, m] = anchorDate.split('-').map(Number);
                m++; if (m > 12) { m = 1; y++; }
                anchorDate = `${Math.min(2099, y)}-${pad2(m)}-01`;
            }
            renderCalendar();
        });
        qs('#wsCalTodayBtn')?.addEventListener('click', () => {
            anchorDate = ctx.athensDateKey(new Date());
            renderCalendar();
        });
        qs('#wsCalCatFilter')?.addEventListener('change', (e) => { catFilter = e.target.value || 'all'; renderCalendar(); });
        qs('#wsCalSearch')?.addEventListener('input', (e) => { searchQuery = e.target.value || ''; renderCalendar(); });
        qs('#wsCalIcsBtn')?.addEventListener('click', () => exportEventsToIcs());
        qs('#wsCalPrintBtn')?.addEventListener('click', () => window.print());

        allDayCb?.addEventListener('change', () => {
            if (timeRow) timeRow.hidden = allDayCb.checked;
        });

        saveBtn?.addEventListener('click', () => {
            const payload = {
                id: editingId || undefined,
                title: titleIn?.value || '',
                date: dateIn?.value || '',
                endDate: endDateIn?.value || '',
                allDay: allDayCb ? allDayCb.checked : true,
                startTime: startIn?.value || '09:00',
                endTime: endIn?.value || '10:00',
                category: catSel?.value || 'custom',
                recurrence: recSel?.value || 'none',
                color: colorSel?.value || '#b99a58'
            };

            if (editingId && scopeSel?.value === 'occurrence' && editingOccDate) {
                const res = saveOccurrenceOverride(editingId, editingOccDate, payload);
                if (!res.ok) {
                    if (statusEl) statusEl.textContent = 'Αποτυχία ενημέρωσης εμφάνισης.';
                    return;
                }
            } else {
                const res = saveEvent(payload, noteIn?.value || '');
                if (!res.ok) {
                    if (statusEl) statusEl.textContent = res.error;
                    return;
                }
            }
            setDefaultForm(payload.date);
            anchorDate = payload.date;
            renderCalendar();
        });

        cancelEditBtn?.addEventListener('click', () => setDefaultForm(anchorDate));

        window.addEventListener('athos:calendar-updated', () => { if (acc.isSignedIn()) renderCalendar(); });

        // Reset editor form on account change to prevent stale data from previous user
        window.addEventListener('athos:account-changed', () => {
            setDefaultForm(ctx.athensDateKey(new Date()));
            renderCalGate();
            if (acc.isSignedIn()) renderCalendar();
        });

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
        acc.writeKey(FEAST_CL_KEY, data);
        acc.markDirtySlot('personal');
    }

    function feastDaysRemaining(mmdd) {
        const today = new Date();
        const y = today.getFullYear();
        const [mm, dd] = mmdd.split('-').map(Number);
        let target = new Date(y, mm - 1, dd);
        if (target < today) target = new Date(y + 1, mm - 1, dd);
        const diff = Math.ceil((target - today) / 86400000);
        return diff;
    }

    function feastAutoReset(checklists) {
        let changed = false;
        const today = new Date();
        const y = today.getFullYear();
        Object.keys(checklists).forEach((fid) => {
            const f = checklists[fid];
            if (!f || !f.date) return;
            const [mm, dd] = f.date.split('-').map(Number);
            const feastDate = new Date(y, mm - 1, dd);
            // If feast date has passed and there are completed tasks, reset
            if (feastDate < today && Array.isArray(f.tasks) && f.tasks.some((t) => t.done)) {
                f.tasks.forEach((t) => { t.done = false; });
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
        const y = new Date().getFullYear();
        let target = new Date(y, mm - 1, dd);
        if (target < new Date()) target = new Date(y + 1, mm - 1, dd);
        const dStr = `${target.getFullYear()}${pad2(target.getMonth() + 1)}${pad2(target.getDate())}`;
        const stamp = new Date().toISOString().replace(/[-:]|\.\\d{3}/g, '');
        const escI = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
        const taskList = (feast.tasks || []).map((t) => `${t.done ? '☑' : '☐'} ${t.text}`).join('\\n');
        const lines = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//Agioritiko Proskynima//Feast Organizer//EL',
            'CALSCALE:GREGORIAN',
            'BEGIN:VEVENT',
            `UID:athos-feast-${Date.now()}@fyleas.github.io`,
            `DTSTAMP:${stamp}`,
            `DTSTART;VALUE=DATE:${dStr}`,
            `DTEND;VALUE=DATE:${dStr}`,
            'RRULE:FREQ=YEARLY',
            `SUMMARY:${escI(feast.name)}`,
            `DESCRIPTION:${escI(taskList + (feast.notes ? '\\n\\nΣημειώσεις: ' + feast.notes : ''))}`,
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

    function initFeastOrganizer() {
        const app = qs('#feastOrganizerApp');
        if (!app) return;

        let checklists = readFeastChecklists();
        if (feastAutoReset(checklists)) writeFeastChecklists(checklists);

        let selectedFeast = null;

        function save() {
            writeFeastChecklists(checklists);
        }

        function render() {
            checklists = readFeastChecklists();
            app.replaceChildren();

            // --- Header ---
            const header = createEl('div', 'hero-cta-row');
            header.style.justifyContent = 'space-between';
            header.style.marginBottom = '1rem';
            const title = createEl('h2', 'section-title', 'Οργανωτής Εορτών & Λίστα Ενεργειών');
            title.style.fontSize = '1.3rem';
            title.style.margin = '0';
            header.append(title);
            const addBtn = createEl('button', 'btn-ecclesiastical', '+ Νέα Εορτή');
            addBtn.type = 'button';
            addBtn.addEventListener('click', () => { selectedFeast = '__new__'; render(); });
            header.append(addBtn);
            app.append(header);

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
                    checklists[fid].tasks[idx].done = cb.checked;
                    save();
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
                    checklists[fid].tasks.splice(idx, 1);
                    save();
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
                save();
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
                clearTimeout(notesTimer);
                notesTimer = setTimeout(() => {
                    checklists[fid].notes = notesTa.value.trim();
                    save();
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
                delete checklists[fid];
                save();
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
                            save();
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
                if (mm < 1 || mm > 12 || dd < 1 || dd > 31) { statusMsg.textContent = 'Μη έγκυρη ημερομηνία.'; return; }
                const fid = generateFeastId(name, dateVal);
                checklists[fid] = {
                    name,
                    date: dateVal,
                    advanceDays: Number(advSel.value) || 7,
                    tasks: DEFAULT_TASKS.map((t) => ({ id: generateTaskId(), text: t, done: false })),
                    notes: ''
                };
                save();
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
            checklists = readFeastChecklists();
            if (feastAutoReset(checklists)) writeFeastChecklists(checklists);
            selectedFeast = null;
            render();
        });

        render();
    }

    window.addEventListener('athos:calendar-updated', renderHomePersonalCalWidget);
    window.addEventListener('athos:account-changed', renderHomePersonalCalWidget);

    initWorkspaceCalendarUI();
    initFeastOrganizer();
    renderHomePersonalCalWidget();
    window.dispatchEvent(new CustomEvent('athos:calendar-updated'));
})();
