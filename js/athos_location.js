/* ===== Τοποθεσία (Πόλη / GPS), Χάρτης Leaflet, Ορθόδοξοι Ναοί (Overpass), Πυξίδα, GPX, Wikimedia, Φωνητική Ανάγνωση & QR ===== */
(function () {
    'use strict';

    const ctx = window.AthosContext;
    const lib = window.AthosLibrary;
    const acc = window.AthosAccount;
    if (!ctx) return;

    const qs = (sel) => document.querySelector(sel);

    function createEl(tag, cls, text) {
        const el = document.createElement(tag);
        if (cls) el.className = cls;
        if (text !== undefined) el.textContent = text;
        return el;
    }

    function relToRoot(path) {
        return (document.body?.dataset.siteRoot || './') + String(path || '').replace(/^\/+/, '');
    }

    function scopedRead(k, fallback) {
        if (acc) return acc.readKey(k, fallback);
        try {
            const raw = localStorage.getItem(k);
            return raw ? JSON.parse(raw) : fallback;
        } catch (e) {
            return fallback;
        }
    }

    function scopedWrite(k, val, dirtySlot) {
        if (acc) return acc.writeKey(k, val, dirtySlot);
        return ctx.safeStorageSet(k, typeof val === 'string' ? val : JSON.stringify(val));
    }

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

    function tzOffsetMinutes(tz, dateObj) {
        try {
            const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' }).formatToParts(dateObj);
            const raw = parts.find((x) => x.type === 'timeZoneName')?.value || 'GMT+0';
            const m = raw.match(/GMT([+-])(\d+)(?::(\d+))?/);
            if (!m) return 0;
            const sign = m[1] === '-' ? -1 : 1;
            const hh = parseInt(m[2], 10) || 0;
            const mm = parseInt(m[3] || '0', 10) || 0;
            return sign * (hh * 60 + mm);
        } catch (e) {
            return 120;
        }
    }

    // ===== 1. Paragraph-Chunked Greek Web Speech Synthesis (No 4500-char limit, voiceschanged, stops on competing audio) =====
    function initSpeechAccessibility() {
        const host = qs('#speechReaderBar');
        const targetEl = qs('#readingsContainer') || qs('#synaxariDayContent') || qs('.editorial-prose') || qs('.reading-card') || qs('main');
        if (!host || !targetEl) return;

        if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
            host.textContent = 'Η συνθετική ακουστική ανάγνωση δεν υποστηρίζεται από αυτόν τον browser.';
            return;
        }

        const Ico = window.AthosIcons;
        const playBtn = Ico
            ? Ico.makeControl({ icon: 'headphones', label: 'Ακρόαση Κειμένου', tooltip: 'Ακρόαση κειμένου', labeled: true, shortLabel: 'Ακρόαση' })
            : createEl('button', 'control-btn', 'Ακρόαση Κειμένου');
        playBtn.type = 'button';
        const pauseBtn = Ico
            ? Ico.makeControl({ icon: 'pause', label: 'Παύση ακρόασης', tooltip: 'Παύση', labeled: true, shortLabel: 'Παύση' })
            : createEl('button', 'control-btn', 'Παύση');
        pauseBtn.type = 'button';
        const stopBtn = Ico
            ? Ico.makeControl({ icon: 'square', label: 'Διακοπή ακρόασης', tooltip: 'Διακοπή', labeled: true, shortLabel: 'Διακοπή' })
            : createEl('button', 'control-btn', 'Διακοπή');
        stopBtn.type = 'button';
        const rateSel = document.createElement('select');
        rateSel.className = 'cal-select';
        rateSel.setAttribute('aria-label', 'Ταχύτητα ανάγνωσης');
        [['0.85', '0.85×'], ['1.0', '1.0×'], ['1.25', '1.25×']].forEach(([v, lbl]) => {
            rateSel.append(new Option(`Ταχύτητα ${lbl}`, v, v === '1.0', v === '1.0'));
        });
        const progEl = createEl('span', 'muted-sub', 'Συνθετική φωνή browser (Web Speech API) — χωρίς όριο παραγράφων.');
        pauseBtn.disabled = true;
        stopBtn.disabled = true;
        host.replaceChildren(playBtn, pauseBtn, stopBtn, rateSel, progEl);

        let chunks = [];
        let idx = 0;
        let activeSession = 0;
        let cachedVoice = null;

        function refreshVoice() {
            try {
                const wantLang = document.documentElement.lang === 'en' ? 'en' : 'el';
                const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
                cachedVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(wantLang)) || null;
            } catch (e) {}
        }
        refreshVoice();
        if (typeof window.speechSynthesis.addEventListener === 'function') {
            window.speechSynthesis.addEventListener('voiceschanged', refreshVoice);
        } else {
            window.speechSynthesis.onvoiceschanged = refreshVoice;
        }

        function extractChunks() {
            const clone = targetEl.cloneNode(true);
            clone.querySelectorAll('button, select, input, nav, script, style, .hero-cta-row, .speech-bar, .cal-toolbar').forEach((n) => n.remove());
            const blocks = Array.from(clone.querySelectorAll('h2, h3, p, li, blockquote'));
            const texts = (blocks.length ? blocks : [clone])
                .map((b) => (b.textContent || '').replace(/\s+/g, ' ').trim())
                .filter((t) => t.length >= 4);
            const splitOut = [];
            texts.forEach((t) => {
                if (t.length <= 420) {
                    splitOut.push(t);
                } else {
                    const parts = t.match(/[^.!?;·]+[.!?;·]*/g) || [t];
                    let buf = '';
                    parts.forEach((pt) => {
                        if ((buf + ' ' + pt).length > 420 && buf) {
                            splitOut.push(buf.trim());
                            buf = pt;
                        } else {
                            buf += (buf ? ' ' : '') + pt;
                        }
                    });
                    if (buf.trim()) splitOut.push(buf.trim());
                }
            });
            return splitOut;
        }

        function setPauseVisual(isPaused) {
            if (Ico) {
                Ico.setIconElement(pauseBtn, isPaused ? 'play' : 'pause', {
                    size: 18,
                    visibleText: isPaused ? 'Συνέχιση' : 'Παύση',
                    label: isPaused ? 'Συνέχιση ακρόασης' : 'Παύση ακρόασης'
                });
            } else {
                pauseBtn.textContent = isPaused ? 'Συνέχιση' : 'Παύση';
            }
        }

        function stopSpeech() {
            activeSession++;
            window.speechSynthesis.cancel();
            pauseBtn.disabled = true;
            stopBtn.disabled = true;
            setPauseVisual(false);
            progEl.textContent = 'Συνθετική φωνή browser (Web Speech API) — ολοκληρώθηκε ή διακόπηκε.';
        }

        function speakNext(sessionId) {
            if (sessionId !== activeSession || idx >= chunks.length) {
                if (sessionId === activeSession) stopSpeech();
                return;
            }
            const utt = new SpeechSynthesisUtterance(chunks[idx]);
            utt.lang = document.documentElement.lang === 'en' ? 'en-US' : 'el-GR';
            utt.rate = parseFloat(rateSel.value || '1.0');
            if (cachedVoice) utt.voice = cachedVoice;
            utt.onstart = () => {
                if (sessionId !== activeSession) return;
                pauseBtn.disabled = false;
                stopBtn.disabled = false;
                progEl.textContent = `Ανάγνωση: παράγραφος ${idx + 1} / ${chunks.length}`;
            };
            utt.onend = () => {
                if (sessionId !== activeSession) return;
                idx++;
                speakNext(sessionId);
            };
            utt.onerror = () => {
                if (sessionId === activeSession) stopSpeech();
            };
            window.speechSynthesis.speak(utt);
        }

        playBtn.addEventListener('click', () => {
            const synth = window.speechSynthesis;
            if (synth.paused) {
                synth.resume();
                setPauseVisual(false);
                return;
            }
            chunks = extractChunks();
            if (!chunks.length) {
                progEl.textContent = 'Δεν βρέθηκε κείμενο ανάγνωσης σε αυτή τη σελίδα.';
                return;
            }
            refreshVoice();
            synth.cancel();
            idx = 0;
            const sid = ++activeSession;
            speakNext(sid);
        });

        pauseBtn.addEventListener('click', () => {
            const synth = window.speechSynthesis;
            if (synth.paused) { synth.resume(); setPauseVisual(false); }
            else if (synth.speaking) { synth.pause(); setPauseVisual(true); }
        });

        stopBtn.addEventListener('click', stopSpeech);
        document.querySelectorAll('audio, video').forEach((m) => m.addEventListener('play', stopSpeech));
        window.addEventListener('pagehide', stopSpeech);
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
            const Ico = window.AthosIcons;
            const dl = Ico
                ? Ico.makeControl({ icon: 'download', label: `Λήψη κωδικού QR (SVG) για ${fullUrl}`, tooltip: 'Λήψη QR (SVG)', labeled: true, shortLabel: 'QR (SVG)' })
                : createEl('button', 'control-btn mini-save-btn', 'Λήψη QR (SVG)');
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

    // ===== 3. Interactive Location, Safe Leaflet Map, Nearby Churches, Compass & GPX (/topothesia/) =====
    function initLocationPlatform() {
        const app = qs('#locationApp');
        if (!app) return;

        const MY_MAP_KEY = 'athos-my-map-v1';
        const MY_MAP_NOTES_KEY = 'athos-my-map-notes-v1';
        const FAV_CHURCHES_KEY = 'athos-fav-churches-v1';
        const GPX_SAVED_KEY = 'athos-gpx-tracks-v1';

        const regionSel = qs('#locRegionSelect');
        const gpsBtn = qs('#locGpsBtn');
        const statusEl = qs('#locStatus');
        const contextBox = qs('#locContextBox');
        const planBox = qs('#locPlanBox');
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

        const placesData = window.ATHOS_PLACES?.places || [];
        const PRESETS = {
            karyes: { lat: 40.2572, lon: 24.2450, label: 'Καρυές (Άγιον Όρος)', tz: 'Europe/Athens' },
            dafni: { lat: 40.2144, lon: 24.2194, label: 'Λιμένας Δάφνης', tz: 'Europe/Athens' },
            ouranoupoli: { lat: 40.3261, lon: 23.9806, label: 'Ουρανούπολη', tz: 'Europe/Athens' },
            thessaloniki: { lat: 40.6401, lon: 22.9444, label: 'Θεσσαλονίκη', tz: 'Europe/Athens' },
            athens: { lat: 37.9838, lon: 23.7275, label: 'Αθήνα', tz: 'Europe/Athens' },
            dublin: { lat: 53.3498, lon: -6.2603, label: 'Δουβλίνο (Ιρλανδία)', tz: 'Europe/Dublin' },
            london: { lat: 51.5074, lon: -0.1278, label: 'Λονδίνο (Ην. Βασίλειο)', tz: 'Europe/London' },
            newyork: { lat: 40.7128, lon: -74.0060, label: 'Νέα Υόρκη (ΗΠΑ)', tz: 'America/New_York' }
        };

        // Add international diaspora presets cleanly to #locRegionSelect if not already present
        if (regionSel) {
            [['dublin', 'Δουβλίνο (Διαφορά ώρας)'], ['london', 'Λονδίνο'], ['newyork', 'Νέα Υόρκη']].forEach(([val, lbl]) => {
                if (!regionSel.querySelector(`option[value="${val}"]`)) regionSel.append(new Option(lbl, val));
            });
        }

        let activePos = { ...PRESETS.karyes, source: 'manual', accuracy: null, ts: null };
        const prof = window.AthosProfile?.readProfile ? window.AthosProfile.readProfile() : null;
        if (prof?.locality && Number.isFinite(prof.locality.lat) && Number.isFinite(prof.locality.lon)) {
            activePos = {
                lat: prof.locality.lat,
                lon: prof.locality.lon,
                label: `${prof.locality.name}${prof.locality.country ? ` (${prof.locality.country})` : ''}`,
                tz: prof.locality.tz || 'Europe/Athens',
                source: 'profile',
                accuracy: null,
                ts: null
            };
        }

        let focusedPlaceId = '';
        let activeMapFilter = 'all';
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
        let userAccCircle = null;
        let followGpsView = false;
        let leafletPromise = null;
        let watchId = null;
        let wakeLockRef = null;
        let compassHandler = null;
        let compassActive = false;
        let extAbort = { church: null, weather: null, wiki: null };
        let reqSeq = { church: 0, weather: 0, wiki: 0 };

        function readMyMapState() {
            const d = scopedRead(MY_MAP_KEY, null);
            return d && typeof d === 'object'
                ? { visited: Array.isArray(d.visited) ? d.visited : [], want: Array.isArray(d.want) ? d.want : [] }
                : { visited: [], want: [] };
        }

        function saveMyMapState(st) {
            scopedWrite(MY_MAP_KEY, st, 'follows');
        }

        function readMapNotes() {
            const d = scopedRead(MY_MAP_NOTES_KEY, {});
            return d && typeof d === 'object' ? d : {};
        }

        function saveMapNote(placeId, note) {
            const all = readMapNotes();
            const clean = String(note || '').trim().slice(0, 300);
            if (clean) all[placeId] = clean;
            else delete all[placeId];
            scopedWrite(MY_MAP_NOTES_KEY, all); // Local only!
        }

        function readFavChurches() {
            const arr = scopedRead(FAV_CHURCHES_KEY, []);
            return Array.isArray(arr) ? arr : [];
        }

        function toggleFavChurch(ch) {
            const list = readFavChurches();
            const idx = list.findIndex((x) => x.id === ch.id);
            let added = false;
            if (idx >= 0) {
                list.splice(idx, 1);
            } else {
                list.unshift({ id: ch.id, name: String(ch.name).slice(0, 80), lat: Number(ch.lat.toFixed(4)), lon: Number(ch.lon.toFixed(4)) });
                added = true;
            }
            scopedWrite(FAV_CHURCHES_KEY, list.slice(0, 20), 'follows');
            return added;
        }

        function classifyZone(lat, lon) {
            const dAthos = haversineKm(lat, lon, 40.24, 24.25);
            const dOur = haversineKm(lat, lon, 40.3261, 23.9806);
            const dDafni = haversineKm(lat, lon, 40.2144, 24.2194);
            if (dDafni <= 3) return { id: 'port-dafni', title: 'Περιοχή Λιμένα Δάφνης (ενδεικτικά)', note: 'Κύριος λιμένας Άθωνα: ελέγξτε δρομολόγια Αγιορείτικων Γραμμών και θαλάσσια πρόγνωση.' };
            if (dOur <= 5) return { id: 'port-ouranoupoli', title: 'Περιοχή Ουρανούπολης (ενδεικτικά)', note: 'Πύλη αναχώρησης: Γραφείο Προσκυνητών για Διαμονητήριο, δρομολόγια πλοίων και θαλάσσιος καιρός.' };
            if (dAthos <= 24) return { id: 'athos', title: 'Αθωνική Χερσόνησος (προσεγγιστικά)', note: 'Η γεωγραφική ένδειξη δεν αποτελεί άδεια εισόδου. Δείτε πλησιέστερες Μονές (ευθεία απόσταση), τηλέφωνα φιλοξενίας και πυξίδα.' };
            if (lat >= 34.5 && lat <= 42.0 && lon >= 19.0 && lon <= 29.8) return { id: 'greece', title: 'Ελλάδα (εκτός Άθωνα)', note: 'Αναζητήστε κοντινούς Ορθοδόξους ναούς (OSM), τοπικές συνθήκες και προετοιμασία προσκυνήματος.' };
            return { id: 'abroad', title: 'Διεθνής τοποθεσία (Εκτός Ελλάδος)', note: 'Εμφανίζεται η τοπική ώρα, η διαφορά ώρας με τον Άθωνα και τοπική ανατολή/δύση ηλίου — ανεξάρτητα από το εκκλησιαστικό ημερολόγιο.' };
        }

        function buildPlacePopupEl(pl, isPlanned) {
            const wrap = createEl('div');
            const title = document.createElement('strong');
            title.textContent = `${pl.name}${isPlanned ? ' [Στο Προσκύνημά μου]' : ''}`;
            wrap.append(title);
            if (pl.desc) {
                wrap.append(document.createElement('br'), createEl('span', '', pl.desc));
            }
            const links = createEl('div');
            links.style.marginTop = '0.3rem';
            const aPage = createEl('a', '', 'Σελίδα →');
            aPage.href = relToRoot(pl.url);
            const sep = document.createTextNode(' · ');
            const aMaps = createEl('a', '', 'Οδηγίες Maps ↗');
            aMaps.href = mapsDirUrl(pl.lat, pl.lon);
            aMaps.target = '_blank';
            aMaps.rel = 'noopener noreferrer';
            links.append(aPage, sep, aMaps);
            wrap.append(links);
            return wrap;
        }

        function buildChurchPopupEl(r) {
            const wrap = createEl('div');
            const st = document.createElement('strong');
            st.textContent = r.name;
            wrap.append(st, document.createElement('br'), document.createTextNode(`${r.dist.toFixed(1)} χλμ (OpenStreetMap)`));
            return wrap;
        }

        function ensureLeaflet() {
            if (window.L) return Promise.resolve(true);
            if (leafletPromise) return leafletPromise;
            leafletPromise = (async () => {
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
                    return true;
                } catch (e) {
                    return false;
                }
            })();
            return leafletPromise;
        }

        async function drawPlaceMarkers() {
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
                    attribution: '&copy; OpenStreetMap'
                }).addTo(mapObj);
                markersLayer = window.L.layerGroup().addTo(mapObj);
                planLayer = window.L.layerGroup().addTo(mapObj);
                churchesLayer = window.L.layerGroup().addTo(mapObj);
                gpxLayer = window.L.layerGroup().addTo(mapObj);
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

                if (activeMapFilter === 'visited' && !isVisited) return;
                if (activeMapFilter === 'want' && !isWant) return;
                if (activeMapFilter === 'planned' && !isPlanned) return;

                if (isPlanned) plannedPts.push([pl.lat, pl.lon]);
                const color = isVisited ? '#5cb85c' : (isPlanned ? '#d4b36c' : (isWant ? '#e0ca92' : '#9e3942'));
                const m = window.L.circleMarker([pl.lat, pl.lon], {
                    radius: isFocused ? 10 : (isPlanned ? 9 : (pl.kind === 'monastery' ? 7 : 5)),
                    color: isFocused ? '#ffffff' : (isPlanned ? '#fff4d2' : '#17130f'),
                    weight: isFocused || isPlanned ? 2.5 : 1.5,
                    fillColor: color,
                    fillOpacity: 0.92
                });
                m.bindPopup(buildPlacePopupEl(pl, isPlanned));
                m.addTo(markersLayer);
                if (isFocused) m.openPopup();
            });

            if (planLayer && plannedPts.length >= 2) {
                const poly = window.L.polyline(plannedPts, { color: '#d4b36c', weight: 2.5, dashArray: '6, 6', opacity: 0.85 });
                poly.bindPopup(createEl('span', '', 'Ενδεικτική ευθεία σύνδεση επιλεγμένων στάσεων προσκυνήματος (δεν αποτελεί μονοπάτι)'));
                poly.addTo(planLayer);
            }
            updateUserPositionMarker(false);
        }

        function updateUserPositionMarker(shouldCenter) {
            if (!mapObj || !window.L) return;
            if (!userMarker) {
                userMarker = window.L.circleMarker([activePos.lat, activePos.lon], {
                    radius: 8, color: '#ffffff', weight: 2, fillColor: '#2563eb', fillOpacity: 0.95
                }).addTo(mapObj);
            } else {
                userMarker.setLatLng([activePos.lat, activePos.lon]);
            }
            userMarker.bindPopup(createEl('span', '', `Σημείο αναφοράς: ${activePos.label}`));

            if (activePos.source === 'gps' && Number.isFinite(activePos.accuracy) && activePos.accuracy > 0) {
                if (!userAccCircle) {
                    userAccCircle = window.L.circle([activePos.lat, activePos.lon], { radius: activePos.accuracy, color: '#60a5fa', weight: 1, fillOpacity: 0.1 }).addTo(mapObj);
                } else {
                    userAccCircle.setLatLng([activePos.lat, activePos.lon]).setRadius(activePos.accuracy);
                }
            } else if (userAccCircle) {
                userAccCircle.remove();
                userAccCircle = null;
            }
            if (shouldCenter) mapObj.setView([activePos.lat, activePos.lon], Math.max(11, mapObj.getZoom()));
        }

        function ensureMapFilterBar() {
            const mapDiv = qs('#athosLeafletMap');
            if (!mapDiv || qs('#mapFilterBar')) return;
            const bar = createEl('div', 'cal-toolbar');
            bar.id = 'mapFilterBar';
            bar.style.justifyContent = 'flex-start';
            bar.style.marginTop = '0.5rem';
            [['all', 'Όλα τα σημεία'], ['planned', 'Στο προσκύνημά μου'], ['want', 'Θέλω να επισκεφθώ'], ['visited', 'Επισκέφθηκα']].forEach(([fKey, lbl]) => {
                const b = createEl('button', 'control-btn mini-save-btn', lbl);
                b.type = 'button';
                b.dataset.mapFilter = fKey;
                b.setAttribute('aria-pressed', fKey === activeMapFilter ? 'true' : 'false');
                b.addEventListener('click', () => {
                    activeMapFilter = fKey;
                    bar.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
                    drawPlaceMarkers();
                });
                bar.append(b);
            });
            mapDiv.before(bar);
        }

        function renderLocationSummaryOnly(shouldCenterMap) {
            const zone = classifyZone(activePos.lat, activePos.lon);
            const activeTz = activePos.tz || 'Europe/Athens';
            if (statusEl) {
                const accTxt = activePos.accuracy ? ` (ακρίβεια ±${Math.round(activePos.accuracy)} μ.)` : '';
                const srcTxt = activePos.source === 'gps' ? 'GPS συσκευής (προσωρινό)' : (activePos.source === 'profile' ? 'Πόλη προφίλ' : 'Χειροκίνητη επιλογή');
                statusEl.textContent = `Σημείο αναφοράς: ${activePos.label} · ${srcTxt}${accTxt} [${activePos.lat.toFixed(4)}, ${activePos.lon.toFixed(4)}]`;
            }

            if (contextBox) {
                contextBox.replaceChildren();
                contextBox.append(createEl('span', 'hub-card-kicker', zone.title));
                contextBox.append(createEl('p', '', zone.note));

                // Accurate World Clock Comparison vs Athos (Europe/Athens + Byzantine)
                const now = new Date();
                try {
                    const localStr = new Intl.DateTimeFormat('el-GR', { timeZone: activeTz, hour: '2-digit', minute: '2-digit', weekday: 'short', day: 'numeric', month: 'short' }).format(now);
                    const athosStr = new Intl.DateTimeFormat('el-GR', { timeZone: 'Europe/Athens', hour: '2-digit', minute: '2-digit' }).format(now);
                    const diffHrs = (tzOffsetMinutes(activeTz, now) - tzOffsetMinutes('Europe/Athens', now)) / 60;
                    const diffLabel = diffHrs === 0 ? 'Ίδια ζώνη ώρας με Άθωνα' : `Διαφορά με Άθωνα: ${diffHrs > 0 ? `+${diffHrs}` : diffHrs} ώρες`;
                    contextBox.append(createEl('p', 'fast-main', `Τοπική ώρα (${activePos.label}): ${localStr} · Ώρα Άθωνα: ${athosStr} (${diffLabel})`));
                } catch (e) {}

                if (window.SunCalc) {
                    const tLoc = window.SunCalc.getTimes(now, activePos.lat, activePos.lon);
                    const srValid = tLoc.sunrise instanceof Date && !Number.isNaN(tLoc.sunrise.getTime());
                    const ssValid = tLoc.sunset instanceof Date && !Number.isNaN(tLoc.sunset.getTime());
                    if (srValid && ssValid) {
                        const remMin = Math.max(0, Math.round((tLoc.sunset.getTime() - Date.now()) / 60000));
                        const fmt = new Intl.DateTimeFormat('el-GR', { timeZone: activeTz, hour: '2-digit', minute: '2-digit' });
                        contextBox.append(createEl('p', 'muted-sub', `Τοπική ανατολή: ${fmt.format(tLoc.sunrise)} · Δύση: ${fmt.format(tLoc.sunset)}${remMin > 0 ? ` · Υπόλοιπο φωτός ~${Math.floor(remMin / 60)}ω ${remMin % 60}λ` : ''}.`));
                    } else {
                        contextBox.append(createEl('p', 'muted-sub', 'Πολικές συνθήκες φωτισμού (δεν υπολογίζεται ημερήσια ανατολή/δύση).'));
                    }
                }

                if (focusedPlaceId) {
                    const fPl = placesData.find((p) => p.id === focusedPlaceId);
                    if (fPl) {
                        const fDist = haversineKm(activePos.lat, activePos.lon, fPl.lat, fPl.lon);
                        const fBrg = bearingDeg(activePos.lat, activePos.lon, fPl.lat, fPl.lon);
                        contextBox.append(createEl('p', 'fast-main', `Επιλεγμένος προορισμός: ${fPl.name} — ${fDist.toFixed(1)} χλμ (ευθεία γραμμή, ${Math.round(fBrg)}° ${bearingLabel(fBrg)}).`));
                    }
                }

                const linksRow = createEl('div', 'hero-cta-row');
                linksRow.style.justifyContent = 'flex-start';
                linksRow.style.marginTop = '0.5rem';
                if (focusedPlaceId) {
                    const fPl = placesData.find((p) => p.id === focusedPlaceId);
                    if (fPl && window.AthosPlan) {
                        const onTrip = window.AthosPlan.hasPlace(fPl.id);
                        const Ico = window.AthosIcons;
                        const tBtn = Ico
                            ? Ico.makeControl({
                                icon: onTrip ? 'calendar-check' : 'calendar-plus',
                                label: onTrip ? `Στο προσκύνημά μου (${fPl.name})` : `Προσθήκη (${fPl.name}) στο προσκύνημα`,
                                tooltip: onTrip ? 'Στο προσκύνημα' : 'Προσθήκη στο πρόγραμμα',
                                pressed: onTrip,
                                labeled: true,
                                shortLabel: onTrip ? `Στο πρόγραμμα (${fPl.name})` : `Προσθήκη (${fPl.name})`
                            })
                            : createEl('button', 'control-btn', onTrip ? 'Στο προσκύνημά μου' : `Προσθήκη (${fPl.name})`);
                        tBtn.type = 'button';
                        tBtn.addEventListener('click', () => window.AthosPlan.togglePlace(fPl.id, { name: fPl.name }));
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

            // Active Pilgrimage Plan + Journey Counts («Το Αγιορείτικο Οδοιπορικό μου»)
            if (planBox && window.AthosPlan) {
                const plan = window.AthosPlan.getPlan();
                const selPlaces = window.AthosPlan.getSelectedPlaces();
                const myMapState = readMyMapState();
                const monVisitedCount = myMapState.visited.filter((id) => id.startsWith('moni-')).length;
                planBox.replaceChildren();
                planBox.append(createEl('span', 'hub-card-kicker', `Το Αγιορείτικο Οδοιπορικό μου · ${monVisitedCount}/20 Ιερές Μονές Επισκέφθηκα · ${myMapState.want.length} Επιθυμώ`));

                if (!selPlaces.length) {
                    planBox.append(createEl('p', 'live-note', 'Δεν έχετε ενεργές στάσεις προσκυνήματος. Προσθέστε Μονές από τον Σχεδιαστή ή τον Κατάλογο Μονών.'));
                } else {
                    const dateTxt = plan.arrival ? `${ctx.formatGreekDate(plan.arrival, false)} – ${ctx.formatGreekDate(plan.departure || plan.arrival, false)}` : 'Χωρίς ορισμένες ημερομηνίες';
                    const enriched = selPlaces.map((pl) => ({
                        ...pl,
                        distKm: haversineKm(activePos.lat, activePos.lon, pl.lat, pl.lon),
                        brg: bearingDeg(activePos.lat, activePos.lon, pl.lat, pl.lon),
                        visited: myMapState.visited.includes(pl.id)
                    }));
                    const nextTarget = enriched.filter((x) => !x.visited).sort((a, b) => a.distKm - b.distKm)[0] || enriched[0];
                    planBox.append(createEl('h3', '', `Επόμενος προορισμός προγράμματος: ${nextTarget.name}`));
                    planBox.append(createEl('p', 'fast-main', `${dateTxt} · Ευθεία απόσταση: ${nextTarget.distKm.toFixed(1)} χλμ (${Math.round(nextTarget.brg)}° ${bearingLabel(nextTarget.brg)})${nextTarget.tel ? ` · Αρχονταρίκι: ${nextTarget.tel}` : ''}`));
                    const stopsWrap = createEl('div', 'hero-cta-row');
                    stopsWrap.style.justifyContent = 'flex-start';
                    stopsWrap.style.marginTop = '0.45rem';
                    enriched.forEach((pl) => {
                        const sBtn = createEl('button', 'control-btn mini-save-btn', `${pl.visited ? '✓ ' : ''}${pl.name} (${pl.distKm.toFixed(1)} χλμ)`);
                        sBtn.type = 'button';
                        sBtn.addEventListener('click', () => {
                            focusedPlaceId = pl.id;
                            if (compassSel) compassSel.value = pl.id;
                            updateLocationView(false);
                        });
                        stopsWrap.append(sBtn);
                    });
                    planBox.append(stopsWrap);
                }
            }

            if (nearbyList) {
                const myMap = readMyMapState();
                const mapNotes = readMapNotes();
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
                    if (mapNotes[pl.id]) card.append(createEl('p', 'live-note', `Τοπική σημείωση: ${mapNotes[pl.id]}`));

                    const row = createEl('div', 'icon-toolbar');
                    const Ico = window.AthosIcons;

                    const gMaps = Ico
                        ? Ico.makeControl({ href: mapsDirUrl(pl.lat, pl.lon), external: true, icon: 'navigation', label: `Οδηγίες μετάβασης: ${pl.name}`, tooltip: 'Οδηγίες μετάβασης (Maps)' })
                        : createEl('a', 'control-btn mini-save-btn', 'Οδηγίες Maps');
                    if (!Ico) { gMaps.href = mapsDirUrl(pl.lat, pl.lon); gMaps.target = '_blank'; gMaps.rel = 'noopener noreferrer'; }

                    const wantM = Ico ? Ico.metaFor('favorite', isWant, pl.name) : null;
                    const wantBtn = Ico
                        ? Ico.makeControl({ icon: wantM.icon, label: isWant ? `Θέλω να επισκεφθώ (επιλεγμένο): ${pl.name}` : `Θέλω να επισκεφθώ: ${pl.name}`, tooltip: 'Θέλω να επισκεφθώ', pressed: isWant })
                        : createEl('button', 'control-btn mini-save-btn', isWant ? 'Θέλω' : 'Θέλω');
                    wantBtn.dataset.iconFill = '1';
                    wantBtn.addEventListener('click', () => {
                        const st = readMyMapState();
                        st.want = st.want.includes(pl.id) ? st.want.filter((x) => x !== pl.id) : [...st.want, pl.id];
                        saveMyMapState(st);
                        updateLocationView(false);
                    });

                    const visM = Ico ? Ico.metaFor('visited', isVisited, pl.name) : null;
                    const visBtn = Ico
                        ? Ico.makeControl({ icon: visM.icon, label: visM.label, tooltip: visM.tooltip, pressed: isVisited })
                        : createEl('button', 'control-btn mini-save-btn', isVisited ? 'Επισκέφθηκα' : 'Επισκέφθηκα');
                    visBtn.addEventListener('click', () => {
                        const st = readMyMapState();
                        st.visited = st.visited.includes(pl.id) ? st.visited.filter((x) => x !== pl.id) : [...st.visited, pl.id];
                        saveMyMapState(st);
                        updateLocationView(false);
                    });

                    const noteM = Ico ? Ico.metaFor('note', Boolean(mapNotes[pl.id]), pl.name) : null;
                    const noteBtn = Ico
                        ? Ico.makeControl({ icon: noteM.icon, label: noteM.label, tooltip: noteM.tooltip, pressed: Boolean(mapNotes[pl.id]) })
                        : createEl('button', 'control-btn mini-save-btn', mapNotes[pl.id] ? 'Σημείωση' : 'Σημείωση');
                    noteBtn.addEventListener('click', () => {
                        const curNote = readMapNotes()[pl.id] || '';
                        const nextNote = window.prompt(`Τοπική σημείωση επίσκεψης για ${pl.name} (μένει μόνο στον browser):`, curNote);
                        if (nextNote !== null) {
                            saveMapNote(pl.id, nextNote);
                            renderLocationSummaryOnly(false);
                        }
                    });

                    row.append(gMaps, wantBtn, visBtn, noteBtn);
                    card.append(row);
                    nearbyList.append(card);
                });
            }

            updateCompass();
            updateUserPositionMarker(shouldCenterMap);
        }

        function updateLocationView(shouldCenterMap) {
            renderLocationSummaryOnly(shouldCenterMap !== false);
            drawPlaceMarkers();
        }

        function updateCompass(deviceHeadingDeg, isAbsolute) {
            if (!compassSel || !compassOut) return;
            const target = placesData.find((p) => p.id === compassSel.value) || placesData[0];
            if (!target) return;
            const dist = haversineKm(activePos.lat, activePos.lon, target.lat, target.lon);
            const brg = bearingDeg(activePos.lat, activePos.lon, target.lat, target.lon);
            const rot = typeof deviceHeadingDeg === 'number' ? ((brg - deviceHeadingDeg + 360) % 360) : brg;
            if (compassNeedle) compassNeedle.style.transform = `rotate(${Math.round(rot)}deg)`;
            const hNote = typeof deviceHeadingDeg === 'number'
                ? ` · Αισθητήρας ${Math.round(deviceHeadingDeg)}°${isAbsolute === false ? ' (σχετικός μαγνητικός προσανατολισμός)' : ''}`
                : '';
            compassOut.textContent = `${target.name}: Αζιμούθιο ${Math.round(brg)}° (${bearingLabel(brg)}) · Ευθεία απόσταση ${dist.toFixed(1)} χλμ${hNote}. (Ενδεικτική κατεύθυνση — δεν αποτελεί μονοπάτι.)`;
        }

        ensureMapFilterBar();

        if (compassSel && placesData.length) {
            placesData.forEach((p) => compassSel.append(new Option(p.name, p.id)));
            compassSel.value = focusedPlaceId || 'summit';
            compassSel.addEventListener('change', () => updateCompass());
        }
        window.AthosPlan?.subscribe(() => updateLocationView(false));
        window.addEventListener('athos:account-changed', () => updateLocationView(false));

        regionSel?.addEventListener('change', () => {
            const hit = PRESETS[regionSel.value];
            if (hit) {
                activePos = { ...hit, source: 'manual', accuracy: null, ts: Date.now() };
                followGpsView = false;
                updateLocationView(true);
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
                        tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Athens',
                        source: 'gps',
                        accuracy: pos.coords.accuracy,
                        ts: pos.timestamp
                    };
                    updateLocationView(true);
                },
                (err) => {
                    if (statusEl) statusEl.textContent = `Η θέση GPS δεν αποκτήθηκε (${err.message || 'άρνηση άδειας'}). Χρησιμοποιήστε την επιλογή πόλης/περιοχής.`;
                },
                { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
            );
        });

        walkStartBtn?.addEventListener('click', async () => {
            if ('geolocation' in navigator && watchId === null) {
                followGpsView = true;
                watchId = navigator.geolocation.watchPosition(
                    (pos) => {
                        activePos = {
                            lat: pos.coords.latitude,
                            lon: pos.coords.longitude,
                            label: 'Περιήγηση (GPS)',
                            tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Athens',
                            source: 'gps',
                            accuracy: pos.coords.accuracy,
                            ts: pos.timestamp
                        };
                        renderLocationSummaryOnly(false); // No marker wipe or forced pan on watch ticks!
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

        function stopCompass() {
            if (compassHandler) {
                window.removeEventListener('deviceorientation', compassHandler);
                window.removeEventListener('deviceorientationabsolute', compassHandler);
                compassHandler = null;
            }
            compassActive = false;
            if (compassSensorBtn) compassSensorBtn.textContent = 'Ενεργοποίηση Αισθητήρα Πυξίδας';
        }

        function stopWalkingSession() {
            if (watchId !== null && 'geolocation' in navigator) {
                navigator.geolocation.clearWatch(watchId);
                watchId = null;
            }
            if (wakeLockRef) {
                wakeLockRef.release().catch(() => {});
                wakeLockRef = null;
            }
            followGpsView = false;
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
                    wakeLockRef.addEventListener('release', () => {
                        wakeLockRef = null;
                        wakeLockBtn.textContent = 'Διατήρηση οθόνης ενεργής';
                    });
                    wakeLockBtn.textContent = 'Οθόνη ενεργή ✓ (πατήστε για λήξη)';
                } catch (e) {}
            }
        });
        window.addEventListener('pagehide', () => {
            stopWalkingSession();
            stopCompass();
        });

        // Single Named Compass Listener Toggle (no duplicate listeners)
        compassSensorBtn?.addEventListener('click', async () => {
            if (compassActive) {
                stopCompass();
                return;
            }
            try {
                if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
                    const perm = await DeviceOrientationEvent.requestPermission();
                    if (perm !== 'granted') return;
                }
                compassHandler = (ev) => {
                    const h = typeof ev.webkitCompassHeading === 'number'
                        ? ev.webkitCompassHeading
                        : (typeof ev.alpha === 'number' ? (360 - ev.alpha) % 360 : null);
                    if (h !== null && Number.isFinite(h)) {
                        updateCompass(h, typeof ev.webkitCompassHeading === 'number' || ev.absolute === true);
                    }
                };
                window.addEventListener('deviceorientationabsolute', compassHandler, { passive: true });
                window.addEventListener('deviceorientation', compassHandler, { passive: true });
                compassActive = true;
                compassSensorBtn.textContent = 'Διακοπή Αισθητήρα Πυξίδας';
            } catch (e) {}
        });

        // Bounded Overpass Orthodox Church Finder (Safe DOM, Favorites, AbortController)
        churchSearchBtn?.addEventListener('click', async () => {
            const radM = Math.min(25000, Math.max(1000, Number(churchRadius?.value || 10000)));
            const capLat = activePos.lat;
            const capLon = activePos.lon;
            const seq = ++reqSeq.church;
            if (extAbort.church) extAbort.church.abort();
            extAbort.church = new AbortController();

            if (churchStatus) churchStatus.textContent = `Αναζήτηση Ορθοδόξων ναών εντός ${radM / 1000} χλμ (OpenStreetMap)…`;
            if (churchList) churchList.replaceChildren();

            const query = `[out:json][timeout:18];nwr(around:${radM},${capLat.toFixed(4)},${capLon.toFixed(4)})["amenity"="place_of_worship"]["religion"="christian"]["denomination"="orthodox"];out center 30;`;
            try {
                const res = await fetch('https://overpass-api.de/api/interpreter', {
                    method: 'POST',
                    signal: extAbort.church.signal,
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
                    body: 'data=' + encodeURIComponent(query)
                });
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const data = await res.json();
                if (seq !== reqSeq.church) return;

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
                    rows.push({
                        id: `${el.type}-${el.id}`,
                        name,
                        lat,
                        lon,
                        dist: haversineKm(capLat, capLon, lat, lon),
                        addr: [el.tags?.['addr:street'], el.tags?.['addr:city']].filter(Boolean).join(', ')
                    });
                });
                rows.sort((a, b) => a.dist - b.dist);
                if (churchStatus) {
                    churchStatus.textContent = rows.length
                        ? `Βρέθηκαν ${rows.length} ορθόδοξοι ναοί από OpenStreetMap (ODbL — η κάλυψη ενδέχεται να είναι ελλιπής ανά περιοχή).`
                        : 'Δεν καταγράφηκαν ορθόδοξοι ναοί (denomination=orthodox) σε αυτή την ακτίνα.';
                }
                if (churchesLayer) churchesLayer.clearLayers();
                const favIds = new Set(readFavChurches().map((f) => f.id));

                rows.slice(0, 20).forEach((r) => {
                    if (churchesLayer && window.L) {
                        window.L.circleMarker([r.lat, r.lon], { radius: 6, color: '#fff', fillColor: '#b99a58', fillOpacity: 0.95 })
                            .addTo(churchesLayer)
                            .bindPopup(buildChurchPopupEl(r));
                    }
                    const card = createEl('article', 'hub-card');
                    card.append(createEl('span', 'hub-card-kicker', `${r.dist.toFixed(1)} χλμ · OpenStreetMap`));
                    card.append(createEl('h3', '', r.name));
                    if (r.addr) card.append(createEl('p', 'muted-sub', r.addr));
                    const cRow = createEl('div', 'icon-toolbar');
                    const Ico = window.AthosIcons;
                    const gA = Ico
                        ? Ico.makeControl({ href: mapsDirUrl(r.lat, r.lon), external: true, icon: 'navigation', label: `Οδηγίες μετάβασης: ${r.name}`, tooltip: 'Οδηγίες μετάβασης (Maps)' })
                        : createEl('a', 'control-btn mini-save-btn', 'Google Maps');
                    if (!Ico) { gA.href = mapsDirUrl(r.lat, r.lon); gA.target = '_blank'; gA.rel = 'noopener noreferrer'; }
                    const isFavCh = favIds.has(r.id);
                    const favM = Ico ? Ico.metaFor('favorite', isFavCh, r.name) : null;
                    const favBtn = Ico
                        ? Ico.makeControl({ icon: 'heart', label: favM.label, tooltip: favM.tooltip, pressed: isFavCh })
                        : createEl('button', 'control-btn mini-save-btn', isFavCh ? 'Αγαπημένος Ναός' : 'Αγαπημένος Ναός');
                    favBtn.dataset.iconFill = '1';
                    favBtn.addEventListener('click', () => {
                        const on = toggleFavChurch(r);
                        if (Ico) {
                            const nextM = Ico.metaFor('favorite', on, r.name);
                            favBtn.classList.toggle('is-active', on);
                            favBtn.setAttribute('aria-pressed', String(on));
                            favBtn.setAttribute('aria-label', nextM.label);
                            favBtn.dataset.tooltip = nextM.tooltip;
                            favBtn.title = nextM.tooltip;
                        } else {
                            favBtn.textContent = on ? 'Αγαπημένος Ναός' : 'Αγαπημένος Ναός';
                        }
                    });
                    cRow.append(gA, favBtn);
                    card.append(cRow);
                    churchList?.append(card);
                });
            } catch (err) {
                if (err?.name === 'AbortError') return;
                if (churchStatus) churchStatus.textContent = 'Η υπηρεσία Overpass API είναι προσωρινά απασχολημένη — χρησιμοποιήστε τους επίσημους καταλόγους παρακάτω.';
            }
        });

        // Hardened Local GPX Parser (2 MB limit, separate <trkseg> segments, valid gain, saved locally per account)
        gpxFileIn?.addEventListener('change', async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            if (f.size > 2 * 1024 * 1024) {
                if (gpxStatsEl) gpxStatsEl.textContent = 'Το αρχείο GPX υπερβαίνει το όριο των 2 MB.';
                return;
            }
            try {
                const xml = new DOMParser().parseFromString(await f.text(), 'application/xml');
                const trksegs = Array.from(xml.querySelectorAll('trkseg'));
                const segLists = trksegs.length
                    ? trksegs.map((seg) => Array.from(seg.querySelectorAll('trkpt')))
                    : [Array.from(xml.querySelectorAll('trkpt, rtept, wpt'))];

                let totalPts = 0;
                const cleanSegs = [];
                let dist = 0;
                let eleGain = 0;
                const allEles = [];
                const allLatLngs = [];

                for (const rawPts of segLists) {
                    const pts = [];
                    for (const pt of rawPts) {
                        if (totalPts >= 10000) break;
                        const lat = parseFloat(pt.getAttribute('lat'));
                        const lon = parseFloat(pt.getAttribute('lon'));
                        const ele = parseFloat(pt.querySelector('ele')?.textContent || 'NaN');
                        if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) continue;
                        totalPts++;
                        pts.push({ lat, lon, ele });
                        allLatLngs.push([lat, lon]);
                        if (Number.isFinite(ele)) allEles.push(ele);
                    }
                    if (pts.length) {
                        for (let i = 1; i < pts.length; i++) {
                            dist += haversineKm(pts[i - 1].lat, pts[i - 1].lon, pts[i].lat, pts[i].lon);
                            if (Number.isFinite(pts[i].ele) && Number.isFinite(pts[i - 1].ele) && pts[i].ele > pts[i - 1].ele) {
                                eleGain += (pts[i].ele - pts[i - 1].ele);
                            }
                        }
                        cleanSegs.push(pts);
                    }
                }

                if (!allLatLngs.length) {
                    if (gpxStatsEl) gpxStatsEl.textContent = 'Δεν βρέθηκαν έγκυρες συντεταγμένες GPX στο αρχείο.';
                    return;
                }

                // Persist compact route summary locally per account (NOT uploaded to cloud)
                const savedRoutes = scopedRead(GPX_SAVED_KEY, []);
                const routeEntry = { id: `gpx-${Date.now()}`, name: f.name.slice(0, 60), distKm: Number(dist.toFixed(2)), gainM: Math.round(eleGain), ptsCount: totalPts };
                scopedWrite(GPX_SAVED_KEY, [routeEntry, ...(Array.isArray(savedRoutes) ? savedRoutes : [])].slice(0, 10));

                if (gpxStatsEl) {
                    const eleStr = allEles.length ? ` · Υψόμετρο ${Math.round(Math.min(...allEles))}μ.–${Math.round(Math.max(...allEles))}μ. (+${Math.round(eleGain)}μ. ανάβαση)` : '';
                    gpxStatsEl.textContent = `Τοπικό GPX (${totalPts} σημεία σε ${cleanSegs.length} τμήματα): ${dist.toFixed(2)} χλμ${eleStr} — μόνο τοπικά, χωρίς εγγύηση βατότητας.`;
                }
                if (gpxLayer && window.L && mapObj) {
                    gpxLayer.clearLayers();
                    cleanSegs.forEach((seg) => {
                        window.L.polyline(seg.map((p) => [p.lat, p.lon]), { color: '#d4b36c', weight: 4 }).addTo(gpxLayer);
                    });
                    mapObj.fitBounds(window.L.latLngBounds(allLatLngs), { padding: [20, 20] });
                }
                if (gpxElevSvg && allEles.length >= 2) {
                    const minE = Math.min(...allEles);
                    const spanE = Math.max(1, Math.max(...allEles) - minE);
                    const step = Math.max(1, Math.floor(allEles.length / 80));
                    const sampled = allEles.filter((_, i) => i % step === 0);
                    const polyPts = sampled.map((v, i) => `${((i / Math.max(1, sampled.length - 1)) * 300).toFixed(1)},${(75 - ((v - minE) / spanE) * 60).toFixed(1)}`).join(' ');
                    const plEl = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
                    plEl.setAttribute('fill', 'none');
                    plEl.setAttribute('stroke', '#d4b36c');
                    plEl.setAttribute('stroke-width', '2');
                    plEl.setAttribute('points', polyPts);
                    gpxElevSvg.replaceChildren(plEl);
                    gpxElevSvg.hidden = false;
                }
            } catch (err) {
                if (gpxStatsEl) gpxStatsEl.textContent = 'Αδυναμία ανάγνωσης αρχείου GPX.';
            }
        });

        // Fixed Open-Meteo Weather Lookup (VALID parameters, timezone=auto, response validation, AbortController)
        weatherGeoBtn?.addEventListener('click', async () => {
            if (!weatherGeoOut) return;
            const rLat = activePos.lat.toFixed(2);
            const rLon = activePos.lon.toFixed(2);
            const seq = ++reqSeq.weather;
            if (extAbort.weather) extAbort.weather.abort();
            extAbort.weather = new AbortController();

            weatherGeoOut.textContent = 'Ανάκτηση πρόγνωσης Open-Meteo…';
            try {
                const url = `https://api.open-meteo.com/v1/forecast?latitude=${rLat}&longitude=${rLon}&current=temperature_2m,wind_speed_10m&daily=temperature_2m_min,temperature_2m_max,precipitation_probability_max&timezone=auto&forecast_days=1`;
                const res = await fetch(url, { signal: extAbort.weather.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const d = await res.json();
                if (seq !== reqSeq.weather) return;
                if (!Number.isFinite(d?.current?.temperature_2m)) throw new Error('Invalid forecast');
                const elevTxt = Number.isFinite(d.elevation) ? ` · υψ. ~${Math.round(d.elevation)} μ.` : '';
                const rainTxt = d.daily?.precipitation_probability_max?.[0] ?? '—';
                weatherGeoOut.textContent = `Open-Meteo (${activePos.label}, ${rLat}°/${rLon}°${elevTxt}): ${d.current.temperature_2m} °C, Άνεμος ${d.current.wind_speed_10m ?? '—'} km/h, Πιθ. βροχής ${rainTxt}%.`;
            } catch (e) {
                if (e?.name === 'AbortError') return;
                weatherGeoOut.textContent = 'Η πρόγνωση καιρού δεν είναι προσωρινά διαθέσιμη.';
            }
        });

        // Explicit MediaWiki Geosearch around public place coordinates (labeled generic landmarks)
        wikiBtn?.addEventListener('click', async () => {
            if (!wikiOut) return;
            const seq = ++reqSeq.wiki;
            if (extAbort.wiki) extAbort.wiki.abort();
            extAbort.wiki = new AbortController();

            wikiOut.replaceChildren(createEl('p', 'live-note', 'Αναζήτηση τοπικών ιστορικών/γεωγραφικών λημμάτων στη Wikipedia…'));
            try {
                const u = `https://el.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${activePos.lat.toFixed(4)}|${activePos.lon.toFixed(4)}&gsradius=10000&gslimit=8&format=json&origin=*`;
                const r = await fetch(u, { signal: extAbort.wiki.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
                if (!r.ok) throw new Error(`HTTP ${r.status}`);
                const d = await r.json();
                if (seq !== reqSeq.wiki) return;

                const list = d?.query?.geosearch || [];
                wikiOut.replaceChildren();
                if (!list.length) {
                    wikiOut.append(createEl('p', 'live-note', 'Δεν βρέθηκαν λήμματα σε ακτίνα 10 χλμ.'));
                    return;
                }
                list.forEach((it) => {
                    const card = createEl('article', 'hub-card');
                    card.append(createEl('span', 'hub-card-kicker', `Τοπικό λήμμα Wikipedia · ${(it.dist / 1000).toFixed(1)} χλμ`));
                    const h3 = document.createElement('h3');
                    const a = createEl('a', '', it.title);
                    a.href = `https://el.wikipedia.org/?curid=${it.pageid}`;
                    a.target = '_blank'; a.rel = 'noopener noreferrer';
                    h3.append(a);
                    card.append(h3);
                    if (lib) {
                        card.append(lib.makeSaveBtn(() => ({
                            id: `wiki-${it.pageid}`,
                            type: 'Βιβλιογραφία',
                            title: it.title,
                            url: `https://el.wikipedia.org/?curid=${it.pageid}`,
                            source: 'Wikipedia Geosearch'
                        }), 'control-btn mini-save-btn'));
                    }
                    wikiOut.append(card);
                });
            } catch (e) {
                if (e?.name === 'AbortError') return;
                wikiOut.replaceChildren(createEl('p', 'live-note', 'Η αναζήτηση Wikimedia δεν είναι προσωρινά διαθέσιμη.'));
            }
        });

        updateLocationView(true);
    }

    initSpeechAccessibility();
    initQrHosts();
    initLocationPlatform();
})();
