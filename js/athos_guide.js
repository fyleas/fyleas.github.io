/* ===== AthosGuide: Ψηφιακό Γραφείο Προσκυνητή (odigos/index.html) ===== */
(function () {
    'use strict';

    const STORAGE_KEY = 'athos-pilgrim-office-v1';
    const DIRTY_SLOT = 'follows';

    let placesCache = null;
    let placesPromise = null;
    let guestSessionState = null;
    let unsubAuth = null;
    let mountToken = 0;

    function qs(sel, root) {
        return (root || document).querySelector(sel);
    }

    function createEl(tag, cls, text) {
        const el = document.createElement(tag);
        if (cls) el.className = cls;
        if (text !== undefined && text !== null) el.textContent = text;
        return el;
    }

    function relToRoot(path) {
        const root = document.body?.getAttribute('data-site-root') || '../';
        return root + String(path || '').replace(/^\/+/, '');
    }

    function defaultState() {
        return {
            visitType: 'first',          // 'first' | 'repeat'
            partyType: 'solo',           // 'solo' | 'group'
            partyCount: 2,
            port: 'ouranoupoli',         // 'ouranoupoli' | 'ierissos'
            monasteryId: 'moni-01',
            arrivalDate: '',
            nights: 2,
            emailLang: 'el',             // 'el' | 'en'
            stages: {
                datesChecked: false,
                diamonitirio: 'not_submitted', // 'not_submitted' | 'submitted' | 'confirmed'
                hospitality: 'not_requested',  // 'not_requested' | 'requested' | 'confirmed'
                transportReady: false,
                packingReady: false
            }
        };
    }

    function normalizeState(raw) {
        const base = defaultState();
        if (!raw || typeof raw !== 'object') return base;
        const st = raw.stages && typeof raw.stages === 'object' ? raw.stages : {};
        return {
            visitType: raw.visitType === 'repeat' ? 'repeat' : 'first',
            partyType: raw.partyType === 'group' ? 'group' : 'solo',
            partyCount: Math.max(2, Math.min(20, parseInt(raw.partyCount, 10) || 2)),
            port: raw.port === 'ierissos' ? 'ierissos' : 'ouranoupoli',
            monasteryId: typeof raw.monasteryId === 'string' && raw.monasteryId ? raw.monasteryId : 'moni-01',
            arrivalDate: typeof raw.arrivalDate === 'string' ? raw.arrivalDate : '',
            nights: Math.max(1, Math.min(4, parseInt(raw.nights, 10) || 2)),
            emailLang: raw.emailLang === 'en' ? 'en' : 'el',
            stages: {
                datesChecked: Boolean(st.datesChecked),
                diamonitirio: ['not_submitted', 'submitted', 'confirmed'].includes(st.diamonitirio) ? st.diamonitirio : 'not_submitted',
                hospitality: ['not_requested', 'requested', 'confirmed'].includes(st.hospitality) ? st.hospitality : 'not_requested',
                transportReady: Boolean(st.transportReady),
                packingReady: Boolean(st.packingReady)
            }
        };
    }

    function getAccount() {
        return window.AthosAccount || null;
    }

    function loadState() {
        const acc = getAccount();
        if (acc && acc.isSignedIn()) {
            const raw = acc.readKey(STORAGE_KEY, null);
            const norm = normalizeState(raw);
            // Pre-populate dates/first stop from unified AthosPlan if Office state has none yet
            const trip = window.AthosPlan?.getPlan?.();
            if (trip) {
                if (!norm.arrivalDate && trip.arrival) norm.arrivalDate = trip.arrival;
                if ((!raw || !raw.monasteryId) && Array.isArray(trip.placeIds) && trip.placeIds[0]) {
                    norm.monasteryId = trip.placeIds[0];
                }
            }
            return norm;
        }
        if (!guestSessionState) guestSessionState = defaultState();
        return guestSessionState;
    }

    function persistState(state, explicitSave) {
        const clean = normalizeState(state);
        const acc = getAccount();
        if (acc && acc.isSignedIn()) {
            return acc.writeKey(STORAGE_KEY, clean, null);
        }
        guestSessionState = clean;
        if (explicitSave && acc && typeof acc.requireAuth === 'function') {
            acc.requireAuth('pilgrim-office');
        }
        return { ok: false, guest: true };
    }

    async function loadPlaces() {
        if (placesCache) return placesCache;
        if (!placesPromise) {
            placesPromise = fetch(relToRoot('data/monasteries.json'))
                .then((res) => {
                    if (!res.ok) throw new Error('HTTP ' + res.status);
                    return res.json();
                })
                .then((data) => {
                    const monasteries = Array.isArray(data.monasteries) ? data.monasteries : [];
                    const sketes = Array.isArray(data.sketes) ? data.sketes : [];
                    placesCache = {
                        monasteries,
                        sketes,
                        all: monasteries.concat(sketes)
                    };
                    return placesCache;
                })
                .catch((err) => {
                    placesPromise = null;
                    throw err;
                });
        }
        return placesPromise;
    }

    function findPlaceById(places, id) {
        if (!places || !places.all.length) return null;
        return places.all.find((p) => p.id === id) || places.all[0];
    }

    function formatDateDisplay(isoDate, lang) {
        if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
            return lang === 'en' ? '[Arrival Date]' : '[Ημερομηνία άφιξης]';
        }
        const parts = isoDate.split('-');
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }

    function computeProgress(stages) {
        let done = 0;
        if (stages.datesChecked) done++;
        if (stages.diamonitirio === 'confirmed') done++;
        if (stages.hospitality === 'confirmed') done++;
        if (stages.transportReady) done++;
        if (stages.packingReady) done++;
        return done;
    }

    function buildEmailTemplate(state, place) {
        const lang = state.emailLang === 'en' ? 'en' : 'el';
        const placeName = place ? place.name : (lang === 'en' ? 'Holy Monastery' : 'Ιερά Μονή');
        const dateStr = formatDateDisplay(state.arrivalDate, lang);
        const nights = state.nights;
        const count = state.partyType === 'group' ? state.partyCount : 1;

        if (lang === 'en') {
            const portLabel = state.port === 'ierissos' ? 'Ierissos (Eastern coast)' : 'Ouranoupoli (Dafni / Western coast)';
            const nightsLabel = nights === 1 ? '1 night' : `${nights} nights`;
            const partyLabel = count === 1 ? '1 pilgrim (solo)' : `a group of ${count} pilgrims`;
            const subject = `Hospitality Request — ${placeName} (${dateStr})`;
            const body = [
                `Bless Fathers,`,
                ``,
                `I would kindly like to request hospitality at ${placeName} for ${partyLabel}.`,
                ``,
                `- Indicative arrival date: ${dateStr}`,
                `- Planned stay: ${nightsLabel}`,
                `- Entry port: ${portLabel}`,
                ``,
                `Please let me know if accommodation is available on the above dates.`,
                ``,
                `With respect,`
            ].join('\n');
            return { subject, body };
        }

        const portLabel = state.port === 'ierissos' ? 'Ιερισσός (Ανατολική πλευρά)' : 'Ουρανούπολη (Δάφνη / Δυτική πλευρά)';
        const nightsLabel = nights === 1 ? '1 διανυκτέρευση' : `${nights} διανυκτερεύσεις`;
        const partyLabel = count === 1 ? '1 άτομο (μεμονωμένος προσκυνητής)' : `συντροφιά ${count} ατόμων`;
        const subject = `Αίτημα Φιλοξενίας — ${placeName} (${dateStr})`;
        const body = [
            `Ευλογείτε Πατέρες,`,
            ``,
            `Θα επιθυμούσα να ζητήσω φιλοξενία στην ${placeName} για ${partyLabel}.`,
            ``,
            `- Ενδεικτική ημερομηνία άφιξης: ${dateStr}`,
            `- Διάρκεια παραμονής: ${nightsLabel}`,
            `- Λιμένας εισόδου: ${portLabel}`,
            ``,
            `Παρακαλώ ενημερώστε με αν υπάρχει δυνατότητα φιλοξενίας για τις παραπάνω ημερομηνίες.`,
            ``,
            `Με σεβασμό,`
        ].join('\n');
        return { subject, body };
    }

    function copyText(text, btnEl) {
        const prev = btnEl.textContent;
        const done = () => {
            btnEl.textContent = 'Αντιγράφηκε!';
            setTimeout(() => { btnEl.textContent = prev; }, 1800);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
        } else {
            fallbackCopy(text, done);
        }
    }

    function fallbackCopy(text, onDone) {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch (e) {}
        document.body.removeChild(ta);
        onDone();
    }

    function makeField(labelText, controlEl, id) {
        const wrap = createEl('div');
        wrap.style.flex = '1 1 210px';
        wrap.style.display = 'flex';
        wrap.style.flexDirection = 'column';
        wrap.style.gap = '0.3rem';
        const lbl = createEl('label', 'muted-sub', labelText);
        if (id) {
            lbl.setAttribute('for', id);
            controlEl.id = id;
        }
        wrap.appendChild(lbl);
        wrap.appendChild(controlEl);
        return wrap;
    }

    function makeSelect(options, value, ariaLabel) {
        const sel = createEl('select', 'cal-select');
        if (ariaLabel) sel.setAttribute('aria-label', ariaLabel);
        options.forEach((opt) => {
            const o = createEl('option', null, opt.label);
            o.value = opt.value;
            if (opt.value === value) o.selected = true;
            sel.appendChild(o);
        });
        return sel;
    }

    function buildPlaceSelect(places, selectedId) {
        const sel = createEl('select', 'cal-select');
        sel.setAttribute('aria-label', 'Επιλογή Μονής ή Σκήτης προορισμού');

        const grpMon = createEl('optgroup');
        grpMon.label = 'Ιερές Μονές (20)';
        places.monasteries.forEach((m) => {
            const o = createEl('option', null, `${m.rank} · ${m.name}`);
            o.value = m.id;
            if (m.id === selectedId) o.selected = true;
            grpMon.appendChild(o);
        });
        sel.appendChild(grpMon);

        if (places.sketes.length) {
            const grpSk = createEl('optgroup');
            grpSk.label = 'Ιερές Σκήτες';
            places.sketes.forEach((s) => {
                const o = createEl('option', null, s.name);
                o.value = s.id;
                if (s.id === selectedId) o.selected = true;
                grpSk.appendChild(o);
            });
            sel.appendChild(grpSk);
        }
        return sel;
    }

    function renderApp(root, places) {
        const state = loadState();
        const selectedPlace = findPlaceById(places, state.monasteryId);
        if (selectedPlace && selectedPlace.id !== state.monasteryId) {
            state.monasteryId = selectedPlace.id;
        }

        const acc = getAccount();
        const isSignedIn = Boolean(acc && acc.isSignedIn());

        root.innerHTML = '';

        // 1. Header & Explicit Disclaimer
        const headerRow = createEl('div', 'cal-toolbar');
        headerRow.style.marginTop = '0';

        const titleWrap = createEl('div');
        const title = createEl('h2', 'section-title', 'Ψηφιακό Γραφείο Προσκυνητή');
        title.style.marginTop = '0';
        title.style.marginBottom = '0.25rem';
        const disclaimer = createEl(
            'p',
            'muted-sub',
            'Ενδεικτικός οδηγός προετοιμασίας και οργάνωσης προσκυνήματος. Δεν πραγματοποιούνται αυτόματες κρατήσεις Διαμονητηρίου ή φιλοξενίας.'
        );
        titleWrap.appendChild(title);
        titleWrap.appendChild(disclaimer);

        const authControls = createEl('div', 'cal-controls-group');
        const saveBtn = createEl(
            'button',
            'btn-ecclesiastical',
            isSignedIn ? 'Αποθήκευση' : 'Αποθήκευση (Σύνδεση Google)'
        );
        saveBtn.type = 'button';
        const resetBtn = createEl('button', 'control-btn', 'Επαναφορά');
        resetBtn.type = 'button';
        authControls.appendChild(saveBtn);
        authControls.appendChild(resetBtn);

        headerRow.appendChild(titleWrap);
        headerRow.appendChild(authControls);
        root.appendChild(headerRow);

        const statusNote = createEl(
            'p',
            'live-note',
            isSignedIn
                ? 'Συνδεδεμένος λογαριασμός: οι αλλαγές αποθηκεύονται αυτόματα στο Προσκυνητάρι σας.'
                : 'Λειτουργία επισκέπτη: το check-list λειτουργεί διαδραστικά στη συνεδρία. Συνδεθείτε με Google για μόνιμη αποθήκευση.'
        );
        statusNote.setAttribute('aria-live', 'polite');
        root.appendChild(statusNote);

        // 2. Visit Profile Section
        const profileHeading = createEl('h3', 'section-title', '1. Προφίλ Επίσκεψης');
        profileHeading.style.fontSize = '1.15rem';
        root.appendChild(profileHeading);

        const row1 = createEl('div', 'bm-form-row');
        const visitSel = makeSelect([
            { value: 'first', label: 'Πρώτη επίσκεψη' },
            { value: 'repeat', label: 'Επανάληψη επίσκεψης' }
        ], state.visitType, 'Είδος επίσκεψης');

        const partySel = makeSelect([
            { value: 'solo', label: 'Μεμονωμένος προσκυνητής' },
            { value: 'group', label: 'Συντροφιά / Ομάδα' }
        ], state.partyType, 'Σύνθεση');

        const portSel = makeSelect([
            { value: 'ouranoupoli', label: 'Ουρανούπολη (προς Δάφνη / Δυτική πλευρά)' },
            { value: 'ierissos', label: 'Ιερισσός (προς Ανατολική πλευρά)' }
        ], state.port, 'Λιμένας εισόδου');

        row1.appendChild(makeField('Είδος επίσκεψης', visitSel, 'pgVisitType'));
        row1.appendChild(makeField('Σύνθεση', partySel, 'pgPartyType'));
        row1.appendChild(makeField('Λιμένας εισόδου', portSel, 'pgPort'));
        root.appendChild(row1);

        const row2 = createEl('div', 'bm-form-row');
        const placeSel = buildPlaceSelect(places, state.monasteryId);
        const dateInp = createEl('input', 'cal-date-input');
        dateInp.type = 'date';
        dateInp.value = state.arrivalDate;
        const nightsSel = makeSelect([
            { value: '1', label: '1 διανυκτέρευση (ενδεικτικά)' },
            { value: '2', label: '2 διανυκτερεύσεις (ενδεικτικά)' },
            { value: '3', label: '3 διανυκτερεύσεις (4 ημέρες · τυπική διάρκεια Γενικού Διαμονητηρίου)' },
            { value: '4', label: '4 διανυκτερεύσεις (απαιτεί παράταση στις Καρυές)' }
        ], String(state.nights), 'Διανυκτερεύσεις');

        row2.appendChild(makeField('Μονή / Σκήτη προορισμού', placeSel, 'pgMonastery'));
        row2.appendChild(makeField('Ημερομηνία άφιξης (ενδεικτικά)', dateInp, 'pgArrivalDate'));
        row2.appendChild(makeField('Διανυκτερεύσεις (ενδεικτικά)', nightsSel, 'pgNights'));

        let countInp = null;
        if (state.partyType === 'group') {
            countInp = createEl('input', 'cal-date-input');
            countInp.type = 'number';
            countInp.min = '2';
            countInp.max = '20';
            countInp.value = String(state.partyCount);
            row2.appendChild(makeField('Πλήθος ατόμων', countInp, 'pgPartyCount'));
        }
        root.appendChild(row2);

        // Selected monastery contact summary card
        if (selectedPlace) {
            const contactBox = createEl('div', 'hub-card');
            contactBox.style.marginTop = '0.9rem';
            const kicker = createEl('div', 'hub-card-kicker', 'Επιλεγμένος Προορισμός');
            const nameEl = createEl('h3', null, selectedPlace.rank ? `${selectedPlace.rank} · ${selectedPlace.name}` : selectedPlace.name);
            nameEl.style.margin = '0.2rem 0';
            const descEl = createEl('p', 'muted-sub', selectedPlace.desc || '');
            const contactLine = createEl('p');
            contactLine.style.margin = '0.45rem 0 0';
            if (selectedPlace.telephone) {
                const telA = createEl('a', 'hub-card-link', `Τηλ.: ${selectedPlace.telephone}`);
                telA.href = `tel:${selectedPlace.telephone}`;
                contactLine.appendChild(telA);
            }
            if (selectedPlace.email) {
                if (selectedPlace.telephone) contactLine.appendChild(document.createTextNode('  ·  '));
                const mailA = createEl('a', 'hub-card-link', `Email: ${selectedPlace.email}`);
                mailA.href = `mailto:${selectedPlace.email}`;
                contactLine.appendChild(mailA);
            } else {
                if (selectedPlace.telephone) contactLine.appendChild(document.createTextNode('  ·  '));
                contactLine.appendChild(createEl('span', 'muted-sub', 'Δεν διατίθεται email (επικοινωνία τηλεφωνικά).'));
            }
            contactBox.appendChild(kicker);
            contactBox.appendChild(nameEl);
            if (selectedPlace.desc) contactBox.appendChild(descEl);
            contactBox.appendChild(contactLine);
            root.appendChild(contactBox);
        }

        // 3. Interactive 5-Stage Checklist
        const doneCount = computeProgress(state.stages);
        const checkHeader = createEl('div', 'cal-toolbar');
        const checkTitle = createEl('h3', 'section-title', '2. Διαδραστικό Check-list 5 Σταδίων');
        checkTitle.style.fontSize = '1.15rem';
        checkTitle.style.margin = '0';
        const progressBadge = createEl('span', 'muted-sub', `Πρόοδος: ${doneCount} / 5 στάδια επιβεβαιωμένα`);
        checkHeader.appendChild(checkTitle);
        checkHeader.appendChild(progressBadge);
        root.appendChild(checkHeader);

        const stagesGrid = createEl('div', 'hub-grid');

        // Stage 1: Dates & Calendar
        const s1 = createEl('div', 'hub-card');
        s1.appendChild(createEl('div', 'hub-card-kicker', 'Στάδιο 1 από 5'));
        s1.appendChild(createEl('h4', null, 'Επιλογή ημερομηνιών & έλεγχος εορτολογίου'));
        s1.appendChild(createEl(
            'p',
            'muted-sub',
            state.visitType === 'first'
                ? 'Στο Άγιον Όρος ισχύει το Ιουλιανό ημερολόγιο (+13 ημέρες διαφορά). Ελέγξτε μεγάλες εορτές και νηστείες πριν κλείσετε ημερομηνία.'
                : 'Ελέγξτε τις αθωνικές εορτές, πανηγύρεις της Μονής και τυχόν ιδιαιτερότητες νηστείας για τις ημερομηνίες σας.'
        ));
        const s1Actions = createEl('div', 'cal-controls-group');
        s1Actions.style.marginTop = '0.5rem';
        const calLink = createEl('a', 'btn-ecclesiastical secondary', 'Ημερολόγιο & Εορτολόγιο →');
        calLink.href = relToRoot('imerologio/index.html');
        const s1ChkLabel = createEl('label', 'muted-sub');
        s1ChkLabel.style.display = 'inline-flex';
        s1ChkLabel.style.alignItems = 'center';
        s1ChkLabel.style.gap = '0.4rem';
        const s1Chk = createEl('input');
        s1Chk.type = 'checkbox';
        s1Chk.checked = state.stages.datesChecked;
        s1ChkLabel.appendChild(s1Chk);
        s1ChkLabel.appendChild(document.createTextNode('Ολοκληρώθηκε'));
        s1Actions.appendChild(calLink);
        s1Actions.appendChild(s1ChkLabel);
        s1.appendChild(s1Actions);
        stagesGrid.appendChild(s1);

        // Stage 2: Diamonitirio
        const s2 = createEl('div', 'hub-card');
        s2.appendChild(createEl('div', 'hub-card-kicker', 'Στάδιο 2 από 5'));
        s2.appendChild(createEl('h4', null, 'Αίτηση Διαμονητηρίου (Γραφείο Προσκυνητών)'));
        const pickupOffice = state.port === 'ierissos'
            ? 'Γραφείο Προσκυνητών Ιερισσού (ανατολική πλευρά)'
            : 'Γραφείο Προσκυνητών Ουρανούπολης (δυτική πλευρά / Δάφνη)';
        s2.appendChild(createEl(
            'p',
            'muted-sub',
            state.partyType === 'group'
                ? `Απαιτείται αίτηση για κάθε μέλος της συντροφιάς ξεχωριστά. Το Γενικό Διαμονητήριο ισχύει για 4 ημέρες / 3 διανυκτερεύσεις (παράταση 4ης νύχτας μόνο στις Καρυές), ενώ το Ειδικό Διαμονητήριο εκδίδεται κατόπιν έγκρισης συγκεκριμένης Μονής/Σκήτης και ισχύει μόνο για αυτήν. Αυτοπρόσωπη παραλαβή στο ${pickupOffice}.`
                : `Υποβάλετε εγκαίρως αίτηση. Το Γενικό Διαμονητήριο (Γραφείο Προσκυνητών) ισχύει για 4 ημέρες / 3 διανυκτερεύσεις (παράταση 4ης νύχτας μόνο στις Καρυές)· το Ειδικό Διαμονητήριο εκδίδεται μέσω συγκεκριμένης Μονής/Σκήτης και ισχύει μόνο για αυτήν. Αυτοπρόσωπη παραλαβή την ημέρα εισόδου στο ${pickupOffice}.`
        ));
        if (state.nights === 4) {
            s2.appendChild(createEl('p', 'live-note', 'Σημείωση: Έχετε επιλέξει 4 διανυκτερεύσεις — το Γενικό Διαμονητήριο καλύπτει 4 ημέρες / 3 διανυκτερεύσεις· για 4η διανυκτέρευση απαιτείται παράταση στις Καρυές.'));
        }
        const s2Sel = makeSelect([
            { value: 'not_submitted', label: 'Κατάσταση: Δεν υποβλήθηκε' },
            { value: 'submitted', label: 'Κατάσταση: Υποβλήθηκε' },
            { value: 'confirmed', label: 'Κατάσταση: Επιβεβαιώθηκε' }
        ], state.stages.diamonitirio, 'Κατάσταση Διαμονητηρίου');
        s2Sel.style.marginTop = '0.5rem';
        s2.appendChild(s2Sel);
        stagesGrid.appendChild(s2);

        // Stage 3: Monastery Hospitality
        const s3 = createEl('div', 'hub-card');
        s3.appendChild(createEl('div', 'hub-card-kicker', 'Στάδιο 3 από 5'));
        s3.appendChild(createEl('h4', null, 'Επικοινωνία φιλοξενίας με τη Μονή'));
        const s3Info = selectedPlace
            ? `Προορισμός: ${selectedPlace.name}. ${selectedPlace.telephone ? 'Τηλ.: ' + selectedPlace.telephone : ''}${selectedPlace.email ? ' · Email: ' + selectedPlace.email : ' · Χωρίς email (τηλεφωνικά)'}.`
            : 'Επιλέξτε Μονή προορισμού παραπάνω για να δείτε τα στοιχεία επικοινωνίας.';
        s3.appendChild(createEl('p', 'muted-sub', s3Info));
        if (state.partyType === 'group') {
            s3.appendChild(createEl('p', 'muted-sub', `Για συντροφιά ${state.partyCount} ατόμων, επιβεβαιώστε έγκαιρα τη διαθεσιμότητα στο αρχονταρίκι.`));
        }
        const s3Sel = makeSelect([
            { value: 'not_requested', label: 'Κατάσταση: Δεν ζητήθηκε' },
            { value: 'requested', label: 'Κατάσταση: Ζητήθηκε' },
            { value: 'confirmed', label: 'Κατάσταση: Επιβεβαιώθηκε' }
        ], state.stages.hospitality, 'Κατάσταση φιλοξενίας');
        s3Sel.style.marginTop = '0.5rem';
        s3.appendChild(s3Sel);
        stagesGrid.appendChild(s3);

        // Stage 4: Transport
        const s4 = createEl('div', 'hub-card');
        s4.appendChild(createEl('div', 'hub-card-kicker', 'Στάδιο 4 από 5'));
        s4.appendChild(createEl('h4', null, 'Οργάνωση μετακίνησης'));
        s4.appendChild(createEl(
            'p',
            'muted-sub',
            state.port === 'ierissos'
                ? 'Άφιξη στην Ιερισσό, παραλαβή Διαμονητηρίου από το Γραφείο Προσκυνητών Ιερισσού και αναχώρηση με πλοίο προς τα λιμάνια της ανατολικής πλευράς (τα δρομολόγια επηρεάζονται από τον καιρό).'
                : 'Άφιξη στην Ουρανούπολη, παραλαβή Διαμονητηρίου από το Γραφείο Προσκυνητών Ουρανούπολης και επιβίβαση στο πλοίο προς Δάφνη / δυτικές μονές.'
        ));
        const s4Actions = createEl('div', 'cal-controls-group');
        s4Actions.style.marginTop = '0.5rem';
        const mapLink = createEl('a', 'btn-ecclesiastical secondary', 'Θέση & Χάρτης Μονών →');
        mapLink.href = relToRoot('topothesia/index.html');
        const s4ChkLabel = createEl('label', 'muted-sub');
        s4ChkLabel.style.display = 'inline-flex';
        s4ChkLabel.style.alignItems = 'center';
        s4ChkLabel.style.gap = '0.4rem';
        const s4Chk = createEl('input');
        s4Chk.type = 'checkbox';
        s4Chk.checked = state.stages.transportReady;
        s4ChkLabel.appendChild(s4Chk);
        s4ChkLabel.appendChild(document.createTextNode('Οργανώθηκε'));
        s4Actions.appendChild(mapLink);
        s4Actions.appendChild(s4ChkLabel);
        s4.appendChild(s4Actions);
        stagesGrid.appendChild(s4);

        // Stage 5: Packing & Preparation
        const s5 = createEl('div', 'hub-card');
        s5.appendChild(createEl('div', 'hub-card-kicker', 'Στάδιο 5 από 5'));
        s5.appendChild(createEl('h4', null, 'Προετοιμασία αναχώρησης'));
        s5.appendChild(createEl(
            'p',
            'muted-sub',
            'Έγκυρο έγγραφο ταυτοποίησης (ταυτότητα ή διαβατήριο κατά την παραλαβή του Διαμονητηρίου — δεν συλλέγονται αριθμοί εγγράφων εδώ), ευπρεπής ενδυμασία (μακριά παντελόνια, κλειστά παπούτσια), φακός και βασικά είδη.'
        ));
        const s5ChkLabel = createEl('label', 'muted-sub');
        s5ChkLabel.style.display = 'inline-flex';
        s5ChkLabel.style.alignItems = 'center';
        s5ChkLabel.style.gap = '0.4rem';
        s5ChkLabel.style.marginTop = '0.5rem';
        const s5Chk = createEl('input');
        s5Chk.type = 'checkbox';
        s5Chk.checked = state.stages.packingReady;
        s5ChkLabel.appendChild(s5Chk);
        s5ChkLabel.appendChild(document.createTextNode('Έτοιμος για αναχώρηση'));
        s5.appendChild(s5ChkLabel);
        stagesGrid.appendChild(s5);

        root.appendChild(stagesGrid);

        // 4. Hospitality Email Template Generator
        const emailHeader = createEl('div', 'cal-toolbar');
        const emailTitle = createEl('h3', 'section-title', '3. Γεννήτρια Προτύπου Μηνύματος Φιλοξενίας');
        emailTitle.style.fontSize = '1.15rem';
        emailTitle.style.margin = '0';
        const langSel = makeSelect([
            { value: 'el', label: 'Γλώσσα προτύπου: Ελληνικά' },
            { value: 'en', label: 'Γλώσσα προτύπου: English' }
        ], state.emailLang, 'Γλώσσα προτύπου μηνύματος');
        emailHeader.appendChild(emailTitle);
        emailHeader.appendChild(langSel);
        root.appendChild(emailHeader);

        root.appendChild(createEl(
            'p',
            'muted-sub',
            'Το πρότυπο περιλαμβάνει μόνο ημερομηνίες, πλήθος ατόμων και λιμένα εισόδου (χωρίς ΑΔΤ, διαβατήριο ή διεύθυνση).'
        ));

        const tpl = buildEmailTemplate(state, selectedPlace);
        const fullPreview = `Θέμα: ${tpl.subject}\n\n${tpl.body}`;

        const previewArea = createEl('textarea');
        previewArea.readOnly = true;
        previewArea.rows = 10;
        previewArea.value = fullPreview;
        previewArea.setAttribute('aria-label', 'Πρότυπο μηνύματος φιλοξενίας');
        previewArea.style.width = '100%';
        previewArea.style.marginTop = '0.5rem';
        previewArea.style.padding = '0.75rem';
        previewArea.style.borderRadius = 'var(--radius-card)';
        previewArea.style.border = '1px solid var(--color-border)';
        previewArea.style.background = 'var(--color-bg)';
        previewArea.style.color = 'var(--color-text)';
        previewArea.style.fontFamily = 'var(--font-sans)';
        previewArea.style.fontSize = '0.88rem';
        previewArea.style.resize = 'vertical';
        root.appendChild(previewArea);

        const emailActions = createEl('div', 'cal-controls-group');
        emailActions.style.marginTop = '0.75rem';

        if (selectedPlace && selectedPlace.email) {
            const mailtoBtn = createEl('a', 'btn-ecclesiastical', 'Άνοιγμα σε Email (mailto)');
            mailtoBtn.href = `mailto:${encodeURIComponent(selectedPlace.email)}?subject=${encodeURIComponent(tpl.subject)}&body=${encodeURIComponent(tpl.body)}`;
            emailActions.appendChild(mailtoBtn);
        } else {
            const noEmailNote = createEl('span', 'muted-sub', 'Η επιλεγμένη Μονή/Σκήτη δεν διαθέτει καταχωρημένο email — επικοινωνήστε τηλεφωνικά.');
            emailActions.appendChild(noEmailNote);
        }

        const copyBtn = createEl('button', 'btn-ecclesiastical secondary', 'Αντιγραφή Κειμένου');
        copyBtn.type = 'button';
        copyBtn.addEventListener('click', () => copyText(fullPreview, copyBtn));
        emailActions.appendChild(copyBtn);

        root.appendChild(emailActions);

        // Event wiring
        function applyUpdate(mutator) {
            const next = loadState();
            mutator(next);
            persistState(next, false);
            renderApp(root, places);
        }

        visitSel.addEventListener('change', () => applyUpdate((s) => { s.visitType = visitSel.value; }));
        partySel.addEventListener('change', () => applyUpdate((s) => { s.partyType = partySel.value; }));
        portSel.addEventListener('change', () => applyUpdate((s) => { s.port = portSel.value; }));
        placeSel.addEventListener('change', () => applyUpdate((s) => { s.monasteryId = placeSel.value; }));
        dateInp.addEventListener('change', () => applyUpdate((s) => { s.arrivalDate = dateInp.value; }));
        nightsSel.addEventListener('change', () => applyUpdate((s) => { s.nights = parseInt(nightsSel.value, 10) || 2; }));
        if (countInp) {
            countInp.addEventListener('change', () => applyUpdate((s) => {
                s.partyCount = Math.max(2, Math.min(20, parseInt(countInp.value, 10) || 2));
            }));
        }

        s1Chk.addEventListener('change', () => applyUpdate((s) => { s.stages.datesChecked = s1Chk.checked; }));
        s2Sel.addEventListener('change', () => applyUpdate((s) => { s.stages.diamonitirio = s2Sel.value; }));
        s3Sel.addEventListener('change', () => applyUpdate((s) => { s.stages.hospitality = s3Sel.value; }));
        s4Chk.addEventListener('change', () => applyUpdate((s) => { s.stages.transportReady = s4Chk.checked; }));
        s5Chk.addEventListener('change', () => applyUpdate((s) => { s.stages.packingReady = s5Chk.checked; }));
        langSel.addEventListener('change', () => applyUpdate((s) => { s.emailLang = langSel.value; }));

        saveBtn.addEventListener('click', () => {
            const res = persistState(loadState(), true);
            if (res && res.ok) {
                statusNote.textContent = 'Αποθηκεύτηκε στον λογαριασμό σας.';
            }
        });

        resetBtn.addEventListener('click', () => {
            const fresh = defaultState();
            persistState(fresh, false);
            renderApp(root, places);
        });
    }

    function unmountPilgrimOffice() {
        mountToken++;
        if (typeof unsubAuth === 'function') {
            try { unsubAuth(); } catch (e) {}
            unsubAuth = null;
        }
    }

    function mountPilgrimOffice() {
        const root = document.getElementById('pilgrimOfficeApp');
        if (!root) return;
        const myToken = ++mountToken;

        const acc = getAccount();
        if (acc && !unsubAuth && typeof acc.subscribe === 'function') {
            unsubAuth = acc.subscribe(() => {
                if (myToken !== mountToken) return;
                const activeRoot = document.getElementById('pilgrimOfficeApp');
                if (activeRoot && placesCache) renderApp(activeRoot, placesCache);
            });
        }

        loadPlaces()
            .then((places) => {
                if (myToken !== mountToken) return;
                const activeRoot = document.getElementById('pilgrimOfficeApp');
                if (activeRoot) renderApp(activeRoot, places);
            })
            .catch(() => {
                if (myToken !== mountToken) return;
                root.innerHTML = '';
                const title = createEl('h2', 'section-title', 'Ψηφιακό Γραφείο Προσκυνητή');
                title.style.marginTop = '0';
                root.appendChild(title);
                root.appendChild(createEl('p', 'live-note', 'Δεν ήταν δυνατή η φόρτωση των στοιχείων Μονών.'));
                const retry = createEl('button', 'btn-ecclesiastical secondary', 'Επανάληψη φόρτωσης');
                retry.type = 'button';
                retry.addEventListener('click', mountPilgrimOffice);
                root.appendChild(retry);
            });
    }

    if (window.AthosPageNav) {
        window.AthosPageNav.onMount('athos-guide', mountPilgrimOffice);
        window.AthosPageNav.onUnmount?.('athos-guide', unmountPilgrimOffice);
    } else {
        (window.__ATHOS_MOUNTS = window.__ATHOS_MOUNTS || []).push(['athos-guide', mountPilgrimOffice]);
        (window.__ATHOS_UNMOUNTS = window.__ATHOS_UNMOUNTS || []).push(['athos-guide', unmountPilgrimOffice]);
    }
})();
