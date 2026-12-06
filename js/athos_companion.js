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
    let companionDossierAbort = null;
    let companionFieldAbort = null;

    function cleanupCompanionModule() {
        if (companionPrAbort) {
            companionPrAbort.abort();
            companionPrAbort = null;
        }
        if (companionDossierAbort) {
            companionDossierAbort.abort();
            companionDossierAbort = null;
        }
        if (companionFieldAbort) {
            companionFieldAbort.abort();
            companionFieldAbort = null;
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
        if (trip) {
            if (trip.arrival && (!data.departureDate || data.departureDate !== trip.arrival)) {
                data.departureDate = trip.arrival;
            }
            if (trip.departure && (!data.returnDate || data.returnDate !== trip.departure)) {
                data.returnDate = trip.departure;
            }
        }
        // Auto-check dates if departure+return set (reset when cleared!)
        const datesTask = data.tasks.find((t) => t.id === 'dates');
        if (datesTask) datesTask.done = Boolean(data.departureDate && data.returnDate);
        // Auto-check monasteries if AthosPlan has selections (reset to false if emptied!)
        const monTask = data.tasks.find((t) => t.id === 'monasteries');
        if (monTask) {
            monTask.done = Boolean(trip && Array.isArray(trip.placeIds) && trip.placeIds.length > 0);
        }
        // Sync readiness offline task with saved offline pack metadata
        const offTask = data.tasks.find((t) => t.id === 'offline');
        if (offTask && acc) {
            const packMeta = acc.readKey('athos-offline-pack-v1', null);
            const hasPack = Boolean(packMeta && Number(packMeta.count) > 0);
            const covered = hasPack && (!Array.isArray(packMeta.planMoniIds) || !trip?.placeIds?.length
                || trip.placeIds.every((id) => packMeta.planMoniIds.includes(id)));
            offTask.done = covered;
        }
        // Sync AthosPlan checks (e.g. hosts confirmation / diamonitirio) when explicitly checked there
        if (trip && Array.isArray(trip.checks)) {
            const cTask = data.tasks.find((t) => t.id === 'confirm');
            if (cTask && trip.checks.includes('hosts')) cTask.done = true;
            const dTask = data.tasks.find((t) => t.id === 'diamonitirio');
            if (dTask && trip.checks.includes('diamonitirio')) dTask.done = true;
        }
        return data;
    }

    function nextJulianCivilDate(mmddJulian, refCivilKey) {
        const parts = String(mmddJulian || '').trim().split('-');
        if (parts.length !== 2 || !ctx.julianToCivilKey) return '';
        const mm = parts[0].padStart(2, '0');
        const dd = parts[1].padStart(2, '0');
        const base = refCivilKey && ctx.isValidDateKey?.(refCivilKey) ? refCivilKey : ctx.athensDateKey(new Date());
        const yr = Number(base.slice(0, 4)) || new Date().getFullYear();
        let best = '';
        for (const y of [yr - 1, yr, yr + 1]) {
            const civ = ctx.julianToCivilKey(`${y}-${mm}-${dd}`);
            if (civ && ctx.isValidDateKey?.(civ) && civ >= base) {
                if (!best || civ < best) best = civ;
            }
        }
        return best;
    }

    function findFeastsInRange(startCivil, endCivil, placeFilterIds) {
        if (!startCivil || !endCivil || startCivil > endCivil) return [];
        const edges = getEdges();
        if (!edges.length) return [];
        const filterSet = Array.isArray(placeFilterIds) && placeFilterIds.length ? new Set(placeFilterIds) : null;
        const hits = [];
        const seen = new Set();
        const span = Math.min(30, Math.max(0, ctx.diffCivilDays(startCivil, endCivil)));
        for (let i = 0; i <= span; i++) {
            const dCiv = ctx.shiftCivilKey(startCivil, i);
            const dJulMmdd = ctx.civilToJulianKey ? ctx.civilToJulianKey(dCiv).slice(5, 10) : '';
            const dNewMmdd = dCiv.slice(5, 10);
            edges.forEach((edge) => {
                const matchJul = dJulMmdd && String(edge.feastJulian || '').trim() === dJulMmdd;
                const matchNew = dNewMmdd && String(edge.feastNew || '').trim() === dNewMmdd;
                if (!matchJul && !matchNew) return;
                if (filterSet && !filterSet.has(edge.targetId) && !filterSet.has(edge.containerMonastery)) return;
                const sig = `${dCiv}|${edge.id}`;
                if (seen.has(sig)) return;
                seen.add(sig);
                hits.push({
                    civilDate: dCiv,
                    placeId: edge.targetId,
                    placeName: edge.targetName || edge.targetId,
                    saintName: edge.saintName || '',
                    relation: edge.relation || ''
                });
            });
        }
        return hits;
    }

    function evaluatePilgrimagePreflight(planArg, opts) {
        const plan = planArg || (window.AthosPlan ? window.AthosPlan.getPlan() : {});
        const readiness = opts?.readiness || prRead();
        const packMeta = opts?.packMeta !== undefined
            ? opts.packMeta
            : (acc ? acc.readKey('athos-offline-pack-v1', null) : null);
        const places = window.ATHOS_PLACES?.places || [];
        const todayKey = opts?.todayKey || ctx.athensDateKey(new Date());
        const checks = [];

        const arrival = plan.arrival || readiness?.departureDate || '';
        const departure = plan.departure || readiness?.returnDate || '';
        const placeIds = Array.isArray(plan.placeIds) ? plan.placeIds : [];
        const tasks = Array.isArray(readiness?.tasks) ? readiness.tasks : [];

        // 1. Dates & Diamonitirio validity
        if (!arrival || !departure) {
            checks.push({
                id: 'dates',
                level: 'warn',
                title: 'Ημερομηνίες Προσκυνήματος',
                detail: 'Ορίστε άφιξη και αναχώρηση ώστε να ελεγχθούν διάρκεια Διαμονητηρίου, πανηγύρεις και καιρός.'
            });
        } else {
            const nights = ctx.diffCivilDays(arrival, departure);
            const daysAway = ctx.diffCivilDays(todayKey, arrival);
            if (nights < 0) {
                checks.push({
                    id: 'dates-invalid',
                    level: 'alert',
                    title: 'Ασυμφωνία Ημερομηνιών',
                    detail: 'Η ημερομηνία αναχώρησης προηγείται της άφιξης.'
                });
            } else if (nights > 3) {
                checks.push({
                    id: 'diamonitirio-duration',
                    level: 'warn',
                    title: `Διάρκεια ${nights + 1} ημερών (${nights} διανυκτερεύσεις)`,
                    detail: 'Το Γενικό Διαμονητήριο καλύπτει 4 ημέρες (3 διανυκτερεύσεις) — απαιτείται παράταση στις Καρυές ή Ειδικό Διαμονητήριο.'
                });
            } else {
                const winNote = daysAway > 35
                    ? `Το ταξίδι απέχει ${daysAway} ημ. — οι αιτήσεις Διαμονητηρίου ανοίγουν ~1 μήνα πριν.`
                    : (daysAway >= 0 ? `Ενεργό παράθυρο επιβεβαίωσης (σε ${daysAway} ημ.).` : 'Παρελθούσα ημερομηνία.');
                checks.push({
                    id: 'diamonitirio-ok',
                    level: 'ok',
                    title: `Διαμονητήριο (${nights + 1} ημ. / ${nights} νύχτες)`,
                    detail: winNote
                });
            }
        }

        // 2. Hostels / Arhontariki confirmation & phone quick-links
        const confirmDone = Boolean(tasks.find((t) => t.id === 'confirm')?.done || plan.checks?.includes('hosts'));
        if (!placeIds.length) {
            checks.push({
                id: 'monasteries-empty',
                level: 'warn',
                title: 'Καμία επιλεγμένη Μονή / Σκήτη',
                detail: 'Επιλέξτε τουλάχιστον μία στάση για υπολογισμό μονοπατιών, φιλοξενίας και πανηγύρεων.'
            });
        } else if (!confirmDone) {
            const phones = placeIds.slice(0, 4).map((pid) => {
                const pl = places.find((p) => p.id === pid);
                return pl ? `${pl.name}${pl.tel ? ` (${pl.tel})` : ''}` : pid;
            }).join(' · ');
            checks.push({
                id: 'hosts-pending',
                level: 'warn',
                title: `Εκκρεμεί επιβεβαίωση φιλοξενίας (${placeIds.length} στάσεις)`,
                detail: `Τηλεφωνήστε έγκαιρα στα αρχονταρίκια: ${phones}`
            });
        } else {
            checks.push({
                id: 'hosts-ok',
                level: 'ok',
                title: `Φιλοξενία (${placeIds.length} επιλεγμένες στάσεις)`,
                detail: 'Έχετε σημειώσει επιβεβαίωση φιλοξενίας — κρατήστε τα τηλέφωνα των αρχονταρικιών μαζί σας.'
            });
        }

        // 3. Monastic feasts overlapping trip dates
        if (arrival && departure && departure >= arrival) {
            const selectedFeasts = findFeastsInRange(arrival, departure, placeIds);
            const allAthosFeasts = findFeastsInRange(arrival, departure, null);
            if (selectedFeasts.length) {
                const summary = selectedFeasts.slice(0, 3).map((f) => `${f.placeName} (${ctx.formatGreekDate(f.civilDate, false)}: ${f.saintName})`).join(' · ');
                checks.push({
                    id: 'selected-feast-overlap',
                    level: 'warn',
                    title: `Πανήγυρη σε επιλεγμένη Μονή (${selectedFeasts.length})`,
                    detail: `${summary}. Σε πανηγύρεις η προσέλευση είναι αυξημένη και τελείται ολονύκτια αγρυπνία — κλείστε εγκαίρως.`
                });
            } else if (allAthosFeasts.length) {
                const otherSummary = allAthosFeasts.slice(0, 3).map((f) => `${f.placeName} (${ctx.formatGreekDate(f.civilDate, false)})`).join(' · ');
                checks.push({
                    id: 'other-feasts-overlap',
                    level: 'info',
                    title: 'Πανηγύρεις στο Άγιον Όρος κατά το ταξίδι σας',
                    detail: `Στις ημερομηνίες σας πανηγυρίζουν: ${otherSummary}.`
                });
            }
        }

        // 4. Trail distances, elevation & sunset warning via AthosTrails
        if (placeIds.length && window.AthosTrails) {
            const hopsOrder = ['dafni', ...placeIds.filter((id) => id !== 'dafni')];
            let totalKm = 0;
            let totalAsc = 0;
            let totalWalk = 0;
            let totalSafe = 0;
            let graphLegs = 0;
            for (let i = 0; i < hopsOrder.length - 1; i++) {
                const seg = window.AthosTrails.estimateSegment(hopsOrder[i], hopsOrder[i + 1], { pace: 'normal' });
                if (seg && seg.ok) {
                    totalKm += seg.km;
                    if (Number.isFinite(seg.ascentM)) totalAsc += seg.ascentM;
                    totalWalk += seg.walkingMin;
                    totalSafe += seg.safeMin;
                    if (seg.isGraphRoute) graphLegs++;
                }
            }
            if (totalKm > 0) {
                const fmt = window.AthosTrails.formatDuration;
                let sunsetMsg = '';
                if (arrival && window.SunCalc?.getTimes) {
                    const firstStop = places.find((p) => p.id === placeIds[0]);
                    const times = window.SunCalc.getTimes(new Date(arrival + 'T12:00:00'), firstStop?.lat || 40.2572, firstStop?.lon || 24.2450);
                    if (times?.sunset instanceof Date && !isNaN(times.sunset.getTime())) {
                        const hh = String(times.sunset.getHours()).padStart(2, '0');
                        const mm = String(times.sunset.getMinutes()).padStart(2, '0');
                        sunsetMsg = ` · Δύση ηλίου άφιξης: ~${hh}:${mm}.`;
                    }
                }
                checks.push({
                    id: 'trail-summary',
                    level: totalSafe > 300 ? 'warn' : 'info',
                    title: `Εκτίμηση Διαδρομής (από Δάφνη: ~${Math.round(totalKm * 10) / 10} χλμ., +${totalAsc} μ.)`,
                    detail: `Πεζοπορία ~${fmt(totalWalk)} (με περιθώριο 25%: ~${fmt(totalSafe)})${sunsetMsg}${graphLegs ? '' : ' (ευθεία εκτίμηση)'}`
                });
            }
        }

        // 5. Offline pack coverage check
        if (!packMeta || !Number(packMeta.count)) {
            checks.push({
                id: 'offline-missing',
                level: 'warn',
                title: 'Offline Πακέτο: Δεν έχει αποθηκευτεί',
                detail: 'Συνιστάται αποθήκευση για πρόσβαση σε τηλέφωνα, χάρτη και εορτολόγιο χωρίς σήμα.'
            });
        } else {
            const cachedSet = new Set(Array.isArray(packMeta.planMoniIds) ? packMeta.planMoniIds : []);
            const uncovered = cachedSet.size ? placeIds.filter((id) => !cachedSet.has(id)) : [];
            if (uncovered.length) {
                const names = uncovered.map((id) => places.find((p) => p.id === id)?.name || id).join(', ');
                checks.push({
                    id: 'offline-stale',
                    level: 'warn',
                    title: 'Το Offline Πακέτο θέλει ανανέωση',
                    detail: `Προσθέσατε νέα σημεία (${names}) μετά την τελευταία λήψη (${packMeta.at || '—'}).`
                });
            } else {
                checks.push({
                    id: 'offline-ok',
                    level: 'ok',
                    title: 'Ετοιμότητα Εκτός Σύνδεσης ✓',
                    detail: `Αποθηκεύτηκαν ${packMeta.count} πόροι (${packMeta.at || 'OK'}). Οι μονές σας καλύπτονται offline.`
                });
            }
        }

        return checks;
    }

    function initPilgrimageReadiness() {
        const host = qs('#pilgrimageReadinessApp');
        if (!host) return;

        cleanupCompanionModule();
        companionPrAbort = new AbortController();
        const signal = companionPrAbort.signal;

        let data = prAutoSync(prRead());
        let lastFeedback = '';
        let liveWeatherResult = null;
        let weatherLoading = false;

        async function fetchTripWeather() {
            const plan = window.AthosPlan ? window.AthosPlan.getPlan() : {};
            const arrival = plan.arrival || data.departureDate;
            const departure = plan.departure || data.returnDate || arrival;
            if (!arrival || navigator.onLine === false) {
                liveWeatherResult = { ok: false, message: navigator.onLine === false ? 'Εκτός σύνδεσης — ο έλεγχος καιρού απαιτεί δίκτυο.' : 'Ορίστε πρώτα ημερομηνία άφιξης.' };
                render();
                return;
            }
            const todayKey = ctx.athensDateKey(new Date());
            const diff = ctx.diffCivilDays(todayKey, arrival);
            if (diff > 14 || diff < -1) {
                liveWeatherResult = { ok: false, message: 'Η πρόγνωση Open-Meteo καλύπτει έως 14 ημέρες από σήμερα.' };
                render();
                return;
            }
            weatherLoading = true;
            render();
            try {
                const url = 'https://api.open-meteo.com/v1/forecast?latitude=40.2572&longitude=24.2450&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_gusts_10m_max&timezone=Europe%2FAthens&forecast_days=16';
                const ctrl = new AbortController();
                const timer = setTimeout(() => ctrl.abort(), 8000);
                const onAbs = () => ctrl.abort();
                signal.addEventListener('abort', onAbs, { once: true });
                const resp = await fetch(url, { signal: ctrl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
                clearTimeout(timer);
                if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
                const wx = await resp.json();
                const times = wx?.daily?.time || [];
                const warnings = [];
                const summaries = [];
                times.forEach((dk, idx) => {
                    if (dk < arrival || dk > departure) return;
                    const tMax = wx.daily.temperature_2m_max?.[idx];
                    const tMin = wx.daily.temperature_2m_min?.[idx];
                    const rain = Number(wx.daily.precipitation_sum?.[idx]) || 0;
                    const gust = Number(wx.daily.wind_gusts_10m_max?.[idx]) || 0;
                    summaries.push(`${dk.slice(8, 10)}/${dk.slice(5, 7)}: ${Math.round(tMin)}–${Math.round(tMax)}°C`);
                    if (gust >= 50) warnings.push(`${dk.slice(8, 10)}/${dk.slice(5, 7)}: Ισχυροί άνεμοι (~${Math.round(gust)} km/h) — πιθανό απαγορευτικό/δυσκολία πλοίων.`);
                    if (rain >= 5) warnings.push(`${dk.slice(8, 10)}/${dk.slice(5, 7)}: Βροχόπτωση (~${rain.toFixed(1)} mm) — προσοχή σε ολισθηρά καλντερίμια.`);
                });
                liveWeatherResult = {
                    ok: true,
                    summaries,
                    warnings,
                    fetchedAt: new Date().toLocaleTimeString('el-GR', { hour: '2-digit', minute: '2-digit' })
                };
            } catch (err) {
                if (!signal.aborted) {
                    liveWeatherResult = { ok: false, message: 'Αδυναμία ανάκτησης πρόγνωσης Open-Meteo (ελέγξτε τη σύνδεση).' };
                }
            } finally {
                weatherLoading = false;
                if (!signal.aborted) render();
            }
        }

        function save(syncDatesToPlan) {
            const next = prAutoSync({ ...data, tasks: (data.tasks || []).map((t) => ({ ...t })) });
            const res = prWrite(next);
            if (!res || !res.ok) {
                data = prAutoSync(prRead());
                lastFeedback = res?.error || 'Απαιτείται σύνδεση Google για αποθήκευση.';
                render();
                return false;
            }
            if (syncDatesToPlan && window.AthosPlan) {
                const curPlan = window.AthosPlan.getPlan();
                const nextArr = next.departureDate || '';
                const nextDep = next.returnDate || '';
                if (curPlan.arrival !== nextArr || curPlan.departure !== nextDep) {
                    window.AthosPlan.setPlan({ ...curPlan, arrival: nextArr, departure: nextDep });
                }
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
            title.textContent = 'Έξυπνος Έλεγχος Ετοιμότητας Προσκυνήματος';
            card.append(title);
            const scopeNote = createEl('p', 'muted-sub', acc && acc.isSignedIn()
                ? 'Συνδέει αυτόματα ημερομηνίες, Διαμονητήριο, πανηγύρεις μονών, μονοπάτια, καιρό & offline ετοιμότητα (ιδιωτικές σημειώσεις μόνο τοπικά).'
                : 'Προβολή ελέγχου ετοιμότητας · συνδεθείτε με Google για αποθήκευση προσωπικών εκκρεμοτήτων.');
            card.append(scopeNote);

            // --- Date inputs ---
            const dateRow = createEl('div', 'bm-form-row');

            const depWrap = createEl('div');
            const depLabel = createEl('label', 'muted-sub', 'Άφιξη / Αναχώρηση');
            depLabel.htmlFor = 'prDeparture';
            const depInput = document.createElement('input');
            depInput.type = 'date';
            depInput.id = 'prDeparture';
            depInput.min = '1925-01-01';
            depInput.max = '2099-12-31';
            depInput.value = data.departureDate || '';
            depInput.addEventListener('change', () => {
                data.departureDate = depInput.value || null;
                liveWeatherResult = null;
                save(true);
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
                liveWeatherResult = null;
                save(true);
            });
            retWrap.append(retLabel, document.createElement('br'), retInput);

            dateRow.append(depWrap, retWrap);
            card.append(dateRow);

            // --- Live Preflight Diagnostics ---
            const preflightChecks = evaluatePilgrimagePreflight(window.AthosPlan?.getPlan?.(), { readiness: data });
            const pfBox = createEl('div');
            pfBox.id = 'prPreflightDiagnostics';
            pfBox.style.cssText = 'margin-top:0.85rem;display:grid;gap:0.45rem';
            preflightChecks.forEach((chk) => {
                const row = createEl('div', 'hub-card');
                row.style.padding = '0.65rem 0.8rem';
                const badgeIcon = chk.level === 'ok' ? '✓ ' : chk.level === 'alert' ? '⚠ ' : chk.level === 'warn' ? '• ' : 'ℹ ';
                const h = createEl('strong', '', badgeIcon + chk.title);
                if (chk.level === 'ok') h.style.color = '#6cb86c';
                else if (chk.level === 'alert') h.style.color = '#e06c75';
                else if (chk.level === 'warn') h.style.color = '#d9a441';
                const p = createEl('p', 'muted-sub', chk.detail);
                p.style.margin = '0.2rem 0 0';
                row.append(h, p);
                pfBox.append(row);
            });
            card.append(pfBox);

            // --- Optional Live Weather Check for Trip ---
            const wxBar = createEl('div', 'hero-cta-row');
            wxBar.style.cssText = 'justify-content:flex-start;margin-top:0.65rem';
            const wxBtn = createEl('button', 'control-btn', weatherLoading ? 'Έλεγχος Open-Meteo…' : 'Έλεγχος Καιρού & Ανέμων Ταξιδιού');
            wxBtn.type = 'button';
            wxBtn.disabled = weatherLoading;
            wxBtn.addEventListener('click', fetchTripWeather);
            wxBar.append(wxBtn);
            card.append(wxBar);
            if (liveWeatherResult) {
                const wxBox = createEl('div', 'hub-card');
                wxBox.style.cssText = 'margin-top:0.45rem;padding:0.65rem 0.8rem';
                if (liveWeatherResult.ok) {
                    const hdr = createEl('strong', '', `Πρόγνωση Open-Meteo (${liveWeatherResult.fetchedAt}): ${liveWeatherResult.summaries.join(' · ') || '—'}`);
                    wxBox.append(hdr);
                    if (liveWeatherResult.warnings.length) {
                        liveWeatherResult.warnings.forEach((w) => {
                            const wp = createEl('p', 'live-note', `⚠ ${w}`);
                            wp.style.color = '#d9a441';
                            wxBox.append(wp);
                        });
                    } else {
                        wxBox.append(createEl('p', 'muted-sub', 'Δεν εντοπίστηκαν έντονα φαινόμενα ή ισχυροί άνεμοι πλοίου για τις ημερομηνίες σας.'));
                    }
                } else {
                    wxBox.append(createEl('p', 'muted-sub', liveWeatherResult.message));
                }
                card.append(wxBox);
            }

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
        window.addEventListener('athos:follows-updated', () => {
            data = prAutoSync(prRead());
            render();
        }, { signal });
        window.addEventListener('athos:offline-pack-updated', () => {
            data = prAutoSync(prRead());
            render();
        }, { signal });
        window.addEventListener('athos:plan-updated', () => {
            data = prAutoSync(prRead());
            render();
        }, { signal });
        window.addEventListener('athos:account-changed', () => {
            lastFeedback = '';
            liveWeatherResult = null;
            host.replaceChildren();
            data = prAutoSync(prRead());
            render();
        }, { signal });
    }

    /* ===== Smart Live Monastery / Skete Dossier ===== */
    const dossierWxCache = new Map();

    function initMonasteryLiveDossier() {
        const host = qs('#monasteryLiveDossier');
        if (!host) return;
        if (companionDossierAbort) {
            companionDossierAbort.abort();
            companionDossierAbort = null;
        }
        companionDossierAbort = new AbortController();
        const dossierSig = companionDossierAbort.signal;
        const placeId = host.dataset.placeId || '';
        const places = window.ATHOS_PLACES?.places || [];
        const place = places.find((p) => p.id === placeId);
        if (!place) return;

        let dossierStatus = '';
        let wxState = dossierWxCache.get(placeId) || null;
        let wxLoading = false;

        async function loadMonasteryWeather() {
            if (navigator.onLine === false) {
                wxState = { ok: false, note: 'Εκτός σύνδεσης (χωρίς ζωντανό καιρό).' };
                renderDossier();
                return;
            }
            wxLoading = true;
            renderDossier();
            try {
                const url = `https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}&current=temperature_2m,wind_speed_10m,weather_code&timezone=Europe%2FAthens`;
                const ctrl = new AbortController();
                const timer = setTimeout(() => ctrl.abort(), 7000);
                if (companionDossierAbort?.signal) {
                    companionDossierAbort.signal.addEventListener('abort', () => ctrl.abort(), { once: true });
                }
                const r = await fetch(url, { signal: ctrl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
                clearTimeout(timer);
                if (!r.ok) throw new Error(`HTTP ${r.status}`);
                const j = await r.json();
                const cur = j?.current || {};
                wxState = {
                    ok: true,
                    temp: cur.temperature_2m,
                    wind: cur.wind_speed_10m,
                    at: new Date().toLocaleTimeString('el-GR', { hour: '2-digit', minute: '2-digit' })
                };
                dossierWxCache.set(placeId, wxState);
            } catch (e) {
                wxState = { ok: false, note: 'Μη διαθέσιμη live πρόγνωση.' };
            } finally {
                wxLoading = false;
                renderDossier();
            }
        }

        function toggleFollowed() {
            if (acc && !acc.requireAuth('follow-monastery')) {
                dossierStatus = 'Απαιτείται σύνδεση Google για παρακολούθηση μονής.';
                renderDossier();
                return;
            }
            const cur = acc ? acc.readKey('athos-followed-monasteries-v1', []) : [];
            const next = Array.isArray(cur) ? [...cur] : [];
            const idx = next.indexOf(placeId);
            if (idx >= 0) next.splice(idx, 1);
            else next.unshift(placeId);
            const res = acc ? acc.writeKey('athos-followed-monasteries-v1', next.slice(0, 26), 'follows') : { ok: false };
            if (!res?.ok) {
                dossierStatus = res?.error || 'Αποτυχία αποθήκευσης.';
            } else {
                dossierStatus = idx >= 0 ? 'Αφαιρέθηκε από τις αγαπημένες.' : 'Προστέθηκε στις αγαπημένες μονές.';
                window.dispatchEvent(new CustomEvent('athos:follows-updated'));
            }
            renderDossier();
        }

        function toggleMapMark(bucket) {
            if (acc && !acc.requireAuth('mark-monastery-visited')) {
                dossierStatus = 'Απαιτείται σύνδεση Google για καταγραφή επισκέψεων.';
                renderDossier();
                return;
            }
            const cur = acc ? acc.readKey('athos-my-map-v1', { visited: [], want: [] }) : { visited: [], want: [] };
            const visited = new Set(Array.isArray(cur?.visited) ? cur.visited : []);
            const want = new Set(Array.isArray(cur?.want) ? cur.want : []);
            const targetSet = bucket === 'visited' ? visited : want;
            const removing = targetSet.has(placeId);
            if (removing) targetSet.delete(placeId);
            else {
                targetSet.add(placeId);
                if (bucket === 'visited') want.delete(placeId);
            }
            const res = acc.writeKey('athos-my-map-v1', {
                visited: Array.from(visited).slice(0, 35),
                want: Array.from(want).slice(0, 35)
            }, 'follows');
            if (!res?.ok) {
                dossierStatus = res?.error || 'Αποτυχία αποθήκευσης.';
            } else {
                dossierStatus = bucket === 'visited'
                    ? (removing ? 'Αφαιρέθηκε από τις επισκέψεις.' : 'Σημειώθηκε ως επισκεφθείσα μονή.')
                    : (removing ? 'Αφαιρέθηκε από τα «Θέλω να πάω».' : 'Προστέθηκε στα «Θέλω να πάω».');
                window.dispatchEvent(new CustomEvent('athos:follows-updated'));
            }
            renderDossier();
        }

        function renderDossier() {
            host.replaceChildren();
            const heading = createEl('h2', 'section-title', 'Ζωντανός Φάκελος & Διασυνδέσεις');
            heading.style.fontSize = '1.25rem';
            host.append(heading);

            const signedIn = Boolean(acc && acc.isSignedIn());
            const inTrip = Boolean(window.AthosPlan?.hasPlace?.(placeId));
            const followedList = signedIn ? acc.readKey('athos-followed-monasteries-v1', []) : [];
            const isFollowed = Array.isArray(followedList) && followedList.includes(placeId);
            const mapMarks = signedIn ? acc.readKey('athos-my-map-v1', { visited: [], want: [] }) : { visited: [], want: [] };
            const isVisited = Array.isArray(mapMarks?.visited) && mapMarks.visited.includes(placeId);
            const isWant = Array.isArray(mapMarks?.want) && mapMarks.want.includes(placeId);
            const packMeta = acc ? acc.readKey('athos-offline-pack-v1', null) : null;
            const inOfflinePack = Boolean(packMeta && Number(packMeta.count) > 0 && Array.isArray(packMeta.planMoniIds) && packMeta.planMoniIds.includes(placeId));

            // 1. Personal Actions Bar
            const bar = createEl('div', 'hero-cta-row');
            bar.style.cssText = 'justify-content:flex-start;margin-top:0.5rem';

            const tripBtn = createEl('button', 'control-btn', inTrip ? '✓ Στο Προσκύνημά μου' : '+ Στο Προσκύνημά μου');
            tripBtn.type = 'button';
            tripBtn.setAttribute('aria-pressed', String(inTrip));
            tripBtn.addEventListener('click', () => {
                if (!window.AthosPlan) return;
                const r = window.AthosPlan.togglePlace(placeId, { name: place.name });
                dossierStatus = r?.ok
                    ? (r.active ? 'Προστέθηκε στο πρόγραμμα προσκυνήματος.' : 'Αφαιρέθηκε από το πρόγραμμα προσκυνήματος.')
                    : 'Απαιτείται σύνδεση Google για αποθήκευση προσκυνήματος.';
                renderDossier();
            });

            const folBtn = createEl('button', 'control-btn', isFollowed ? '♥ Ακολουθώ' : '♡ Ακολουθώ');
            folBtn.type = 'button';
            folBtn.setAttribute('aria-pressed', String(isFollowed));
            folBtn.addEventListener('click', toggleFollowed);

            const visBtn = createEl('button', 'control-btn', isVisited ? '✓ Έχω επισκεφθεί' : 'Έχω επισκεφθεί');
            visBtn.type = 'button';
            visBtn.setAttribute('aria-pressed', String(isVisited));
            visBtn.addEventListener('click', () => toggleMapMark('visited'));

            const wantBtn = createEl('button', 'control-btn', isWant ? '★ Θέλω να πάω' : '☆ Θέλω να πάω');
            wantBtn.type = 'button';
            wantBtn.setAttribute('aria-pressed', String(isWant));
            wantBtn.addEventListener('click', () => toggleMapMark('want'));

            bar.append(tripBtn, folBtn, visBtn, wantBtn);
            host.append(bar);

            const statusNote = createEl('p', 'live-note', dossierStatus || (inOfflinePack ? 'Διαθέσιμη στο offline πακέτο σας ✓' : ''));
            if (statusNote.textContent) {
                statusNote.style.marginTop = '0.4rem';
                host.append(statusNote);
            }

            const grid = createEl('div', 'hub-grid');
            grid.style.marginTop = '0.85rem';

            // 2. Feasts, Saints & Relics/Icons (from verified ATHOS_RELATIONSHIPS)
            const rels = getRelatedForPlace(placeId);
            const relCard = createEl('article', 'hub-card');
            relCard.append(createEl('span', 'hub-card-kicker', 'Εορτές, Άγιοι & Κειμήλια'));
            if (rels.length) {
                const ul = createEl('ul', 'saints-list');
                rels.forEach((edge) => {
                    const li = document.createElement('li');
                    const civ = edge.feastJulian ? nextJulianCivilDate(edge.feastJulian) : '';
                    const calTxt = civ ? ` · Επόμενη: ${ctx.formatGreekDate(civ, false)} (Παλ. ${edge.feastJulian})` : (edge.feastJulian ? ` · Παλαιό ${edge.feastJulian}` : '');
                    const label = document.createElement('span');
                    label.textContent = `${edge.saintName}${calTxt}`;
                    li.append(label);
                    if (edge.feastJulian) {
                        const addFeastBtn = createEl('button', 'control-btn', '+ Εορτή');
                        addFeastBtn.type = 'button';
                        addFeastBtn.style.cssText = 'margin-left:0.45rem;padding:0.12rem 0.45rem;font-size:0.8rem';
                        addFeastBtn.addEventListener('click', () => {
                            if (acc && !acc.requireAuth('add-personal-feast')) {
                                dossierStatus = 'Απαιτείται σύνδεση Google για αποθήκευση εορτής.';
                                renderDossier();
                                return;
                            }
                            const curF = acc.readKey('athos-personal-feasts-v1', []);
                            const list = Array.isArray(curF) ? [...curF] : [];
                            const fid = `rel-${edge.id || edge.saintId}`;
                            if (!list.some((x) => x.id === fid)) {
                                list.push({ id: fid, title: `${edge.saintName} (${place.name})`, mmdd: edge.feastJulian, cal: 'old' });
                                const wr = acc.writeKey('athos-personal-feasts-v1', list.slice(0, 40), 'follows');
                                dossierStatus = wr?.ok ? `Προστέθηκε η εορτή «${edge.saintName}» στις εορτές σας.` : (wr?.error || 'Αποτυχία.');
                                if (wr?.ok) window.dispatchEvent(new CustomEvent('athos:feasts-updated'));
                            } else {
                                dossierStatus = 'Η εορτή υπάρχει ήδη στις αποθηκευμένες σας.';
                            }
                            renderDossier();
                        });
                        li.append(addFeastBtn);
                    }
                    ul.append(li);
                });
                const verifiedDates = rels.map((r) => r.verifiedAt).filter(Boolean).sort().reverse()[0];
                relCard.append(ul);
                if (verifiedDates) {
                    relCard.append(createEl('p', 'muted-sub', `Τεκμηρίωση: Αγιορείτικη παράδοση (επαλήθευση ${verifiedDates})`));
                }
            } else {
                relCard.append(createEl('p', 'muted-sub', 'Συνδεδεμένη με το διπλό εορτολόγιο του Αγίου Όρους (Παλαιό ημερολόγιο).'));
            }
            grid.append(relCard);

            // 3. Daylight, Elevation & Local Weather
            const envCard = createEl('article', 'hub-card');
            envCard.append(createEl('span', 'hub-card-kicker', 'Τοπικές Συνθήκες & Καιρός'));
            const elev = window.AthosTrails?.getElevation?.(placeId);
            if (elev !== null && elev !== undefined) {
                envCard.append(createEl('p', 'muted-sub', `Εκτιμώμενο υψόμετρο: ~${elev} μ.`));
            }
            if (window.SunCalc?.getTimes) {
                const now = new Date();
                const sun = window.SunCalc.getTimes(now, place.lat, place.lon);
                if (sun?.sunrise instanceof Date && sun?.sunset instanceof Date && !isNaN(sun.sunset.getTime())) {
                    const fT = (d) => d.toLocaleTimeString('el-GR', { timeZone: 'Europe/Athens', hour: '2-digit', minute: '2-digit' });
                    envCard.append(createEl('p', 'muted-sub', `Ανατολή: ${fT(sun.sunrise)} · Δύση ηλίου (πύλες): ${fT(sun.sunset)}`));
                }
            }
            if (wxState?.ok) {
                envCard.append(createEl('p', 'fast-main', `Τώρα: ${Math.round(wxState.temp)}°C · Άνεμος ${Math.round(wxState.wind)} km/h (Open-Meteo ${wxState.at})`));
            } else if (wxState?.note) {
                envCard.append(createEl('p', 'muted-sub', wxState.note));
            }
            const wxFetchBtn = createEl('button', 'control-btn', wxLoading ? 'Φόρτωση…' : (wxState?.ok ? 'Ανανέωση καιρού' : 'Προβολή ζωντανού καιρού'));
            wxFetchBtn.type = 'button';
            wxFetchBtn.disabled = wxLoading;
            wxFetchBtn.style.marginTop = '0.45rem';
            wxFetchBtn.addEventListener('click', loadMonasteryWeather);
            envCard.append(wxFetchBtn);
            grid.append(envCard);

            // 4. Footpath Access & Nearby Monasteries
            if (window.AthosTrails) {
                const trailCard = createEl('article', 'hub-card');
                trailCard.append(createEl('span', 'hub-card-kicker', 'Πεζοπορική Πρόσβαση (Μοντέλο Naismith)'));
                const fromDafni = window.AthosTrails.estimateSegment('dafni', placeId, { pace: 'normal' });
                if (fromDafni.ok && placeId !== 'dafni') {
                    trailCard.append(createEl('p', 'muted-sub',
                        `Από Δάφνη: ~${fromDafni.km} χλμ.`
                        + (Number.isFinite(fromDafni.ascentM) ? ` (+${fromDafni.ascentM} μ. ανάβαση)` : '')
                        + ` · ${window.AthosTrails.formatDuration(fromDafni.walkingMin)} (με περιθώριο 25%: ${window.AthosTrails.formatDuration(fromDafni.safeMin)})`));
                }
                const nearby = window.AthosTrails.nearestStops(placeId, 4, { pace: 'normal' });
                if (nearby.length) {
                    const ulN = createEl('ul', 'saints-list');
                    nearby.forEach(({ place: np, segment: seg }) => {
                        const li = document.createElement('li');
                        const a = document.createElement('a');
                        a.href = relToRoot(np.url || 'mones/index.html');
                        a.textContent = np.name;
                        const txt = document.createTextNode(` — ${seg.km} χλμ.${Number.isFinite(seg.ascentM) ? ` (+${seg.ascentM}μ)` : ''}, ~${window.AthosTrails.formatDuration(seg.safeMin)}`);
                        li.append(a, txt);
                        ulN.append(li);
                    });
                    trailCard.append(ulN);
                }
                grid.append(trailCard);
            }

            host.append(grid);
        }

        renderDossier();
        const syncEvts = ['athos:plan-updated', 'athos:follows-updated', 'athos:account-changed', 'athos:offline-pack-updated'];
        syncEvts.forEach((evName) => {
            window.addEventListener(evName, renderDossier, { signal: dossierSig });
        });
    }

    /* ===== Offline Field Mode Card (#offlineFieldCard on /proskynima/) ===== */
    const EMERGENCY_CONTACTS = [
        { label: 'Γραφείο Προσκυνητών Θεσσαλονίκης (Ημεδαπών)', tel: '2310252575', disp: '2310 252575', note: 'Αγιορειτική Εστία / Εγνατία 109' },
        { label: 'Γραφείο Προσκυνητών Ουρανούπολης', tel: '2377071421', disp: '23770 71421', note: 'Παραλαβή Διαμονητηρίου' },
        { label: 'Κέντρο Υγείας Καρυών', tel: '2377023217', disp: '23770 23217', note: 'Ιατρική φροντίδα Άθωνα' },
        { label: 'Αστυνομικό Τμήμα Καρυών', tel: '2377023212', disp: '23770 23212', note: 'Καρυές' },
        { label: 'Λιμεναρχείο Ουρανούπολης', tel: '2377071248', disp: '23770 71248', note: 'Αναχωρήσεις πλοίων' }
    ];

    function initOfflineFieldMode() {
        const host = qs('#offlineFieldCard');
        if (!host) return;
        if (companionFieldAbort) {
            companionFieldAbort.abort();
            companionFieldAbort = null;
        }
        companionFieldAbort = new AbortController();
        const fSig = companionFieldAbort.signal;
        let forcedOpen = navigator.onLine === false;

        function renderField() {
            host.replaceChildren();
            const isOffline = navigator.onLine === false;
            const expanded = isOffline || forcedOpen;

            const bar = createEl('div', 'hero-cta-row');
            bar.style.justifyContent = 'flex-start';
            const toggleBtn = createEl('button', 'control-btn', expanded
                ? (isOffline ? 'Λειτουργία Πεδίου (Εκτός Σύνδεσης — Ενεργή)' : 'Απόκρυψη Κάρτας Πεδίου')
                : 'Λειτουργία Πεδίου (Στο Όρος / Τηλέφωνα Ανάγκης)');
            toggleBtn.type = 'button';
            toggleBtn.setAttribute('aria-expanded', String(expanded));
            toggleBtn.addEventListener('click', () => {
                forcedOpen = !expanded;
                renderField();
            });
            bar.append(toggleBtn);
            host.append(bar);

            if (!expanded) return;

            const box = createEl('div', 'hub-grid');
            box.style.marginTop = '0.75rem';

            // Today on Mount Athos card
            const todayK = ctx.athensDateKey(new Date());
            const julK = ctx.civilToJulianKey ? ctx.civilToJulianKey(todayK) : '';
            const dayCard = createEl('article', 'hub-card');
            dayCard.append(createEl('span', 'hub-card-kicker', isOffline ? 'Εκτός Δικτύου · Άγιον Όρος' : 'Πεδίο Άθωνα'));
            dayCard.append(createEl('h3', '', `Παλαιό: ${julK ? ctx.formatGreekDate(julK, true) : '—'}`));
            dayCard.append(createEl('p', 'muted-sub', `Πολιτικό: ${ctx.formatGreekDate(todayK, true)}`));
            if (window.SunCalc?.getTimes) {
                const sun = window.SunCalc.getTimes(new Date(), 40.2572, 24.2450);
                if (sun?.sunset instanceof Date && !isNaN(sun.sunset.getTime())) {
                    const fmtT = (d) => d.toLocaleTimeString('el-GR', { timeZone: 'Europe/Athens', hour: '2-digit', minute: '2-digit' });
                    dayCard.append(createEl('p', 'fast-main', `Δύση ηλίου (Καρυές): ${fmtT(sun.sunset)}`));
                }
            }
            const gpsA = createEl('a', 'control-btn', 'Πυξίδα & Χάρτης');
            gpsA.href = relToRoot('topothesia/index.html#locationApp');
            gpsA.style.marginTop = '0.45rem';
            dayCard.append(gpsA);
            box.append(dayCard);

            // Planned stops & phones card
            const plan = window.AthosPlan?.getPlan?.();
            const places = window.ATHOS_PLACES?.places || [];
            const stopCard = createEl('article', 'hub-card');
            stopCard.append(createEl('span', 'hub-card-kicker', 'Τηλέφωνα Αρχονταρικιών Σχεδίου'));
            if (plan && Array.isArray(plan.placeIds) && plan.placeIds.length) {
                const ul = createEl('ul', 'saints-list');
                plan.placeIds.slice(0, 6).forEach((pid) => {
                    const pl = places.find((p) => p.id === pid);
                    if (!pl) return;
                    const li = document.createElement('li');
                    li.append(document.createTextNode(`${pl.name}: `));
                    if (pl.tel) {
                        const aTel = document.createElement('a');
                        aTel.href = `tel:+30${String(pl.tel).replace(/\s+/g, '')}`;
                        aTel.textContent = pl.tel;
                        li.append(aTel);
                    } else {
                        li.append(document.createTextNode('—'));
                    }
                    ul.append(li);
                });
                stopCard.append(ul);
            } else {
                stopCard.append(createEl('p', 'muted-sub', 'Δεν έχετε επιλέξει ακόμη μονές στο προσκύνημα.'));
            }
            box.append(stopCard);

            // Emergency contacts card
            const emCard = createEl('article', 'hub-card');
            emCard.append(createEl('span', 'hub-card-kicker', 'Χρήσιμα & Επείγοντα Τηλέφωνα'));
            const emUl = createEl('ul', 'saints-list');
            EMERGENCY_CONTACTS.forEach((c) => {
                const li = document.createElement('li');
                const aTel = document.createElement('a');
                aTel.href = `tel:${c.tel}`;
                aTel.textContent = c.disp;
                li.append(document.createTextNode(`${c.label}: `), aTel);
                emUl.append(li);
            });
            emCard.append(emUl, createEl('p', 'muted-sub', 'Ενδεικτικοί αριθμοί — σε έκτακτη ανάγκη καλέστε 112.'));
            box.append(emCard);

            host.append(box);
        }

        renderField();
        ['online', 'offline', 'athos:plan-updated', 'athos:account-changed'].forEach((evName) => {
            window.addEventListener(evName, renderField, { signal: fSig });
        });
    }

    /* ===== Thematic Pilgrimages (#thematicPilgrimagesApp on /proskynima/) ===== */
    const THEMATIC_PILGRIMAGES = [
        {
            id: 'theme-modern-saints',
            kicker: 'Θεματικό Προσκύνημα',
            title: 'Στα βήματα των Σύγχρονων Αγιορειτών Αγίων',
            desc: 'Όσιος Παΐσιος (Κουτλουμουσίου / Παναγούδα), Όσιος Σιλουανός (Αγ. Παντελεήμονος), Νέα Σκήτη & Καυσοκαλύβια (Όσιος Πορφύριος).',
            placeIds: ['moni-06', 'moni-19', 'skiti-02', 'skiti-03']
        },
        {
            id: 'theme-theotokos-icons',
            kicker: 'Θεματικό Προσκύνημα',
            title: 'Θαυματουργές Εικόνες της Παναγίας',
            desc: 'Πρωτάτο («Άξιον Εστίν»), Ιβήρων (Πορταΐτισσα), Βατοπέδι (Τιμία Ζώνη & Παραμυθία), Χιλανδαρίου (Τριχερούσα), Δοχειαρίου (Γοργοϋπήκοος).',
            placeIds: ['karyes', 'moni-03', 'moni-02', 'moni-04', 'moni-10']
        },
        {
            id: 'theme-byzantine-foundations',
            kicker: 'Θεματικό Προσκύνημα',
            title: 'Πρώτες Κοινοβιακές Ιδρύσεις (10ος αιώνας)',
            desc: 'Ξηροποτάμου (~920), Μεγίστη Λαύρα (963), Βατοπέδι (~972) και Ιβήρων (~980).',
            placeIds: ['moni-08', 'moni-01', 'moni-02', 'moni-03']
        },
        {
            id: 'theme-gentle-intro',
            kicker: 'Ήπιο Εισαγωγικό (2–3 ημέρες)',
            title: 'Πρώτη Επίσκεψη — Δυτική Πλευρά & Καρυές',
            desc: 'Εύκολη πρόσβαση από το λιμάνι της Δάφνης: Ξηροποτάμου, Καρυές, Κουτλουμουσίου και Αγίου Παντελεήμονος.',
            placeIds: ['moni-08', 'karyes', 'moni-06', 'moni-19']
        }
    ];

    function initThematicPilgrimages() {
        const host = qs('#thematicPilgrimagesApp');
        if (!host) return;
        const places = window.ATHOS_PLACES?.places || [];
        host.replaceChildren();
        const h = createEl('h2', 'section-title', 'Θεματικά Προσκυνήματα (1 Κλικ Προσθήκη στο Πρόγραμμα)');
        h.style.fontSize = '1.3rem';
        const sub = createEl('p', 'muted-sub', 'Τεκμηριωμένα προσχέδια διαδρομών βάσει ιστορικών συσχετίσεων — εφαρμόζονται με 1 κλικ και ελέγχονται αυτόματα από τον Έλεγχο Ετοιμότητας.');
        const statusP = createEl('p', 'live-note', '');
        statusP.style.marginTop = '0.45rem';
        const grid = createEl('div', 'hub-grid');
        grid.style.marginTop = '0.75rem';

        THEMATIC_PILGRIMAGES.forEach((th) => {
            const card = createEl('article', 'hub-card');
            card.append(createEl('span', 'hub-card-kicker', th.kicker));
            card.append(createEl('h3', '', th.title));
            card.append(createEl('p', 'muted-sub', th.desc));

            if (window.AthosTrails) {
                let totalKm = 0;
                let totalAsc = 0;
                let totalSafe = 0;
                for (let i = 0; i < th.placeIds.length - 1; i++) {
                    const seg = window.AthosTrails.estimateSegment(th.placeIds[i], th.placeIds[i + 1], { pace: 'normal' });
                    if (seg && seg.ok) {
                        totalKm += seg.km;
                        if (Number.isFinite(seg.ascentM)) totalAsc += seg.ascentM;
                        totalSafe += seg.safeMin;
                    }
                }
                if (totalKm > 0) {
                    card.append(createEl('p', 'live-note', `Μετακινήσεις μεταξύ στάσεων: ~${Math.round(totalKm * 10) / 10} χλμ. (+${totalAsc} μ.) · ~${window.AthosTrails.formatDuration(totalSafe)}`));
                }
            }

            const btn = createEl('button', 'btn-ecclesiastical', 'Εφαρμογή στο Πρόγραμμά μου');
            btn.type = 'button';
            btn.dataset.thematicApply = th.id;
            btn.style.marginTop = '0.5rem';
            btn.addEventListener('click', () => {
                if (!window.AthosPlan) return;
                const cur = window.AthosPlan.getPlan();
                const moniNames = th.placeIds
                    .map((pid) => places.find((p) => p.id === pid)?.name || '')
                    .filter(Boolean);
                const validPlaceIds = th.placeIds.filter((pid) => pid.startsWith('moni-') || pid.startsWith('skiti-'));
                const targetIds = validPlaceIds.length ? validPlaceIds : th.placeIds;
                const res = window.AthosPlan.setPlan({
                    ...cur,
                    placeIds: targetIds,
                    monis: moniNames
                });
                if (!res?.ok) {
                    statusP.textContent = res?.error === 'login-required'
                        ? 'Απαιτείται σύνδεση με Google για εφαρμογή θεματικού προσκυνήματος.'
                        : (res?.error || 'Αποτυχία αποθήκευσης.');
                    return;
                }
                statusP.textContent = `Εφαρμόστηκε το θεματικό προσκύνημα «${th.title}» (${targetIds.length} στάσεις) και ενημερώθηκε ο Έλεγχος Ετοιμότητας.`;
            });
            card.append(btn);
            grid.append(card);
        });

        host.append(h, sub, statusP, grid);
    }

    /* ===== Mount ===== */
    function mountCompanionModule() {
        renderContextualNextStrip();
        initPilgrimageReadiness();
        initMonasteryLiveDossier();
        initOfflineFieldMode();
        initThematicPilgrimages();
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
        evaluatePreflight: evaluatePilgrimagePreflight,
        findFeastsInRange,
        thematicPilgrimages: THEMATIC_PILGRIMAGES,
        refresh: renderContextualNextStrip
    };
})();
