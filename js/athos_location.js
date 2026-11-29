/* ===== Τοποθεσία (GPS/Χειροκίνητα), Χάρτης Leaflet, Ορθόδοξοι Ναοί (Overpass), Πυξίδα, GPX, Wikimedia, Speech & QR ===== */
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

    function relToRoot(path) {
        return (document.body?.dataset.siteRoot || './') + path.replace(/^\/+/, '');
    }

    // Haversine straight-line distance in km + forward azimuth bearing in degrees (0..360)
    function haversineKm(lat1, lon1, lat2, lon2) {
        const R = 6371;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) ** 2
            + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
        return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    function bearingDeg(lat1, lon1, lat2, lon2) {
        const y = Math.sin((lon2 - lon1) * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180);
        const x = Math.cos(lat1 * Math.PI / 180) * Math.sin(lat2 * Math.PI / 180)
            - Math.sin(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.cos((lon2 - lon1) * Math.PI / 180);
        return ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360;
    }

    function bearingLabel(deg) {
        const dirs = ['Β', 'ΒΑ', 'Α', 'ΝΑ', 'Ν', 'ΝΔ', 'Δ', 'ΒΔ'];
        return dirs[Math.round(deg / 45) % 8];
    }

    function mapsDirUrl(lat, lon) {
        return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lon}`)}`;
    }

    // ===== 1. Greek Web Speech Synthesis Accessibility Bar =====
    function initSpeechAccessibility() {
        const host = qs('#speechReaderBar');
        const targetEl = qs('#readingsContainer') || qs('.editorial-prose') || qs('.reading-card') || qs('main');
        if (!host || !targetEl) return;

        if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
            host.textContent = 'Η συνθετική ακουστική ανάγνωση δεν υποστηρίζεται από αυτόν τον browser.';
            return;
        }

        const playBtn = createEl('button', 'control-btn', 'Ακρόαση Κειμένου 🔊');
        const pauseBtn = createEl('button', 'control-btn', 'Παύση');
        const stopBtn = createEl('button', 'control-btn', 'Διακοπή');
        const rateSel = document.createElement('select');
        rateSel.className = 'cal-select';
        rateSel.setAttribute('aria-label', 'Ταχύτητα ανάγνωσης');
        [['0.85', '0.85×'], ['1.0', '1.0×'], ['1.25', '1.25×']].forEach(([v, lbl]) => {
            const opt = new Option(`Ταχύτητα ${lbl}`, v, v === '1.0', v === '1.0');
            rateSel.append(opt);
        });
        const note = createEl('span', 'muted-sub', 'Συνθετική φωνή browser (Web Speech API) — η διαθεσιμότητα ελληνικής φωνής εξαρτάται από τη συσκευή.');
        pauseBtn.disabled = true;
        stopBtn.disabled = true;

        host.replaceChildren(playBtn, pauseBtn, stopBtn, rateSel, note);

        function extractText() {
            return (targetEl.innerText || targetEl.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 4500);
        }

        playBtn.addEventListener('click', () => {
            const synth = window.speechSynthesis;
            if (synth.paused) {
                synth.resume();
                pauseBtn.textContent = 'Παύση';
                return;
            }
            synth.cancel();
            const txt = extractText();
            if (!txt) return;
            const utt = new SpeechSynthesisUtterance(txt);
            utt.lang = document.documentElement.lang === 'en' ? 'en-US' : 'el-GR';
            utt.rate = parseFloat(rateSel.value || '1.0');
            const voices = synth.getVoices ? synth.getVoices() : [];
            const matchV = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(utt.lang.slice(0, 2)));
            if (matchV) utt.voice = matchV;
            utt.onstart = () => { pauseBtn.disabled = false; stopBtn.disabled = false; };
            utt.onend = () => { pauseBtn.disabled = true; stopBtn.disabled = true; pauseBtn.textContent = 'Παύση'; };
            utt.onerror = () => { pauseBtn.disabled = true; stopBtn.disabled = true; };
            synth.speak(utt);
        });

        pauseBtn.addEventListener('click', () => {
            const synth = window.speechSynthesis;
            if (synth.paused) { synth.resume(); pauseBtn.textContent = 'Παύση'; }
            else if (synth.speaking) { synth.pause(); pauseBtn.textContent = 'Συνέχιση'; }
        });

        stopBtn.addEventListener('click', () => {
            window.speechSynthesis.cancel();
            pauseBtn.disabled = true;
            stopBtn.disabled = true;
            pauseBtn.textContent = 'Παύση';
        });

        window.addEventListener('pagehide', () => window.speechSynthesis.cancel());
    }

    // ===== 2. QR SVG Rendering & Print / Download ([data-qr-host]) =====
    function initQrHosts() {
        if (!window.AthosQR) return;
        document.querySelectorAll('[data-qr-host]').forEach((host) => {
            if (host.dataset.qrRendered === '1') return;
            host.dataset.qrRendered = '1';
            const rawUrl = host.dataset.qrUrl || window.location.href;
            let fullUrl = rawUrl;
            try {
                const u = new URL(rawUrl, 'https://fyleas.github.io/');
                fullUrl = u.hostname === '127.0.0.1' ? `https://fyleas.github.io${u.pathname}` : u.href;
            } catch (e) {}

            const svg = window.AthosQR.createSvg(fullUrl, Number(host.dataset.qrSize || 148));
            const wrap = createEl('div', 'qr-card-inner');
            const lbl = createEl('p', 'muted-sub', `QR: ${fullUrl}`);
            const dl = createEl('button', 'control-btn mini-save-btn', 'Λήψη QR (SVG)');
            dl.type = 'button';
            dl.addEventListener('click', () => {
                const xml = new XMLSerializer().serializeToString(svg);
                const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = `qr-${host.dataset.qrSlug || 'athos'}.svg`;
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 1200);
            });
            wrap.append(svg, lbl, dl);
            host.append(wrap);
        });
    }

    // ===== 3. Interactive Location, Map (Leaflet), Nearby Churches (Overpass), Compass & GPX (/topothesia/) =====
    function initLocationPlatform() {
        const app = qs('#locationApp');
        if (!app) return;

        const MY_MAP_KEY = 'athos-my-map-v1'; // { visited: [], want: [] } (strictly local unless user chooses)
        const regionSel = qs('#locRegionSelect');
        const gpsBtn = qs('#locGpsBtn');
        const statusEl = qs('#locStatus');
        const contextBox = qs('#locContextBox');
        const nearbyList = qs('#locNearbyGrid');
        const churchStatus = qs('#churchStatus');
        const churchList = qs('#churchResults');
        const churchRadius = qs('#churchRadius');
        const churchSearchBtn = qs('#churchSearchBtn');
        const compassSel = qs('#compassTargetSel');
        const compassOut = qs('#compassOutput');
        const compassNeedle = qs('#compassNeedle');
        const compassSensorBtn = qs('#compassSensorBtn');
        const wakeLockBtn = qs('#wakeLockBtn');
        const walkStartBtn = qs('#walkStartBtn');
        const walkStopBtn = qs('#walkStopBtn');
        const gpxFileIn = qs('#gpxFileIn');
        const gpxStatsEl = qs('#gpxStats');
        const gpxElevSvg = qs('#gpxElevationSvg');
        const wikiBtn = qs('#wikiGeoBtn');
        const wikiOut = qs('#wikiGeoResults');
        const weatherGeoBtn = qs('#locWeatherBtn');
        const weatherGeoOut = qs('#locWeatherOut');
        const planBox = qs('#locPlanBox');

        const placesData = window.ATHOS_PLACES?.places || [];
        let activePos = { lat: 40.2572, lon: 24.2450, label: 'Καρυές (Άγιον Όρος)', source: 'manual', accuracy: null, ts: null };
        let focusedPlaceId = '';
        try {
            const pq = new URLSearchParams(window.location.search).get('place');
            if (pq && placesData.some((p) => p.id === pq)) focusedPlaceId = pq;
        } catch (e) {}
        let mapObj = null;
        let markersLayer = null;
        let planLayer = null;
        let churchesLayer = null;
        let gpxLayer = null;
        let userMarker = null;
        let watchId = null;
        let wakeLockRef = null;
        let leafletLoaded = false;

        function readMyMapState() {
            try {
                const d = window.AthosAccount
                    ? window.AthosAccount.readKey(MY_MAP_KEY, null)
                    : JSON.parse(localStorage.getItem(MY_MAP_KEY) || 'null');
                if (d && typeof d === 'object') return { visited: Array.isArray(d.visited) ? d.visited : [], want: Array.isArray(d.want) ? d.want : [] };
            } catch (e) {}
            return { visited: [], want: [] };
        }

        function saveMyMapState(st) {
            if (window.AthosAccount) window.AthosAccount.writeKey(MY_MAP_KEY, st, 'follows');
            else ctx.safeStorageSet(MY_MAP_KEY, JSON.stringify(st));
        }

        function classifyZone(lat, lon) {
            const dAthos = haversineKm(lat, lon, 40.24, 24.25);
            const dOur = haversineKm(lat, lon, 40.3261, 23.9806);
            const dDafni = haversineKm(lat, lon, 40.2144, 24.2194);
            if (dDafni <= 3) return { id: 'port-dafni', title: 'Περιοχή Λιμένα Δάφνης', note: 'Βρίσκεστε κοντά στον κύριο λιμένα του Αγίου Όρους (ενδεικτικά βάσει συντεταγμένων). Ελέγξτε δρομολόγια Αγιορείτικων Γραμμών και θαλάσσια πρόγνωση.' };
            if (dOur <= 5) return { id: 'port-ouranoupoli', title: 'Περιοχή Ουρανούπολης', note: 'Βρίσκεστε στην πύλη αναχώρησης (Ουρανούπολη) — Γραφείο Προσκυνητών για Διαμονητήριο, δρομολόγια πλοίων και καιρός.' };
            if (dAthos <= 24) return { id: 'athos', title: 'Αθωνική Χερσόνησος (προσεγγιστικά)', note: 'Η γεωγραφική ένδειξη δεν αποτελεί άδεια εισόδου. Δείτε κοντινές Ιερές Μονές (ευθεία απόσταση), τηλέφωνα φιλοξενίας και πυξίδα προσανατολισμού.' };
            if (lat >= 34.5 && lat <= 42.0 && lon >= 19.0 && lon <= 29.8) return { id: 'greece', title: 'Ελλάδα (εκτός Άθωνα)', note: 'Αναζητήστε κοντινούς Ορθόδοξους Ναούς, βυζαντινά μνημεία, ώρα Άθωνα και προετοιμασία προσκυνήματος.' };
            return { id: 'abroad', title: 'Διεθνής τοποθεσία (Εκτός Ελλάδος)', note: 'Εμφανίζεται η τοπική ώρα & δύση ηλίου σας σε σύγκριση με την Αθωνική Βυζαντινή Ώρα — το ημερολόγιο παραμένει δική σας επιλογή.' };
        }

        async function ensureLeaflet() {
            if (leafletLoaded && window.L) return true;
            try {
                if (!qs('#leafletCss')) {
                    const link = document.createElement('link');
                    link.id = 'leafletCss';
                    link.rel = 'stylesheet';
                    link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
                    document.head.append(link);
                }
                await new Promise((res, rej) => {
                    if (window.L) { res(); return; }
                    const s = document.createElement('script');
                    s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
                    s.onload = res;
                    s.onerror = rej;
                    document.body.append(s);
                });
                leafletLoaded = true;
                return true;
            } catch (e) {
                return false;
            }
        }

        async function renderMap() {
            const mapDiv = qs('#athosLeafletMap');
            if (!mapDiv) return;
            const ok = await ensureLeaflet();
            if (!ok || !window.L) {
                mapDiv.textContent = 'Ο διαδραστικός χάρτης Leaflet δεν φορτώθηκε (εκτός σύνδεσης) — χρησιμοποιήστε τον προσβάσιμο κατάλογο σημείων παρακάτω.';
                return;
            }
            if (!mapObj) {
                const startTarget = focusedPlaceId ? placesData.find((p) => p.id === focusedPlaceId) : null;
                mapObj = window.L.map(mapDiv).setView([startTarget ? startTarget.lat : activePos.lat, startTarget ? startTarget.lon : activePos.lon], startTarget ? 12 : 11);
                window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                    maxZoom: 18,
                    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>'
                }).addTo(mapObj);
                markersLayer = window.L.layerGroup().addTo(mapObj);
                planLayer = window.L.layerGroup().addTo(mapObj);
                churchesLayer = window.L.layerGroup().addTo(mapObj);
                gpxLayer = window.L.layerGroup().addTo(mapObj);
            } else {
                mapObj.setView([activePos.lat, activePos.lon], mapObj.getZoom());
            }

            markersLayer.clearLayers();
            if (planLayer) planLayer.clearLayers();
            const myMap = readMyMapState();
            const plan = window.AthosPlan ? window.AthosPlan.getPlan() : { placeIds: [] };
            const plannedIds = new Set(plan.placeIds || []);
            const plannedPts = [];

            placesData.forEach((pl) => {
                const isVisited = myMap.visited.includes(pl.id);
                const isWant = myMap.want.includes(pl.id);
                const isPlanned = plannedIds.has(pl.id);
                const isFocused = focusedPlaceId === pl.id;
                if (isPlanned) plannedPts.push([pl.lat, pl.lon]);
                const color = isVisited ? '#5cb85c' : (isPlanned ? '#d4b36c' : (isWant ? '#e0ca92' : '#9e3942'));
                const m = window.L.circleMarker([pl.lat, pl.lon], {
                    radius: isFocused ? 10 : (isPlanned ? 9 : (pl.kind === 'monastery' ? 7 : 5)),
                    color: isFocused ? '#ffffff' : (isPlanned ? '#fff4d2' : '#17130f'),
                    weight: isFocused || isPlanned ? 2.5 : 1.5,
                    fillColor: color,
                    fillOpacity: 0.92
                });
                const badge = isPlanned ? ' · [Στο Προσκύνημά μου]' : '';
                m.bindPopup(`<strong>${pl.name}${badge}</strong><br>${pl.desc || ''}<br><a href="${relToRoot(pl.url)}">Σελίδα →</a> · <a href="${mapsDirUrl(pl.lat, pl.lon)}" target="_blank" rel="noopener noreferrer">Οδηγίες Maps ↗</a>`);
                m.addTo(markersLayer);
                if (isFocused) m.openPopup();
            });

            if (planLayer && plannedPts.length >= 2) {
                window.L.polyline(plannedPts, { color: '#d4b36c', weight: 2.5, dashArray: '6, 6', opacity: 0.85 })
                    .bindPopup('Ενδεικτική ευθεία σύνδεση επιλεγμένων στάσεων προσκυνήματος (δεν αποτελεί μονοπάτι)')
                    .addTo(planLayer);
            }

            if (userMarker) userMarker.remove();
            userMarker = window.L.circleMarker([activePos.lat, activePos.lon], {
                radius: 8, color: '#ffffff', weight: 2, fillColor: '#2563eb', fillOpacity: 0.95
            }).addTo(mapObj).bindPopup(`Επιλεγμένη θέση: ${activePos.label}`);
        }

        function updateLocationView() {
            const zone = classifyZone(activePos.lat, activePos.lon);
            if (statusEl) {
                const accTxt = activePos.accuracy ? ` (ακρίβεια ±${Math.round(activePos.accuracy)} μ.)` : '';
                const srcTxt = activePos.source === 'gps' ? 'GPS συσκευής' : 'Χειροκίνητη επιλογή';
                statusEl.textContent = `Ενεργό σημείο αναφοράς: ${activePos.label} · ${srcTxt}${accTxt} [${activePos.lat.toFixed(4)}, ${activePos.lon.toFixed(4)}]`;
            }

            if (contextBox) {
                contextBox.replaceChildren();
                contextBox.append(createEl('span', 'hub-card-kicker', zone.title));
                contextBox.append(createEl('p', '', zone.note));
                if (focusedPlaceId) {
                    const fPl = placesData.find((p) => p.id === focusedPlaceId);
                    if (fPl) {
                        const fDist = haversineKm(activePos.lat, activePos.lon, fPl.lat, fPl.lon);
                        const fBrg = bearingDeg(activePos.lat, activePos.lon, fPl.lat, fPl.lon);
                        const pFocus = createEl('p', 'fast-main', `Επιλεγμένος προορισμός: ${fPl.name} — ${fDist.toFixed(1)} χλμ (ευθεία γραμμή, ${Math.round(fBrg)}° ${bearingLabel(fBrg)}) από ${activePos.label}.`);
                        pFocus.style.marginTop = '0.35rem';
                        contextBox.append(pFocus);
                    }
                }
                if (window.SunCalc) {
                    const tLoc = window.SunCalc.getTimes(new Date(), activePos.lat, activePos.lon);
                    const nowMs = Date.now();
                    const remMin = Math.max(0, Math.round((tLoc.sunset.getTime() - nowMs) / 60000));
                    const localFmt = new Intl.DateTimeFormat('el-GR', { hour: '2-digit', minute: '2-digit' });
                    contextBox.append(createEl('p', 'muted-sub', `Τοπική ανατολή: ${localFmt.format(tLoc.sunrise)} · Δύση: ${localFmt.format(tLoc.sunset)}${remMin > 0 ? ` · Υπόλοιπο φωτός ~${Math.floor(remMin / 60)}ω ${remMin % 60}λ` : ''}.`));
                }
                const linksRow = createEl('div', 'hero-cta-row');
                linksRow.style.justifyContent = 'flex-start';
                linksRow.style.marginTop = '0.5rem';
                if (focusedPlaceId) {
                    const fPl = placesData.find((p) => p.id === focusedPlaceId);
                    if (fPl && window.AthosPlan) {
                        const onTrip = window.AthosPlan.hasPlace(fPl.id);
                        const tBtn = createEl('button', 'control-btn', onTrip ? 'Στο προσκύνημά μου ✓' : `+ Προσθήκη (${fPl.name}) στο προσκύνημα`);
                        tBtn.type = 'button';
                        tBtn.addEventListener('click', () => {
                            window.AthosPlan.togglePlace(fPl.id, { name: fPl.name });
                        });
                        linksRow.append(tBtn);
                    }
                    if (fPl) {
                        const goMon = createEl('a', 'control-btn', `Σελίδα ${fPl.name} →`);
                        goMon.href = relToRoot(fPl.url);
                        linksRow.append(goMon);
                    }
                }
                if (zone.id.startsWith('port')) {
                    const fa = createEl('a', 'control-btn', 'Αγιορείτικες Γραμμές ↗');
                    fa.href = 'https://www.agioreitikes-grammes.com/'; fa.target = '_blank'; fa.rel = 'noopener noreferrer';
                    const ka = createEl('a', 'control-btn', 'Θαλάσσια Πρόγνωση →');
                    ka.href = relToRoot('kairos/index.html');
                    linksRow.append(fa, ka);
                }
                const dirAll = createEl('a', 'control-btn', 'Οδηγίες Google Maps για το σημείο ↗');
                dirAll.href = mapsDirUrl(activePos.lat, activePos.lon);
                dirAll.target = '_blank'; dirAll.rel = 'noopener noreferrer';
                linksRow.append(dirAll);
                contextBox.append(linksRow);
            }

            // Active Pilgrimage Plan Bridge («Επόμενος προορισμός προγράμματος»)
            if (planBox && window.AthosPlan) {
                const plan = window.AthosPlan.getPlan();
                const selPlaces = window.AthosPlan.getSelectedPlaces();
                const myMapState = readMyMapState();
                planBox.replaceChildren();
                if (!selPlaces.length) {
                    planBox.append(createEl('p', 'live-note', 'Δεν έχετε ενεργές στάσεις προσκυνήματος. Επιλέξτε Μονές στον Σχεδιαστή Προσκυνήματος ή στον Κατάλογο Μονών για να παρακολουθείτε εδώ τον επόμενο προορισμό σας (λειτουργεί και εκτός σύνδεσης).'));
                } else {
                    const dateTxt = plan.arrival ? `${ctx.formatGreekDate(plan.arrival, false)} – ${ctx.formatGreekDate(plan.departure || plan.arrival, false)}` : 'Χωρίς ορισμένες ημερομηνίες';
                    const enriched = selPlaces.map((pl) => ({
                        ...pl,
                        distKm: haversineKm(activePos.lat, activePos.lon, pl.lat, pl.lon),
                        brg: bearingDeg(activePos.lat, activePos.lon, pl.lat, pl.lon),
                        visited: myMapState.visited.includes(pl.id)
                    }));
                    const nextTarget = enriched.filter((x) => !x.visited).sort((a, b) => a.distKm - b.distKm)[0] || enriched[0];
                    planBox.append(createEl('span', 'hub-card-kicker', `Ενεργό Προσκύνημα (${selPlaces.length} στάσεις) · ${dateTxt}`));
                    planBox.append(createEl('h3', '', `Επόμενος προορισμός προγράμματος: ${nextTarget.name}`));
                    planBox.append(createEl('p', 'fast-main', `Ευθεία απόσταση: ${nextTarget.distKm.toFixed(1)} χλμ · Κατεύθυνση ${Math.round(nextTarget.brg)}° (${bearingLabel(nextTarget.brg)})${nextTarget.tel ? ` · Αρχονταρίκι: ${nextTarget.tel}` : ''}`));
                    const stopsWrap = createEl('div', 'hero-cta-row');
                    stopsWrap.style.justifyContent = 'flex-start';
                    stopsWrap.style.marginTop = '0.5rem';
                    enriched.forEach((pl) => {
                        const sBtn = createEl('button', 'control-btn mini-save-btn', `${pl.visited ? '✓ ' : ''}${pl.name} (${pl.distKm.toFixed(1)} χλμ)`);
                        sBtn.type = 'button';
                        sBtn.addEventListener('click', () => {
                            focusedPlaceId = pl.id;
                            if (compassSel) compassSel.value = pl.id;
                            updateLocationView();
                        });
                        stopsWrap.append(sBtn);
                    });
                    const planLink = createEl('a', 'control-btn mini-save-btn', 'Επεξεργασία στον Σχεδιαστή →');
                    planLink.href = relToRoot('proskynima/index.html');
                    stopsWrap.append(planLink);
                    planBox.append(stopsWrap);
                }
            }

            // Sort nearest Athonite verified places by straight-line distance
            if (nearbyList) {
                const myMap = readMyMapState();
                const sorted = placesData.map((pl) => ({
                    ...pl,
                    distKm: haversineKm(activePos.lat, activePos.lon, pl.lat, pl.lon),
                    brg: bearingDeg(activePos.lat, activePos.lon, pl.lat, pl.lon)
                })).sort((a, b) => a.distKm - b.distKm).slice(0, 12);

                nearbyList.replaceChildren();
                sorted.forEach((pl) => {
                    const isVisited = myMap.visited.includes(pl.id);
                    const isWant = myMap.want.includes(pl.id);
                    const card = createEl('article', 'hub-card');
                    card.append(createEl('span', 'hub-card-kicker', `${pl.distKm.toFixed(1)} χλμ (ευθεία γραμμή) · ${Math.round(pl.brg)}° (${bearingLabel(pl.brg)})`));
                    const h3 = document.createElement('h3');
                    const a = createEl('a', '', pl.name);
                    a.href = relToRoot(pl.url);
                    h3.append(a);
                    card.append(h3);
                    if (pl.desc) card.append(createEl('p', 'muted-sub', pl.desc));
                    const row = createEl('div', 'hero-cta-row');
                    row.style.justifyContent = 'flex-start';
                    row.style.marginTop = '0.5rem';

                    const gMaps = createEl('a', 'control-btn mini-save-btn', 'Οδηγίες Maps ↗');
                    gMaps.href = mapsDirUrl(pl.lat, pl.lon);
                    gMaps.target = '_blank'; gMaps.rel = 'noopener noreferrer';

                    const wantBtn = createEl('button', 'control-btn mini-save-btn', isWant ? 'Θέλω ★' : 'Θέλω');
                    wantBtn.type = 'button';
                    wantBtn.addEventListener('click', () => {
                        const st = readMyMapState();
                        st.want = st.want.includes(pl.id) ? st.want.filter((x) => x !== pl.id) : [...st.want, pl.id];
                        saveMyMapState(st);
                        updateLocationView();
                    });

                    const visBtn = createEl('button', 'control-btn mini-save-btn', isVisited ? 'Επισκέφθηκα ✓' : 'Επισκέφθηκα');
                    visBtn.type = 'button';
                    visBtn.addEventListener('click', () => {
                        const st = readMyMapState();
                        st.visited = st.visited.includes(pl.id) ? st.visited.filter((x) => x !== pl.id) : [...st.visited, pl.id];
                        saveMyMapState(st);
                        updateLocationView();
                    });

                    row.append(gMaps, wantBtn, visBtn);
                    card.append(row);
                    nearbyList.append(card);
                });
            }

            updateCompass();
            renderMap();
        }

        function updateCompass(deviceHeadingDeg) {
            if (!compassSel || !compassOut) return;
            const target = placesData.find((p) => p.id === compassSel.value) || placesData[0];
            if (!target) return;
            const dist = haversineKm(activePos.lat, activePos.lon, target.lat, target.lon);
            const brg = bearingDeg(activePos.lat, activePos.lon, target.lat, target.lon);
            const rot = typeof deviceHeadingDeg === 'number' ? ((brg - deviceHeadingDeg + 360) % 360) : brg;
            if (compassNeedle) compassNeedle.style.transform = `rotate(${Math.round(rot)}deg)`;
            compassOut.textContent = `${target.name}: Αζιμούθιο ${Math.round(brg)}° (${bearingLabel(brg)}) · Ευθεία απόσταση ${dist.toFixed(1)} χλμ${typeof deviceHeadingDeg === 'number' ? ` · Πυξίδα συσκευής ${Math.round(deviceHeadingDeg)}°` : ''}. (Δεν υποκαθιστά όργανο πλοήγησης.)`;
        }

        // Populating selects cleanly
        if (compassSel && placesData.length) {
            placesData.forEach((p) => compassSel.append(new Option(p.name, p.id)));
            compassSel.value = focusedPlaceId || 'summit';
            compassSel.addEventListener('change', () => updateCompass());
        }
        if (window.AthosPlan) {
            window.AthosPlan.subscribe(() => updateLocationView());
        }
        window.addEventListener('athos:account-changed', () => updateLocationView());

        regionSel?.addEventListener('change', () => {
            const presets = {
                karyes: { lat: 40.2572, lon: 24.2450, label: 'Καρυές (Άγιον Όρος)' },
                dafni: { lat: 40.2144, lon: 24.2194, label: 'Λιμένας Δάφνης' },
                ouranoupoli: { lat: 40.3261, lon: 23.9806, label: 'Ουρανούπολη' },
                thessaloniki: { lat: 40.6401, lon: 22.9444, label: 'Θεσσαλονίκη' },
                athens: { lat: 37.9838, lon: 23.7275, label: 'Αθήνα' }
            };
            const hit = presets[regionSel.value];
            if (hit) {
                activePos = { ...hit, source: 'manual', accuracy: null, ts: Date.now() };
                updateLocationView();
            }
        });

        gpsBtn?.addEventListener('click', () => {
            if (!('geolocation' in navigator)) {
                if (statusEl) statusEl.textContent = 'Το GPS (Geolocation API) δεν υποστηρίζεται από αυτόν τον browser.';
                return;
            }
            if (statusEl) statusEl.textContent = 'Ανάγνωση θέσης GPS (μόνο τοπικά στη συσκευή)…';
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    activePos = {
                        lat: pos.coords.latitude,
                        lon: pos.coords.longitude,
                        label: 'Θέση GPS συσκευής',
                        source: 'gps',
                        accuracy: pos.coords.accuracy,
                        ts: pos.timestamp
                    };
                    updateLocationView();
                },
                (err) => {
                    if (statusEl) statusEl.textContent = `Η θέση GPS δεν αποκτήθηκε (${err.message || 'άρνηση άδειας'}). Χρησιμοποιήστε την επιλογή περιοχής.`;
                },
                { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
            );
        });

        // Foreground Walking Session + Screen Wake Lock
        walkStartBtn?.addEventListener('click', async () => {
            if ('geolocation' in navigator && watchId === null) {
                watchId = navigator.geolocation.watchPosition(
                    (pos) => {
                        activePos = { lat: pos.coords.latitude, lon: pos.coords.longitude, label: 'Περιήγηση (GPS)', source: 'gps', accuracy: pos.coords.accuracy, ts: pos.timestamp };
                        updateLocationView();
                    },
                    () => {},
                    { enableHighAccuracy: true, maximumAge: 10000 }
                );
                walkStartBtn.disabled = true;
                if (walkStopBtn) walkStopBtn.disabled = false;
            }
            if ('wakeLock' in navigator) {
                try { wakeLockRef = await navigator.wakeLock.request('screen'); } catch (e) {}
            }
        });

        function stopWalkingSession() {
            if (watchId !== null && 'geolocation' in navigator) {
                navigator.geolocation.clearWatch(watchId);
                watchId = null;
            }
            if (wakeLockRef) {
                wakeLockRef.release().catch(() => {});
                wakeLockRef = null;
            }
            if (walkStartBtn) walkStartBtn.disabled = false;
            if (walkStopBtn) walkStopBtn.disabled = true;
        }
        walkStopBtn?.addEventListener('click', stopWalkingSession);
        wakeLockBtn?.addEventListener('click', async () => {
            if (wakeLockRef) {
                await wakeLockRef.release().catch(() => {});
                wakeLockRef = null;
                wakeLockBtn.textContent = 'Διατήρηση οθόνης ενεργής';
            } else if ('wakeLock' in navigator) {
                try {
                    wakeLockRef = await navigator.wakeLock.request('screen');
                    wakeLockBtn.textContent = 'Οθόνη ενεργή ✓ (πατήστε για λήξη)';
                } catch (e) {}
            }
        });
        window.addEventListener('pagehide', stopWalkingSession);

        // DeviceOrientation Compass (with iOS gesture requestPermission if present)
        compassSensorBtn?.addEventListener('click', async () => {
            try {
                if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
                    const perm = await DeviceOrientationEvent.requestPermission();
                    if (perm !== 'granted') return;
                }
                window.addEventListener('deviceorientation', (ev) => {
                    const h = typeof ev.webkitCompassHeading === 'number'
                        ? ev.webkitCompassHeading
                        : (typeof ev.alpha === 'number' ? (360 - ev.alpha) % 360 : null);
                    if (h !== null) updateCompass(h);
                }, { passive: true });
                compassSensorBtn.textContent = 'Αισθητήρας Πυξίδας Ενεργός';
            } catch (e) {}
        });

        // Bounded Overpass Orthodox Church Finder (strictly explicit user click)
        churchSearchBtn?.addEventListener('click', async () => {
            const radM = Math.min(25000, Math.max(1000, Number(churchRadius?.value || 10000)));
            if (churchStatus) churchStatus.textContent = `Αναζήτηση Ορθοδόξων ναών εντός ${radM / 1000} χλμ (Overpass API)…`;
            if (churchList) churchList.replaceChildren();

            const query = `[out:json][timeout:18];nwr(around:${radM},${activePos.lat.toFixed(4)},${activePos.lon.toFixed(4)})["amenity"="place_of_worship"]["religion"="christian"]["denomination"="orthodox"];out center 30;`;
            try {
                const res = await fetch('https://overpass-api.de/api/interpreter', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
                    body: 'data=' + encodeURIComponent(query)
                });
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const data = await res.json();
                const seen = new Set();
                const rows = [];
                (data.elements || []).forEach((el) => {
                    const lat = el.lat ?? el.center?.lat;
                    const lon = el.lon ?? el.center?.lon;
                    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
                    const name = el.tags?.['name:el'] || el.tags?.name || 'Ορθόδοξος Ναός';
                    const dk = `${name.toLowerCase()}|${lat.toFixed(3)}|${lon.toFixed(3)}`;
                    if (seen.has(dk)) return;
                    seen.add(dk);
                    rows.push({ id: `${el.type}-${el.id}`, name, lat, lon, dist: haversineKm(activePos.lat, activePos.lon, lat, lon), addr: [el.tags?.['addr:street'], el.tags?.['addr:city']].filter(Boolean).join(', ') });
                });
                rows.sort((a, b) => a.dist - b.dist);
                if (churchStatus) churchStatus.textContent = rows.length ? `Βρέθηκαν ${rows.length} ορθόδοξοι ναοί από OpenStreetMap (ODbL).` : 'Δεν καταγράφηκαν ορθόδοξοι ναοί με σήμανση denomination=orthodox στην ακτίνα.';
                if (churchesLayer) churchesLayer.clearLayers();
                rows.slice(0, 20).forEach((r) => {
                    if (churchesLayer && window.L) {
                        window.L.circleMarker([r.lat, r.lon], { radius: 6, color: '#fff', fillColor: '#b99a58', fillOpacity: 0.95 }).addTo(churchesLayer).bindPopup(`${r.name} (${r.dist.toFixed(1)} χλμ)`);
                    }
                    const card = createEl('article', 'hub-card');
                    card.append(createEl('span', 'hub-card-kicker', `${r.dist.toFixed(1)} χλμ · OpenStreetMap`));
                    card.append(createEl('h3', '', r.name));
                    if (r.addr) card.append(createEl('p', 'muted-sub', r.addr));
                    const gA = createEl('a', 'control-btn mini-save-btn', 'Οδηγίες Google Maps ↗');
                    gA.href = mapsDirUrl(r.lat, r.lon); gA.target = '_blank'; gA.rel = 'noopener noreferrer';
                    card.append(gA);
                    churchList?.append(card);
                });
            } catch (err) {
                if (churchStatus) churchStatus.textContent = 'Η υπηρεσία Overpass API είναι προσωρινά απασχολημένη — χρησιμοποιήστε τους επίσημους καταλόγους παρακάτω.';
            }
        });

        // Client-Side GPX Parser & SVG Elevation Profile (Zero upload)
        gpxFileIn?.addEventListener('change', async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
                const xml = new DOMParser().parseFromString(await f.text(), 'application/xml');
                const pts = Array.from(xml.querySelectorAll('trkpt, rtept, wpt')).map((pt) => ({
                    lat: parseFloat(pt.getAttribute('lat')),
                    lon: parseFloat(pt.getAttribute('lon')),
                    ele: parseFloat(pt.querySelector('ele')?.textContent || 'NaN')
                })).filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon));

                if (!pts.length) {
                    if (gpxStatsEl) gpxStatsEl.textContent = 'Δεν βρέθηκαν έγκυρα σημεία GPX στο αρχείο.';
                    return;
                }
                let dist = 0;
                const eles = [];
                for (let i = 0; i < pts.length; i++) {
                    if (i > 0) dist += haversineKm(pts[i - 1].lat, pts[i - 1].lon, pts[i].lat, pts[i].lon);
                    if (Number.isFinite(pts[i].ele)) eles.push(pts[i].ele);
                }
                if (gpxStatsEl) {
                    const eleStr = eles.length ? ` · Υψόμετρο ${Math.round(Math.min(...eles))}μ.–${Math.round(Math.max(...eles))}μ.` : '';
                    gpxStatsEl.textContent = `Τοπικό GPX (${pts.length} σημεία): ${dist.toFixed(2)} χλμ${eleStr} — ενημερωτικά χωρίς εγγύηση βατότητας.`;
                }
                if (gpxLayer && window.L && mapObj) {
                    gpxLayer.clearLayers();
                    const poly = window.L.polyline(pts.map((p) => [p.lat, p.lon]), { color: '#d4b36c', weight: 4 }).addTo(gpxLayer);
                    mapObj.fitBounds(poly.getBounds(), { padding: [20, 20] });
                }
                if (gpxElevSvg && eles.length >= 2) {
                    const minE = Math.min(...eles);
                    const spanE = Math.max(1, Math.max(...eles) - minE);
                    const step = Math.max(1, Math.floor(eles.length / 80));
                    const sampled = eles.filter((_, idx) => idx % step === 0);
                    const polyPts = sampled.map((v, idx) => `${((idx / Math.max(1, sampled.length - 1)) * 300).toFixed(1)},${(75 - ((v - minE) / spanE) * 60).toFixed(1)}`).join(' ');
                    gpxElevSvg.innerHTML = `<polyline fill="none" stroke="#d4b36c" stroke-width="2" points="${polyPts}"/>`;
                    gpxElevSvg.hidden = false;
                }
            } catch (err) {
                if (gpxStatsEl) gpxStatsEl.textContent = 'Αδυναμία ανάγνωσης αρχείου GPX.';
            }
        });

        // Explicit Weather Lookup for Selected Grid Coordinates (Rounded 2 decimals)
        weatherGeoBtn?.addEventListener('click', async () => {
            if (!weatherGeoOut) return;
            weatherGeoOut.textContent = 'Ανάκτηση πρόγνωσης Open-Meteo…';
            try {
                const rLat = activePos.lat.toFixed(2);
                const rLon = activePos.lon.toFixed(2);
                const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${rLat}&longitude=${rLon}&current=temperature_2m,wind_speed_10m&daily=elevation&timezone=Europe%2FAthens&forecast_days=1`);
                const d = await res.json();
                weatherGeoOut.textContent = `Open-Meteo (${rLat}°, ${rLon}° · υψ. ~${Math.round(d.elevation || 0)} μ.): ${d.current?.temperature_2m ?? '—'} °C, Άνεμος ${d.current?.wind_speed_10m ?? '—'} km/h.`;
            } catch (e) {
                weatherGeoOut.textContent = 'Η πρόγνωση καιρού δεν είναι προσωρινά διαθέσιμη.';
            }
        });

        // Explicit MediaWiki Geosearch around public place coordinates
        wikiBtn?.addEventListener('click', async () => {
            if (!wikiOut) return;
            wikiOut.replaceChildren(createEl('p', 'live-note', 'Αναζήτηση ιστορικών λήμματων στη Wikipedia (Geosearch)…'));
            try {
                const u = `https://el.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${activePos.lat.toFixed(4)}|${activePos.lon.toFixed(4)}&gsradius=10000&gslimit=8&format=json&origin=*`;
                const r = await fetch(u);
                const d = await r.json();
                const list = d?.query?.geosearch || [];
                wikiOut.replaceChildren();
                if (!list.length) {
                    wikiOut.append(createEl('p', 'live-note', 'Δεν βρέθηκαν λήμματα σε ακτίνα 10 χλμ.'));
                    return;
                }
                list.forEach((it) => {
                    const card = createEl('article', 'hub-card');
                    card.append(createEl('span', 'hub-card-kicker', `Wikipedia · ${(it.dist / 1000).toFixed(1)} χλμ`));
                    const h3 = document.createElement('h3');
                    const a = createEl('a', '', it.title);
                    a.href = `https://el.wikipedia.org/?curid=${it.pageid}`;
                    a.target = '_blank'; a.rel = 'noopener noreferrer';
                    h3.append(a);
                    card.append(h3);
                    if (lib) {
                        card.append(lib.makeSaveBtn(() => ({
                            id: `wiki-${it.pageid}`,
                            type: 'Άγιος / Συναξάρι',
                            title: it.title,
                            url: `https://el.wikipedia.org/?curid=${it.pageid}`,
                            source: 'Wikipedia Geosearch'
                        }), 'control-btn mini-save-btn'));
                    }
                    wikiOut.append(card);
                });
            } catch (e) {
                wikiOut.replaceChildren(createEl('p', 'live-note', 'Η αναζήτηση Wikimedia δεν είναι προσωρινά διαθέσιμη.'));
            }
        });

        updateLocationView();
    }

    initSpeechAccessibility();
    initQrHosts();
    initLocationPlatform();
})();
