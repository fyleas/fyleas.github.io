/*
 * AthosCompanion: Thin Contextual Orchestration Engine
 * Correlates active date/calendar, locality, confirmed feast, personal events, pilgrimage stage,
 * library checkpoints, verified relationship graph, and online/offline state with zero PII telemetry.
 */
(function () {
    'use strict';

    const ctx = window.AthosContext;
    const acc = window.AthosAccount;
    const lib = window.AthosLibrary;
    const Ico = window.AthosIcons;
    if (!ctx) return;

    const qs = (sel) => document.querySelector(sel);

    function relToRoot(path) {
        return (document.body?.dataset.siteRoot || './') + String(path || '').replace(/^\/+/, '');
    }

    function createEl(tag, cls, text) {
        const el = document.createElement(tag);
        if (cls) el.className = cls;
        if (text !== undefined) el.textContent = text;
        return el;
    }

    function getEdges() {
        const g = window.ATHOS_RELATIONSHIPS;
        return Array.isArray(g?.edges) ? g.edges : [];
    }

    function getRelatedForPlace(placeId) {
        if (!placeId) return [];
        return getEdges().filter((e) => e.targetId === placeId || e.containerMonastery === placeId);
    }

    function getRelatedForFeast(feastNameOrMmdd, cal) {
        const q = String(feastNameOrMmdd || '').toLowerCase();
        if (!q) return [];
        return getEdges().filter((e) => {
            if (cal === 'old' && e.feastJulian === q) return true;
            if (cal === 'new' && e.feastNew === q) return true;
            return q.length >= 4 && String(e.saintName || '').toLowerCase().includes(q);
        });
    }

    function getViewModel() {
        const todayAthens = ctx.athensDateKey(new Date());
        const browseDate = ctx.getDate ? ctx.getDate() : todayAthens;
        const browseCal = ctx.getCal ? ctx.getCal() : 'old';
        const prof = window.AthosProfile?.readProfile ? window.AthosProfile.readProfile() : {};
        const trip = window.AthosPlan ? window.AthosPlan.getPlan() : null;
        const cp = acc ? acc.readKey('athos-reading-checkpoints-v1', {}) : {};
        const calEvents = window.AthosPersonalCalendar
            ? window.AthosPersonalCalendar.getOccurrencesInRange(todayAthens, ctx.shiftCivilKey(todayAthens, 14))
            : [];
        const followed = acc ? acc.readKey('athos-followed-monasteries-v1', []) : [];

        let tripStage = 'none';
        let daysToTrip = null;
        if (trip && (trip.arrival || trip.placeIds?.length)) {
            if (trip.arrival && ctx.isValidDateKey(trip.arrival)) {
                daysToTrip = ctx.diffCivilDays(todayAthens, trip.arrival);
                if (daysToTrip > 6) tripStage = 'planning';
                else if (daysToTrip >= 0) tripStage = 'forecast-window';
                else if (!trip.departure || todayAthens <= trip.departure) tripStage = 'on-trip';
                else tripStage = 'past';
            } else {
                tripStage = 'planning';
            }
        }

        return {
            todayAthens,
            browseDate,
            browseCal,
            online: navigator.onLine !== false,
            profile: prof,
            trip,
            tripStage,
            daysToTrip,
            nextEvent: calEvents[0] || null,
            checkpoint: cp,
            followedCount: Array.isArray(followed) ? followed.length : 0
        };
    }

    function renderContextualNextStrip() {
        const host = qs('#contextualNextStrip');
        if (!host) return;

        const vm = getViewModel();
        const path = window.location.pathname || '';
        const suggestions = [];
        const seenHrefs = new Set();

        const pushSuggestion = (relUrl, label, reason, iconName) => {
            if (suggestions.length >= 3) return;
            const norm = relUrl.split('?')[0].split('#')[0];
            if (!norm || path.endsWith('/' + norm) || seenHrefs.has(relUrl)) return;
            seenHrefs.add(relUrl);
            suggestions.push({ href: relToRoot(relUrl), label, reason, icon: iconName || 'book-open' });
        };

        // 1. Monastery/Skete Detail Page -> Verified Saint Relation + Trip Planner + Map
        const monMatch = path.match(/\/mones\/((?:moni|skiti)-\d+)\//);
        if (monMatch) {
            const pid = monMatch[1];
            const rels = getRelatedForPlace(pid);
            if (rels.length) {
                const edge = rels[0];
                const yr = Number((vm.browseDate || '').slice(0, 4)) || new Date().getFullYear();
                let calUrl = `imerologio/index.html?calendar=old`;
                const feastRaw = String(edge.feastJulian || '').trim();
                const mDash = feastRaw.match(/^(\d{2})-(\d{2})$/);
                const mSlash = feastRaw.match(/^(\d{1,2})\/(\d{1,2})$/);
                if ((mDash || mSlash) && window.AthosContext?.julianToCivilKey) {
                    const mm = mDash ? mDash[1] : mSlash[2].padStart(2, '0');
                    const dd = mDash ? mDash[2] : mSlash[1].padStart(2, '0');
                    const todayCivil = window.AthosContext.athensDateKey(new Date());
                    let civ = window.AthosContext.julianToCivilKey(`${yr}-${mm}-${dd}`);
                    if (civ && civ < todayCivil) civ = window.AthosContext.julianToCivilKey(`${yr + 1}-${mm}-${dd}`);
                    if (civ && window.AthosContext.isValidDateKey?.(civ)) {
                        calUrl = `imerologio/index.html?date=${civ}&calendar=old`;
                    }
                }
                pushSuggestion(calUrl, `${edge.saintName} (${edge.feastJulian} Ιουλ.)`, 'Τεκμηριωμένη σχέση Μονής–Αγίου', 'calendar');
            }
            pushSuggestion(`topothesia/index.html?place=${encodeURIComponent(pid)}#locationApp`, 'Χάρτης & Απόσταση', 'Πυξίδα & Θέση', 'map-pin');
            pushSuggestion(`proskynima/index.html?moni=${encodeURIComponent(pid)}`, 'Άνοιγμα Σχεδιαστή Προσκυνήματος', 'Μπορείτε να προσθέσετε τη Μονή εκεί', 'calendar-plus');
        }

        // 2. Calendar / Synaxari / Readings -> Contextual Gospel, Recipes, Parishes
        if (path.includes('/imerologio/') || path.includes('/synaxari/')) {
            if (!path.includes('/anagnosmata/')) {
                pushSuggestion(`imerologio/anagnosmata/index.html?date=${vm.browseDate}&calendar=${vm.browseCal}`, 'Αναγνώσματα & Πατέρες Ημέρας', 'Η επιλεγμένη ημερομηνία', 'book-open');
            } else {
                const readingsEl = document.querySelector('#readingsContainer, .readings-ref-list');
                const refTxt = readingsEl?.textContent || '';
                const gMatch = refTxt.match(/\b((?:Ματθ|Μάρκ|Λουκ|Ιωάν)\.\s*\d+[:.]\d+(?:[-–]\d+)?)/);
                const evUrl = gMatch ? `evangelio/index.html?q=${encodeURIComponent(gMatch[1])}` : 'evangelio/index.html';
                pushSuggestion(evUrl, gMatch ? `Μελέτη: ${gMatch[1]}` : 'Διαδραστικό Ευαγγέλιο (Λέξη-Λέξη)', 'Πατριαρχικό Κείμενο 1904', 'book-open');
            }
            pushSuggestion(`syntages/index.html?date=${vm.browseDate}&calendar=${vm.browseCal}`, 'Σχεδιαστής Νηστίσιμων Γευμάτων', 'Βάσει νηστείας ημέρας', 'heart');
            pushSuggestion(`akolouthies/index.html?date=${vm.browseDate}&calendar=${vm.browseCal}`, 'Ακολουθίες Ενοριών & Μεταδόσεις', 'Πρόγραμμα επιλεγμένης ημέρας', 'landmark');
        }

        // 3. Stage-Aware Pilgrimage Suggestion (when within 6 days forecast window)
        if (vm.tripStage === 'forecast-window' && !path.includes('/kairos/') && !path.includes('/proskynima/')) {
            pushSuggestion('kairos/index.html', `Καιρός & Θάλασσα Άθωνα (σε ${vm.daysToTrip} ημ.)`, 'Το ταξίδι σας πλησιάζει', 'compass');
        }

        // 4. Resume Study Checkpoint if not already on target URL
        const resumeItem = vm.checkpoint?.lastReading || vm.checkpoint?.lastAudio;
        if (resumeItem && resumeItem.url && !path.endsWith(resumeItem.url.replace(/^\/+/, ''))) {
            pushSuggestion(resumeItem.url, `Συνέχιση: ${String(resumeItem.title || '').slice(0, 40)}`, 'Τελευταία μελέτη', 'bookmark-check');
        }

        // 5. Offline hint or Default Contextual Helpful Next Actions (only if helpful)
        if (!vm.online && !path.includes('/proskynima/')) {
            pushSuggestion('anagnostirio/index.html', 'Αποθηκευμένα Εκτός Σύνδεσης', 'Λειτουργία offline', 'bookmark');
        } else if (!suggestions.length && !path.includes('/proskynitari/') && path !== '/' && !path.endsWith('/index.html')) {
            pushSuggestion('proskynitari/index.html', 'Το Προσκυνητάρι μου (Εβδομάδα)', 'Προσωπικός χώρος', 'user');
        }

        if (!suggestions.length) {
            host.hidden = true;
            host.replaceChildren();
            return;
        }

        host.hidden = false;
        host.replaceChildren();
        const wrap = createEl('div', 'wrap');
        const inner = createEl('div', 'contextual-strip-inner');
        const lbl = createEl('span', 'hub-card-kicker', 'Σχετικά Επόμενα Βήματα');
        const row = createEl('div', 'icon-toolbar');
        suggestions.slice(0, 3).forEach((s) => {
            const a = Ico
                ? Ico.makeControl({ href: s.href, icon: s.icon, label: `${s.label} (${s.reason})`, tooltip: s.reason, labeled: true, shortLabel: s.label })
                : createEl('a', 'control-btn', s.label);
            if (!Ico) a.href = s.href;
            row.append(a);
        });
        inner.append(lbl, row);
        wrap.append(inner);
        host.append(wrap);
    }

    let lastDateCheck = ctx.athensDateKey(new Date());
    function handleDateRollover() {
        const nowAthens = ctx.athensDateKey(new Date());
        if (nowAthens !== lastDateCheck) {
            lastDateCheck = nowAthens;
            // Only reset date to today if the user is NOT explicitly browsing another date
            const currentState = ctx.getState ? ctx.getState() : {};
            if (!currentState.explicitDate) {
                ctx.setState({ date: nowAthens }, { explicitDate: false });
            }
            renderContextualNextStrip();
        }
    }

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') handleDateRollover();
    });

    // Midnight timer for open tabs: schedule next rollover at Athens midnight boundary
    function scheduleMidnightRollover() {
        const now = new Date();
        // Compute next midnight in Europe/Athens
        let athensNowStr;
        try {
            athensNowStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Athens', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(now);
        } catch (e) {
            athensNowStr = null;
        }
        // Fallback: check every 60 seconds
        let msToMidnight = 60000;
        if (athensNowStr) {
            // Parse "YYYY-MM-DD, HH:MM:SS" format
            const parts = athensNowStr.replace(',', '').split(/[\s\-:]+/).map(Number);
            if (parts.length >= 6) {
                const [y, mo, d, h, mi, s] = parts;
                msToMidnight = ((23 - h) * 3600 + (59 - mi) * 60 + (60 - s)) * 1000;
                if (msToMidnight < 2000) msToMidnight = 2000; // safety floor
            }
        }
        setTimeout(() => {
            handleDateRollover();
            scheduleMidnightRollover(); // schedule next one
        }, msToMidnight);
    }
    scheduleMidnightRollover();
    /* ===== Pilgrimage Readiness Checker ===== */

    const PR_KEY = 'athos-pilgrimage-readiness-v1';
    const PR_SLOT = 'trips';

    const PR_DEFAULT_TASKS = [
        { id: 'dates', text: 'Επιλογή ημερομηνιών', done: false, required: true },
        { id: 'diamonitirio', text: 'Διαμονητήριο', done: false, required: true },
        { id: 'confirm', text: 'Επιβεβαίωση φιλοξενίας', done: false, required: true },
        { id: 'monasteries', text: 'Επιλογή μονών', done: false, required: true },
        { id: 'offline', text: 'Offline χάρτες και πληροφορίες', done: false, required: false },
        { id: 'packing', text: 'Ετοιμασία αποσκευών', done: false, required: false },
        { id: 'transport', text: 'Μεταφορά / Εισιτήρια', done: false, required: false }
    ];

    function prRead() {
        if (!acc) return prDefault();
        const raw = acc.readKey(PR_KEY, null);
        if (!raw || !Array.isArray(raw.tasks)) return prDefault();
        return raw;
    }

    function prDefault() {
        return {
            departureDate: null,
            returnDate: null,
            tasks: PR_DEFAULT_TASKS.map((t) => ({ ...t })),
            notes: ''
        };
    }

    function prWrite(data) {
        if (!acc) return;
        acc.writeKey(PR_KEY, data);
        acc.markDirtySlot?.(PR_SLOT);
    }

    function prAutoSync(data) {
        const trip = window.AthosPlan ? window.AthosPlan.getPlan() : null;
        // Auto-check dates if departure+return set
        const datesTask = data.tasks.find((t) => t.id === 'dates');
        if (datesTask) datesTask.done = !!(data.departureDate && data.returnDate);
        // Auto-check monasteries if AthosPlan has selections
        const monTask = data.tasks.find((t) => t.id === 'monasteries');
        if (monTask && trip && Array.isArray(trip.placeIds) && trip.placeIds.length > 0) {
            monTask.done = true;
        }
        return data;
    }

    function initPilgrimageReadiness() {
        const host = qs('#pilgrimageReadinessApp');
        if (!host) return;

        let data = prAutoSync(prRead());

        function save() {
            prAutoSync(data);
            prWrite(data);
            render();
        }

        function render() {
            host.replaceChildren();

            const card = createEl('div', 'planner-card');

            // --- Title ---
            const title = createEl('h2', 'section-title');
            title.style.fontSize = '1.3rem';
            title.textContent = 'Έλεγχος Ετοιμότητας Προσκυνήματος';
            card.append(title);

            // --- Date inputs ---
            const dateRow = createEl('div', 'bm-form-row');

            const depWrap = createEl('div');
            const depLabel = createEl('label', 'muted-sub', 'Αναχώρηση');
            depLabel.htmlFor = 'prDeparture';
            const depInput = document.createElement('input');
            depInput.type = 'date';
            depInput.id = 'prDeparture';
            depInput.min = '1925-01-01';
            depInput.max = '2099-12-31';
            depInput.value = data.departureDate || '';
            depInput.addEventListener('change', () => {
                data.departureDate = depInput.value || null;
                save();
            });
            depWrap.append(depLabel, document.createElement('br'), depInput);

            const retWrap = createEl('div');
            const retLabel = createEl('label', 'muted-sub', 'Επιστροφή');
            retLabel.htmlFor = 'prReturn';
            const retInput = document.createElement('input');
            retInput.type = 'date';
            retInput.id = 'prReturn';
            retInput.min = '1925-01-01';
            retInput.max = '2099-12-31';
            retInput.value = data.returnDate || '';
            retInput.addEventListener('change', () => {
                data.returnDate = retInput.value || null;
                save();
            });
            retWrap.append(retLabel, document.createElement('br'), retInput);

            dateRow.append(depWrap, retWrap);
            card.append(dateRow);

            // --- Status / Countdown ---
            const statusP = createEl('p', 'fast-main');
            statusP.setAttribute('role', 'status');
            statusP.style.marginTop = '0.85rem';

            if (!data.departureDate) {
                statusP.textContent = 'Ορίστε ημερομηνία αναχώρησης';
                statusP.style.color = '#e0d6c8';
            } else {
                const todayKey = ctx.athensDateKey(new Date());
                const diff = ctx.diffCivilDays(todayKey, data.departureDate);
                if (diff < 0) {
                    statusP.textContent = 'Η αναχώρηση έχει παρέλθει';
                    statusP.style.color = '#e0d6c8';
                } else if (diff === 0) {
                    statusP.textContent = 'Σήμερα αναχωρείτε! Καλό προσκύνημα!';
                    statusP.style.color = '#d04040';
                } else {
                    statusP.textContent = `${diff} ημέρ${diff === 1 ? 'α' : 'ες'} μέχρι την αναχώρηση`;
                    if (diff > 30) statusP.style.color = '#6cb86c';
                    else if (diff >= 7) statusP.style.color = '#b99a58';
                    else statusP.style.color = '#d04040';
                }
            }
            card.append(statusP);

            // Duration display
            if (data.departureDate && data.returnDate) {
                const dur = ctx.diffCivilDays(data.departureDate, data.returnDate);
                if (dur > 0) {
                    const durP = createEl('p', 'live-note');
                    durP.textContent = `${dur} ημέρ${dur === 1 ? 'α' : 'ες'} στο Άγιον Όρος`;
                    card.append(durP);
                }
            }

            // --- Progress bar ---
            const doneCount = data.tasks.filter((t) => t.done).length;
            const totalCount = data.tasks.length;
            const pct = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;

            const progressWrap = createEl('div');
            progressWrap.style.cssText = 'margin-top:0.75rem';
            const progressLabel = createEl('p', 'muted-sub');
            progressLabel.textContent = `${doneCount}/${totalCount} ολοκληρωμένα`;
            const barOuter = createEl('div');
            barOuter.style.cssText = 'height:8px;background:#2a2a2a;border-radius:4px;overflow:hidden;margin-top:0.3rem';
            const barInner = createEl('div');
            barInner.style.cssText = `height:100%;width:${pct}%;background:#b99a58;border-radius:4px;transition:width 0.3s`;
            barOuter.append(barInner);
            progressWrap.append(progressLabel, barOuter);
            card.append(progressWrap);

            // --- Next required task ---
            const nextReq = data.tasks.find((t) => t.required && !t.done);
            if (nextReq) {
                const nextP = createEl('p', 'fast-main');
                nextP.style.cssText = 'margin-top:0.75rem;color:#b99a58';
                nextP.textContent = `Επόμενη εκκρεμότητα: ${nextReq.text}`;
                card.append(nextP);
            }

            // --- Checklist ---
            const checkDiv = createEl('div', 'planner-checks');
            checkDiv.style.marginTop = '1rem';

            data.tasks.forEach((task, idx) => {
                const row = createEl('div');
                row.style.cssText = 'display:flex;align-items:center;gap:0.5rem';

                const lbl = createEl('label');
                lbl.style.cssText = 'display:flex;align-items:center;gap:0.4rem;flex:1';
                const cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.checked = task.done;
                cb.addEventListener('change', () => {
                    task.done = cb.checked;
                    save();
                });
                const span = createEl('span');
                span.textContent = task.text;
                if (task.required) {
                    const star = createEl('span');
                    star.textContent = ' *';
                    star.style.color = '#b99a58';
                    span.append(star);
                }
                lbl.append(cb, span);
                row.append(lbl);

                // delete button for custom tasks (not in defaults)
                const isDefault = PR_DEFAULT_TASKS.some((d) => d.id === task.id);
                if (!isDefault) {
                    const delBtn = createEl('button', 'control-btn', '✕');
                    delBtn.style.cssText = 'padding:0.15rem 0.4rem;font-size:0.85rem;min-width:auto';
                    delBtn.title = 'Διαγραφή';
                    delBtn.addEventListener('click', () => {
                        data.tasks.splice(idx, 1);
                        save();
                    });
                    row.append(delBtn);
                }

                checkDiv.append(row);
            });

            card.append(checkDiv);

            // --- Add custom task ---
            const addRow = createEl('div');
            addRow.style.cssText = 'display:flex;gap:0.5rem;margin-top:0.75rem';
            const addInput = document.createElement('input');
            addInput.type = 'text';
            addInput.placeholder = 'Προσθήκη εκκρεμότητας…';
            addInput.className = 'personal-input';
            addInput.style.cssText = 'flex:1;padding:0.4rem 0.6rem;background:#2a2a2a;color:#e0d6c8;border:1px solid #444;border-radius:6px';
            const addBtn = createEl('button', 'control-btn', 'Προσθήκη');
            const doAdd = () => {
                const txt = addInput.value.trim();
                if (!txt) return;
                data.tasks.push({
                    id: 'custom-' + Date.now(),
                    text: txt,
                    done: false,
                    required: false
                });
                save();
            };
            addBtn.addEventListener('click', doAdd);
            addInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') doAdd();
            });
            addRow.append(addInput, addBtn);
            card.append(addRow);

            // --- Smart integration: monastery summary ---
            const trip = window.AthosPlan ? window.AthosPlan.getPlan() : null;
            if (trip && Array.isArray(trip.placeIds) && trip.placeIds.length) {
                const monSec = createEl('div');
                monSec.style.cssText = 'margin-top:1rem;padding-top:0.75rem;border-top:1px solid var(--color-border,#444)';
                const monH = createEl('h3', 'subsection-heading', 'Επιλεγμένες Μονές');
                monH.style.marginTop = '0';
                const monList = createEl('p', 'live-note');
                const names = trip.placeIds.map((pid) => {
                    const nameEl = trip.placeNames?.[pid];
                    return nameEl || pid;
                });
                monList.textContent = names.join(', ');
                monSec.append(monH, monList);
                card.append(monSec);
            }

            // --- Quick links ---
            const linksDiv = createEl('div', 'icon-toolbar');
            linksDiv.style.cssText = 'margin-top:1rem;padding-top:0.75rem;border-top:1px solid var(--color-border,#444)';

            const makeLink = (href, label, iconName) => {
                if (Ico) {
                    return Ico.makeControl({ href, icon: iconName, label, tooltip: label, labeled: true, shortLabel: label });
                }
                const a = createEl('a', 'control-btn', label);
                a.href = href;
                return a;
            };
            linksDiv.append(
                makeLink(relToRoot('topothesia/index.html'), 'Χάρτης', 'map-pin'),
                makeLink(relToRoot('mones/index.html'), 'Μονές', 'landmark'),
                makeLink(relToRoot('kairos/index.html'), 'Καιρός', 'compass')
            );
            card.append(linksDiv);

            // --- Notes ---
            const notesDiv = createEl('div');
            notesDiv.style.cssText = 'margin-top:1rem;padding-top:0.75rem;border-top:1px solid var(--color-border,#444)';
            const notesLabel = createEl('label', 'muted-sub', 'Σημειώσεις');
            notesLabel.htmlFor = 'prNotes';
            const notesArea = document.createElement('textarea');
            notesArea.id = 'prNotes';
            notesArea.rows = 4;
            notesArea.value = data.notes || '';
            notesArea.placeholder = 'Προσωπικές σημειώσεις για το προσκύνημα…';
            notesArea.style.cssText = 'width:100%;margin-top:0.3rem;padding:0.5rem;background:#2a2a2a;color:#e0d6c8;border:1px solid #444;border-radius:6px;resize:vertical;font-family:inherit';
            notesArea.addEventListener('input', () => {
                data.notes = notesArea.value;
                prWrite(data);
            });
            notesDiv.append(notesLabel, notesArea);
            card.append(notesDiv);

            host.append(card);
        }

        render();

        // Re-render on external changes
        window.addEventListener('athos:plan-updated', () => {
            data = prAutoSync(prRead());
            render();
        });
        window.addEventListener('athos:account-changed', () => {
            data = prAutoSync(prRead());
            render();
        });
    }

    /* ===== Mount ===== */

    window.addEventListener('athos:account-changed', renderContextualNextStrip);
    window.addEventListener('athos:plan-updated', renderContextualNextStrip);
    window.addEventListener('athos:profile-updated', renderContextualNextStrip);
    window.addEventListener('online', renderContextualNextStrip);
    window.addEventListener('offline', renderContextualNextStrip);
    ctx.subscribe?.(renderContextualNextStrip);

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            renderContextualNextStrip();
            initPilgrimageReadiness();
        });
    } else {
        renderContextualNextStrip();
        initPilgrimageReadiness();
    }
    if (window.AthosPageNav) window.AthosPageNav.onMount('companion', () => { renderContextualNextStrip(); initPilgrimageReadiness(); });
    else (window.__ATHOS_MOUNTS = window.__ATHOS_MOUNTS || []).push(['companion', () => { renderContextualNextStrip(); initPilgrimageReadiness(); }]);

    window.AthosCompanion = {
        getViewModel,
        getRelatedForPlace,
        getRelatedForFeast,
        refresh: renderContextualNextStrip
    };
})();
