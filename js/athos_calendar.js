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
                const scopeNote = acc.isSignedIn() ? 'Αποθήκευση στον προσωπικό λογαριασμό σας.' : 'Λειτουργία επισκέπτη (τοπικά στη συσκευή).';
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

        window.addEventListener('athos:calendar-updated', renderCalendar);
        setDefaultForm(anchorDate);
        renderCalendar();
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

    window.addEventListener('athos:calendar-updated', renderHomePersonalCalWidget);
    window.addEventListener('athos:account-changed', renderHomePersonalCalWidget);

    initWorkspaceCalendarUI();
    renderHomePersonalCalWidget();
    window.dispatchEvent(new CustomEvent('athos:calendar-updated'));
})();
