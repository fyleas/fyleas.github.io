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

    function getPaschaDistance(civilKey) {
        if (!ctx.orthodoxPaschaCivil || !ctx.diffCivilDays) return undefined;
        var yr = Number(String(civilKey).slice(0, 4));
        if (!yr) return undefined;
        var candidates = [ctx.orthodoxPaschaCivil(yr - 1), ctx.orthodoxPaschaCivil(yr), ctx.orthodoxPaschaCivil(yr + 1)];
        var best = null;
        candidates.forEach(function (pk) {
            var d = ctx.diffCivilDays(pk, civilKey);
            if (best === null || Math.abs(d) < Math.abs(best)) best = d;
        });
        return best;
    }

    function getGreeting() {
        const h = new Date().getHours();
        if (h >= 5 && h < 12) return 'Καλημέρα';
        if (h >= 12 && h < 17) return 'Καλό μεσημέρι';
        if (h >= 17 && h < 21) return 'Καλό απόγευμα';
        return 'Καληνύχτα';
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
            followedCount: Array.isArray(followed) ? followed.length : 0,
            greeting: getGreeting(),
            paschaDistance: getPaschaDistance(browseDate)
        };
    }

    /* ===== Helper: days until a given MM-DD (respects Athens TZ and optional 'old'/'new' calendar) ===== */
    function daysUntilMmdd(mmdd, cal) {
        const parts = String(mmdd || '').trim().split('-');
        if (parts.length !== 2) return Infinity;
        const mm = parts[0].padStart(2, '0');
        const dd = parts[1].padStart(2, '0');
        const todayKey = ctx.athensDateKey(new Date());
        const yr = Number(todayKey.slice(0, 4));
        if (!yr) return Infinity;

        if (cal === 'old' && ctx.julianToCivilKey) {
            let bestCivil = '';
            for (const y of [yr - 1, yr, yr + 1]) {
                const cand = ctx.julianToCivilKey(`${y}-${mm}-${dd}`);
                if (cand && (!ctx.isValidDateKey || ctx.isValidDateKey(cand)) && cand >= todayKey) {
                    if (!bestCivil || cand < bestCivil) bestCivil = cand;
                }
            }
            return bestCivil ? ctx.diffCivilDays(todayKey, bestCivil) : Infinity;
        }

        let targetCivil = `${yr}-${mm}-${dd}`;
        if (targetCivil < todayKey) targetCivil = `${yr + 1}-${mm}-${dd}`;
        return ctx.diffCivilDays(todayKey, targetCivil);
    }

    /* ===== Feast-aware cards for today ===== */
    function buildTodayFeastCards() {
        const cards = [];
        const rels = window.ATHOS_RELATIONSHIPS?.edges || [];
        const places = window.ATHOS_PLACES?.places || [];

        // Get today's Julian/old MM-DD (Mount Athos monasteries follow the Julian calendar)
        const todayCivilKey = ctx.athensDateKey(new Date());
        const mmddJulian = ctx.civilToJulianKey ? ctx.civilToJulianKey(todayCivilKey).slice(5, 10) : '';

        // Check each relationship directly against today's Julian feast date
        const seenPlaces = new Set();
        if (mmddJulian) {
            rels.forEach(function (edge) {
                if (String(edge.feastJulian || '').trim() === mmddJulian) {
                    const place = places.find(function (p) { return p.id === edge.targetId; });
                    if (place && !seenPlaces.has(place.id)) {
                        seenPlaces.add(place.id);
                        cards.push({
                            type: 'feast-opportunity',
                            title: 'Σήμερα εορτάζει: ' + edge.saintName,
                            subtitle: edge.relation === 'founded' ? 'Ιδρυτής: ' + place.name
                                    : edge.relation === 'patronOf' ? 'Προστάτης: ' + place.name
                                    : 'Σχετίζεται: ' + place.name,
                            icon: '🎉',
                            url: place.url,
                            placeId: place.id,
                            priority: 10
                        });
                    }
                }
            });
        }

        // Check user's personal saint feast proximity
        const prof = window.AthosProfile?.readProfile?.();
        if (prof?.feasts && Array.isArray(prof.feasts)) {
            prof.feasts.forEach(function (f) {
                if (!f.mmdd) return;
                const dAway = daysUntilMmdd(f.mmdd, f.cal);
                if (dAway <= 7 && dAway > 0) {
                    cards.push({
                        type: 'personal-feast-countdown',
                        title: (f.title || 'Η εορτή σας') + ' σε ' + dAway + ' ημέρες',
                        subtitle: 'Προετοιμαστείτε για τη γιορτή σας!',
                        icon: '📅',
                        priority: 8
                    });
                } else if (dAway === 0) {
                    cards.push({
                        type: 'personal-feast-today',
                        title: 'Χρόνια Πολλά! ' + (f.title || ''),
                        subtitle: 'Σήμερα είναι η εορτή σας!',
                        icon: '🎊',
                        priority: 15
                    });
                }
            });
        }

        return cards.sort(function (a, b) { return b.priority - a.priority; });
    }

    /* ===== Seasonal / time-of-day card ===== */
    function buildSeasonalCard() {
        const now = new Date();
        const h = now.getHours();
        const m = now.getMonth(); // 0-11

        if (h >= 5 && h < 10) {
            return {
                type: 'seasonal',
                title: 'Καλή ώρα για ξεκίνημα',
                subtitle: 'Ο ήλιος ανέτειλε πρόσφατα',
                icon: '🌅',
                priority: 2
            };
        }
        if (h >= 14) {
            return {
                type: 'seasonal',
                title: 'Ελέγξτε τις ώρες μέχρι τη δύση',
                subtitle: 'Πριν ξεκινήσετε νέα διαδρομή',
                icon: '🌇',
                priority: 3
            };
        }
        // Winter months (Nov-Feb -> m 10,11,0,1)
        if (m >= 10 || m <= 1) {
            return {
                type: 'seasonal',
                title: 'Χειμερινή περίοδος',
                subtitle: 'Μικρότερη μέρα — σχεδιάστε κοντινότερους προορισμούς',
                icon: '❄️',
                priority: 1
            };
        }
        // Spring/Autumn
        if ((m >= 2 && m <= 4) || (m >= 8 && m <= 9)) {
            return {
                type: 'seasonal',
                title: 'Ιδανική εποχή για προσκύνημα',
                subtitle: 'Απολαύστε τη διαδρομή',
                icon: '🌿',
                priority: 1
            };
        }
        return null;
    }

    /* ===== Pilgrimage reminder card ===== */
    function buildPilgrimageReminderCard() {
        const trip = window.AthosPlan ? window.AthosPlan.getPlan() : null;
        if (!trip || !Array.isArray(trip.placeIds) || !trip.placeIds.length) return null;

        // Check if user has recent pilgrimage calendar events
        const todayKey = ctx.athensDateKey(new Date());
        const futureKey = ctx.shiftCivilKey ? ctx.shiftCivilKey(todayKey, 60) : null;
        if (futureKey && window.AthosPersonalCalendar) {
            const events = window.AthosPersonalCalendar.getOccurrencesInRange(todayKey, futureKey);
            const hasPilgrimage = events.some(function (ev) { return ev.category === 'pilgrimage'; });
            if (hasPilgrimage) return null;
        }

        return {
            type: 'pilgrimage-reminder',
            title: 'Έχετε Μονές στο πρόγραμμά σας',
            subtitle: 'Πότε θα τις επισκεφθείτε;',
            icon: '🏔️',
            url: 'proskynitari/index.html',
            priority: 5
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

        // 0. On-Trip Daily Briefing (high-priority when pilgrim is currently on Mount Athos)
        if (vm.tripStage === 'on-trip' && !path.includes('/proskynima/') && vm.trip?.arrival && ctx.diffCivilDays) {
            const dayNum = Math.max(1, ctx.diffCivilDays(vm.trip.arrival, vm.todayAthens) + 1);
            const reasonParts = [];

            const edges = getEdges();
            if (edges.length && ctx.civilToJulianKey) {
                const julianMmdd = ctx.civilToJulianKey(vm.todayAthens).slice(5, 10);
                const feastMatch = edges.find((edge) => String(edge.feastJulian || '').trim() === julianMmdd);
                if (feastMatch) {
                    const monName = feastMatch.targetName || feastMatch.targetId || '';
                    reasonParts.push(monName ? `Πανηγύρι: ${monName}` : `Εορτή: ${feastMatch.saintName || ''}`);
                }
            }

            if (window.SunCalc?.getTimes) {
                const now = new Date();
                const times = window.SunCalc.getTimes(now, 40.2572, 24.2450);
                if (times?.sunset instanceof Date && !isNaN(times.sunset.getTime())) {
                    if (now < times.sunset) {
                        const remMins = Math.max(0, Math.round((times.sunset.getTime() - now.getTime()) / 60000));
                        const hrs = Math.floor(remMins / 60);
                        const mins = remMins % 60;
                        reasonParts.push(hrs > 0 ? `${hrs}ώ ${mins}λ φως ημέρας` : `${mins}λ φως ημέρας`);
                    } else {
                        reasonParts.push('Μετά τη δύση ηλίου');
                    }
                }
            }

            const reason = reasonParts.length ? reasonParts.join(' · ') : 'Ενεργό προσκύνημα';
            pushSuggestion('proskynima/index.html', `Ημέρα ${dayNum} Προσκυνήματος`, reason, 'compass');
        }

        // 1. Monastery/Skete Detail Page -> Verified Saint Relation + Trip Planner + Map
        const monMatch = path.match(/\/mones\/((?:moni|skiti)-\d+)\//);
        if (monMatch) {
            const pid = monMatch[1];
            const rels = getRelatedForPlace(pid);
            if (rels.length) {
                const edge = rels[0];
                let calUrl = `imerologio/index.html?calendar=old`;
                const feastRaw = String(edge.feastJulian || '').trim();
                const mDash = feastRaw.match(/^(\d{2})-(\d{2})$/);
                const mSlash = feastRaw.match(/^(\d{1,2})\/(\d{1,2})$/);
                if ((mDash || mSlash) && window.AthosContext?.julianToCivilKey) {
                    const mm = mDash ? mDash[1] : mSlash[2].padStart(2, '0');
                    const dd = mDash ? mDash[2] : mSlash[1].padStart(2, '0');
                    const todayCivil = window.AthosContext.athensDateKey(new Date());
                    const yr = Number(todayCivil.slice(0, 4)) || Number((vm.browseDate || '').slice(0, 4)) || new Date().getFullYear();
                    let civ = '';
                    for (const y of [yr - 1, yr, yr + 1]) {
                        const cand = window.AthosContext.julianToCivilKey(`${y}-${mm}-${dd}`);
                        if (cand && (!window.AthosContext.isValidDateKey || window.AthosContext.isValidDateKey(cand)) && cand >= todayCivil) {
                            if (!civ || cand < civ) civ = cand;
                        }
                    }
                    if (civ) {
                        calUrl = `imerologio/index.html?date=${civ}&calendar=old`;
                    }
                }
                pushSuggestion(calUrl, `${edge.saintName} (${edge.feastJulian} Ιουλ.)`, 'Τεκμηριωμένη σχέση Μονής–Αγίου', 'calendar');
            }
            pushSuggestion(`topothesia/index.html?place=${encodeURIComponent(pid)}#locationApp`, 'Χάρτης & Απόσταση', 'Πυξίδα & Θέση', 'map-pin');
            pushSuggestion(`proskynima/index.html?moni=${encodeURIComponent(pid)}`, 'Άνοιγμα Σχεδιαστή Προσκυνήματος', 'Μπορείτε να προσθέσετε τη Μονή εκεί', 'calendar-plus');
        }

        // 1b. Πανηγύρι Alert — monastery feast on the browsed date
        if (path.includes('/imerologio/') || path.includes('/synaxari/')) {
            var edges = getEdges();
            if (edges.length) {
                var julMmdd = ctx.civilToJulianKey ? ctx.civilToJulianKey(vm.browseDate).slice(5, 10) : '';
                var newMmdd = String(vm.browseDate || '').slice(5, 10);
                edges.forEach(function (edge) {
                    var fJul = String(edge.feastJulian || '').trim();
                    var fNew = String(edge.feastNew || '').trim();
                    var matched = false;
                    if (vm.browseCal === 'old') {
                        matched = Boolean(julMmdd && fJul === julMmdd);
                    } else if (vm.browseCal === 'new') {
                        matched = Boolean(newMmdd && fNew === newMmdd);
                    } else {
                        matched = Boolean((julMmdd && fJul === julMmdd) || (newMmdd && fNew === newMmdd));
                    }
                    if (matched) {
                        var monId = edge.targetId || '';
                        var monName = edge.targetName || monId;
                        var monUrl = monId ? 'mones/' + monId + '/index.html' : 'mones/index.html';
                        pushSuggestion(monUrl, 'Πανηγύρι: ' + monName, 'Εορτή ' + (edge.saintName || ''), 'church');
                    }
                });
            }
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
        if (vm.tripStage === 'forecast-window') {
            if (!path.includes('/kairos/') && !path.includes('/proskynima/')) {
                pushSuggestion('kairos/index.html', `Καιρός & Θάλασσα Άθωνα (σε ${vm.daysToTrip} ημ.)`, 'Το ταξίδι σας πλησιάζει', 'compass');
            }
            if (!vm.online || !path.includes('/anagnostirio/')) {
                pushSuggestion('anagnostirio/index.html', 'Λήψη Offline Πακέτου', `Σε ${vm.daysToTrip} ημ. η αναχώρηση`, 'download');
            }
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

        // Build enrichment cards
        const feastCards = buildTodayFeastCards();
        const seasonalCard = buildSeasonalCard();
        const reminderCard = buildPilgrimageReminderCard();
        const hasEnrichment = feastCards.length || seasonalCard || reminderCard;

        if (!suggestions.length && !hasEnrichment) {
            host.hidden = true;
            host.replaceChildren();
            return;
        }

        host.hidden = false;
        host.replaceChildren();
        const wrap = createEl('div', 'wrap');
        const inner = createEl('div', 'contextual-strip-inner');

        // Greeting header with Pascha distance on calendar pages
        var kickerSuffix = 'Σχετικά Επόμενα Βήματα';
        if ((path.includes('/imerologio/') || path.includes('/synaxari/')) && vm.paschaDistance !== undefined) {
            if (vm.paschaDistance === 0) {
                kickerSuffix = 'Χριστός Ανέστη! — Σήμερα είναι Πάσχα';
            } else if (vm.paschaDistance > 0) {
                kickerSuffix = vm.paschaDistance + ' ημ. μετά το Πάσχα — Επόμενα Βήματα';
            } else {
                kickerSuffix = Math.abs(vm.paschaDistance) + ' ημ. πριν το Πάσχα — Επόμενα Βήματα';
            }
        }
        const greetLbl = createEl('span', 'hub-card-kicker', vm.greeting + ' — ' + kickerSuffix);

        // Existing suggestion row
        const row = createEl('div', 'icon-toolbar');
        suggestions.slice(0, 3).forEach((s) => {
            const a = Ico
                ? Ico.makeControl({ href: s.href, icon: s.icon, label: `${s.label} (${s.reason})`, tooltip: s.reason, labeled: true, shortLabel: s.label })
                : createEl('a', 'control-btn', s.label);
            if (!Ico) a.href = s.href;
            row.append(a);
        });
        inner.append(greetLbl, row);

        // Feast-opportunity cards
        if (feastCards.length) {
            const feastGrid = createEl('div', 'hub-grid');
            feastGrid.style.marginTop = '0.75rem';
            feastCards.forEach(function (fc) {
                const article = createEl('article', 'hub-card');
                const kicker = createEl('span', 'hub-card-kicker', fc.icon);
                const h3 = createEl('h3', '', fc.title);
                h3.style.fontSize = '1rem';
                const sub = createEl('p', 'muted-sub', fc.subtitle);
                article.append(kicker, h3, sub);
                if (fc.url) {
                    const link = createEl('a', 'control-btn', 'Δείτε περισσότερα');
                    link.href = relToRoot(fc.url);
                    link.style.marginTop = '0.5rem';
                    article.append(link);
                }
                feastGrid.append(article);
            });
            inner.append(feastGrid);
        }

        // Seasonal card
        if (seasonalCard) {
            const sArticle = createEl('article', 'hub-card');
            sArticle.style.marginTop = '0.5rem';
            const sKicker = createEl('span', 'hub-card-kicker', seasonalCard.icon);
            const sH3 = createEl('h3', '', seasonalCard.title);
            sH3.style.fontSize = '1rem';
            const sSub = createEl('p', 'muted-sub', seasonalCard.subtitle);
            sArticle.append(sKicker, sH3, sSub);
            inner.append(sArticle);
        }

        // Pilgrimage reminder card
        if (reminderCard) {
            const rArticle = createEl('article', 'hub-card');
            rArticle.style.marginTop = '0.5rem';
            const rKicker = createEl('span', 'hub-card-kicker', reminderCard.icon);
            const rH3 = createEl('h3', '', reminderCard.title);
            rH3.style.fontSize = '1rem';
            const rSub = createEl('p', 'muted-sub', reminderCard.subtitle);
            rArticle.append(rKicker, rH3, rSub);
            if (reminderCard.url) {
                const rLink = createEl('a', 'control-btn', 'Προσκυνητάρι');
                rLink.href = relToRoot(reminderCard.url);
                rLink.style.marginTop = '0.5rem';
                rArticle.append(rLink);
            }
            inner.append(rArticle);
        }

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

            // Feature 3: Fasting Transition Banner
            if (ctx.orthodoxPaschaCivil && ctx.shiftCivilKey && ctx.diffCivilDays) {
                var yr = Number(nowAthens.slice(0, 4));
                var pascha = ctx.orthodoxPaschaCivil(yr);
                // If Pascha already passed this year, also check next year
                if (pascha < nowAthens) {
                    var paschaNext = ctx.orthodoxPaschaCivil(yr + 1);
                    if (paschaNext >= nowAthens) pascha = paschaNext;
                }
                var katharaDeutera = ctx.shiftCivilKey(pascha, -48);
                var mmdd = nowAthens.slice(5, 10);
                var transition = null;
                if (nowAthens === katharaDeutera) {
                    transition = { type: 'kathara-deutera', label: 'Καθαρά Δευτέρα', detail: 'Αρχή Μεγάλης Τεσσαρακοστής' };
                } else if (mmdd === '08-01') {
                    transition = { type: 'dormition-fast', label: 'Νηστεία Κοιμήσεως Θεοτόκου', detail: 'Αρχή νηστείας Δεκαπενταυγούστου (1-14 Αυγ.)' };
                } else if (mmdd === '11-15') {
                    transition = { type: 'christmas-fast', label: 'Νηστεία Χριστουγέννων', detail: 'Αρχή Σαρανταημέρου νηστείας (15 Νοε. – 24 Δεκ.)' };
                }
                if (transition) {
                    try {
                        document.dispatchEvent(new CustomEvent('athos:fasting-transition', { detail: transition }));
                    } catch (e) { /* CustomEvent not supported */ }
                }
            }

            renderContextualNextStrip();
            try {
                window.dispatchEvent(new CustomEvent('athos:date-rollover', { detail: { date: nowAthens } }));
            } catch (e) { /* CustomEvent not supported */ }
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
        const MAX_ROLLOVER_WAIT_MS = 15 * 60 * 1000;
        if (msToMidnight > MAX_ROLLOVER_WAIT_MS) msToMidnight = MAX_ROLLOVER_WAIT_MS;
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
        { id: 'monasteries', text: 'Επιλογή μονών', done: false, required: true },
        { id: 'confirm', text: 'Επιβεβαίωση φιλοξενίας', done: false, required: true },
        { id: 'diamonitirio', text: 'Διαμονητήριο (Γενικό ή Ειδικό)', done: false, required: true },
        { id: 'id_doc', text: 'Ταυτότητα ή Διαβατήριο (για Διαμονητήριο)', done: false, required: true },
        { id: 'transport', text: 'Μεταφορά / Εισιτήρια', done: false, required: true },
        { id: 'offline', text: 'Offline χάρτες και πληροφορίες', done: false, required: false },
        { id: 'packing', text: 'Ετοιμασία αποσκευών', done: false, required: false }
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

    let companionPrAbort = null;

    function cleanupCompanionModule() {
        if (companionPrAbort) {
            companionPrAbort.abort();
            companionPrAbort = null;
        }
    }

    function prWrite(data) {
        if (!acc) return { ok: false, error: 'account-unavailable' };
        if (!acc.requireAuth('pilgrimage-readiness')) {
            return { ok: false, error: 'Απαιτείται σύνδεση Google για αποθήκευση.' };
        }
        const res = acc.writeKey(PR_KEY, data, null);
        if (!res || !res.ok) {
            return { ok: false, error: res?.error || 'Αποτυχία αποθήκευσης.' };
        }
        return res;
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

        cleanupCompanionModule();
        companionPrAbort = new AbortController();
        const signal = companionPrAbort.signal;

        let data = prAutoSync(prRead());
        let lastFeedback = '';

        function save() {
            const next = prAutoSync({ ...data, tasks: (data.tasks || []).map((t) => ({ ...t })) });
            const res = prWrite(next);
            if (!res || !res.ok) {
                data = prAutoSync(prRead());
                lastFeedback = res?.error || 'Απαιτείται σύνδεση Google για αποθήκευση.';
                render();
                return false;
            }
            data = next;
            lastFeedback = 'Αποθηκεύτηκε τοπικά στον browser.';
            render();
            return true;
        }

        function render() {
            host.replaceChildren();

            const card = createEl('div', 'planner-card');

            // --- Title ---
            const title = createEl('h2', 'section-title');
            title.style.fontSize = '1.3rem';
            title.textContent = 'Έλεγχος Ετοιμότητας Προσκυνήματος';
            card.append(title);
            const scopeNote = createEl('p', 'muted-sub', acc && acc.isSignedIn()
                ? 'Οι λίστες ετοιμότητας αποθηκεύονται τοπικά στον browser του συνδεδεμένου λογαριασμού σας.'
                : 'Συνδεθείτε με Google για να αποθηκεύετε τη λίστα ετοιμότητας προσκυνήματος.');
            card.append(scopeNote);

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
                if (dur >= 0) {
                    const durP = createEl('p', 'live-note');
                    durP.textContent = `${dur + 1} ημέρες (${dur} διανυκτερεύσεις) στο Άγιον Όρος`;
                    card.append(durP);
                    if (dur > 3) {
                        const warnP = createEl('p', 'live-note');
                        warnP.style.color = '#b99a58';
                        warnP.textContent = 'Το σύνηθες Γενικό Διαμονητήριο καλύπτει 4 ημέρες (3 διανυκτερεύσεις) — απαιτείται παράταση στις Καρυές.';
                        card.append(warnP);
                    }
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
            const prSaveStatus = createEl('p', 'live-note', lastFeedback || '');
            prSaveStatus.style.marginTop = '0.5rem';
            notesArea.addEventListener('input', () => {
                data.notes = notesArea.value;
                const res = prWrite(data);
                if (!res || !res.ok) {
                    lastFeedback = res?.error || 'Απαιτείται σύνδεση Google για αποθήκευση σημειώσεων.';
                } else {
                    lastFeedback = 'Οι σημειώσεις αποθηκεύτηκαν τοπικά.';
                }
                prSaveStatus.textContent = lastFeedback;
            });
            notesDiv.append(notesLabel, notesArea, prSaveStatus);
            card.append(notesDiv);

            host.append(card);
        }

        render();

        // Re-render on external changes
        window.addEventListener('athos:plan-updated', () => {
            data = prAutoSync(prRead());
            render();
        }, { signal });
        window.addEventListener('athos:account-changed', () => {
            lastFeedback = '';
            host.replaceChildren();
            data = prAutoSync(prRead());
            render();
        }, { signal });
    }

    /* ===== Mount ===== */
    function mountCompanionModule() {
        renderContextualNextStrip();
        initPilgrimageReadiness();
    }

    window.addEventListener('athos:account-changed', renderContextualNextStrip);
    window.addEventListener('athos:plan-updated', renderContextualNextStrip);
    window.addEventListener('athos:profile-updated', renderContextualNextStrip);
    window.addEventListener('online', renderContextualNextStrip);
    window.addEventListener('offline', renderContextualNextStrip);
    ctx.subscribe?.(renderContextualNextStrip);

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', mountCompanionModule, { once: true });
    } else {
        mountCompanionModule();
    }
    if (window.AthosPageNav) {
        window.AthosPageNav.onMount('companion', mountCompanionModule);
        window.AthosPageNav.onUnmount('companion', cleanupCompanionModule);
    } else {
        (window.__ATHOS_MOUNTS = window.__ATHOS_MOUNTS || []).push(['companion', mountCompanionModule]);
        (window.__ATHOS_UNMOUNTS = window.__ATHOS_UNMOUNTS || []).push(['companion', cleanupCompanionModule]);
    }

    window.AthosCompanion = {
        getViewModel,
        getRelatedForPlace,
        getRelatedForFeast,
        buildTodayFeastCards,
        buildSeasonalCard,
        buildPilgrimageReminderCard,
        refresh: renderContextualNextStrip
    };
})();
