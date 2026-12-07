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

    function fullDirectionLabel(deg) {
        const dirs = ['Βόρεια', 'Βορειοανατολικά', 'Ανατολικά', 'Νοτιοανατολικά', 'Νότια', 'Νοτιοδυτικά', 'Δυτικά', 'Βορειοδυτικά'];
        return dirs[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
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

    function getAthosMonasticActivity(dateObj) {
        try {
            const hStr = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Athens', hour: 'numeric', hour12: false }).format(dateObj);
            const h = (parseInt(hStr, 10) || 0) % 24;
            if (h >= 3 && h < 8) return 'Όρθρος / Θεία Λειτουργία';
            if (h >= 8 && h < 12) return 'Τράπεζα & Διακονήματα';
            if (h >= 12 && h < 16) return 'Διακονήματα / Μεσημβρινή ησυχία';
            if (h >= 16 && h < 19) return 'Εσπερινός';
            if (h >= 19 && h < 22) return 'Απόδειπνο';
            return 'Απόδειπνο / Νυχτερινή ησυχία';
        } catch (e) {
            return 'Αγιορειτικός ρυθμός ημέρας';
        }
    }

    // ===== 2. QR SVG Rendering & Print / Download ([data-qr-host]) =====
    function initQrHosts() {
        if (!window.AthosQR) return;
        document.querySelectorAll('[data-qr-host]').forEach((host) => {
            if (host.dataset.qrRendered === '1') return;
            host.dataset.qrRendered = '1';
            let rawUrl = host.dataset.qrUrl || window.location.href;
            if (window.location.search && host.dataset.qrUrl) {
                try {
                    const curU = new URL(window.location.href);
                    const defU = new URL(host.dataset.qrUrl, window.location.href);
                    if (curU.pathname.replace(/index\.html$/, '') === defU.pathname.replace(/index\.html$/, '')) {
                        rawUrl = window.location.href;
                    }
                } catch (e) {}
            }
            let fullUrl = rawUrl;
            try {
                const u = new URL(rawUrl, 'https://fyleas.github.io/');
                fullUrl = (u.hostname === '127.0.0.1' || u.hostname === 'localhost')
                    ? `https://fyleas.github.io${u.pathname}${u.search}`
                    : u.href;
            } catch (e) {}

            const svg = window.AthosQR.createSvg(fullUrl, Number(host.dataset.qrSize || 148));
            const wrap = createEl('div', 'qr-card-inner');
            const targetTitle = host.dataset.qrLabel || document.title.split('|')[0].trim() || 'Σύνδεσμος';
            const lbl = createEl('p', 'muted-sub', `Σάρωση QR: ${targetTitle}`);
            const linkEl = createEl('a', 'muted-sub', fullUrl);
            linkEl.href = fullUrl;
            linkEl.style.wordBreak = 'break-all';
            const Ico = window.AthosIcons;
            const dl = Ico
                ? Ico.makeControl({ icon: 'download', label: `Λήψη κωδικού QR για ${targetTitle}`, tooltip: 'Λήψη QR', labeled: true, shortLabel: 'Λήψη QR' })
                : createEl('button', 'control-btn mini-save-btn', 'Λήψη QR');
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
            wrap.append(svg, lbl, linkEl, dl);
            host.append(wrap);
        });
    }

    let locUnmountFns = [];

    function unmountLocation() {
        while (locUnmountFns.length) {
            const fn = locUnmountFns.pop();
            try { fn(); } catch (e) {}
        }
    }

    // ===== 3. Interactive Location, Safe Leaflet Map, Nearby Churches, Compass & GPX (/topothesia/) =====
    function initLocationPlatform() {
        const app = qs('#locationApp');
        if (!app) return;
        const locAbort = new AbortController();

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
        const compassDialRing = qs('#compassDialRing');
        const compassMoveArrow = qs('#compassMoveArrow');
        const compassDegreeBadge = qs('#compassDegreeBadge');
        const compassNorthType = qs('#compassNorthType');
        const compassAccuracyNote = qs('#compassAccuracyNote');
        const compassMovementNote = qs('#compassMovementNote');
        const compassManualRange = qs('#compassManualRange');
        const compassSensorBtn = qs('#compassSensorBtn');
        const compassRoseEl = qs('.compass-rose');
        const compassPickMapBtn = qs('#compassPickMapBtn');
        const compassRotateMapBtn = qs('#compassRotateMapBtn');
        const compassResetNorthBtn = qs('#compassResetNorthBtn');
        const compassResetNorthMainBtn = qs('#compassResetNorthMainBtn');
        const mapRotator = qs('#mapRotator');
        const mapCompassToggleBtn = qs('#mapCompassToggleBtn');
        const mapCompassMiniCard = qs('#mapCompassMiniCard');
        const hudCompassRing = qs('#hudCompassRing');
        const hudCompassDestArrow = qs('#hudCompassDestArrow');
        const hudCompassHeading = qs('#hudCompassHeading');
        const hudCompassDest = qs('#hudCompassDest');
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
        let posRev = 0;
        function setActivePos(next) {
            activePos = next;
            posRev++;
        }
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
        let activeChronoEra = 'all';
        try {
            const pq = new URLSearchParams(window.location.search).get('place');
            if (pq && placesData.some((p) => p.id === pq)) focusedPlaceId = pq;
        } catch (e) {}

        let mapObj = null;
        let markersLayer = null;
        let planLayer = null;
        let churchesLayer = null;
        let gpxLayer = null;
        let compassLineLayer = null;
        let compassPolyline = null;
        let compassTargetPin = null;
        let lastLineSig = '';
        let userMarker = null;
        let userAccCircle = null;
        let followGpsView = false;
        let leafletPromise = null;
        let watchId = null;
        let wakeLockRef = null;
        let compassHandler = null;
        let absOrientationSensor = null;
        let compassActive = false;
        let compassListening = false;
        let compassRafId = null;
        let pendingCompassArgs = null;
        let currentHeading = 0;
        let rawHeading = 0;
        let mapBearing = 0;
        let headingMode = 'manual'; // 'manual' | 'absolute' | 'magnetic' | 'relative'
        let sensorAccuracy = null;
        let gpsMoveHeading = null;
        let gpsSpeedKmh = null;
        let prevGpsCoord = null;
        let prevGpsTs = 0;
        let autoRotateMap = false;
        let pickTargetMode = false;
        let customTarget = null;
        let extAbort = { church: null, weather: null, wiki: null };
        let reqSeq = { church: 0, weather: 0, wiki: 0 };

        function readMyMapState() {
            const d = scopedRead(MY_MAP_KEY, null);
            return d && typeof d === 'object'
                ? { visited: Array.isArray(d.visited) ? d.visited : [], want: Array.isArray(d.want) ? d.want : [] }
                : { visited: [], want: [] };
        }

        function saveMyMapState(st) {
            const res = scopedWrite(MY_MAP_KEY, st, 'follows');
            if (acc) {
                if (!res?.ok) {
                    acc.requireAuth('save-map-state');
                    return { ok: false, error: res?.error || 'write-failed' };
                }
                return res;
            }
            return res === false ? { ok: false } : { ok: true };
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
            const res = scopedWrite(FAV_CHURCHES_KEY, list.slice(0, 20), 'follows');
            if (acc && !res?.ok) {
                acc.requireAuth('save-favorite-church');
                return false;
            }
            if (!acc && res === false) return false;
            return added;
        }

        function classifyZone(lat, lon) {
            const dAthos = haversineKm(lat, lon, 40.24, 24.25);
            const dOur = haversineKm(lat, lon, 40.3261, 23.9806);
            const dDafni = haversineKm(lat, lon, 40.2144, 24.2194);
            if (dDafni <= 3) return { id: 'port-dafni', title: 'Περιοχή Λιμένα Δάφνης (ενδεικτικά)', note: 'Κύριος λιμένας Άθωνα: ελέγξτε δρομολόγια Αγιορείτικων Γραμμών και θαλάσσια πρόγνωση.' };
            if (dOur <= 5) return { id: 'port-ouranoupoli', title: 'Περιοχή Ουρανούπολης (ενδεικτικά)', note: 'Πύλη αναχώρησης: Γραφείο Προσκυνητών για Διαμονητήριο, δρομολόγια πλοίων και θαλάσσιος καιρός.' };
            if (dAthos <= 24) return { id: 'athos', title: 'Αθωνική Χερσόνησος (προσεγγιστικά)', note: 'Η γεωγραφική ένδειξη δεν αποτελεί άδεια εισόδου. Δείτε πλησιέστερες Μονές (ευθεία απόσταση), τηλέφωνα φιλοξενίας και πυξίδα.' };
            if (lat >= 34.5 && lat <= 42.0 && lon >= 19.0 && lon <= 29.8) return { id: 'greece', title: 'Ελλάδα (εκτός Άθωνα)', note: 'Αναζητήστε κοντινούς Ορθοδόξους ναούς, τοπικές συνθήκες και προετοιμασία προσκυνήματος.' };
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
            if (compassSel || compassOut) {
                const sep2 = document.createTextNode(' · ');
                const btnCompass = createEl('button', 'control-btn mini-save-btn', 'Πυξίδα προς εδώ');
                btnCompass.type = 'button';
                btnCompass.style.marginTop = '0.35rem';
                btnCompass.addEventListener('click', () => {
                    customTarget = null;
                    focusedPlaceId = pl.id;
                    if (compassSel) compassSel.value = pl.id;
                    updateCompass();
                });
                links.append(sep2, btnCompass);
            }
            wrap.append(links);
            return wrap;
        }

        function enrichMonasteryPopup(placeId, lat, lon, existingContent) {
            // 1. Patron Saint / Founder / Ascetic from ATHOS_RELATIONSHIPS
            var edges = (window.ATHOS_RELATIONSHIPS && window.ATHOS_RELATIONSHIPS.edges) || [];
            var matched = edges.filter(function (e) { return e.targetId === placeId; });
            if (matched.length) {
                matched.forEach(function (edge) {
                    var line = createEl('div', 'muted-sub');
                    line.style.marginTop = '0.25rem';
                    var parts = [];
                    var relLabel = edge.relation === 'patronOf' ? '\u03A0\u03BF\u03BB\u03B9\u03BF\u03CD\u03C7\u03BF\u03C2:'
                        : edge.relation === 'founded' ? '\u039A\u03C4\u03AF\u03C4\u03C9\u03C1:'
                        : edge.relation === 'abbotAt' ? '\u0397\u03B3\u03BF\u03CD\u03BC\u03B5\u03BD\u03BF\u03C2:'
                        : edge.relation === 'livedAt' ? '\u0391\u03C3\u03BA\u03AE\u03C4\u03B5\u03C5\u03C3\u03B5:'
                        : '\u03A3\u03C7\u03B5\u03C4. \u0386\u03B3\u03B9\u03BF\u03C2:';
                    var targetNote = (edge.targetType && edge.targetType !== 'monastery' && edge.targetName)
                        ? ' (' + edge.targetName + ')'
                        : '';
                    if (edge.saintName) parts.push(relLabel + ' ' + edge.saintName + targetNote);
                    if (edge.feastJulian) {
                        var fj = String(edge.feastJulian).trim();
                        var fjMatch = fj.match(/^(\d{2})-(\d{2})$/);
                        var fjLabel = fjMatch ? (fjMatch[2] + '/' + fjMatch[1]) : fj;
                        parts.push('\u0395\u03BF\u03C1\u03C4\u03AE: ' + fjLabel + ' \u0399\u03BF\u03C5\u03BB.');
                    }
                    if (parts.length) line.textContent = parts.join(' \u00B7 ');
                    if (line.textContent) existingContent.append(line);
                });
            }

            // 2. Sunrise/Sunset from SunCalc
            if (window.SunCalc) {
                var now = new Date();
                var times = window.SunCalc.getTimes(now, lat, lon);
                var srOk = times.sunrise instanceof Date && !Number.isNaN(times.sunrise.getTime());
                var ssOk = times.sunset instanceof Date && !Number.isNaN(times.sunset.getTime());
                if (srOk && ssOk) {
                    var fmt = new Intl.DateTimeFormat('el-GR', { timeZone: 'Europe/Athens', hour: '2-digit', minute: '2-digit' });
                    var daylightMin = Math.round((times.sunset.getTime() - times.sunrise.getTime()) / 60000);
                    var dH = Math.floor(daylightMin / 60);
                    var dM = daylightMin % 60;
                    var sunLine = createEl('div', 'muted-sub');
                    sunLine.style.marginTop = '0.15rem';
                    sunLine.textContent = '\u0391\u03BD\u03B1\u03C4\u03BF\u03BB\u03AE: ' + fmt.format(times.sunrise) + ' \u00B7 \u0394\u03CD\u03C3\u03B7: ' + fmt.format(times.sunset) + ' \u00B7 \u03A6\u03C9\u03C2: ' + dH + '\u03C9 ' + dM + '\'';
                    existingContent.append(sunLine);
                }
            }

            // 3. Visited/Want status badge
            var myMap = readMyMapState();
            var isVisited = myMap.visited.indexOf(placeId) >= 0;
            var isWant = myMap.want.indexOf(placeId) >= 0;
            if (isVisited || isWant) {
                var badge = createEl('span', '');
                badge.style.display = 'inline-block';
                badge.style.marginTop = '0.25rem';
                badge.style.padding = '0.1rem 0.4rem';
                badge.style.borderRadius = '0.25rem';
                badge.style.fontSize = '0.78rem';
                badge.style.fontWeight = '600';
                if (isVisited) {
                    badge.style.background = '#5cb85c';
                    badge.style.color = '#fff';
                    badge.textContent = '\u0395\u03C0\u03B9\u03C3\u03BA\u03AD\u03C6\u03B8\u03B7\u03BA\u03B1';
                } else {
                    badge.style.background = '#e0ca92';
                    badge.style.color = '#17130f';
                    badge.textContent = '\u0398\u03AD\u03BB\u03C9 \u03BD\u03B1 \u03B5\u03C0\u03B9\u03C3\u03BA\u03B5\u03C6\u03B8\u03CE';
                }
                existingContent.append(badge);
            }

            // 4. Summit Challenge Calculator (#10)
            var isSummit = placeId === 'summit'
                || placeId === 'athos-summit'
                || (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat - 40.1572) < 0.01 && Math.abs(lon - 24.3264) < 0.01)
                || (existingContent && existingContent.textContent && existingContent.textContent.indexOf('\u039A\u03BF\u03C1\u03C5\u03C6\u03AE') >= 0);
            if (isSummit) {
                var summitAlert = createEl('div', 'feast-alert');
                summitAlert.style.marginTop = '0.35rem';
                var summitTitle = createEl('div', 'feast-alert-title', '\u03A5\u03C8\u03CC\u03BC\u03B5\u03C4\u03C1\u03BF: 2.033 \u03BC. \u00B7 \u0391\u03BD\u03AC\u03B2\u03B1\u03C3\u03B7 \u03B1\u03C0\u03CC \u03A0\u03B1\u03BD\u03B1\u03B3\u03AF\u03B1 (~1.500 \u03BC.): ~4\u20135 \u03CE\u03C1\u03B5\u03C2 \u03BC\u03B5\u03C4\' \u03B5\u03C0\u03B9\u03C3\u03C4\u03C1\u03BF\u03C6\u03AE\u03C2');
                var summitSub = createEl('div', 'feast-alert-sub', '\u03A0\u03C1\u03BF\u03B5\u03B9\u03B4\u03BF\u03C0\u03BF\u03AF\u03B7\u03C3\u03B7: \u0395\u03BB\u03AD\u03B3\u03BE\u03C4\u03B5 \u03AC\u03BD\u03B5\u03BC\u03BF \u03BA\u03B1\u03B9 \u03B8\u03B5\u03C1\u03BC\u03BF\u03BA\u03C1\u03B1\u03C3\u03AF\u03B1 \u03BA\u03BF\u03C1\u03C5\u03C6\u03AE\u03C2 \u03C0\u03C1\u03B9\u03BD \u03C4\u03B7\u03BD \u03B1\u03BD\u03AC\u03B2\u03B1\u03C3\u03B7 ');
                var kairosLink = createEl('a', '', '\u03A0\u03C1\u03CC\u03B3\u03BD\u03C9\u03C3\u03B7 \u039A\u03B1\u03B9\u03C1\u03BF\u03CD \u2192');
                kairosLink.href = relToRoot('kairos/index.html');
                summitSub.append(kairosLink);
                summitAlert.append(summitTitle, summitSub);
                existingContent.append(summitAlert);
            }

            return existingContent;
        }

        function buildChurchPopupEl(r) {
            const wrap = createEl('div');
            const st = document.createElement('strong');
            st.textContent = r.name;
            wrap.append(st, document.createElement('br'), document.createTextNode(`${r.dist.toFixed(1)} χλμ`));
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
                        const oldScript = qs('#leafletScript');
                        if (oldScript) oldScript.remove();
                        const s = document.createElement('script');
                        s.id = 'leafletScript';
                        s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
                        s.onload = res;
                        s.onerror = rej;
                        document.body.append(s);
                    });
                    return true;
                } catch (e) {
                    leafletPromise = null;
                    const oldScript = qs('#leafletScript');
                    if (oldScript) oldScript.remove();
                    return false;
                }
            })();
            return leafletPromise;
        }

        async function drawPlaceMarkers() {
            const mapDiv = qs('#athosLeafletMap');
            if (!mapDiv || locAbort.signal.aborted) return;
            const ok = await ensureLeaflet();
            if (locAbort.signal.aborted || !qs('#athosLeafletMap')) return;
            if (!ok || !window.L) {
                mapDiv.textContent = 'Ο διαδραστικός χάρτης δεν φορτώθηκε (εκτός σύνδεσης) — χρησιμοποιήστε τον κατάλογο σημείων παρακάτω.';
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
                compassLineLayer = window.L.layerGroup().addTo(mapObj);
                mapObj.on('click', (ev) => {
                    if (!pickTargetMode || !ev?.latlng) return;
                    customTarget = {
                        id: '__custom_map_point__',
                        name: `Σημείο χάρτη (${ev.latlng.lat.toFixed(4)}, ${ev.latlng.lng.toFixed(4)})`,
                        lat: ev.latlng.lat,
                        lon: ev.latlng.lng
                    };
                    pickTargetMode = false;
                    applyMapRotation(mapBearing);
                    if (compassPickMapBtn) {
                        compassPickMapBtn.setAttribute('aria-pressed', 'false');
                        compassPickMapBtn.classList.remove('is-active');
                        compassPickMapBtn.textContent = 'Επιλογή σημείου στον χάρτη';
                    }
                    if (compassSel) {
                        let opt = compassSel.querySelector('option[value="__custom_map_point__"]');
                        if (!opt) {
                            opt = new Option(customTarget.name, '__custom_map_point__');
                            compassSel.prepend(opt);
                        } else {
                            opt.textContent = customTarget.name;
                        }
                        compassSel.value = '__custom_map_point__';
                    }
                    updateCompass();
                });
            }

            markersLayer.clearLayers();
            if (planLayer) planLayer.clearLayers();

            const myMap = readMyMapState();
            const plan = window.AthosPlan ? window.AthosPlan.getPlan() : { placeIds: [] };
            const plannedIds = new Set(plan.placeIds || []);
            const plannedPts = [];

            const eraPlaceSet = (activeChronoEra !== 'all')
                ? new Set(getChronoEraPlaces(activeChronoEra).map((p) => p.id))
                : null;

            placesData.forEach((pl) => {
                const isVisited = myMap.visited.includes(pl.id);
                const isWant = myMap.want.includes(pl.id);
                const isPlanned = plannedIds.has(pl.id);
                const isFocused = focusedPlaceId === pl.id;

                if (eraPlaceSet && !eraPlaceSet.has(pl.id)) return;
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
                var popupEl = buildPlacePopupEl(pl, isPlanned);
                enrichMonasteryPopup(pl.id, pl.lat, pl.lon, popupEl);
                m.bindPopup(popupEl);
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

        // ===== Sunset Countdown Banner (Idea #8) =====
        var sunsetBannerEl = null;
        var sunsetBannerTimer = null;

        function updateSunsetBanner() {
            if (!window.SunCalc) return;
            // Only show if user position is from GPS
            if (activePos.source !== 'gps') {
                removeSunsetBanner();
                return;
            }
            var mapDiv = qs('#athosLeafletMap');
            if (!mapDiv) {
                removeSunsetBanner();
                return;
            }

            var now = new Date();
            var times = window.SunCalc.getTimes(now, activePos.lat, activePos.lon);
            var ssOk = times.sunset instanceof Date && !Number.isNaN(times.sunset.getTime());
            var srOk = times.sunrise instanceof Date && !Number.isNaN(times.sunrise.getTime());

            if (!ssOk) {
                removeSunsetBanner();
                return;
            }

            var remMs = times.sunset.getTime() - now.getTime();
            var remMin = Math.round(remMs / 60000);

            if (remMin <= 0) {
                // After sunset: show "night" message
                ensureSunsetBanner(mapDiv);
                sunsetBannerEl.style.background = 'rgba(23,19,15,0.88)';
                sunsetBannerEl.style.color = '#e0ca92';
                sunsetBannerEl.textContent = '\u0394\u03CD\u03C3\u03B7 \u03AE\u03BB\u03B9\u03BF\u03C5 \u03C0\u03B1\u03C1\u03AE\u03BB\u03B8\u03B5 \u2014 \u03BD\u03C5\u03C7\u03C4\u03B5\u03C1\u03B9\u03BD\u03AD\u03C2 \u03C3\u03C5\u03BD\u03B8\u03AE\u03BA\u03B5\u03C2';
                return;
            }

            var rH = Math.floor(remMin / 60);
            var rM = remMin % 60;
            var fmt = new Intl.DateTimeFormat('el-GR', { timeZone: activePos.tz || 'Europe/Athens', hour: '2-digit', minute: '2-digit' });

            ensureSunsetBanner(mapDiv);
            if (remMin <= 60) {
                sunsetBannerEl.style.background = 'rgba(158,57,66,0.92)';
                sunsetBannerEl.style.color = '#fff';
            } else {
                sunsetBannerEl.style.background = 'rgba(212,179,108,0.92)';
                sunsetBannerEl.style.color = '#17130f';
            }
            var timeStr = rH > 0 ? (rH + '\u03C9 ' + rM + '\u0027') : (rM + ' \u03BB\u03B5\u03C0\u03C4\u03AC');
            sunsetBannerEl.textContent = '\u0394\u03CD\u03C3\u03B7: ' + fmt.format(times.sunset) + ' \u00B7 \u03A5\u03C0\u03CC\u03BB\u03BF\u03B9\u03C0\u03BF \u03C6\u03C9\u03C4\u03CC\u03C2: ' + timeStr;
        }

        function ensureSunsetBanner(mapDiv) {
            if (sunsetBannerEl) return;
            sunsetBannerEl = createEl('div', '');
            sunsetBannerEl.id = 'sunsetCountdownBanner';
            sunsetBannerEl.setAttribute('role', 'status');
            sunsetBannerEl.setAttribute('aria-live', 'polite');
            sunsetBannerEl.style.cssText = 'position:absolute;top:0.5rem;left:50%;transform:translateX(-50%);z-index:1000;padding:0.35rem 1rem;border-radius:0.5rem;font-size:0.85rem;font-weight:600;pointer-events:none;box-shadow:0 2px 8px rgba(0,0,0,0.25);white-space:nowrap;';
            // Insert into map container so it floats over the map
            var container = mapDiv.parentElement || mapDiv;
            container.style.position = container.style.position || 'relative';
            container.append(sunsetBannerEl);
        }

        function removeSunsetBanner() {
            if (sunsetBannerEl) {
                sunsetBannerEl.remove();
                sunsetBannerEl = null;
            }
            if (sunsetBannerTimer) {
                clearInterval(sunsetBannerTimer);
                sunsetBannerTimer = null;
            }
        }

        function startSunsetBannerUpdates() {
            updateSunsetBanner();
            if (sunsetBannerTimer) clearInterval(sunsetBannerTimer);
            sunsetBannerTimer = setInterval(updateSunsetBanner, 60000); // update every minute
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

            // Historical Timeline Era Filter Bar (Χρονομηχανή Άθωνα)
            const tBar = createEl('div', 'cal-toolbar');
            tBar.id = 'mapTimelineBar';
            tBar.style.cssText = 'justify-content:flex-start;margin-top:0.4rem';
            const tLbl = createEl('span', 'muted-sub', 'Χρονομηχανή:');
            tBar.append(tLbl);
            const tSummary = createEl('p', 'live-note', '');
            tSummary.id = 'mapChronoSummary';
            tSummary.style.marginTop = '0.35rem';

            const updateChronoSummary = () => {
                const era = ATHOS_CHRONO_ERAS.find((e) => e.id === activeChronoEra) || ATHOS_CHRONO_ERAS[0];
                if (era.id === 'all') {
                    tSummary.textContent = 'Προβολή όλων των 20 Ιερών Μονών, 6 Σκητών και λιμένων (963–Σήμερα).';
                    return;
                }
                const eraPlaces = getChronoEraPlaces(era.id);
                const names = eraPlaces.slice(0, 6).map((p) => p.name).join(', ');
                tSummary.textContent = `${era.label}: ${era.desc}${names ? ` · Ενδεικτικά στον χάρτη (${eraPlaces.length}): ${names}` : ''}`;
            };

            ATHOS_CHRONO_ERAS.forEach((era) => {
                const eb = createEl('button', 'control-btn mini-save-btn', era.shortLabel);
                eb.type = 'button';
                eb.dataset.chronoEra = era.id;
                eb.setAttribute('aria-pressed', era.id === activeChronoEra ? 'true' : 'false');
                eb.addEventListener('click', () => {
                    activeChronoEra = era.id;
                    tBar.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === eb)));
                    updateChronoSummary();
                    drawPlaceMarkers();
                });
                tBar.append(eb);
            });
            updateChronoSummary();
            mapDiv.before(tBar, tSummary);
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
                const isDiaspora = activeTz !== 'Europe/Athens' || zone.id === 'abroad';
                try {
                    const localStr = new Intl.DateTimeFormat('el-GR', { timeZone: activeTz, hour: '2-digit', minute: '2-digit', weekday: 'short', day: 'numeric', month: 'short' }).format(now);
                    const athosStr = new Intl.DateTimeFormat('el-GR', { timeZone: 'Europe/Athens', hour: '2-digit', minute: '2-digit' }).format(now);
                    const diffHrs = (tzOffsetMinutes(activeTz, now) - tzOffsetMinutes('Europe/Athens', now)) / 60;
                    const diffLabel = diffHrs === 0 ? 'Ίδια ζώνη ώρας με Άθωνα' : `Διαφορά με Άθωνα: ${diffHrs > 0 ? `+${diffHrs}` : diffHrs} ώρες`;

                    if (isDiaspora) {
                        const bridgeBox = createEl('div', 'live-note diaspora-bridge-note');
                        bridgeBox.append(createEl('span', 'hub-card-kicker', 'Γέφυρα Διασποράς'));
                        bridgeBox.append(createEl('p', 'fast-main', `Τοπική ώρα (${activePos.label}): ${localStr} · Άγιον Όρος (Europe/Athens): ${athosStr} (${diffLabel})`));
                        bridgeBox.append(createEl('p', 'muted-sub', `Τρέχων αγιορειτικός ρυθμός: ${getAthosMonasticActivity(now)}`));

                        const arrival = window.AthosPlan?.getPlan()?.arrival;
                        if (arrival && ctx.isValidDateKey?.(arrival) && ctx.diffCivilDays) {
                            const todayAthens = ctx.athensDateKey(now);
                            const daysLeft = ctx.diffCivilDays(todayAthens, arrival);
                            let countdownTxt = '';
                            if (daysLeft > 1) countdownTxt = `Απομένουν ${daysLeft} ημέρες έως την άφιξη (${ctx.formatGreekDate(arrival, false)}).`;
                            else if (daysLeft === 1) countdownTxt = `Απομένει 1 ημέρα έως την άφιξη (${ctx.formatGreekDate(arrival, false)}).`;
                            else if (daysLeft === 0) countdownTxt = `Ημέρα άφιξης σήμερα (${ctx.formatGreekDate(arrival, false)}).`;
                            else countdownTxt = `Προγραμματισμένη άφιξη: ${ctx.formatGreekDate(arrival, false)}.`;
                            bridgeBox.append(createEl('p', 'muted-sub', countdownTxt));
                        }
                        contextBox.append(bridgeBox);
                    } else {
                        contextBox.append(createEl('p', 'fast-main', `Τοπική ώρα (${activePos.label}): ${localStr} · Ώρα Άθωνα: ${athosStr} (${diffLabel})`));
                    }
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

            // Pilgrim Rendezvous QR Share & Overlap Checker (#26)
            (function renderRendezvousCard() {
                if (!window.AthosPlan) return;
                let rdvParam = '';
                try {
                    rdvParam = new URLSearchParams(window.location.search).get('rendezvous') || '';
                } catch (e) {}
                if (!window.AthosQR && !rdvParam) return;

                let rdvBox = qs('#locRendezvousBox');
                if (!rdvBox) {
                    rdvBox = createEl('section', 'hub-card');
                    rdvBox.id = 'locRendezvousBox';
                    rdvBox.style.marginTop = '0.75rem';
                    if (planBox && planBox.parentNode) {
                        planBox.parentNode.insertBefore(rdvBox, planBox.nextSibling);
                    } else {
                        app.prepend(rdvBox);
                    }
                }
                rdvBox.replaceChildren();
                rdvBox.append(createEl('span', 'hub-card-kicker', 'Συνάντηση Συνοδοιπόρων (QR)'));

                const myPlan = window.AthosPlan.getPlan() || { arrival: '', departure: '', placeIds: [] };

                if (rdvParam) {
                    let peer = null;
                    try {
                        const trimmed = String(rdvParam).trim();
                        if (trimmed.startsWith('{')) {
                            peer = JSON.parse(trimmed);
                        } else {
                            const b64 = trimmed.replace(/-/g, '+').replace(/_/g, '/');
                            const padded = b64 + '==='.slice((b64.length + 3) % 4);
                            peer = JSON.parse(decodeURIComponent(escape(atob(padded))));
                        }
                    } catch (e) {
                        peer = null;
                    }

                    const cmpWrap = createEl('div', 'live-note');
                    cmpWrap.style.marginBottom = '0.5rem';
                    if (!peer || typeof peer !== 'object') {
                        cmpWrap.append(createEl('p', 'muted-sub', 'Ο σύνδεσμος συνάντησης (?rendezvous=) δεν είναι έγκυρος.'));
                    } else {
                        const myIds = new Set(Array.isArray(myPlan.placeIds) ? myPlan.placeIds : []);
                        const peerIds = Array.isArray(peer.p) ? peer.p : [];
                        const seen = new Set();
                        const sharedNames = [];
                        peerIds.forEach((id) => {
                            if (myIds.has(id) && !seen.has(id)) {
                                seen.add(id);
                                const hit = placesData.find((pl) => pl.id === id);
                                sharedNames.push(hit ? hit.name : id);
                            }
                        });
                        cmpWrap.append(createEl(
                            'p',
                            'fast-main',
                            `Κοινές Μονές: ${sharedNames.length ? sharedNames.join(', ') : 'Καμία κοινή στάση'}`
                        ));

                        const myA = typeof myPlan.arrival === 'string' ? myPlan.arrival : '';
                        const myD = (typeof myPlan.departure === 'string' && myPlan.departure) ? myPlan.departure : myA;
                        const peerA = typeof peer.a === 'string' ? peer.a : '';
                        const peerD = (typeof peer.d === 'string' && peer.d) ? peer.d : peerA;
                        let dateOverlapTxt = 'Δεν έχουν οριστεί ημερομηνίες και στα δύο προγράμματα';
                        if (myA && peerA) {
                            const oStart = myA > peerA ? myA : peerA;
                            const oEnd = myD < peerD ? myD : peerD;
                            if (oStart <= oEnd) {
                                dateOverlapTxt = oStart === oEnd
                                    ? ctx.formatGreekDate(oStart, false)
                                    : `${ctx.formatGreekDate(oStart, false)} – ${ctx.formatGreekDate(oEnd, false)}`;
                            } else {
                                dateOverlapTxt = 'Χωρίς σύμπτωση ημερομηνιών';
                            }
                        }
                        cmpWrap.append(createEl('p', 'muted-sub', `Κοινές Ημερομηνίες: ${dateOverlapTxt}`));
                    }
                    rdvBox.append(cmpWrap);
                }

                if (window.AthosQR) {
                    const details = createEl('details');
                    if (rdvBox.dataset.qrOpen === '1') details.open = true;
                    details.addEventListener('toggle', () => {
                        rdvBox.dataset.qrOpen = details.open ? '1' : '0';
                    });
                    const summary = createEl('summary', '', 'Κοινοποίηση Διαδρομής (QR)');
                    summary.style.cursor = 'pointer';
                    summary.style.fontWeight = '600';
                    const body = createEl('div');
                    body.style.marginTop = '0.5rem';

                    const shareBtn = createEl('button', 'control-btn mini-save-btn', 'Κοινοποίηση Διαδρομής (QR)');
                    shareBtn.type = 'button';
                    const qrOut = createEl('div');
                    qrOut.style.marginTop = '0.5rem';

                    shareBtn.addEventListener('click', () => {
                        const cur = window.AthosPlan.getPlan() || { arrival: '', departure: '', placeIds: [] };
                        const payload = {
                            a: cur.arrival || '',
                            d: cur.departure || '',
                            p: Array.isArray(cur.placeIds) ? cur.placeIds : []
                        };
                        let encoded = '';
                        try {
                            encoded = btoa(unescape(encodeURIComponent(JSON.stringify(payload))))
                                .replace(/\+/g, '-')
                                .replace(/\//g, '_')
                                .replace(/=+$/, '');
                        } catch (e) {
                            encoded = JSON.stringify(payload);
                        }
                        const sharePath = relToRoot(`topothesia/index.html?rendezvous=${encodeURIComponent(encoded)}`);
                        let shareUrl = sharePath;
                        try {
                            const u = new URL(sharePath, window.location.href);
                            shareUrl = (u.hostname === '127.0.0.1' || u.hostname === 'localhost')
                                ? `https://fyleas.github.io${u.pathname}${u.search}`
                                : u.href;
                        } catch (e) {}

                        const svg = window.AthosQR.createSvg(shareUrl, 160);
                        const wrap = createEl('div', 'qr-card-inner');
                        const linkEl = createEl('a', 'muted-sub', shareUrl);
                        linkEl.href = shareUrl;
                        linkEl.style.wordBreak = 'break-all';
                        wrap.append(svg, linkEl);
                        qrOut.replaceChildren(wrap);
                    });

                    body.append(shareBtn, qrOut);
                    details.append(summary, body);
                    rdvBox.append(details);
                }
            })();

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
                        const res = saveMyMapState(st);
                        if (!res?.ok) return;
                        updateLocationView(false);
                    });

                    const visM = Ico ? Ico.metaFor('visited', isVisited, pl.name) : null;
                    const visBtn = Ico
                        ? Ico.makeControl({ icon: visM.icon, label: visM.label, tooltip: visM.tooltip, pressed: isVisited })
                        : createEl('button', 'control-btn mini-save-btn', isVisited ? 'Επισκέφθηκα' : 'Επισκέφθηκα');
                    visBtn.addEventListener('click', () => {
                        const st = readMyMapState();
                        st.visited = st.visited.includes(pl.id) ? st.visited.filter((x) => x !== pl.id) : [...st.visited, pl.id];
                        const res = saveMyMapState(st);
                        if (!res?.ok) return;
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
            startSunsetBannerUpdates();
        }

        function getCompassTarget() {
            if (compassSel?.value === '__custom_map_point__' && customTarget) return customTarget;
            return placesData.find((p) => p.id === compassSel?.value) || customTarget || placesData[0] || null;
        }

        function drawCompassTargetLine(target) {
            if (!compassLineLayer || !window.L || !target) return;
            const sig = `${activePos.lat.toFixed(6)}|${activePos.lon.toFixed(6)}|${target.id}|${target.lat.toFixed(6)}|${target.lon.toFixed(6)}`;
            if (sig === lastLineSig && compassPolyline && compassLineLayer.hasLayer(compassPolyline)) return;
            lastLineSig = sig;
            const pts = [[activePos.lat, activePos.lon], [target.lat, target.lon]];
            if (compassPolyline && compassLineLayer.hasLayer(compassPolyline)) {
                compassPolyline.setLatLngs(pts);
            } else {
                compassPolyline = window.L.polyline(pts, {
                    color: '#d4b36c', weight: 2.5, dashArray: '5, 6', opacity: 0.9
                }).addTo(compassLineLayer);
            }
            if (target.id === '__custom_map_point__') {
                if (compassTargetPin && compassLineLayer.hasLayer(compassTargetPin)) {
                    compassTargetPin.setLatLng([target.lat, target.lon]);
                    compassTargetPin.setPopupContent(createEl('span', '', target.name));
                } else {
                    compassTargetPin = window.L.circleMarker([target.lat, target.lon], {
                        radius: 7, color: '#ffffff', weight: 2, fillColor: '#d4b36c', fillOpacity: 0.95
                    }).addTo(compassLineLayer);
                    compassTargetPin.bindPopup(createEl('span', '', target.name));
                }
            } else if (compassTargetPin) {
                try { compassLineLayer.removeLayer(compassTargetPin); } catch (e) {}
                compassTargetPin = null;
            }
        }

        function setSvgRotate(el, deg, cx, cy) {
            if (!el) return;
            const d = Math.round(deg * 10) / 10;
            el.setAttribute('transform', `rotate(${d} ${cx} ${cy})`);
        }

        function tiltCompensatedHeadingDeg(alpha, beta, gamma, scrAngle) {
            if (typeof alpha !== 'number' || !Number.isFinite(alpha)) return null;
            let deg = 360 - alpha;
            if (typeof beta === 'number' && Number.isFinite(beta) && typeof gamma === 'number' && Number.isFinite(gamma)) {
                const d2r = Math.PI / 180;
                const _x = beta * d2r;
                const _y = gamma * d2r;
                const _z = alpha * d2r;
                const cX = Math.cos(_x), cY = Math.cos(_y), cZ = Math.cos(_z);
                const sX = Math.sin(_x), sY = Math.sin(_y), sZ = Math.sin(_z);
                const Zx = -cZ * sY - sZ * sX * cY;
                const Zy = -sZ * sY + cZ * sX * cY;
                const Yx = -sZ * cX;
                const Yy = cZ * cX;
                const zMag = Math.hypot(Zx, Zy);
                const yMag = Math.hypot(Yx, Yy);
                if (zMag >= yMag && zMag > 0.25) {
                    deg = Math.atan2(Zx, Zy) * (180 / Math.PI);
                } else if (yMag > 0.25) {
                    deg = Math.atan2(Yx, Yy) * (180 / Math.PI);
                }
            }
            return (((deg + (scrAngle || 0)) % 360) + 360) % 360;
        }

        function quaternionHeadingDeg(q) {
            if (!q || q.length < 4) return null;
            const [x, y, z, w] = q;
            if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) || !Number.isFinite(w)) return null;
            const Yx = 2 * (x * y - w * z);
            const Yy = 1 - 2 * (x * x + z * z);
            const Zx = -2 * (x * z + w * y);
            const Zy = -2 * (y * z - w * x);
            const yMag = Math.hypot(Yx, Yy);
            const zMag = Math.hypot(Zx, Zy);
            const rad = (zMag >= yMag && zMag > 0.2) ? Math.atan2(Zx, Zy) : Math.atan2(Yx, Yy);
            return ((rad * (180 / Math.PI)) % 360 + 360) % 360;
        }

        function applyMapRotation(deg) {
            if (!mapRotator) return;
            // Temporarily hold North-up (0 deg) during interactive map-click picking OR when heading is relative (F-13/F-14)
            if (autoRotateMap && !pickTargetMode && headingMode !== 'relative') {
                mapBearing = ((Math.round(deg) % 360) + 360) % 360;
                mapRotator.style.transform = `rotate(${-mapBearing}deg)`;
            } else {
                mapBearing = 0;
                mapRotator.style.transform = '';
            }
        }

        function updateCompass(deviceHeadingDeg, sensorRefMode) {
            if (!compassSel && !compassOut && !compassDialRing && !hudCompassHeading) return;
            if (typeof deviceHeadingDeg === 'number' && Number.isFinite(deviceHeadingDeg)) {
                rawHeading = ((deviceHeadingDeg % 360) + 360) % 360;
                currentHeading = ((Math.round(rawHeading) % 360) + 360) % 360;
                if (compassManualRange) compassManualRange.value = String(currentHeading);
            }
            const hDeg = currentHeading;
            const dialDeg = typeof rawHeading === 'number' && Number.isFinite(rawHeading) ? rawHeading : hDeg;
            const isRelativeOnly = headingMode === 'relative';
            const dirFull = isRelativeOnly ? 'Σχετική γωνία' : fullDirectionLabel(hDeg);
            const headingStr = `${hDeg}° ${dirFull}`;

            if (compassDegreeBadge) compassDegreeBadge.textContent = headingStr;
            if (hudCompassHeading) hudCompassHeading.textContent = headingStr;
            setSvgRotate(compassDialRing, -dialDeg, 60, 60);
            setSvgRotate(hudCompassRing, -dialDeg, 50, 50);

            if (compassNorthType) {
                compassNorthType.textContent = headingMode === 'absolute'
                    ? 'Γεωγραφικός / Αληθής Βορράς'
                    : headingMode === 'magnetic'
                        ? 'Μαγνητικός Βορράς'
                        : isRelativeOnly
                            ? 'Σχετικός προσανατολισμός (κίνηση συσκευής)'
                            : 'Χειροκίνητη προσομοίωση (Υπολογιστής)';
            }

            if (compassAccuracyNote) {
                if (headingMode === 'manual') {
                    const needsGesture = typeof window.DeviceOrientationEvent?.requestPermission === 'function';
                    const gpsAccTxt = Number.isFinite(activePos.accuracy) ? ` · GPS ±${Math.round(activePos.accuracy)} μ.` : '';
                    compassAccuracyNote.textContent = needsGesture
                        ? `Πατήστε την πυξίδα ή «Ενεργοποίηση Αισθητήρων»${gpsAccTxt}`
                        : `Χειροκίνητος έλεγχος${gpsAccTxt}`;
                } else if (isRelativeOnly) {
                    compassAccuracyNote.textContent = 'Ακολουθεί την περιστροφή της συσκευής (χωρίς απόλυτο μαγνητικό Βορρά)';
                } else if (typeof sensorAccuracy === 'number' && Number.isFinite(sensorAccuracy) && sensorAccuracy > 0) {
                    const calWarn = sensorAccuracy > 25 ? ' (συνιστάται βαθμονόμηση κίνησης «8»)' : ' (καλή βαθμονόμηση)';
                    compassAccuracyNote.textContent = `Αισθητήρας ±${Math.round(sensorAccuracy)}°${calWarn}`;
                } else {
                    compassAccuracyNote.textContent = headingMode === 'absolute' ? 'Απόλυτος αισθητήρας (άγνωστη ακρίβεια)' : 'Μαγνητικός αισθητήρας (κινήστε σε σχήμα 8 αν αποκλίνει)';
                }
            }

            if (compassMovementNote) {
                if (typeof gpsMoveHeading === 'number' && Number.isFinite(gpsMoveHeading)) {
                    const mvDeg = Math.round(gpsMoveHeading);
                    const spdTxt = Number.isFinite(gpsSpeedKmh) ? ` · ${gpsSpeedKmh.toFixed(1)} km/h` : '';
                    compassMovementNote.textContent = `${mvDeg}° ${fullDirectionLabel(mvDeg)}${spdTxt}`;
                    if (compassMoveArrow) {
                        compassMoveArrow.hidden = false;
                        setSvgRotate(compassMoveArrow, (mvDeg - dialDeg + 360) % 360, 60, 60);
                    }
                } else {
                    compassMovementNote.textContent = activePos.source === 'gps' ? 'Σταθερή θέση (κινηθείτε για ένδειξη πορείας)' : 'Αναμονή GPS';
                    if (compassMoveArrow) compassMoveArrow.hidden = true;
                }
            }

            applyMapRotation(autoRotateMap ? hDeg : 0);

            const target = getCompassTarget();
            if (!target) return;
            const dist = haversineKm(activePos.lat, activePos.lon, target.lat, target.lon);
            const brg = bearingDeg(activePos.lat, activePos.lon, target.lat, target.lon);
            const targetRelRot = (brg - dialDeg + 360) % 360;
            if (compassNeedle) {
                compassNeedle.hidden = false;
                setSvgRotate(compassNeedle, targetRelRot, 60, 60);
            }
            if (hudCompassDestArrow) {
                hudCompassDestArrow.hidden = false;
                setSvgRotate(hudCompassDestArrow, targetRelRot, 50, 50);
            }
            if (hudCompassDest) {
                hudCompassDest.textContent = isRelativeOnly
                    ? `${target.name}: ${Math.round(brg)}° ${bearingLabel(brg)} (σχετική) · ${dist.toFixed(1)} χλμ`
                    : `${target.name}: ${Math.round(brg)}° ${bearingLabel(brg)} · ${dist.toFixed(1)} χλμ`;
            }
            if (compassOut) {
                const refSuffix = sensorRefMode === 'magnetic'
                    ? ' · Μαγνητικός αισθητήρας (προσεγγιστική)'
                    : isRelativeOnly
                        ? ' · Σχετικός αισθητήρας κίνησης (χωρίς μαγνητικό Βορρά)'
                        : '';
                compassOut.textContent = `Προορισμός «${target.name}»: ${Math.round(brg)}° (${fullDirectionLabel(brg)}) · Ευθεία απόσταση ${dist.toFixed(1)} χλμ${refSuffix}. (Ενδεικτική κατεύθυνση — δεν αποτελεί μονοπάτι.)`;
            }
            drawCompassTargetLine(target);
        }

        function scheduleCompassUpdate(deviceHeadingDeg, sensorRefMode) {
            pendingCompassArgs = [deviceHeadingDeg, sensorRefMode];
            if (compassRafId !== null) return;
            const raf = window.requestAnimationFrame || ((fn) => setTimeout(fn, 16));
            compassRafId = raf(() => {
                compassRafId = null;
                if (locAbort.signal.aborted || !pendingCompassArgs) return;
                const args = pendingCompassArgs;
                pendingCompassArgs = null;
                updateCompass(args[0], args[1]);
            });
        }

        ensureMapFilterBar();

        if (compassSel && placesData.length) {
            placesData.forEach((p) => compassSel.append(new Option(p.name, p.id)));
            compassSel.value = focusedPlaceId || 'summit';
            compassSel.addEventListener('change', () => updateCompass(), { signal: locAbort.signal });
        }
        const planUnsub = window.AthosPlan?.subscribe(() => updateLocationView(false)) || null;
        window.addEventListener('athos:account-changed', () => updateLocationView(false), { signal: locAbort.signal });

        mapCompassToggleBtn?.addEventListener('click', () => {
            if (!mapCompassMiniCard) return;
            const willOpen = mapCompassMiniCard.hidden;
            mapCompassMiniCard.hidden = !willOpen;
            mapCompassToggleBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
            mapCompassToggleBtn.classList.toggle('is-active', willOpen);
            if (willOpen && !compassActive) startCompassSensors({ auto: false });
            updateCompass();
        }, { signal: locAbort.signal });

        function resetMapToNorth() {
            // Decouple map rotation reset from deviceHeading so active compass orientation is preserved (F-16)
            autoRotateMap = false;
            mapBearing = 0;
            if (compassRotateMapBtn) {
                compassRotateMapBtn.setAttribute('aria-pressed', 'false');
                compassRotateMapBtn.classList.remove('is-active');
                compassRotateMapBtn.textContent = 'Περιστροφή χάρτη: Ανενεργή';
            }
            applyMapRotation(0);
            updateCompass();
        }

        compassResetNorthBtn?.addEventListener('click', resetMapToNorth, { signal: locAbort.signal });
        compassResetNorthMainBtn?.addEventListener('click', resetMapToNorth, { signal: locAbort.signal });

        compassRotateMapBtn?.addEventListener('click', () => {
            autoRotateMap = !autoRotateMap;
            compassRotateMapBtn.setAttribute('aria-pressed', autoRotateMap ? 'true' : 'false');
            compassRotateMapBtn.classList.toggle('is-active', autoRotateMap);
            compassRotateMapBtn.textContent = autoRotateMap ? 'Περιστροφή χάρτη: Ενεργή' : 'Περιστροφή χάρτη: Ανενεργή';
            applyMapRotation(autoRotateMap ? currentHeading : 0);
        }, { signal: locAbort.signal });

        compassPickMapBtn?.addEventListener('click', () => {
            pickTargetMode = !pickTargetMode;
            compassPickMapBtn.setAttribute('aria-pressed', pickTargetMode ? 'true' : 'false');
            compassPickMapBtn.classList.toggle('is-active', pickTargetMode);
            compassPickMapBtn.textContent = pickTargetMode ? 'Πατήστε στον χάρτη για προορισμό…' : 'Επιλογή σημείου στον χάρτη';
            applyMapRotation(autoRotateMap ? currentHeading : 0);
        }, { signal: locAbort.signal });

        compassManualRange?.addEventListener('input', () => {
            if (compassListening || compassActive) stopCompass();
            headingMode = 'manual';
            sensorAccuracy = null;
            updateCompass(Number(compassManualRange.value));
        }, { signal: locAbort.signal });

        regionSel?.addEventListener('change', () => {
            const hit = PRESETS[regionSel.value];
            if (hit) {
                gpsMoveHeading = null;
                gpsSpeedKmh = null;
                prevGpsCoord = null;
                prevGpsTs = 0;
                setActivePos({ ...hit, source: 'manual', accuracy: null, ts: Date.now() });
                followGpsView = false;
                updateLocationView(true);
            }
        }, { signal: locAbort.signal });

        function captureGpsMotion(coords, ts) {
            if (!coords) return;
            const nowTs = Number(ts) || Date.now();
            const accM = (typeof coords.accuracy === 'number' && Number.isFinite(coords.accuracy)) ? coords.accuracy : null;
            const hasGoodAcc = accM === null || accM <= 45;

            if (typeof coords.speed === 'number' && Number.isFinite(coords.speed) && coords.speed >= 0) {
                gpsSpeedKmh = coords.speed * 3.6;
                if (coords.speed < 0.4) {
                    // Explicitly stationary — do NOT fall through into noisy displacement fallback (F-15)
                    gpsMoveHeading = null;
                    prevGpsCoord = { lat: coords.latitude, lon: coords.longitude };
                    prevGpsTs = nowTs;
                    return;
                }
                if (typeof coords.heading === 'number' && Number.isFinite(coords.heading) && !Number.isNaN(coords.heading)) {
                    gpsMoveHeading = coords.heading;
                }
            } else if (!hasGoodAcc) {
                prevGpsCoord = { lat: coords.latitude, lon: coords.longitude };
                prevGpsTs = nowTs;
                return;
            }

            if (hasGoodAcc && prevGpsCoord && prevGpsTs > 0 && (nowTs - prevGpsTs) <= 60000) {
                const distM = haversineKm(prevGpsCoord.lat, prevGpsCoord.lon, coords.latitude, coords.longitude) * 1000;
                const dtSec = Math.max(1, (nowTs - prevGpsTs) / 1000);
                const minDistM = Math.max(15, (accM || 15) * 0.8);
                if (distM >= minDistM && (distM / dtSec) >= 0.4) {
                    gpsMoveHeading = bearingDeg(prevGpsCoord.lat, prevGpsCoord.lon, coords.latitude, coords.longitude);
                }
            } else if (prevGpsTs > 0 && (nowTs - prevGpsTs) > 60000) {
                gpsMoveHeading = null;
                gpsSpeedKmh = null;
            }
            prevGpsCoord = { lat: coords.latitude, lon: coords.longitude };
            prevGpsTs = nowTs;
        }

        gpsBtn?.addEventListener('click', () => {
            if (!('geolocation' in navigator)) {
                if (statusEl) statusEl.textContent = 'Ο εντοπισμός τοποθεσίας (GPS) δεν υποστηρίζεται από αυτήν τη συσκευή.';
                return;
            }
            if (statusEl) statusEl.textContent = 'Ανάγνωση θέσης GPS (μόνο τοπικά στη συσκευή)…';
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    if (locAbort.signal.aborted) return;
                    captureGpsMotion(pos.coords, pos.timestamp);
                    setActivePos({
                        lat: pos.coords.latitude,
                        lon: pos.coords.longitude,
                        label: 'Θέση GPS συσκευής',
                        tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Athens',
                        source: 'gps',
                        accuracy: pos.coords.accuracy,
                        ts: pos.timestamp
                    });
                    updateLocationView(true);
                },
                (err) => {
                    if (locAbort.signal.aborted) return;
                    if (statusEl) statusEl.textContent = `Η θέση GPS δεν αποκτήθηκε (${err.message || 'άρνηση άδειας'}). Χρησιμοποιήστε την επιλογή πόλης/περιοχής.`;
                },
                { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
            );
        }, { signal: locAbort.signal });

        walkStartBtn?.addEventListener('click', async () => {
            if ('geolocation' in navigator && watchId === null) {
                prevGpsCoord = null;
                prevGpsTs = 0;
                followGpsView = true;
                watchId = navigator.geolocation.watchPosition(
                    (pos) => {
                        if (locAbort.signal.aborted) return;
                        captureGpsMotion(pos.coords, pos.timestamp);
                        setActivePos({
                            lat: pos.coords.latitude,
                            lon: pos.coords.longitude,
                            label: 'Περιήγηση (GPS)',
                            tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Athens',
                            source: 'gps',
                            accuracy: pos.coords.accuracy,
                            ts: pos.timestamp
                        });
                        renderLocationSummaryOnly(false); // No marker wipe or forced pan on watch ticks!
                    },
                    (err) => {
                        if (locAbort.signal.aborted) return;
                        if (statusEl) statusEl.textContent = `Προσωρινή απώλεια ή σφάλμα GPS περιήγησης (${err?.message || 'άρνηση/timeout'}).`;
                    },
                    { enableHighAccuracy: true, maximumAge: 10000 }
                );
                walkStartBtn.disabled = true;
                if (walkStopBtn) walkStopBtn.disabled = false;
            }
            if ('wakeLock' in navigator) {
                try {
                    const wl = await navigator.wakeLock.request('screen');
                    if (locAbort.signal.aborted || watchId === null) {
                        await wl.release().catch(() => {});
                        return;
                    }
                    wakeLockRef = wl;
                } catch (e) {}
            }
        }, { signal: locAbort.signal });

        function stopCompass() {
            if (compassHandler) {
                window.removeEventListener('deviceorientation', compassHandler);
                window.removeEventListener('deviceorientationabsolute', compassHandler);
                compassHandler = null;
            }
            if (absOrientationSensor) {
                try { absOrientationSensor.stop(); } catch (e) {}
                absOrientationSensor = null;
            }
            if (compassRafId !== null) {
                try { (window.cancelAnimationFrame || clearTimeout)(compassRafId); } catch (e) {}
                compassRafId = null;
            }
            pendingCompassArgs = null;
            compassListening = false;
            compassActive = false;
            if (compassSensorBtn) compassSensorBtn.textContent = 'Ενεργοποίηση Αισθητήρων';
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
            prevGpsCoord = null;
            prevGpsTs = 0;
            gpsMoveHeading = null;
            gpsSpeedKmh = null;
            if (walkStartBtn) walkStartBtn.disabled = false;
            if (walkStopBtn) walkStopBtn.disabled = true;
        }
        walkStopBtn?.addEventListener('click', stopWalkingSession, { signal: locAbort.signal });
        wakeLockBtn?.addEventListener('click', async () => {
            if (wakeLockRef) {
                await wakeLockRef.release().catch(() => {});
                wakeLockRef = null;
                wakeLockBtn.textContent = 'Διατήρηση οθόνης ενεργής';
            } else if ('wakeLock' in navigator) {
                try {
                    const wl = await navigator.wakeLock.request('screen');
                    if (locAbort.signal.aborted) {
                        await wl.release().catch(() => {});
                        return;
                    }
                    wakeLockRef = wl;
                    wl.addEventListener('release', () => {
                        if (wakeLockRef === wl) {
                            wakeLockRef = null;
                            if (!locAbort.signal.aborted) wakeLockBtn.textContent = 'Διατήρηση οθόνης ενεργής';
                        }
                    });
                    wakeLockBtn.textContent = 'Οθόνη ενεργή ✓ (πατήστε για λήξη)';
                } catch (e) {}
            }
        }, { signal: locAbort.signal });
        window.addEventListener('pagehide', () => {
            stopWalkingSession();
            stopCompass();
            removeSunsetBanner();
        }, { signal: locAbort.signal });

        // Unified Mobile Compass Engine (Generic Sensor API, Android absolute/relative + tilt compensation, iOS webkitCompassHeading, PC manual fallback)
        async function startCompassSensors({ auto = false } = {}) {
            if (compassActive) return;
            const hasDo = typeof window.DeviceOrientationEvent !== 'undefined';
            const hasAbsApi = typeof window.AbsoluteOrientationSensor === 'function';
            if (!hasDo && !hasAbsApi) {
                if (!auto && compassAccuracyNote) compassAccuracyNote.textContent = 'Χωρίς αισθητήρα προσανατολισμού — χρησιμοποιήστε τον χειροκίνητο έλεγχο';
                return;
            }
            const needsIosPerm = hasDo && typeof window.DeviceOrientationEvent.requestPermission === 'function';
            if (needsIosPerm && auto) {
                if (compassAccuracyNote && headingMode === 'manual') {
                    compassAccuracyNote.textContent = 'Πατήστε την πυξίδα ή «Ενεργοποίηση Αισθητήρων»';
                }
                return;
            }
            try {
                if (needsIosPerm) {
                    const perm = await window.DeviceOrientationEvent.requestPermission();
                    if (locAbort.signal.aborted) return;
                    if (perm !== 'granted') {
                        if (compassAccuracyNote) compassAccuracyNote.textContent = 'Απορρίφθηκε η άδεια αισθητήρων';
                        return;
                    }
                }
                if (locAbort.signal.aborted) return;
                if (compassListening) {
                    if (!auto && compassAccuracyNote) {
                        compassAccuracyNote.textContent = 'Αναμονή σήματος αισθητήρα — κινήστε ή περιστρέψτε το κινητό';
                    }
                    return;
                }

                let gotAbsolute = false;
                let gotGenericSensor = false;

                function activateReading(h, refKind, acc) {
                    if (locAbort.signal.aborted || h === null || !Number.isFinite(h)) return;
                    compassActive = true;
                    if (compassSensorBtn) compassSensorBtn.textContent = 'Διακοπή Αισθητήρων';
                    headingMode = refKind;
                    if (typeof acc === 'number' && Number.isFinite(acc)) sensorAccuracy = acc;
                    else if (refKind !== 'magnetic') sensorAccuracy = null;
                    scheduleCompassUpdate(h, refKind);
                }

                if (hasAbsApi) {
                    try {
                        const sensor = new window.AbsoluteOrientationSensor({ frequency: 30, referenceFrame: 'screen' });
                        absOrientationSensor = sensor;
                        sensor.addEventListener('reading', () => {
                            if (locAbort.signal.aborted || absOrientationSensor !== sensor) return;
                            const h = quaternionHeadingDeg(sensor.quaternion);
                            if (h !== null && Number.isFinite(h)) {
                                gotGenericSensor = true;
                                gotAbsolute = true;
                                activateReading(h, 'absolute', null);
                            }
                        });
                        sensor.addEventListener('error', () => {
                            if (absOrientationSensor === sensor) {
                                try { sensor.stop(); } catch (e) {}
                                absOrientationSensor = null;
                            }
                        });
                        sensor.start();
                    } catch (e) {
                        absOrientationSensor = null;
                    }
                }

                compassHandler = (ev) => {
                    if (gotGenericSensor) return;
                    const hasWebkit = typeof ev.webkitCompassHeading === 'number' && Number.isFinite(ev.webkitCompassHeading);
                    const isAbs = ev.type === 'deviceorientationabsolute' || ev.absolute === true;
                    const scrAngle = Number(window.screen?.orientation?.angle ?? window.orientation ?? 0) || 0;
                    const h = hasWebkit
                        ? ((ev.webkitCompassHeading % 360) + 360) % 360
                        : tiltCompensatedHeadingDeg(ev.alpha, ev.beta, ev.gamma, scrAngle);
                    if (h === null || !Number.isFinite(h)) return;
                    if (isAbs) gotAbsolute = true;
                    else if (!hasWebkit && gotAbsolute) return;
                    const refKind = isAbs ? 'absolute' : (hasWebkit ? 'magnetic' : 'relative');
                    const acc = typeof ev.webkitCompassAccuracy === 'number' ? ev.webkitCompassAccuracy : null;
                    activateReading(h, refKind, acc);
                };

                if (hasDo) {
                    window.addEventListener('deviceorientationabsolute', compassHandler, { passive: true });
                    window.addEventListener('deviceorientation', compassHandler, { passive: true });
                }
                compassListening = true;
                if (!auto) {
                    compassActive = true;
                    if (compassSensorBtn) compassSensorBtn.textContent = 'Διακοπή Αισθητήρων';
                }
            } catch (e) {
                if (!auto && !locAbort.signal.aborted && compassAccuracyNote) {
                    compassAccuracyNote.textContent = 'Αδυναμία πρόσβασης στους αισθητήρες (απαιτείται HTTPS)';
                }
            }
        }

        compassSensorBtn?.addEventListener('click', () => {
            if (compassActive) {
                stopCompass();
                headingMode = 'manual';
                updateCompass();
                return;
            }
            startCompassSensors({ auto: false });
        }, { signal: locAbort.signal });

        compassRoseEl?.addEventListener('click', () => {
            if (!compassActive) startCompassSensors({ auto: false });
        }, { signal: locAbort.signal });

        mapCompassMiniCard?.addEventListener('click', () => {
            if (!compassActive) startCompassSensors({ auto: false });
        }, { signal: locAbort.signal });

        // Bounded Overpass Orthodox Church Finder (Safe DOM, Favorites, AbortController)
        churchSearchBtn?.addEventListener('click', async () => {
            const radM = Math.min(25000, Math.max(1000, Number(churchRadius?.value || 10000)));
            const capLat = activePos.lat;
            const capLon = activePos.lon;
            const capRev = posRev;
            const seq = ++reqSeq.church;
            if (extAbort.church) extAbort.church.abort();
            extAbort.church = new AbortController();

            if (churchStatus) churchStatus.textContent = `Αναζήτηση Ορθοδόξων ναών εντός ${radM / 1000} χλμ…`;
            if (churchList) churchList.replaceChildren();

            const query = `[out:json][timeout:18];nwr(around:${radM},${capLat.toFixed(4)},${capLon.toFixed(4)})["amenity"="place_of_worship"]["religion"="christian"]["denomination"~"^(orthodox|greek_orthodox)$"];out center 30;`;
            try {
                const res = await fetch('https://overpass-api.de/api/interpreter', {
                    method: 'POST',
                    signal: extAbort.church.signal,
                    credentials: 'omit',
                    referrerPolicy: 'no-referrer',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
                    body: 'data=' + encodeURIComponent(query)
                });
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const data = await res.json();
                if (locAbort.signal.aborted || seq !== reqSeq.church || capRev !== posRev) return;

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
                const shown = rows.slice(0, 20);
                if (churchStatus) {
                    if (!rows.length) {
                        churchStatus.textContent = 'Δεν καταγράφηκαν ορθόδοξοι ναοί σε αυτή την ακτίνα.';
                    } else if (rows.length > shown.length) {
                        churchStatus.textContent = `Βρέθηκαν ${rows.length} ορθόδοξοι ναοί — εμφάνιση των ${shown.length} πλησιέστερων.`;
                    } else {
                        churchStatus.textContent = `Βρέθηκαν ${shown.length} ορθόδοξοι ναοί.`;
                    }
                }
                if (churchesLayer) churchesLayer.clearLayers();
                const favIds = new Set(readFavChurches().map((f) => f.id));

                shown.forEach((r) => {
                    if (churchesLayer && window.L) {
                        window.L.circleMarker([r.lat, r.lon], { radius: 6, color: '#fff', fillColor: '#b99a58', fillOpacity: 0.95 })
                            .addTo(churchesLayer)
                            .bindPopup(buildChurchPopupEl(r));
                    }
                    const card = createEl('article', 'hub-card');
                    card.append(createEl('span', 'hub-card-kicker', `${r.dist.toFixed(1)} χλμ`));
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
                if (churchStatus) churchStatus.textContent = 'Η αναζήτηση δεν είναι προσωρινά διαθέσιμη — χρησιμοποιήστε τους επίσημους καταλόγους παρακάτω.';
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
                const xmlText = await f.text();
                if (locAbort.signal.aborted) return;
                const xml = new DOMParser().parseFromString(xmlText, 'application/xml');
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
                if (!locAbort.signal.aborted && gpxStatsEl) gpxStatsEl.textContent = 'Αδυναμία ανάγνωσης αρχείου GPX.';
            }
        }, { signal: locAbort.signal });

        // Fixed Open-Meteo Weather Lookup (VALID parameters, timezone=auto, response validation, AbortController)
        weatherGeoBtn?.addEventListener('click', async () => {
            if (!weatherGeoOut) return;
            const capPos = { lat: activePos.lat, lon: activePos.lon, label: activePos.label };
            const capRev = posRev;
            const rLat = capPos.lat.toFixed(2);
            const rLon = capPos.lon.toFixed(2);
            const seq = ++reqSeq.weather;
            if (extAbort.weather) extAbort.weather.abort();
            extAbort.weather = new AbortController();

            weatherGeoOut.textContent = 'Ανάκτηση πρόγνωσης καιρού…';
            try {
                const url = `https://api.open-meteo.com/v1/forecast?latitude=${rLat}&longitude=${rLon}&current=temperature_2m,wind_speed_10m&daily=temperature_2m_min,temperature_2m_max,precipitation_probability_max&timezone=auto&forecast_days=1`;
                const res = await fetch(url, { signal: extAbort.weather.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const d = await res.json();
                if (locAbort.signal.aborted || seq !== reqSeq.weather || capRev !== posRev) return;
                if (!Number.isFinite(d?.current?.temperature_2m)) throw new Error('Invalid forecast');
                const elevTxt = Number.isFinite(d.elevation) ? ` · υψ. ~${Math.round(d.elevation)} μ.` : '';
                const rainTxt = d.daily?.precipitation_probability_max?.[0] ?? '—';
                weatherGeoOut.textContent = `Τοπικός καιρός (${capPos.label}${elevTxt}): ${d.current.temperature_2m} °C, Άνεμος ${d.current.wind_speed_10m ?? '—'} km/h, Πιθ. βροχής ${rainTxt}%.`;
            } catch (e) {
                if (e?.name === 'AbortError' || locAbort.signal.aborted) return;
                weatherGeoOut.textContent = 'Η πρόγνωση καιρού δεν είναι προσωρινά διαθέσιμη.';
            }
        }, { signal: locAbort.signal });

        // Explicit MediaWiki Geosearch around public place coordinates (labeled generic landmarks)
        wikiBtn?.addEventListener('click', async () => {
            if (!wikiOut) return;
            const capPos = { lat: activePos.lat, lon: activePos.lon };
            const capRev = posRev;
            const seq = ++reqSeq.wiki;
            if (extAbort.wiki) extAbort.wiki.abort();
            extAbort.wiki = new AbortController();

            wikiOut.replaceChildren(createEl('p', 'live-note', 'Αναζήτηση ιστορικών/γεωγραφικών στοιχείων περιοχής…'));
            try {
                const u = `https://el.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${capPos.lat.toFixed(4)}|${capPos.lon.toFixed(4)}&gsradius=10000&gslimit=8&format=json&origin=*`;
                const r = await fetch(u, { signal: extAbort.wiki.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
                if (!r.ok) throw new Error(`HTTP ${r.status}`);
                const d = await r.json();
                if (locAbort.signal.aborted || seq !== reqSeq.wiki || capRev !== posRev) return;

                const list = d?.query?.geosearch || [];
                wikiOut.replaceChildren();
                if (!list.length) {
                    wikiOut.append(createEl('p', 'live-note', 'Δεν βρέθηκαν λήμματα σε ακτίνα 10 χλμ.'));
                    return;
                }
                list.forEach((it) => {
                    const card = createEl('article', 'hub-card');
                    card.append(createEl('span', 'hub-card-kicker', `Σημείο περιοχής · ${(it.dist / 1000).toFixed(1)} χλμ`));
                    const h3 = document.createElement('h3');
                    const a = createEl('a', '', it.title);
                    a.href = `https://el.wikipedia.org/?curid=${it.pageid}`;
                    a.target = '_blank'; a.rel = 'noopener noreferrer';
                    h3.append(a);
                    card.append(h3);
                    /* Generic save removed — Wikipedia results have direct link */
                    wikiOut.append(card);
                });
            } catch (e) {
                if (e?.name === 'AbortError') return;
                wikiOut.replaceChildren(createEl('p', 'live-note', 'Η αναζήτηση περιοχής δεν είναι προσωρινά διαθέσιμη.'));
            }
        });

        function isCoordsInAthos(lat, lon) {
            const z = classifyZone(lat, lon);
            return z.id === 'athos' || z.id === 'port-dafni';
        }

        function isPlaceInAthos(place) {
            if (!place) return false;
            if (place.isOverpass) return isCoordsInAthos(place.lat, place.lon);
            return place.zone === 'athos' || place.id === 'dafni';
        }

        function isSummitPlace(place) {
            if (!place) return false;
            return place.id === 'summit'
                || place.id === 'athos-summit'
                || (Number.isFinite(place.lat) && Number.isFinite(place.lon) && Math.abs(place.lat - 40.1572) < 0.01 && Math.abs(place.lon - 24.3264) < 0.01);
        }

        function getAccessAssessment(pos, place, roundTrip) {
            const activeInAthos = isCoordsInAthos(pos.lat, pos.lon);
            const targetInAthos = isPlaceInAthos(place);
            const crossSea = activeInAthos !== targetInAthos;
            const summit = isSummitPlace(place);

            if (crossSea && summit) {
                return {
                    suppressWalk: true,
                    minutes: null,
                    note: 'Πρόσβαση διά θαλάσσης (πλοίο από Ουρανούπολη ή Ιερισσό · απαιτείται Διαμονητήριο) και ορειβατική ανάβαση στην Κορυφή (2.033 μ.) — δεν υπολογίζεται επίπεδος χρόνος πεζοπορίας.'
                };
            }
            if (crossSea) {
                return {
                    suppressWalk: true,
                    minutes: null,
                    note: !activeInAthos && targetInAthos
                        ? 'Πρόσβαση διά θαλάσσης (πλοίο από Ουρανούπολη ή Ιερισσό · απαιτείται Διαμονητήριο για είσοδο στο Άγιον Όρος).'
                        : 'Πρόσβαση διά θαλάσσης (πλοίο προς Ουρανούπολη ή Ιερισσό).'
                };
            }
            if (summit) {
                return {
                    suppressWalk: true,
                    minutes: null,
                    note: 'Ορειβατική ανάβαση στην Κορυφή (2.033 μ. · ~4–5 ώρες μετ’ επιστροφής από Παναγία ~1.500 μ.) — δεν υπολογίζεται επίπεδος χρόνος πεζοπορίας.'
                };
            }
            const factor = roundTrip ? 2 : 1;
            const minBase = roundTrip ? 10 : 5;
            return {
                suppressWalk: false,
                minutes: Math.max(minBase, Math.round((place.dist / 4) * 1.5 * 60 * factor)),
                note: ''
            };
        }

        // ===== ΑΝΙΧΝΕΥΤΗΣ ΠΡΟΣΚΥΝΗΜΑΤΙΚΩΝ ΕΥΚΑΙΡΙΩΝ =====
        function initOpportunityFinder() {
            const host = qs('#opportunityFinder');
            if (!host) return;
            const oppToolbar = qs('#oppToolbar');
            const oppResults = qs('#oppResults');
            const oppStatus = qs('#oppStatus');
            if (!oppToolbar) return;

            let oppAbort = null;
            locUnmountFns.push(() => {
                if (oppAbort) {
                    oppAbort.abort();
                    oppAbort = null;
                }
            });

            // Radius select
            const radiusSel = createEl('select', 'cal-select');
            radiusSel.id = 'oppRadiusSel';
            radiusSel.setAttribute('aria-label', 'Ακτίνα αναζήτησης');
            [['5', '5 χλμ'], ['10', '10 χλμ'], ['20', '20 χλμ'], ['30', '30 χλμ'], ['100', '100 χλμ']].forEach(([v, t]) => {
                const opt = new Option(t, v);
                if (v === '10') opt.selected = true;
                radiusSel.append(opt);
            });
            oppToolbar.append(radiusSel);

            // Time budget buttons
            let activeTimeBudget = 180; // default 3h in minutes
            const timeBudgets = [['60', '1 ώρα'], ['180', '3 ώρες'], ['300', 'Μισή ημέρα'], ['540', 'Ολόκληρη']];
            const budgetBtns = [];
            timeBudgets.forEach(([min, lbl]) => {
                const btn = createEl('button', 'control-btn', lbl);
                btn.type = 'button';
                btn.setAttribute('aria-pressed', min === '180' ? 'true' : 'false');
                btn.addEventListener('click', () => {
                    activeTimeBudget = Number(min);
                    budgetBtns.forEach(b => b.setAttribute('aria-pressed', 'false'));
                    btn.setAttribute('aria-pressed', 'true');
                });
                budgetBtns.push(btn);
                oppToolbar.append(btn);
            });

            // Interest checkboxes
            const interests = [
                ['feasts', 'Εορτές'],
                ['monasteries', 'Μονές & Σκήτες'],
                ['osmChurches', 'Ορθόδοξοι Ναοί'],
                ['mySaint', 'Σχετικά με τον Άγιό μου']
            ];
            const checkedInterests = new Set(['feasts', 'monasteries', 'osmChurches', 'mySaint']);
            interests.forEach(([key, lbl]) => {
                const label = createEl('label', 'news-source-chk');
                const chk = document.createElement('input');
                chk.type = 'checkbox';
                chk.checked = true;
                chk.addEventListener('change', () => {
                    if (chk.checked) checkedInterests.add(key);
                    else checkedInterests.delete(key);
                });
                label.append(chk, document.createTextNode(' ' + lbl));
                oppToolbar.append(label);
            });

            // Search button
            const searchBtn = createEl('button', 'btn-ecclesiastical', 'Αναζήτηση Ευκαιριών');
            searchBtn.type = 'button';
            oppToolbar.append(searchBtn);

            searchBtn.addEventListener('click', async () => {
                if (!oppResults || !oppStatus) return;
                oppResults.replaceChildren();
                oppStatus.textContent = 'Αναζήτηση ευκαιριών…';

                if (oppAbort) oppAbort.abort();
                oppAbort = new AbortController();

                const capPos = { lat: activePos.lat, lon: activePos.lon, zone: activePos.zone };
                const capRev = posRev;
                const radiusKm = Number(radiusSel.value) || 10;
                const now = new Date();
                const dateKey = ctx.athensDateKey(now);
                const julianKey = typeof ctx.civilToJulianKey === 'function' ? ctx.civilToJulianKey(dateKey) : dateKey;
                const mmddNew = dateKey.slice(5, 10);
                const mmddJulian = julianKey.slice(5, 10);
                const todayAthosFeasts = (window.ATHOS_EORTOLOGIO?.fixed?.[mmddJulian] || []);
                const edges = window.ATHOS_RELATIONSHIPS?.edges || [];
                const prof = window.AthosProfile?.readProfile?.() || {};
                const profFeasts = Array.isArray(prof.feasts) ? prof.feasts : [];

                // Find places within radius
                const nearbyPlaces = placesData
                    .map(place => {
                        const dist = haversineKm(capPos.lat, capPos.lon, place.lat, place.lon);
                        const brg = bearingDeg(capPos.lat, capPos.lon, place.lat, place.lon);
                        return { ...place, dist, brg };
                    })
                    .filter(p => p.dist <= radiusKm);

                // Optional Overpass query for nearby Orthodox churches
                let overpassChurches = [];
                let overpassFailed = false;
                if (checkedInterests.has('osmChurches')) {
                    try {
                        const radM = Math.min(25000, radiusKm * 1000);
                        const query = `[out:json][timeout:18];nwr(around:${radM},${capPos.lat.toFixed(4)},${capPos.lon.toFixed(4)})["amenity"="place_of_worship"]["religion"="christian"]["denomination"~"^(orthodox|greek_orthodox)$"];out center 12;`;
                        const res = await fetch('https://overpass-api.de/api/interpreter', {
                            method: 'POST',
                            signal: oppAbort.signal,
                            credentials: 'omit',
                            referrerPolicy: 'no-referrer',
                            headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
                            body: 'data=' + encodeURIComponent(query)
                        });
                        if (locAbort.signal.aborted || capRev !== posRev) return;
                        if (res.ok) {
                            const data = await res.json();
                            if (locAbort.signal.aborted || capRev !== posRev) return;
                            const seen = new Set();
                            (data.elements || []).forEach(el => {
                                const lat = el.lat ?? el.center?.lat;
                                const lon = el.lon ?? el.center?.lon;
                                if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
                                const name = el.tags?.['name:el'] || el.tags?.name || 'Ορθόδοξος Ναός';
                                const dk = `${name.toLowerCase()}|${lat.toFixed(3)}|${lon.toFixed(3)}`;
                                if (seen.has(dk)) return;
                                seen.add(dk);
                                const dist = haversineKm(capPos.lat, capPos.lon, lat, lon);
                                const brg = bearingDeg(capPos.lat, capPos.lon, lat, lon);
                                overpassChurches.push({ id: `osm-${el.type}-${el.id}`, name, lat, lon, dist, brg, desc: '', kind: 'church', isOverpass: true });
                            });
                        } else {
                            overpassFailed = true;
                        }
                    } catch (err) {
                        if (err?.name === 'AbortError' || locAbort.signal.aborted) return;
                        overpassFailed = true;
                    }
                }
                if (locAbort.signal.aborted || capRev !== posRev) return;

                // Build combined results
                const results = [];

                nearbyPlaces.forEach(place => {
                    const relEdges = edges.filter(e => e.targetId === place.id || e.containerMonastery === place.id);
                    const placeInAthos = isPlaceInAthos(place);
                    let hasFeastToday = false;
                    let feastName = '';
                    let saintEdge = null;
                    let isPersonalSaint = false;

                    relEdges.forEach(edge => {
                        const matchesFeast = placeInAthos
                            ? edge.feastJulian === mmddJulian
                            : (edge.feastNew === mmddNew || edge.feastJulian === mmddJulian);
                        if (matchesFeast) {
                            hasFeastToday = true;
                            feastName = edge.saintName || '';
                        }
                        if (checkedInterests.has('mySaint')) {
                            const sName = (edge.saintName || '').toLowerCase();
                            if (prof.firstName && sName.includes(prof.firstName.toLowerCase())) {
                                isPersonalSaint = true;
                            }
                            if (profFeasts.some(pf => pf && sName.includes(String(pf).toLowerCase()))) {
                                isPersonalSaint = true;
                            }
                        }
                        if (!saintEdge) saintEdge = edge;
                    });

                    // Check if any of today's Mount Athos (Julian) feasts match place name loosely
                    if (!hasFeastToday && checkedInterests.has('feasts')) {
                        todayAthosFeasts.forEach(f => {
                            if (place.name && f && place.name.toLowerCase().includes(f.toLowerCase().split(' ')[0])) {
                                hasFeastToday = true;
                                feastName = f;
                            }
                        });
                    }

                    if (!checkedInterests.has('monasteries') && !hasFeastToday && !isPersonalSaint) return;

                    const access = getAccessAssessment(activePos, place, true);
                    const roundTripMin = access.minutes;
                    const fitsBudget = roundTripMin !== null ? (roundTripMin <= activeTimeBudget) : false;

                    let score = 0;
                    if (hasFeastToday) score += 1000;
                    if (isPersonalSaint || saintEdge) score += 200;
                    if (fitsBudget) score += 50;
                    score -= place.dist; // closer = higher

                    results.push({ place, hasFeastToday, feastName, saintEdge, isPersonalSaint, fitsBudget, roundTripMin, access, score, isOverpass: false });
                });

                // Add Overpass churches (lower priority)
                overpassChurches
                    .sort((a, b) => a.dist - b.dist)
                    .slice(0, 4)
                    .forEach(ch => {
                        const access = getAccessAssessment(activePos, ch, true);
                        const roundTripMin = access.minutes;
                        const fitsBudget = roundTripMin !== null ? (roundTripMin <= activeTimeBudget) : false;
                        results.push({ place: ch, hasFeastToday: false, feastName: '', saintEdge: null, isPersonalSaint: false, fitsBudget, roundTripMin, access, score: (fitsBudget ? 20 : 0) - ch.dist, isOverpass: true });
                    });

                // Sort: feast today first, then saint relation, then by distance
                results.sort((a, b) => b.score - a.score);
                const display = results.slice(0, 8);

                if (!display.length) {
                    oppStatus.textContent = 'Δεν βρέθηκαν σημεία ενδιαφέροντος στην επιλεγμένη ακτίνα.';
                    return;
                }

                oppStatus.textContent = `Βρέθηκαν ${display.length} ευκαιρίες στην ακτίνα ${radiusKm} χλμ (ενδεικτικές αποστάσεις σε ευθεία γραμμή).`;

                display.forEach(({ place, hasFeastToday, feastName, saintEdge, fitsBudget, roundTripMin, access, isOverpass }) => {
                    const card = createEl('article', 'hub-card');
                    const bearing = bearingLabel(place.brg);
                    card.append(createEl('span', 'hub-card-kicker', `${place.dist.toFixed(1)} χλμ · ${bearing} (ενδεικτικά, ευθεία)`));
                    card.append(createEl('h3', '', place.name));

                    if (hasFeastToday && feastName) {
                        const fp = createEl('p', 'live-note', `Μνήμη/Εορτή: ${feastName}`);
                        fp.style.color = 'var(--color-gold)';
                        card.append(fp);
                    }

                    if (saintEdge) {
                        const relLabel = saintEdge.relation === 'founded' ? 'Ίδρυσε'
                            : saintEdge.relation === 'livedAt' ? 'Έζησε εδώ'
                            : saintEdge.relation === 'abbotAt' ? 'Ηγούμενος'
                            : saintEdge.relation === 'patronOf' ? 'Προστάτης'
                            : saintEdge.relation;
                        card.append(createEl('p', 'muted-sub', `Σύνδεση: ${saintEdge.saintName} — ${relLabel}`));
                    }

                    if (place.desc) card.append(createEl('p', '', place.desc));

                    if (access.suppressWalk) {
                        card.append(createEl('p', 'muted-sub', access.note));
                    } else {
                        card.append(createEl('p', 'muted-sub', fitsBudget
                            ? `Ενδεικτική πρόσβαση με επιστροφή: ~${roundTripMin} λ. (εντός διαθέσιμου χρόνου)`
                            : `Ενδεικτική πρόσβαση με επιστροφή: ~${roundTripMin} λ. (υπερβαίνει τον επιλεγμένο χρόνο)`));
                    }

                    const row = createEl('div', 'icon-toolbar');
                    const Ico = window.AthosIcons;

                    // Google Maps link
                    const gMaps = Ico
                        ? Ico.makeControl({ href: mapsDirUrl(place.lat, place.lon), external: true, icon: 'navigation', label: `Οδηγίες μετάβασης: ${place.name}`, tooltip: 'Οδηγίες (Maps)' })
                        : createEl('a', 'control-btn mini-save-btn', 'Google Maps');
                    if (!Ico) { gMaps.href = mapsDirUrl(place.lat, place.lon); gMaps.target = '_blank'; gMaps.rel = 'noopener noreferrer'; }
                    row.append(gMaps);

                    // Schedule button
                    if (!isOverpass) {
                        const schedBtn = createEl('button', 'control-btn mini-save-btn', 'Προγραμματισμός');
                        schedBtn.type = 'button';
                        schedBtn.addEventListener('click', () => {
                            if (acc && !acc.requireAuth()) return;
                            if (window.AthosPersonalCalendar?.saveEvent) {
                                window.AthosPersonalCalendar.saveEvent({
                                    title: 'Επίσκεψη: ' + place.name,
                                    date: ctx.athensDateKey(new Date()),
                                    category: 'pilgrimage',
                                    allDay: true
                                });
                                schedBtn.textContent = '✓ Προγραμματίστηκε';
                                schedBtn.disabled = true;
                            }
                        });
                        row.append(schedBtn);
                    }

                    card.append(row);
                    oppResults.append(card);
                });
            }, { signal: locAbort.signal });
        }
        initOpportunityFinder();

        // ===== ΓΕΩΓΡΑΦΙΚΟΣ ΞΕΝΑΓΟΣ =====
        function initGeoGuide() {
            const guideBtn = qs('#geoGuideBtn');
            const ttsBtn = qs('#geoGuideTtsBtn');
            const nextBtn = qs('#geoGuideNextBtn');
            const guideContent = qs('#geoGuideContent');
            if (!guideBtn || !guideContent) return;

            const guideSeen = new Set();
            let currentGuideText = '';
            let ttsActive = false;

            function showNextPlace() {
                const edges = window.ATHOS_RELATIONSHIPS?.edges || [];
                const now = new Date();
                const dateKey = ctx.athensDateKey(now);
                const julianKey = typeof ctx.civilToJulianKey === 'function' ? ctx.civilToJulianKey(dateKey) : dateKey;
                const mmddNew = dateKey.slice(5, 10);
                const mmddJulian = julianKey.slice(5, 10);

                // Sort places by distance and find nearest unvisited
                const sorted = placesData
                    .map(p => ({
                        ...p,
                        dist: haversineKm(activePos.lat, activePos.lon, p.lat, p.lon),
                        brg: bearingDeg(activePos.lat, activePos.lon, p.lat, p.lon)
                    }))
                    .sort((a, b) => a.dist - b.dist);

                const place = sorted.find(p => !guideSeen.has(p.id));
                if (!place) {
                    guideContent.replaceChildren();
                    const doneP = createEl('p', 'live-note', 'Εξερευνήσατε όλα τα καταγεγραμμένα σημεία!');
                    const resetBtn = createEl('button', 'control-btn', 'Επανεκκίνηση Ξενάγησης');
                    resetBtn.type = 'button';
                    resetBtn.addEventListener('click', () => {
                        guideSeen.clear();
                        showNextPlace();
                    });
                    guideContent.append(doneP, resetBtn);
                    if (nextBtn) nextBtn.hidden = true;
                    return;
                }

                guideSeen.add(place.id);

                // Distance and bearing
                const dist = place.dist;
                const brg = place.brg;
                const brgLbl = bearingLabel(brg);

                // Access assessment (suppresses flat walking estimates for sea crossings or 2.033m summit)
                const access = getAccessAssessment(activePos, place, false);
                const estMinutes = access.minutes;

                // Remaining daylight
                let daylightInfo = '';
                let daylightMinutes = null;
                const sunTimes = window.SunCalc?.getTimes?.(now, activePos.lat, activePos.lon);
                if (sunTimes?.sunset instanceof Date && !Number.isNaN(sunTimes.sunset.getTime())) {
                    daylightMinutes = Math.max(0, Math.round((sunTimes.sunset.getTime() - now.getTime()) / 60000));
                    const dHrs = Math.floor(daylightMinutes / 60);
                    const dMin = daylightMinutes % 60;
                    daylightInfo = `Υπόλοιπο φωτός: ~${dHrs}ω ${dMin}λ`;
                }

                // Related saints (Mount Athos follows the Julian calendar)
                const relEdges = edges.filter(e => e.targetId === place.id || e.containerMonastery === place.id);
                const placeInAthos = isPlaceInAthos(place);
                let feastToday = '';
                relEdges.forEach(edge => {
                    const matchesFeast = placeInAthos
                        ? edge.feastJulian === mmddJulian
                        : (edge.feastNew === mmddNew || edge.feastJulian === mmddJulian);
                    if (matchesFeast) {
                        feastToday = edge.saintName || '';
                    }
                });

                // Build TTS text
                const textParts = [`${place.name}.`];
                if (place.desc) textParts.push(place.desc);
                textParts.push(`Απόσταση: ${dist.toFixed(1)} χιλιόμετρα, κατεύθυνση ${brgLbl}.`);
                if (access.suppressWalk) {
                    textParts.push(access.note);
                } else {
                    textParts.push(`Εκτιμώμενος χρόνος πρόσβασης: περίπου ${estMinutes} λεπτά, ενδεικτικά.`);
                }
                relEdges.forEach(edge => {
                    const relLabel = edge.relation === 'founded' ? 'Ίδρυσε'
                        : edge.relation === 'livedAt' ? 'Έζησε εδώ'
                        : edge.relation === 'abbotAt' ? 'Ηγούμενος'
                        : edge.relation === 'patronOf' ? 'Προστάτης'
                        : edge.relation;
                    textParts.push(`Σχετιζόμενος Άγιος: ${edge.saintName}, ${relLabel}.`);
                });
                if (feastToday) textParts.push(`Σήμερα εορτάζει: ${feastToday}.`);
                if (daylightInfo) textParts.push(daylightInfo + '.');
                currentGuideText = textParts.join(' ');

                // Build card
                guideContent.replaceChildren();
                const card = createEl('article', 'hub-card');
                card.append(createEl('span', 'hub-card-kicker', `${dist.toFixed(1)} χλμ · ${brgLbl} (ενδεικτικά, ευθεία γραμμή)`));
                card.append(createEl('h3', '', place.name));
                if (place.desc) card.append(createEl('p', '', place.desc));

                // Related saints
                relEdges.forEach(edge => {
                    const relLabel = edge.relation === 'founded' ? 'Ίδρυσε'
                        : edge.relation === 'livedAt' ? 'Έζησε εδώ'
                        : edge.relation === 'abbotAt' ? 'Ηγούμενος'
                        : edge.relation === 'patronOf' ? 'Προστάτης'
                        : edge.relation;
                    card.append(createEl('p', 'muted-sub', `☦ ${edge.saintName} — ${relLabel}`));
                });

                if (feastToday) {
                    const fp = createEl('p', 'live-note', `Μνήμη/Εορτή: ${feastToday}`);
                    fp.style.color = 'var(--color-gold)';
                    card.append(fp);
                }

                if (access.suppressWalk) {
                    card.append(createEl('p', 'muted-sub', access.note));
                } else {
                    card.append(createEl('p', 'muted-sub', `Εκτιμώμενος χρόνος πρόσβασης: ~${estMinutes} λεπτά (ενδεικτικά, ευθεία γραμμή)`));
                }

                if (daylightInfo) {
                    const dlP = createEl('p', 'muted-sub', daylightInfo);
                    if (daylightMinutes !== null && daylightMinutes < 120) {
                        dlP.style.color = 'var(--color-gold)';
                        dlP.textContent += ' ⚠ Περιορισμένο φως — σχεδιάστε αναλόγως.';
                    }
                    card.append(dlP);
                }

                // Links: place detail page + Google Maps
                const row = createEl('div', 'icon-toolbar');
                if (place.url) {
                    const infoLink = createEl('a', 'control-btn mini-save-btn', 'Πληροφορίες');
                    infoLink.href = relToRoot(place.url);
                    row.append(infoLink);
                }
                const Ico = window.AthosIcons;
                const gMaps = Ico
                    ? Ico.makeControl({ href: mapsDirUrl(place.lat, place.lon), external: true, icon: 'navigation', label: `Οδηγίες μετάβασης: ${place.name}`, tooltip: 'Οδηγίες (Maps)' })
                    : createEl('a', 'control-btn mini-save-btn', 'Google Maps');
                if (!Ico) { gMaps.href = mapsDirUrl(place.lat, place.lon); gMaps.target = '_blank'; gMaps.rel = 'noopener noreferrer'; }
                row.append(gMaps);
                card.append(row);

                guideContent.append(card);

                // Unhide TTS and Next buttons
                if (ttsBtn) ttsBtn.hidden = false;
                if (nextBtn) nextBtn.hidden = false;
            }

            guideBtn.addEventListener('click', showNextPlace);
            if (nextBtn) nextBtn.addEventListener('click', showNextPlace);

            // TTS toggle
            if (ttsBtn) {
                ttsBtn.addEventListener('click', () => {
                    if (!window.speechSynthesis) return;
                    if (ttsActive || window.speechSynthesis.speaking) {
                        window.speechSynthesis.cancel();
                        ttsActive = false;
                        ttsBtn.textContent = 'Ανάγνωση Ξενάγησης 🔊';
                        return;
                    }
                    if (currentGuideText) {
                        const utter = new SpeechSynthesisUtterance(currentGuideText);
                        utter.lang = 'el-GR';
                        utter.onend = () => {
                            ttsActive = false;
                            ttsBtn.textContent = 'Ανάγνωση Ξενάγησης 🔊';
                        };
                        ttsActive = true;
                        window.speechSynthesis.speak(utter);
                        ttsBtn.textContent = 'Διακοπή 🔇';
                    }
                });
            }
        }
        initGeoGuide();

        locUnmountFns.push(() => {
            locAbort.abort();
            if (typeof planUnsub === 'function') {
                try { planUnsub(); } catch (e) {}
            }
            stopWalkingSession();
            stopCompass();
            removeSunsetBanner();
            Object.keys(extAbort).forEach((k) => {
                if (extAbort[k]) {
                    extAbort[k].abort();
                    extAbort[k] = null;
                }
            });
            if (window.speechSynthesis?.speaking) {
                try { window.speechSynthesis.cancel(); } catch (e) {}
            }
            if (mapObj) {
                try { mapObj.remove(); } catch (e) {}
                mapObj = null;
                markersLayer = null;
                planLayer = null;
                churchesLayer = null;
                gpxLayer = null;
                compassLineLayer = null;
                compassPolyline = null;
                compassTargetPin = null;
                lastLineSig = '';
                userMarker = null;
                userAccCircle = null;
            }
        });

        updateLocationView(true);
        if (compassDialRing || compassSel || compassSensorBtn) startCompassSensors({ auto: true });
    }

    const ATHOS_CHRONO_ERAS = [
        {
            id: 'all',
            shortLabel: 'Όλες οι εποχές',
            label: 'Όλες οι Ιστορικές Περίοδοι',
            desc: 'Συνολική προβολή Αγίου Όρους.',
            placeIds: []
        },
        {
            id: '963-1100',
            shortLabel: '963–1100',
            label: '963–1100 · Α΄ Κοινοβιακή Άνθηση',
            desc: 'Ίδρυση Μεγίστης Λαύρας (963) από τον Όσιο Αθανάσιο, Βατοπεδίου (~972), Ιβήρων (~980) και πρώτων μεγάλων μονών.',
            placeIds: ['moni-01', 'moni-02', 'moni-03', 'moni-08', 'moni-09', 'moni-10', 'moni-11', 'moni-12', 'moni-14', 'moni-15', 'moni-16', 'moni-18', 'moni-19', 'moni-20', 'karyes']
        },
        {
            id: '1100-1453',
            shortLabel: '1100–1453',
            label: '1100–1453 · Υστεροβυζαντινή Περίοδος',
            desc: 'Ανοικοδόμηση Χιλανδαρίου (1198), Σίμωνος Πέτρας (1257), Γρηγορίου (1345), Κουτλουμουσίου & Παντοκράτορος (1363), Διονυσίου (1375) · Αγ. Γρηγόριος Παλαμάς.',
            placeIds: ['moni-04', 'moni-05', 'moni-06', 'moni-07', 'moni-13', 'moni-17', 'moni-02', 'moni-18', 'karyes']
        },
        {
            id: '1453-1821',
            shortLabel: '1453–1821',
            label: '1453–1821 · Μεταβυζαντινή Περίοδος & Σκήτες',
            desc: 'Ανάπτυξη των Σκητών (Αγία Άννα, Προφήτης Ηλίας, Τίμιος Πρόδρομος), κίνημα Κολλυβάδων (Όσιος Νικόδημος) και Άγιος Κοσμάς ο Αιτωλός.',
            placeIds: ['skiti-01', 'skiti-04', 'skiti-05', 'moni-07', 'moni-12', 'karyes']
        },
        {
            id: '1821-now',
            shortLabel: '1821–Σήμερα',
            label: '1821–Σήμερα · Νεότεροι & Σύγχρονοι Άγιοι',
            desc: 'Όσιος Σιλουανός (Αγ. Παντελεήμονος), Όσιος Πορφύριος (Καυσοκαλύβια), Όσιος Παΐσιος (Παναγούδα Κουτλουμουσίου), Όσιος Εφραίμ (Κατουνάκια), Νέα Σκήτη & Σκήτη Αγ. Ανδρέου.',
            placeIds: ['moni-06', 'moni-19', 'skiti-02', 'skiti-03', 'skiti-06', 'moni-01', 'karyes', 'dafni']
        }
    ];

    function getChronoEraPlaces(eraId) {
        const list = window.ATHOS_PLACES?.places || [];
        const era = ATHOS_CHRONO_ERAS.find((e) => e.id === eraId);
        if (!era || era.id === 'all') return list;
        const set = new Set(era.placeIds);
        return list.filter((p) => set.has(p.id));
    }

    window.AthosTimeline = {
        ERAS: ATHOS_CHRONO_ERAS,
        getEraPlaces: getChronoEraPlaces
    };

    function mountLocation() {
        unmountLocation();
        initQrHosts();
        initLocationPlatform();
    }
    mountLocation();
    if (window.AthosPageNav) {
        window.AthosPageNav.onMount('location', mountLocation);
        window.AthosPageNav.onUnmount('location', unmountLocation);
    } else {
        (window.__ATHOS_MOUNTS = window.__ATHOS_MOUNTS || []).push(['location', mountLocation]);
        (window.__ATHOS_UNMOUNTS = window.__ATHOS_UNMOUNTS || []).push(['location', unmountLocation]);
    }
})();
