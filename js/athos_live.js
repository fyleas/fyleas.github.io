/* ===== Ζωντανό Αγιορείτικο Ψηφιακό Προσκυνητάρι ===== */
(function () {
    'use strict';

    const TZ = 'Europe/Athens';
    const ATHOS_LAT = 40.1583;
    const ATHOS_LON = 24.3267;
    const DAY_MS = 86400000;
    const TTL_DAILY = 12 * 3600 * 1000;
    const TTL_YEAR = 7 * DAY_MS;
    const TTL_WEATHER = 10 * 60 * 1000;
    const CACHE_PREFIX = 'athos-live-v1:';
    const MAX_CACHE_ITEMS = 20;

    function relToRoot(path) {
        return (document.body?.dataset.siteRoot || './') + String(path || '').replace(/^\/+/, '');
    }

    const ORTHOCAL_BASE = 'https://orthocal.info/api/greek/';
    const OCMA_BASE = 'https://ocma-api-e9870f.gitlab.io/';
    const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';

    const WEATHER_POINTS = [
        { id: 'karyes', name: 'Καρυές', sub: 'Πρωτεύουσα Αγίου Όρους (~370 μ.)', lat: 40.2572, lon: 24.2450 },
        { id: 'dafni', name: 'Δάφνη', sub: 'Κεντρικός λιμένας άφιξης', lat: 40.2144, lon: 24.2194 },
        { id: 'summit', name: 'Κορυφή Άθωνα', sub: 'Υψόμετρο 2.033 μ. (ορεινές συνθήκες)', lat: 40.1572, lon: 24.3264 }
    ];

    const MONTHS_GEN = [
        'Ιανουαρίου', 'Φεβρουαρίου', 'Μαρτίου', 'Απριλίου',
        'Μαΐου', 'Ιουνίου', 'Ιουλίου', 'Αυγούστου',
        'Σεπτεμβρίου', 'Οκτωβρίου', 'Νοεμβρίου', 'Δεκεμβρίου'
    ];
    const MONTHS_NOM = [
        'Ιανουάριος', 'Φεβρουάριος', 'Μάρτιος', 'Απρίλιος',
        'Μάιος', 'Ιούνιος', 'Ιούλιος', 'Αύγουστος',
        'Σεπτέμβριος', 'Οκτωβρίος', 'Νοέμβριος', 'Δεκέμβριος'
    ];
    const TONES = ['α΄', 'β΄', 'γ΄', 'δ΄', 'πλ. α΄', 'πλ. β΄', 'βαρύς', 'πλ. δ΄'];

    const FAST_LABELS = {
        'No Fast': 'Κατάλυση εις πάντα',
        'Fast Free': 'Κατάλυση εις πάντα',
        'Strict Fast': 'Αυστηρή νηστεία',
        'Strict Fast (Wine and Oil)': 'Ξηροφαγία / οίνος και έλαιον κατά το τυπικό',
        'Wine and Oil': 'Κατάλυση οίνου και ελαίου',
        'Wine and Oil are Allowed': 'Κατάλυση οίνου και ελαίου',
        'Fish Allowed': 'Κατάλυση ιχθύος',
        'Fish, Wine and Oil are Allowed': 'Κατάλυση ιχθύος, οίνου και ελαίου',
        'Dairy, Eggs, and Fish Allowed': 'Κατάλυση γαλακτοκομικών, αυγών και ιχθύος (Τυρινή)',
        'Cheesefare': 'Τυρινή εβδομάδα',
        'Nativity Fast': 'Νηστεία Χριστουγέννων',
        'Great Lent': 'Μεγάλη Τεσσαρακοστή',
        'Apostles Fast': 'Νηστεία Αγίων Αποστόλων',
        'Dormition Fast': 'Νηστεία Κοιμήσεως Θεοτόκου',
        'Theophany Eve': 'Παραμονή Θεοφανείων (αυστηρή νηστεία)',
        'Beheading of St. John': 'Αποτομή Τιμίου Προδρόμου (αυστηρή νηστεία)',
        'Elevation of the Cross': 'Ύψωσις Τιμίου Σταυρού (αυστηρή νηστεία)'
    };

    const FOODS_EL = {
        meat: 'κρέας',
        dairy: 'γαλακτοκομικά',
        eggs: 'αυγά',
        fish: 'ψάρι',
        wine: 'οίνος',
        oil: 'έλαιο'
    };

    const READING_SOURCE_EL = {
        'Vespers': 'Εσπερινός',
        'Matins': 'Όρθρος',
        'Liturgy': 'Θεία Λειτουργία',
        'Gospel': 'Ευαγγέλιο',
        'Epistle': 'Απόστολος',
        'Apostol': 'Απόστολος',
        'Matins Gospel': 'Εωθινό Ευαγγέλιο',
        'Matins Epistle': 'Απόστολος Όρθρου',
        'Hours': 'Ώρες',
        'First Hour': 'Α΄ Ώρα',
        'Third Hour': 'Γ΄ Ώρα',
        'Sixth Hour': 'ΣΤ΄ Ώρα',
        'Ninth Hour': 'Θ΄ Ώρα',
        'Typika': 'Τυπικά',
        'Compline': 'Απόδειπνο',
        'Old Testament': 'Παλαιά Διαθήκη',
        'Prophecy': 'Προφητεία'
    };

    const GREEK_ORDINALS = ['Α΄', 'Β΄', 'Γ΄', 'Δ΄', 'Ε΄', 'ΣΤ΄', 'Ζ΄', 'Η΄', 'Θ΄', 'Ι΄', 'ΙΑ΄'];

    function translateReadingSource(source, book) {
        const s = String(source || '').trim();
        if (READING_SOURCE_EL[s]) return READING_SOURCE_EL[s];
        const m = /^(\d+)(?:st|nd|rd|th)\s+Matins\s+Gospel$/i.exec(s);
        if (m) {
            const ord = GREEK_ORDINALS[Number(m[1]) - 1] || `${m[1]}ο`;
            return `${ord} Εωθινό Ευαγγέλιο`;
        }
        if (book && READING_SOURCE_EL[book]) return READING_SOURCE_EL[book];
        return s || 'Ανάγνωσμα';
    }

    const PTA_BOOK_EL = {
        Gen: 'Γέν.', Exod: 'Ἐξ.', Lev: 'Λευ.', Num: 'Ἀρ.', Deut: 'Δευτ.',
        Josh: 'Ἰησ.', Judg: 'Κριτ.', '1Sam': 'Α΄ Βασ.', '2Sam': 'Β΄ Βασ.',
        '1Kgs': 'Γ΄ Βασ.', '2Kgs': 'Δ΄ Βασ.', '1Chr': 'Α΄ Παρ.', '2Chr': 'Β΄ Παρ.',
        Ezra: 'Ἔσδρ.', '1Esd': 'Α΄ Ἔσδρ.', Esth: 'Ἐσθ.', Job: 'Ἰώβ', Ps: 'Ψαλμ.',
        Prov: 'Παρ.', Eccl: 'Ἐκκλ.', Song: 'Ἆσμ.', Wis: 'Σοφ. Σολ.', Sir: 'Σοφ. Σειρ.',
        Isa: 'Ἠσ.', Jer: 'Ἰερ.', Bar: 'Βαρ.', Ezek: 'Ἰεζ.', Dan: 'Δαν.',
        Hos: 'Ὡσ.', Joel: 'Ἰωήλ', Amos: 'Ἀμώς', Jonah: 'Ἰων.', Mic: 'Μιχ.',
        Nah: 'Ναούμ', Hab: 'Ἀμβ.', Zeph: 'Σοφ.', Hag: 'Ἁγγ.', Zech: 'Ζαχ.',
        Mal: 'Μαλ.', Tob: 'Τωβ.', '1Macc': 'Α΄ Μακ.', '2Macc': 'Β΄ Μακ.',
        Mt: 'Ματθ.', Mk: 'Μάρκ.', Lk: 'Λουκ.', Jn: 'Ἰω.', Ac: 'Πράξ.',
        Rm: 'Ῥωμ.', '1Co': 'Α΄ Κορ.', '2Co': 'Β΄ Κορ.', Ga: 'Γαλ.', Eph: 'Ἐφεσ.',
        Php: 'Φιλιπ.', Col: 'Κολ.', '1Th': 'Α΄ Θεσ.', '2Th': 'Β΄ Θεσ.', '1Tm': 'Α΄ Τιμ.',
        '2Tm': 'Β΄ Τιμ.', Tt: 'Τίτ.', Phm: 'Φιλ.', Heb: 'Ἑβρ.', Jm: 'Ἰακ.',
        '1Pe': 'Α΄ Πέτρ.', '2Pe': 'Β΄ Πέτρ.', '1Jn': 'Α΄ Ἰω.', '2Jn': 'Β΄ Ἰω.',
        '3Jn': 'Γ΄ Ἰω.', Jud: 'Ἰούδ.', Rv: 'Ἀποκ.'
    };

    const BIBLE_BOOK_PAIRS = [
        ['Song of Solomon', 'Ἆσμα Ἀσμάτων'], ['Song of Songs', 'Ἆσμα Ἀσμάτων'],
        ['1 Corinthians', 'Α΄ Κορινθίους'], ['2 Corinthians', 'Β΄ Κορινθίους'],
        ['1 Thessalonians', 'Α΄ Θεσσαλονικεῖς'], ['2 Thessalonians', 'Β΄ Θεσσαλονικεῖς'],
        ['1 Timothy', 'Α΄ Τιμόθεον'], ['2 Timothy', 'Β΄ Τιμόθεον'],
        ['1 Peter', 'Α΄ Πέτρου'], ['2 Peter', 'Β΄ Πέτρου'],
        ['1 John', 'Α΄ Ἰωάννου'], ['2 John', 'Β΄ Ἰωάννου'], ['3 John', 'Γ΄ Ἰωάννου'],
        ['1 Kings', 'Γ΄ Βασιλειῶν'], ['2 Kings', 'Δ΄ Βασιλειῶν'],
        ['1 Samuel', 'Α΄ Βασιλειῶν'], ['2 Samuel', 'Β΄ Βασιλειῶν'],
        ['1 Chronicles', 'Α΄ Παραλειπομένων'], ['2 Chronicles', 'Β΄ Παραλειπομένων'],
        ['1 Cor', 'Α΄ Κορινθίους'], ['2 Cor', 'Β΄ Κορινθίους'],
        ['1 Thess', 'Α΄ Θεσσαλονικεῖς'], ['2 Thess', 'Β΄ Θεσσαλονικεῖς'],
        ['1 Tim', 'Α΄ Τιμόθεον'], ['2 Tim', 'Β΄ Τιμόθεον'],
        ['1 Pet', 'Α΄ Πέτρου'], ['2 Pet', 'Β΄ Πέτρου'],
        ['1 Jn', 'Α΄ Ἰωάννου'], ['2 Jn', 'Β΄ Ἰωάννου'], ['3 Jn', 'Γ΄ Ἰωάννου'],
        ['Matthew', 'Κατὰ Ματθαῖον'], ['Matt', 'Κατὰ Ματθαῖον'],
        ['Mark', 'Κατὰ Μᾶρκον'], ['Luke', 'Κατὰ Λουκᾶν'], ['John', 'Κατὰ Ἰωάννην'],
        ['Acts', 'Πράξεις Ἀποστόλων'], ['Romans', 'Πρὸς Ῥωμαίους'], ['Rom', 'Πρὸς Ῥωμαίους'],
        ['Galatians', 'Πρὸς Γαλάτας'], ['Gal', 'Πρὸς Γαλάτας'],
        ['Ephesians', 'Πρὸς Ἐφεσίους'], ['Eph', 'Πρὸς Ἐφεσίους'],
        ['Philippians', 'Πρὸς Φιλιππησίους'], ['Phil', 'Πρὸς Φιλιππησίους'],
        ['Colossians', 'Πρὸς Κολοσσαεῖς'], ['Col', 'Πρὸς Κολοσσαεῖς'],
        ['Titus', 'Πρὸς Τίτον'], ['Philemon', 'Πρὸς Φιλήμονα'],
        ['Hebrews', 'Πρὸς Ἑβραίους'], ['Heb', 'Πρὸς Ἑβραίους'],
        ['James', 'Ἐπιστολὴ Ἰακώβου'], ['Jude', 'Ἐπιστολὴ Ἰούδα'],
        ['Revelation', 'Ἀποκάλυψις'], ['Genesis', 'Γένεσις'], ['Gen', 'Γένεσις'],
        ['Exodus', 'Ἔξοδος'], ['Exod', 'Ἔξοδος'], ['Leviticus', 'Λευιτικόν'],
        ['Numbers', 'Ἀριθμοί'], ['Deuteronomy', 'Δευτερονόμιον'], ['Deut', 'Δευτερονόμιον'],
        ['Joshua', 'Ἰησοῦς Ναυῆ'], ['Judges', 'Κριταί'], ['Ruth', 'Ῥούθ'],
        ['Proverbs', 'Παροιμίαι'], ['Prov', 'Παροιμίαι'], ['Psalms', 'Ψαλμοί'], ['Psalm', 'Ψαλμός'], ['Ps', 'Ψαλμός'],
        ['Isaiah', 'Ἠσαΐας'], ['Isa', 'Ἠσαΐας'], ['Jeremiah', 'Ἱερεμίας'], ['Jer', 'Ἱερεμίας'],
        ['Ezekiel', 'Ἰεζεκιήλ'], ['Daniel', 'Δανιήλ'], ['Dan', 'Δανιήλ'],
        ['Wisdom', 'Σοφία Σολομῶντος'], ['Sirach', 'Σοφία Σειράχ'], ['Job', 'Ἰώβ']
    ];

    function translateReadingRef(refStr) {
        let out = String(refStr || '').trim();
        for (const [en, el] of BIBLE_BOOK_PAIRS) {
            const re = new RegExp(`^${en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
            if (re.test(out)) {
                out = out.replace(re, el).replace(/\./g, ':');
                break;
            }
        }
        return out;
    }

    function translateLiturgicalTitle(str) {
        const s = String(str || '').trim();
        if (!s) return '';
        let m = s.match(/^(\d+)(?:st|nd|rd|th)\s+Sunday\s+of\s+Luke$/i);
        if (m) return `${m[1]}η Κυριακὴ Λουκᾶ`;
        m = s.match(/^(\d+)(?:st|nd|rd|th)\s+Sunday\s+of\s+Matthew$/i);
        if (m) return `${m[1]}η Κυριακὴ Ματθαίου`;
        m = s.match(/^(\d+)(?:st|nd|rd|th)\s+Sunday\s+(?:after|of)\s+Pentecost$/i);
        if (m) return `${m[1]}η Κυριακὴ ἀπὸ Πεντηκοστῆς`;
        m = s.match(/^(\d+)(?:st|nd|rd|th)\s+Sunday\s+of\s+Great\s+Lent$/i);
        if (m) return `${m[1]}η Κυριακὴ Νηστειῶν`;
        const EXACT = {
            'Nativity of Our Lord Jesus Christ': 'Ἡ κατὰ σάρκα Γέννησις τοῦ Κυρίου',
            'Theophany of Our Lord': 'Τὰ Ἅγια Θεοφάνεια',
            'Annunciation of the Theotokos': 'Ὁ Εὐαγγελισμὸς τῆς Θεοτόκου',
            'Pascha': 'Τὸ Ἅγιον Πάσχα',
            'Palm Sunday': 'Κυριακὴ τῶν Βαΐων',
            'Ascension of Our Lord': 'Ἡ Ἀνάληψις τοῦ Κυρίου',
            'Pentecost': 'Ἡ Ἁγία Πεντηκοστή',
            'Transfiguration of Our Lord': 'Ἡ Μεταμόρφωσις τοῦ Σωτῆρος',
            'Dormition of the Theotokos': 'Ἡ Κοίμησις τῆς Θεοτόκου',
            'Elevation of the Holy Cross': 'Ἡ Ὕψωσις τοῦ Τιμίου Σταυροῦ',
            'Entrance of the Theotokos': 'Τὰ Εἰσόδια τῆς Θεοτόκου',
            'Sunday of Orthodoxy': 'Κυριακὴ τῆς Ὀρθοδοξίας',
            'Meatfare Sunday': 'Κυριακὴ τῆς Ἀπόκρεω',
            'Cheesefare Sunday': 'Κυριακὴ τῆς Τυρινῆς'
        };
        return EXACT[s] || '';
    }

    function getGreekEortologioEntries(civilKey, calendarKind, paschaDistance) {
        const eo = window.ATHOS_EORTOLOGIO;
        if (!eo) return [];
        const targetKey = calendarKind === 'old' ? civilToJulianKey(civilKey) : civilKey;
        const mmdd = targetKey.slice(5, 10);
        const { y: civY } = parseKey(civilKey);
        const { y: calY, m: calM, d: calD } = parseKey(targetKey);
        const pascha = orthodoxPaschaCivil(civY);
        const apr23Civil = calendarKind === 'old' ? julianToCivilKey(makeKey(calY, 4, 23)) : makeKey(calY, 4, 23);
        const stGeorgeShifted = apr23Civil <= pascha;
        const brightMonday = shiftCivilKey(pascha, 1);

        const list = [];
        if (paschaDistance !== undefined && eo.movable && Array.isArray(eo.movable[String(paschaDistance)])) {
            list.push(...eo.movable[String(paschaDistance)]);
        }
        if (stGeorgeShifted && civilKey === brightMonday) {
            list.push('Αγίου Γεωργίου του Μεγαλομάρτυρος και Τροπαιοφόρου (μετάθεση λόγω Πάσχα)');
        }
        const synFull = window.ATHOS_SYNAXARI_FULL?.days?.[mmdd];
        const hasSynFull = Array.isArray(synFull) && synFull.length > 0;
        if (hasSynFull) {
            list.push(...synFull);
        }
        if (eo.fixed && Array.isArray(eo.fixed[mmdd])) {
            const fixedEntries = eo.fixed[mmdd].filter((entry) => {
                if (mmdd === '04-23' && stGeorgeShifted && /Γεωργίου/.test(entry)) return false;
                if (mmdd === '12-13' && entry === 'Κυριακή των Προπατόρων') return false;
                if (hasSynFull && !/^Εορτή:\s*/i.test(entry)) return false;
                return true;
            }).map((entry) => (hasSynFull ? entry.replace(/^Εορτή:\s*/i, 'Ονομαστικές εορτές: ') : entry));
            list.push(...fixedEntries);
        }
        const isSunday = utcMidday(civilKey).getUTCDay() === 0;
        if (isSunday && calM === 12 && calD >= 11 && calD <= 17) {
            list.push('Κυριακή των Προπατόρων');
        }
        return [...new Set(list)];
    }

    const OCMA_LEVEL_META = {
        '1': { label: 'Κατάλυση εις πάντα', cls: 'fast-free', colorLabel: 'Πράσινο' },
        '2': { label: 'Κατάλυση γαλακτοκομικών', cls: 'fast-dairy', colorLabel: 'Μπεζ' },
        '3': { label: 'Κατάλυση ιχθύος', cls: 'fast-fish', colorLabel: 'Κυανό' },
        '4': { label: 'Κατάλυση οίνου και ελαίου', cls: 'fast-wine', colorLabel: 'Χρυσό' },
        '5': { label: 'Ξηροφαγία', cls: 'fast-xero', colorLabel: 'Γκρι' },
        '6': { label: 'Αυστηρή νηστεία', cls: 'fast-strict', colorLabel: 'Πορφυρό' }
    };

    const OCMA_FALLBACK_LEVELS = {
        '1': 'Κατάλυση εις πάντα',
        '2': 'Κατάλυση γαλακτοκομικών',
        '3': 'Κατάλυση ιχθύος',
        '4': 'Κατάλυση οίνου και ελαίου',
        '5': 'Ξηροφαγία',
        '6': 'Αυστηρή νηστεία'
    };

    const OCMA_FALLBACK_SEASONS = {
        '1': 'Α΄ Εβδομάδα του Τριωδίου',
        '2': 'Εβδομάδα της Τυροφάγου',
        '3': 'Τριήμερο',
        '4': 'Μεγάλη Τεσσαρακοστή',
        '5': 'Μεγάλη Εβδομάδα',
        '6': 'Διακαινήσιμος Εβδομάδα',
        '7': 'Εβδομάδα του Αγίου Πνεύματος',
        '8': 'Νηστεία Αγίων Αποστόλων',
        '9': 'Νηστεία Δεκαπενταυγούστου',
        '10': 'Νηστεία Χριστουγέννων',
        '11': 'Δωδεκαήμερο',
        '12': 'Κανονική Περίοδος'
    };

    const athensKeyFmt = new Intl.DateTimeFormat('en-CA', {
        timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit'
    });
    const athensClockFmt = new Intl.DateTimeFormat('el-GR', {
        timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
    });
    const athensShortFmt = new Intl.DateTimeFormat('el-GR', {
        timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    });
    const utcWeekdayFmt = new Intl.DateTimeFormat('el-GR', {
        timeZone: 'UTC', weekday: 'long'
    });

    const qs = (sel) => document.querySelector(sel);
    const pad2 = (n) => String(n).padStart(2, '0');

    function setText(id, txt) {
        const el = typeof id === 'string' ? document.getElementById(id) : id;
        if (el) el.textContent = txt;
    }

    function createEl(tag, cls, text) {
        const el = document.createElement(tag);
        if (cls) el.className = cls;
        if (text !== undefined) el.textContent = text;
        return el;
    }

    function athensDateKey(d) {
        const parts = Object.fromEntries(athensKeyFmt.formatToParts(d || new Date()).map((p) => [p.type, p.value]));
        return `${parts.year}-${parts.month}-${parts.day}`;
    }

    function parseKey(k) {
        const [y, m, d] = String(k).split('-').map(Number);
        return { y, m, d };
    }

    function makeKey(y, m, d) {
        return `${y}-${pad2(m)}-${pad2(d)}`;
    }

    function normalizeDateKey(s) {
        const parts = String(s).split('-');
        if (parts.length !== 3) return '';
        return `${parts[0]}-${pad2(parts[1])}-${pad2(parts[2])}`;
    }

    function utcMidday(k) {
        return new Date(`${k}T12:00:00Z`);
    }

    function shiftCivilKey(k, deltaDays) {
        return new Date(utcMidday(k).getTime() + deltaDays * DAY_MS).toISOString().slice(0, 10);
    }

    function diffCivilDays(fromKey, toKey) {
        return Math.round((utcMidday(toKey).getTime() - utcMidday(fromKey).getTime()) / DAY_MS);
    }

    // Exact Gregorian <-> Julian Day Number (JDN) and Julian Calendar conversion
    function gregorianToJdn(y, m, d) {
        const a = Math.floor((14 - m) / 12);
        const y2 = y + 4800 - a;
        const m2 = m + 12 * a - 3;
        return d + Math.floor((153 * m2 + 2) / 5) + 365 * y2 + Math.floor(y2 / 4) - Math.floor(y2 / 100) + Math.floor(y2 / 400) - 32045;
    }

    function jdnToGregorian(jdn) {
        const a = jdn + 32044;
        const b = Math.floor((4 * a + 3) / 146097);
        const c = a - Math.floor((146097 * b) / 4);
        const d = Math.floor((4 * c + 3) / 1461);
        const e = c - Math.floor((1461 * d) / 4);
        const m = Math.floor((5 * e + 2) / 153);
        const day = e - Math.floor((153 * m + 2) / 5) + 1;
        const month = m + 3 - 12 * Math.floor(m / 10);
        const year = 100 * b + d - 4800 + Math.floor(m / 10);
        return makeKey(year, month, day);
    }

    function julianToJdn(y, m, d) {
        const a = Math.floor((14 - m) / 12);
        const y2 = y + 4800 - a;
        const m2 = m + 12 * a - 3;
        return d + Math.floor((153 * m2 + 2) / 5) + 365 * y2 + Math.floor(y2 / 4) - 32083;
    }

    function jdnToJulian(jdn) {
        const c = jdn + 32082;
        const d = Math.floor((4 * c + 3) / 1461);
        const e = c - Math.floor((1461 * d) / 4);
        const m = Math.floor((5 * e + 2) / 153);
        const day = e - Math.floor((153 * m + 2) / 5) + 1;
        const month = m + 3 - 12 * Math.floor(m / 10);
        const year = d - 4800 + Math.floor(m / 10);
        return makeKey(year, month, day);
    }

    function civilToJulianKey(civilKey) {
        const { y, m, d } = parseKey(civilKey);
        return jdnToJulian(gregorianToJdn(y, m, d));
    }

    function julianToCivilKey(julianKey) {
        const { y, m, d } = parseKey(julianKey);
        return jdnToGregorian(julianToJdn(y, m, d));
    }

    // Meeus Orthodox Paschalion: returns civil YYYY-MM-DD of Orthodox Pascha for year y
    function orthodoxPaschaCivil(y) {
        const a = y % 4;
        const b = y % 7;
        const c = y % 19;
        const d = (19 * c + 15) % 30;
        const e = (2 * a + 4 * b - d + 34) % 7;
        const month = Math.floor((d + e + 114) / 31);
        const day = ((d + e + 114) % 31) + 1;
        return julianToCivilKey(makeKey(y, month, day));
    }

    function formatGreekDate(k, withWeekday, weekdayKey) {
        const { y, m, d } = parseKey(k);
        const base = `${d} ${MONTHS_GEN[m - 1]} ${y}`;
        if (!withWeekday) return base;
        const wd = utcWeekdayFmt.format(utcMidday(weekdayKey || k));
        return `${wd.charAt(0).toUpperCase()}${wd.slice(1)}, ${base}`;
    }

    function formatClockSeconds(seconds, twelveHour) {
        const n = ((Math.floor(seconds) % 86400) + 86400) % 86400;
        let h = Math.floor(n / 3600);
        if (twelveHour) h = (h % 12) || 12;
        const m = Math.floor(n / 60) % 60;
        const s = n % 60;
        return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
    }

    function translateFast(str) {
        return FAST_LABELS[str] || str || 'Δεν παρέχεται από την πηγή';
    }

    // ===== Bounded localStorage + in-memory cache =====
    const memCache = new Map();

    function readCache(url) {
        if (memCache.has(url)) {
            const hit = memCache.get(url);
            memCache.delete(url);
            memCache.set(url, hit);
            return hit;
        }
        try {
            const raw = localStorage.getItem(CACHE_PREFIX + url);
            return raw ? JSON.parse(raw) : null;
        } catch (e) {
            return null;
        }
    }

    function writeCache(url, value) {
        const entry = { at: Date.now(), value };
        if (memCache.has(url)) memCache.delete(url);
        memCache.set(url, entry);
        while (memCache.size > MAX_CACHE_ITEMS) {
            const oldestKey = memCache.keys().next().value;
            if (oldestKey === undefined) break;
            memCache.delete(oldestKey);
        }
        try {
            const existing = [];
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (k && k.startsWith(CACHE_PREFIX)) {
                    let parsed = null;
                    try { parsed = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) {}
                    existing.push([k, parsed?.at || 0]);
                }
            }
            existing.sort((a, b) => a[1] - b[1]);
            while (existing.length >= MAX_CACHE_ITEMS) {
                localStorage.removeItem(existing.shift()[0]);
            }
            localStorage.setItem(CACHE_PREFIX + url, JSON.stringify(entry));
        } catch (e) {}
    }

    function safeStorageSet(key, val) {
        try {
            localStorage.setItem(key, val);
            return { ok: true };
        } catch (e) {
            return { ok: false, error: 'Η τοπική αποθήκευση της συσκευής είναι απενεργοποιημένη ή πλήρης.' };
        }
    }

    function isValidDateKey(k) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(k || ''))) return false;
        if (k < '1925-01-01' || k > '2099-12-31') return false;
        const [y, m, d] = k.split('-').map(Number);
        const dt = new Date(Date.UTC(y, m - 1, d));
        return dt.getUTCFullYear() === y && (dt.getUTCMonth() + 1) === m && dt.getUTCDate() === d;
    }

    // ===== Shared Cross-Page Context Contract (URL ?date=&calendar=&service= + history) =====
    const contextSubscribers = new Set();
    let sharedState = {
        date: athensDateKey(new Date()),
        calendar: 'old',
        service: '',
        explicitDate: false
    };

    (function initSharedStateFromUrl() {
        try {
            const p = new URLSearchParams(window.location.search);
            const qDate = p.get('date');
            if (isValidDateKey(qDate)) {
                sharedState.date = qDate;
                sharedState.explicitDate = true;
            }
            const qCal = p.get('calendar');
            if (qCal === 'old' || qCal === 'new' || qCal === 'both') {
                sharedState.calendar = qCal;
            } else {
                const wsPrefCal = window.AthosCore?.readPrefs?.()?.calendar;
                const pref = wsPrefCal || (window.AthosAccount ? window.AthosAccount.readRaw('athos-pref-calendar') : null);
                if (pref === 'new' || pref === 'old' || pref === 'both') sharedState.calendar = pref;
            }
            const qSvc = p.get('service');
            if (qSvc) sharedState.service = qSvc.slice(0, 40);
        } catch (e) {}
    })();

    function syncAllContextLinks() {
        const qDate = sharedState.date;
        const qCal = sharedState.calendar;
        document.querySelectorAll('a[data-context-sync]').forEach((a) => {
            try {
                const rawHref = a.getAttribute('href');
                if (!rawHref) return;
                const u = new URL(rawHref, window.location.href);
                if (sharedState.explicitDate || qs('#monthGrid') || qs('#readingsContainer') || qs('#synContainer')) {
                    u.searchParams.set('date', qDate);
                } else {
                    u.searchParams.delete('date');
                }
                u.searchParams.set('calendar', qCal);
                a.setAttribute('href', u.href);
            } catch (e) {}
        });
        const barDateEl = qs('#sharedDateLabel');
        if (barDateEl) {
            barDateEl.textContent = `Επιλεγμένη ημερομηνία: ${formatGreekDate(qDate, true)} · Παλαιό: ${formatGreekDate(civilToJulianKey(qDate), false)}`;
        }
        const barInput = qs('#sharedDateInput');
        if (barInput && barInput.value !== qDate) barInput.value = qDate;
        document.querySelectorAll('[data-shared-cal]').forEach((b) => {
            b.setAttribute('aria-pressed', b.dataset.sharedCal === qCal ? 'true' : 'false');
        });
    }

    function setSharedContext(patch, opts) {
        const next = { ...sharedState };
        if (patch.date && isValidDateKey(patch.date)) {
            next.date = patch.date;
            next.explicitDate = patch.explicitDate !== undefined ? Boolean(patch.explicitDate) : true;
        }
        if (patch.calendar && ['old', 'new', 'both'].includes(patch.calendar)) {
            next.calendar = patch.calendar;
            // Explicit calendar choice persists ONLY when explicitly confirmed by user selector, never via URL browsing override!
            if (opts?.persistPref === true) {
                if (window.AthosAccount?.isSignedIn() && window.AthosCore?.savePrefs) {
                    window.AthosCore.savePrefs({ ...window.AthosCore.readPrefs(), calendar: next.calendar });
                } else if (window.AthosAccount) {
                    window.AthosAccount.writeKey('athos-pref-calendar', next.calendar);
                }
            }
        }
        if (patch.service !== undefined) next.service = String(patch.service || '').slice(0, 40);
        sharedState = next;
        try {
            if (window.location.protocol !== 'file:') {
                const u = new URL(window.location.href);
                if (sharedState.explicitDate || u.searchParams.has('date')) u.searchParams.set('date', sharedState.date);
                u.searchParams.set('calendar', sharedState.calendar);
                if (sharedState.service) u.searchParams.set('service', sharedState.service);
                else u.searchParams.delete('service');
                if (opts?.push) window.history.pushState({ ...sharedState }, '', u.toString());
                else window.history.replaceState({ ...sharedState }, '', u.toString());
            }
        } catch (e) {}
        syncAllContextLinks();
        contextSubscribers.forEach((fn) => {
            try { fn({ ...sharedState }); } catch (e) {}
        });
    }

    window.addEventListener('popstate', () => {
        try {
            const p = new URLSearchParams(window.location.search);
            const d = p.get('date');
            const c = p.get('calendar');
            const s = p.get('service') || '';
            sharedState = {
                date: isValidDateKey(d) ? d : athensDateKey(new Date()),
                calendar: (c === 'old' || c === 'new' || c === 'both') ? c : sharedState.calendar,
                service: s,
                explicitDate: isValidDateKey(d)
            };
            syncAllContextLinks();
            contextSubscribers.forEach((fn) => {
                try { fn({ ...sharedState }); } catch (e) {}
            });
        } catch (e) {}
    });

    // ===== Shared Personal Library v2 (migration from v1, validation, safe storage) =====
    const LIB_V1_KEY = 'athos-reader-bookmarks-v1';
    const LIB_V2_KEY = 'athos-library-v2';
    const ALLOWED_LIB_TYPES = new Set([
        'Ανάγνωσμα', 'Πατερικό κείμενο', 'Άγιος / Συναξάρι', 'Μονή / Σκήτη',
        'Ύμνος / Ψαλμός', 'Επικαιρότητα', 'Αρχείο / Φωτογραφία', 'Βιβλιογραφία', 'Σημείωση'
    ]);

    function libReadRaw(k) {
        return window.AthosAccount ? window.AthosAccount.readRaw(k) : localStorage.getItem(k);
    }

    function libWrite(k, v, slot) {
        return window.AthosAccount ? window.AthosAccount.writeKey(k, v, slot) : safeStorageSet(k, typeof v === 'string' ? v : JSON.stringify(v));
    }

    function readLibraryItems() {
        try {
            const rawV2 = libReadRaw(LIB_V2_KEY);
            if (rawV2 !== null) {
                const arr = JSON.parse(rawV2);
                return Array.isArray(arr) ? arr.filter((x) => x && typeof x.title === 'string') : [];
            }
            // Migrate v1 bookmarks once in current scope without losing notes
            const rawV1 = libReadRaw(LIB_V1_KEY);
            if (rawV1 !== null) {
                const v1 = JSON.parse(rawV1);
                const migrated = Array.isArray(v1) ? v1.filter((x) => x && x.title).map((x, idx) => ({
                    id: `v1-${idx}-${String(x.title).slice(0, 24)}`,
                    type: ALLOWED_LIB_TYPES.has(x.category) ? x.category : 'Σημείωση',
                    title: String(x.title).slice(0, 140),
                    url: '',
                    civilDate: '',
                    calendar: '',
                    source: 'Αποθηκευμένο από Αναγνωστήριο v1',
                    createdAt: String(x.date || ''),
                    note: String(x.note || '').slice(0, 320)
                })) : [];
                libWrite(LIB_V2_KEY, migrated.slice(0, 100), 'bookmarks');
                return migrated;
            }
            return [];
        } catch (e) {
            return [];
        }
    }

    function canonicalLibId(id) {
        const s = String(id || '').trim();
        if (s.startsWith('moni-moni-')) return `moni-${s.slice(10)}`;
        if (s.startsWith('moni-skiti-')) return `skiti-${s.slice(11)}`;
        return s;
    }

    function saveLibraryItem(item) {
        if (!item || !String(item.title || '').trim()) return { ok: false, error: 'Απαιτείται τίτλος.' };
        if (window.AthosAccount && !window.AthosAccount.requireAuth('save-bookmark')) {
            return { ok: false, error: 'login-required' };
        }
        const cleanUrl = (u) => {
            if (!u) return '';
            const raw = String(u).trim();
            try {
                const isAbs = /^https?:\/\//i.test(raw) || raw.startsWith('/');
                const rootBase = new URL(document.body?.dataset.siteRoot || './', window.location.href);
                const resolved = isAbs ? new URL(raw, window.location.href) : new URL(raw.replace(/^\.\//, ''), rootBase);
                if (resolved.protocol === 'https:' || resolved.protocol === 'http:' || resolved.protocol === 'file:') {
                    return resolved.origin === window.location.origin
                        ? resolved.pathname + resolved.search + resolved.hash
                        : resolved.href;
                }
            } catch (e) {}
            return '';
        };
        const cid = canonicalLibId(item.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`).slice(0, 80);
        const rec = {
            id: cid,
            type: ALLOWED_LIB_TYPES.has(item.type) ? item.type : 'Σημείωση',
            title: String(item.title).trim().slice(0, 140),
            url: cleanUrl(item.url),
            civilDate: isValidDateKey(item.civilDate) ? item.civilDate : '',
            calendar: ['old', 'new', 'both'].includes(item.calendar) ? item.calendar : '',
            source: String(item.source || '').trim().slice(0, 80),
            createdAt: item.createdAt || formatGreekDate(athensDateKey(new Date()), false),
            note: String(item.note || '').trim().slice(0, 320)
        };
        const list = readLibraryItems();
        const dedupIdx = list.findIndex((x) => canonicalLibId(x.id) === rec.id && (x.civilDate || '') === rec.civilDate && (x.calendar || '') === rec.calendar);
        if (dedupIdx >= 0) {
            list[dedupIdx] = { ...list[dedupIdx], ...rec, note: rec.note || list[dedupIdx].note };
        } else {
            if (list.length >= 100) {
                return { ok: false, error: 'Η Βιβλιοθήκη έφτασε το όριο των 100 στοιχείων — διαγράψτε παλαιότερο από το Αναγνωστήριο.' };
            }
            list.unshift(rec);
        }
        const res = libWrite(LIB_V2_KEY, list, 'bookmarks');
        if (!res.ok) return res;
        window.dispatchEvent(new CustomEvent('athos:library-updated'));
        return { ok: true, item: rec, alreadyExisted: dedupIdx >= 0 };
    }

    function removeExactLibraryItem(id, civilDate, calendar) {
        if (window.AthosAccount && !window.AthosAccount.requireAuth('remove-bookmark')) {
            return { ok: false, error: 'login-required', removed: false };
        }
        const cid = canonicalLibId(id);
        const list = readLibraryItems();
        const next = list.filter((x) => !(canonicalLibId(x.id) === cid && (x.civilDate || '') === (civilDate || '') && (x.calendar || '') === (calendar || '')));
        if (next.length === list.length) return { ok: true, removed: false };
        const res = libWrite(LIB_V2_KEY, next, 'bookmarks');
        if (!res.ok) return { ...res, removed: false };
        if (window.AthosAccount) {
            const t = window.AthosAccount.readKey('athos-ws-tombstones-v1', {});
            const clean = t && typeof t === 'object' ? { ...t } : {};
            const bmIds = Array.isArray(clean.bookmarkIds) ? [...clean.bookmarkIds] : [];
            const compSig = `${cid}|${civilDate || ''}|${calendar || ''}`;
            if (!bmIds.includes(compSig)) bmIds.unshift(compSig);
            clean.bookmarkIds = bmIds.slice(0, 80);
            window.AthosAccount.writeKey('athos-ws-tombstones-v1', clean);
        }
        window.dispatchEvent(new CustomEvent('athos:library-updated'));
        return { ok: true, removed: true };
    }

    function isInLibrary(id, civilDate, calendar) {
        const cid = canonicalLibId(id);
        return readLibraryItems().some((x) => canonicalLibId(x.id) === cid && (x.civilDate || '') === (civilDate || '') && (x.calendar || '') === (calendar || ''));
    }

    function makeSaveBtn(getItem, cls, opts) {
        const o = opts || {};
        const ico = window.AthosIcons;
        const labeled = typeof o.labeled === 'boolean' ? o.labeled : (cls ? !cls.includes('icon-only') && !cls.includes('mini-save-btn') && !cls.includes('icon-btn') : false);
        const btn = createEl('button', cls || `icon-btn${labeled ? ' icon-btn-labeled' : ''} save-lib-btn`, '');
        if (!btn.classList.contains('icon-btn')) btn.classList.add('icon-btn');
        if (!btn.classList.contains('save-lib-btn')) btn.classList.add('save-lib-btn');
        if (labeled) btn.classList.add('icon-btn-labeled');
        btn.type = 'button';

        let wasMounted = false;
        const sync = () => {
            if (document.contains(btn)) wasMounted = true;
            else if (wasMounted) {
                window.removeEventListener('athos:library-updated', sync);
                window.removeEventListener('athos:account-changed', sync);
                return;
            }
            const it = typeof getItem === 'function' ? getItem() : getItem;
            if (!it) return;
            const saved = isInLibrary(it.id, it.civilDate || '', it.calendar || '');
            btn.setAttribute('aria-pressed', saved ? 'true' : 'false');
            btn.classList.toggle('is-active', saved);
            if (ico) {
                const m = ico.metaFor('save', saved, it.title || '');
                btn.dataset.tooltip = m.tooltip;
                btn.title = m.tooltip;
                btn.setAttribute('aria-label', m.label);
                ico.setIconElement(btn, m.icon, {
                    size: o.size || 20,
                    visibleText: labeled ? m.shortLabel : '',
                    label: m.label
                });
            } else {
                btn.textContent = saved ? 'Αποθηκευμένο (πάτημα για αφαίρεση)' : 'Αποθήκευση για μελέτη';
            }
        };
        sync();
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const it = typeof getItem === 'function' ? getItem() : getItem;
            if (!it) return;
            const cDate = it.civilDate || '';
            const cCal = it.calendar || '';
            if (isInLibrary(it.id, cDate, cCal)) {
                const r = removeExactLibraryItem(it.id, cDate, cCal);
                if (r.ok && ico) ico.setCardStatus(btn, 'Αφαιρέθηκε από τη Βιβλιοθήκη');
                return;
            }
            const res = saveLibraryItem(it);
            if (!res.ok) {
                btn.title = res.error;
                if (ico) ico.setCardStatus(btn, res.error);
                else alert(res.error);
                return;
            }
            if (ico) ico.setCardStatus(btn, 'Στη βιβλιοθήκη μου · Αναγνωστήριο');
        });
        window.addEventListener('athos:library-updated', sync);
        window.addEventListener('athos:account-changed', sync);
        return btn;
    }

    const renderedFastCache = { old: null, new: null };

    window.AthosContext = {
        getDate: () => sharedState.date,
        getCal: () => sharedState.calendar,
        getState: () => ({ ...sharedState }),
        setState: setSharedContext,
        subscribe: (fn) => { contextSubscribers.add(fn); return () => contextSubscribers.delete(fn); },
        syncLinks: syncAllContextLinks,
        isValidDateKey,
        athensDateKey,
        civilToJulianKey,
        julianToCivilKey,
        shiftCivilKey,
        diffCivilDays,
        formatGreekDate,
        orthodoxPaschaCivil,
        safeStorageSet,
        isWithinForecastHorizon: (dateKey) => {
            if (!isValidDateKey(dateKey)) return false;
            const d = diffCivilDays(athensDateKey(new Date()), dateKey);
            return d >= 0 && d <= 6;
        },
        fetchPointWeather: (pt, wantDaily) => fetchPointWeather(pt, wantDaily),
        fetchDayStatus: (civilKey, calendarKind, signal) => fetchDayWithFallback(civilKey, calendarKind, signal),
        getRenderedFastInfo: (calKind) => renderedFastCache[calKind === 'new' ? 'new' : 'old'] || null,
        translateFastInfo: (res) => {
            if (!res) return null;
            if (res.provider === 'orthocal') {
                const d = res.entry?.value || {};
                const ab = Array.isArray(d.fast_abstentions) ? d.fast_abstentions : [];
                const noOil = ab.includes('oil') || d.fast_level === 2 || d.fast_level === 4;
                const allowFish = ab.includes('fish') ? false : (String(d.fast_exception_desc || '').toLowerCase().includes('fish') || d.fast_level === 3);
                const noMeat = ab.includes('meat') || ab.includes('dairy') || (d.fast_level > 0);
                return {
                    provider: 'orthocal',
                    stale: Boolean(res.entry?.stale),
                    levelDesc: translateFast(d.fast_level_desc),
                    exceptionDesc: translateFast(d.fast_exception_desc),
                    abstentions: ab,
                    abstentionsText: ab.map((f) => FOODS_EL[f] || f).join(', '),
                    noOil,
                    allowFish,
                    noMeat,
                    allowMeat: !noMeat,
                    allowDairy: !ab.includes('dairy') && !noMeat,
                    allowEggs: !ab.includes('eggs') && !noMeat,
                    allowOil: !noOil,
                    allowWine: !ab.includes('wine') && !noOil
                };
            }
            const row = res.row || {};
            const f = res.i18n?.fastings || { levels: OCMA_FALLBACK_LEVELS, seasons: OCMA_FALLBACK_SEASONS };
            const layIdx = Number(row.fasting_laymen_index);
            const monIdx = Number(row.fasting_monks_index);
            const layTxt = f.levels?.[layIdx] || 'Δεν παρέχεται';
            const monTxt = f.levels?.[monIdx] || 'Δεν παρέχεται';
            const noOil = layIdx >= 5;
            const allowFish = Number.isFinite(layIdx) && layIdx >= 1 && layIdx <= 3;
            const noMeat = layIdx >= 2;
            return {
                provider: 'ocma',
                stale: Boolean(res.entry?.stale),
                levelDesc: f.seasons?.[row.fasting_season_index] || 'Κανονική περίοδος',
                exceptionDesc: `Λαϊκοί: ${layTxt} · Μοναχοί (πηγή): ${monTxt}`,
                abstentions: [],
                abstentionsText: '',
                noOil,
                allowFish,
                noMeat,
                allowMeat: !noMeat,
                allowDairy: !noMeat,
                allowEggs: !noMeat,
                allowOil: !noOil,
                allowWine: !noOil
            };
        },
        getGreekEortologioEntries,
        queryReverseReadings: (q, yr) => queryReverseReadingsImpl(q, yr)
    };

    window.AthosLibrary = {
        read: readLibraryItems,
        save: saveLibraryItem,
        has: isInLibrary,
        remove: removeExactLibraryItem,
        makeSaveBtn,
        clear: () => {
            if (window.AthosAccount && !window.AthosAccount.requireAuth('clear-library')) {
                return { ok: false, error: 'login-required' };
            }
            const cur = readLibraryItems();
            if (window.AthosAccount) {
                if (cur.length) {
                    const t = window.AthosAccount.readKey('athos-ws-tombstones-v1', {});
                    const clean = t && typeof t === 'object' ? { ...t } : {};
                    const bmIds = Array.isArray(clean.bookmarkIds) ? [...clean.bookmarkIds] : [];
                    cur.forEach((it) => {
                        if (!it?.id) return;
                        const cid = canonicalLibId(it.id);
                        const compSig = `${cid}|${it.civilDate || ''}|${it.calendar || ''}`;
                        if (!bmIds.includes(compSig)) bmIds.unshift(compSig);
                    });
                    clean.bookmarkIds = bmIds.slice(0, 80);
                    window.AthosAccount.writeKey('athos-ws-tombstones-v1', clean);
                }
                window.AthosAccount.removeKey(LIB_V2_KEY);
                window.AthosAccount.removeKey(LIB_V1_KEY);
                window.AthosAccount.markDirtySlot('bookmarks');
            } else {
                try { localStorage.removeItem(LIB_V2_KEY); localStorage.removeItem(LIB_V1_KEY); } catch (e) {}
            }
            window.dispatchEvent(new CustomEvent('athos:library-updated'));
            return { ok: true };
        },
        removeAt: (idx) => {
            if (window.AthosAccount && !window.AthosAccount.requireAuth('remove-bookmark')) {
                return { ok: false, error: 'login-required' };
            }
            const arr = readLibraryItems();
            const removed = arr.splice(idx, 1)[0];
            if (!removed) return { ok: true, removed: false };
            const r = libWrite(LIB_V2_KEY, arr, 'bookmarks');
            if (!r.ok) return r;
            if (removed?.id && window.AthosAccount) {
                const t = window.AthosAccount.readKey('athos-ws-tombstones-v1', {});
                const clean = t && typeof t === 'object' ? { ...t } : {};
                const bmIds = Array.isArray(clean.bookmarkIds) ? [...clean.bookmarkIds] : [];
                const cid = canonicalLibId(removed.id);
                const compSig = `${cid}|${removed.civilDate || ''}|${removed.calendar || ''}`;
                if (!bmIds.includes(compSig)) bmIds.unshift(compSig);
                clean.bookmarkIds = bmIds.slice(0, 80);
                window.AthosAccount.writeKey('athos-ws-tombstones-v1', clean);
            }
            window.dispatchEvent(new CustomEvent('athos:library-updated'));
            return r;
        }
    };

    // ===== Λειτουργικός Δρομολογητής — Feast cross-reference helper =====
    function findFeastsForDateAndPlaces(civilKey, placeIds) {
        var edges = (window.ATHOS_RELATIONSHIPS && window.ATHOS_RELATIONSHIPS.edges) || [];
        if (!edges.length || !civilKey || !Array.isArray(placeIds) || !placeIds.length) return [];
        var julianKey = civilToJulianKey(civilKey);
        if (!julianKey) return [];
        var julianMD = julianKey.slice(5); // "MM-DD"
        var idSet = new Set(placeIds);
        return edges.filter(function (e) {
            if (e.feastJulian !== julianMD) return false;
            if (idSet.has(e.targetId)) return true;
            if (e.containerMonastery && idSet.has(e.containerMonastery)) return true;
            return false;
        });
    }

    // ===== Unified Pilgrimage Plan Contract (AthosPlan · athos-pilgrimage-plan-v1) =====
    const PLAN_KEY = 'athos-pilgrimage-plan-v1';

    function normPlaceToken(str) {
        return String(str || '')
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/^(ιερα\s+μονη|μονη|σκητη)\s+/g, '')
            .trim();
    }

    function resolvePlaceRecord(idOrName) {
        const list = window.ATHOS_PLACES?.places || [];
        const raw = String(idOrName || '').trim();
        if (!raw) return null;
        const byId = list.find((p) => p.id === raw);
        if (byId) return byId;
        const n = normPlaceToken(raw);
        if (!n) return null;
        return list.find((p) => {
            const pn = normPlaceToken(p.name);
            return pn === n || pn.includes(n) || n.includes(pn);
        }) || null;
    }

    function normalizePlanObject(raw) {
        const src = raw && typeof raw === 'object' ? raw : {};
        const checks = Array.isArray(src.checks) ? src.checks.filter((x) => typeof x === 'string') : [];
        const rawMonis = Array.isArray(src.monis) ? src.monis.filter((x) => typeof x === 'string') : [];
        const rawIds = Array.isArray(src.placeIds) ? src.placeIds.filter((x) => typeof x === 'string') : [];
        const idSet = new Set();
        rawIds.forEach((id) => {
            const pl = resolvePlaceRecord(id);
            idSet.add(pl ? pl.id : id);
        });
        rawMonis.forEach((m) => {
            const pl = resolvePlaceRecord(m);
            if (pl) idSet.add(pl.id);
        });
        const placeIds = Array.from(idSet);
        const itinerary = Array.isArray(src.itinerary)
            ? src.itinerary.filter((it) => it && typeof it === 'object' && it.placeId).slice(0, 30)
            : [];
        return {
            arrival: isValidDateKey(src.arrival) ? src.arrival : '',
            departure: isValidDateKey(src.departure) ? src.departure : '',
            checks,
            monis: rawMonis,
            placeIds,
            itinerary
        };
    }

    function readPlan() {
        try {
            const saved = window.AthosAccount
                ? window.AthosAccount.readKey(PLAN_KEY, null)
                : JSON.parse(localStorage.getItem(PLAN_KEY) || 'null');
            return normalizePlanObject(saved);
        } catch (e) {
            return normalizePlanObject(null);
        }
    }

    function writePlan(next, opts) {
        const isObj = opts && typeof opts === 'object';
        const silent = isObj ? Boolean(opts.silent || opts.silentSync) : Boolean(opts);
        const skipDirty = isObj ? Boolean(opts.skipDirty || opts.silentSync) : false;
        if (window.AthosAccount && !window.AthosAccount.requireAuth('save-plan')) {
            return { ok: false, error: 'login-required', plan: normalizePlanObject(next) };
        }
        const clean = normalizePlanObject(next);
        const res = window.AthosAccount
            ? window.AthosAccount.writeKey(PLAN_KEY, clean, skipDirty ? undefined : 'trips')
            : safeStorageSet(PLAN_KEY, JSON.stringify(clean));
        if (res.ok && !silent) {
            window.dispatchEvent(new CustomEvent('athos:plan-updated', { detail: clean }));
        }
        return { ...res, plan: clean };
    }

    window.AthosPlan = {
        getPlan: readPlan,
        setPlan: (next, opts) => writePlan(next, opts),
        resolvePlace: resolvePlaceRecord,
        hasPlace: (idOrName) => {
            const pl = resolvePlaceRecord(idOrName);
            const cur = readPlan();
            if (pl && cur.placeIds.includes(pl.id)) return true;
            const tok = normPlaceToken(idOrName);
            return cur.monis.some((m) => normPlaceToken(m) === tok);
        },
        addPlace: (idOrName, meta) => {
            const cur = readPlan();
            const pl = resolvePlaceRecord(idOrName);
            const id = pl ? pl.id : String(idOrName || '').trim();
            const label = (meta && meta.name) || (pl && pl.name) || String(idOrName || '').trim();
            if (!id) return { ok: false, added: false, plan: cur };
            if (!cur.placeIds.includes(id)) cur.placeIds.push(id);
            if (label && !cur.monis.some((m) => normPlaceToken(m) === normPlaceToken(label))) {
                cur.monis.push(label);
            }
            return { ...writePlan(cur), added: true };
        },
        removePlace: (idOrName) => {
            const cur = readPlan();
            const pl = resolvePlaceRecord(idOrName);
            const id = pl ? pl.id : String(idOrName || '').trim();
            const tok = normPlaceToken(pl ? pl.name : idOrName);
            cur.placeIds = cur.placeIds.filter((x) => x !== id);
            cur.monis = cur.monis.filter((m) => normPlaceToken(m) !== tok && m !== idOrName);
            cur.itinerary = cur.itinerary.filter((it) => it.placeId !== id);
            if (id && window.AthosAccount?.isSignedIn?.()) {
                const tombs = window.AthosAccount.readKey('athos-ws-tombstones-v1', {});
                const cleanT = tombs && typeof tombs === 'object' ? { ...tombs } : {};
                const tp = Array.isArray(cleanT.tripPlaceIds) ? [...cleanT.tripPlaceIds] : [];
                if (!tp.includes(id)) tp.unshift(id);
                cleanT.tripPlaceIds = tp.slice(0, 50);
                window.AthosAccount.writeKey('athos-ws-tombstones-v1', cleanT);
            }
            return writePlan(cur);
        },
        togglePlace: (idOrName, meta) => {
            if (window.AthosPlan.hasPlace(idOrName)) {
                const res = window.AthosPlan.removePlace(idOrName);
                return { ...res, active: false };
            }
            const res = window.AthosPlan.addPlace(idOrName, meta);
            return { ...res, active: true };
        },
        getSelectedPlaces: () => {
            const cur = readPlan();
            const out = [];
            cur.placeIds.forEach((id) => {
                const pl = resolvePlaceRecord(id);
                if (pl) out.push(pl);
            });
            return out;
        },
        clear: () => {
            if (window.AthosAccount && !window.AthosAccount.requireAuth('clear-plan')) {
                return { ok: false, error: 'login-required', plan: readPlan() };
            }
            if (window.AthosAccount) {
                window.AthosAccount.removeKey(PLAN_KEY);
                window.AthosAccount.markDirtySlot('trips');
                window.AthosAccount.scheduleAutoSync();
            } else {
                try { localStorage.removeItem(PLAN_KEY); } catch (e) {}
            }
            const empty = normalizePlanObject(null);
            window.dispatchEvent(new CustomEvent('athos:plan-updated', { detail: empty }));
            return { ok: true, plan: empty };
        },
        subscribe: (fn) => {
            const handler = (ev) => fn(ev.detail || readPlan());
            window.addEventListener('athos:plan-updated', handler);
            return () => window.removeEventListener('athos:plan-updated', handler);
        }
    };

    // ===== Athonite Trail Graph & Elevation/Naismith Estimator (AthosTrails) =====
    const TRAIL_PACE_KMH = { relaxed: 2.6, normal: 3.2, fast: 3.8 };
    const DIFF_RANK = { easy: 1, moderate: 2, hard: 3 };
    const DIFF_LABEL_EL = { easy: 'Εύκολη', moderate: 'Μέτρια', hard: 'Απαιτητική' };

    function haversineKmCore(lat1, lon1, lat2, lon2) {
        const R = 6371;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
            + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180)
            * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    function formatTrailDuration(mins) {
        const m = Math.max(0, Math.round(Number(mins) || 0));
        const hrs = Math.floor(m / 60);
        const rem = m % 60;
        if (hrs > 0 && rem > 0) return `${hrs}ώ ${rem}λ`;
        if (hrs > 0) return `${hrs}ώ`;
        return `${rem}λ`;
    }

    function buildTrailAdjacency(allowBoat) {
        const edges = Array.isArray(window.ATHOS_TRAILS?.edges) ? window.ATHOS_TRAILS.edges : [];
        const adj = new Map();
        const pushAdj = (u, entry) => {
            if (!adj.has(u)) adj.set(u, []);
            adj.get(u).push(entry);
        };
        edges.forEach((e) => {
            if (!e || !e.from || !e.to) return;
            if (e.mode === 'boat' && !allowBoat) return;
            const km = Number(e.km) || 0;
            const asc = Number(e.ascentM) || 0;
            const desc = Number(e.descentM) || 0;
            pushAdj(e.from, { to: e.to, km, ascentM: asc, descentM: desc, boatMin: Number(e.boatMin) || 0, mode: e.mode || 'footpath', difficulty: e.difficulty || 'moderate', notes: e.notes || '' });
            pushAdj(e.to, { to: e.from, km, ascentM: desc, descentM: asc, boatMin: Number(e.boatMin) || 0, mode: e.mode || 'footpath', difficulty: e.difficulty || 'moderate', notes: e.notes || '' });
        });
        return adj;
    }

    function edgeNaismithMin(edge, paceKmH) {
        if (edge.mode === 'boat') return Math.max(15, edge.boatMin || Math.round((edge.km / 18) * 60));
        // Naismith formula: walking time + 1 min per 10m ascent (+ slight downhill caution)
        return Math.max(5, (edge.km / paceKmH) * 60 + (edge.ascentM / 10));
    }

    function estimateTrailSegment(fromId, toId, opts) {
        const paceKey = opts?.pace && TRAIL_PACE_KMH[opts.pace] ? opts.pace : 'normal';
        const paceKmH = Number(opts?.paceKmH) || TRAIL_PACE_KMH[paceKey];
        const allowBoat = Boolean(opts?.allowBoat);
        if (!fromId || !toId) return { ok: false, isGraphRoute: false, km: 0, ascentM: 0, descentM: 0, walkingMin: 0, safeMin: 0, difficulty: 'easy', pathIds: [], hops: [] };
        if (fromId === toId) {
            return { ok: true, fromId, toId, isGraphRoute: true, hasBoat: false, km: 0, ascentM: 0, descentM: 0, walkingMin: 0, safeMin: 0, difficulty: 'easy', difficultyLabel: DIFF_LABEL_EL.easy, pathIds: [fromId], hops: [] };
        }

        const adj = buildTrailAdjacency(allowBoat);
        if (adj.has(fromId) && adj.has(toId)) {
            const dist = new Map([[fromId, 0]]);
            const prev = new Map();
            const prevEdge = new Map();
            const visited = new Set();
            const queue = [fromId];
            while (queue.length) {
                queue.sort((a, b) => (dist.get(a) ?? Infinity) - (dist.get(b) ?? Infinity));
                const u = queue.shift();
                if (!u || visited.has(u)) continue;
                visited.add(u);
                if (u === toId) break;
                const dU = dist.get(u) ?? Infinity;
                (adj.get(u) || []).forEach((edge) => {
                    if (visited.has(edge.to)) return;
                    const alt = dU + edgeNaismithMin(edge, paceKmH);
                    if (alt < (dist.get(edge.to) ?? Infinity)) {
                        dist.set(edge.to, alt);
                        prev.set(edge.to, u);
                        prevEdge.set(edge.to, edge);
                        queue.push(edge.to);
                    }
                });
            }
            if (prev.has(toId)) {
                const hops = [];
                const pathIds = [];
                let cur = toId;
                while (cur) {
                    pathIds.unshift(cur);
                    const e = prevEdge.get(cur);
                    const p = prev.get(cur);
                    if (e && p) hops.unshift({ from: p, to: cur, ...e, mins: Math.round(edgeNaismithMin(e, paceKmH)) });
                    cur = p || null;
                }
                let km = 0;
                let asc = 0;
                let desc = 0;
                let mins = 0;
                let maxDiffRank = 1;
                let hasBoat = false;
                hops.forEach((h) => {
                    km += h.km;
                    asc += h.ascentM;
                    desc += h.descentM;
                    mins += edgeNaismithMin(h, paceKmH);
                    if (h.mode === 'boat') hasBoat = true;
                    const dr = DIFF_RANK[h.difficulty] || 2;
                    if (dr > maxDiffRank) maxDiffRank = dr;
                });
                const walkM = Math.max(5, Math.round(mins));
                const diffKey = maxDiffRank === 3 ? 'hard' : maxDiffRank === 2 ? 'moderate' : 'easy';
                return {
                    ok: true,
                    fromId,
                    toId,
                    isGraphRoute: true,
                    hasBoat,
                    km: Math.round(km * 10) / 10,
                    ascentM: Math.round(asc),
                    descentM: Math.round(desc),
                    walkingMin: walkM,
                    safeMin: hasBoat ? walkM : Math.round(walkM * 1.25),
                    difficulty: diffKey,
                    difficultyLabel: DIFF_LABEL_EL[diffKey],
                    pathIds,
                    hops
                };
            }
        }

        // Honest geometric fallback if outside trail graph
        const places = window.ATHOS_PLACES?.places || [];
        const p1 = places.find((p) => p.id === fromId);
        const p2 = places.find((p) => p.id === toId);
        if (p1 && p2 && Number.isFinite(p1.lat) && Number.isFinite(p2.lat)) {
            const straight = haversineKmCore(p1.lat, p1.lon, p2.lat, p2.lon);
            const estKm = Math.round(straight * 1.45 * 10) / 10;
            const walkM = Math.max(10, Math.round((estKm / paceKmH) * 60));
            return {
                ok: true,
                fromId,
                toId,
                isGraphRoute: false,
                hasBoat: false,
                km: estKm,
                ascentM: null,
                descentM: null,
                walkingMin: walkM,
                safeMin: Math.round(walkM * 1.25),
                difficulty: 'moderate',
                difficultyLabel: DIFF_LABEL_EL.moderate,
                pathIds: [fromId, toId],
                hops: []
            };
        }
        return { ok: false, isGraphRoute: false, km: 0, ascentM: null, descentM: null, walkingMin: 0, safeMin: 0, difficulty: 'moderate', pathIds: [], hops: [] };
    }

    function nearestTrailStops(placeId, limit, opts) {
        const maxN = Math.max(1, Number(limit) || 4);
        const places = window.ATHOS_PLACES?.places || [];
        const includePorts = Boolean(opts?.includePorts);
        const out = [];
        places.forEach((p) => {
            if (!p || p.id === placeId) return;
            if (!includePorts && (p.id === 'ouranoupoli' || p.id === 'ierissos')) return;
            if (p.kind !== 'monastery' && p.kind !== 'skete' && p.id !== 'karyes' && p.id !== 'dafni') return;
            const seg = estimateTrailSegment(placeId, p.id, opts);
            if (seg.ok) out.push({ place: p, segment: seg });
        });
        out.sort((a, b) => a.segment.walkingMin - b.segment.walkingMin);
        return out.slice(0, maxN);
    }

    window.AthosTrails = {
        PACE_KMH: TRAIL_PACE_KMH,
        DIFF_LABEL_EL,
        getElevation: (id) => {
            const v = window.ATHOS_TRAILS?.nodes?.[id]?.elevM;
            return Number.isFinite(v) ? v : null;
        },
        estimateSegment: estimateTrailSegment,
        nearestStops: nearestTrailStops,
        formatDuration: formatTrailDuration
    };

    async function fetchJSONWithTimeout(url, signal, timeoutMs) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), timeoutMs || 9000);
        const onAbort = () => ctrl.abort();
        if (signal) {
            if (signal.aborted) ctrl.abort();
            else signal.addEventListener('abort', onAbort, { once: true });
        }
        try {
            const res = await fetch(url, {
                signal: ctrl.signal,
                credentials: 'omit',
                referrerPolicy: 'no-referrer'
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return await res.json();
        } finally {
            clearTimeout(timer);
            if (signal) signal.removeEventListener('abort', onAbort);
        }
    }

    async function getCachedJSON(url, signal, validate, ttl) {
        const hit = readCache(url);
        if (hit && validate(hit.value) && (Date.now() - hit.at) < ttl) {
            return { ...hit, cached: true, stale: false };
        }
        try {
            const value = await fetchJSONWithTimeout(url, signal, 9500);
            if (!validate(value)) throw new Error('Ασυμβίβαστα δεδομένα πηγής');
            writeCache(url, value);
            return { value, at: Date.now(), cached: false, stale: false };
        } catch (err) {
            if (signal && signal.aborted) throw err;
            if (hit && validate(hit.value)) {
                return { ...hit, cached: true, stale: true };
            }
            throw err;
        }
    }

    // ===== Provider Fetchers =====
    function rowForOcma(yearObj, civilKey, calendarKind) {
        const oldK = civilToJulianKey(civilKey);
        const lookupKey = calendarKind === 'old' ? oldK : civilKey;
        const { y, m, d } = parseKey(lookupKey);
        const row = yearObj?.[y]?.[m]?.[d];
        if (!row) return null;
        if (normalizeDateKey(row.date_new) !== civilKey || normalizeDateKey(row.date_old) !== oldK) {
            return null;
        }
        return row;
    }

    async function fetchOcmaYear(yearNum, calendarKind, civilSampleKey, signal) {
        const url = `${OCMA_BASE}data/${calendarKind}/${yearNum}.json`;
        const validator = (d) => {
            if (!d || typeof d !== 'object') return false;
            return !civilSampleKey || !!rowForOcma(d, civilSampleKey, calendarKind);
        };
        return getCachedJSON(url, signal, validator, TTL_YEAR);
    }

    async function fetchOcmaI18n(signal) {
        const url = `${OCMA_BASE}i18n/el.json`;
        return getCachedJSON(url, signal, (d) => !!(d && d.fastings && d.fastings.levels), TTL_YEAR);
    }

    async function fetchOrthocalDay(civilKey, calendarKind, signal) {
        const calParam = calendarKind === 'old' ? 'julian' : 'gregorian';
        const expected = calendarKind === 'old' ? civilToJulianKey(civilKey) : civilKey;
        const url = `${ORTHOCAL_BASE}${calParam}/${civilKey.replace(/-/g, '/')}/`;
        return getCachedJSON(
            url,
            signal,
            (d) => Boolean(d && normalizeDateKey([d.year, d.month, d.day].join('-')) === expected && typeof d.fast_level_desc === 'string'),
            TTL_DAILY
        );
    }

    async function fetchOrthocalMonth(yearNum, monthNum, calendarKind, signal) {
        const calParam = calendarKind === 'old' ? 'julian' : 'gregorian';
        const url = `${ORTHOCAL_BASE}${calParam}/${yearNum}/${pad2(monthNum)}/`;
        return getCachedJSON(
            url,
            signal,
            (arr) => Array.isArray(arr) && arr.length >= 28 && Number.isInteger(arr[0]?.julian_day_number),
            TTL_DAILY
        );
    }

    const OCMA_LEVELS_EN = {
        '1': 'Fast Free (all permitted)',
        '2': 'Dairy & Eggs Allowed',
        '3': 'Fish, Wine & Oil Allowed',
        '4': 'Wine & Oil Allowed',
        '5': 'Xerophagy (strict, no oil)',
        '6': 'Strict Fast'
    };

    async function fetchDayWithFallback(civilKey, calendarKind, signal) {
        const lookupYear = parseKey(calendarKind === 'old' ? civilToJulianKey(civilKey) : civilKey).y;
        const ocmaFastPromise = Promise.race([
            fetchOcmaYear(lookupYear, calendarKind, civilKey, signal).catch(() => null),
            new Promise((resolve) => setTimeout(() => resolve(null), 2500))
        ]);
        try {
            const [entry, ocmaEntry] = await Promise.all([
                fetchOrthocalDay(civilKey, calendarKind, signal),
                ocmaFastPromise
            ]);
            const ocmaRow = ocmaEntry?.value ? rowForOcma(ocmaEntry.value, civilKey, calendarKind) : null;
            return { provider: 'orthocal', entry, ocmaRow };
        } catch (err) {
            if (signal && signal.aborted) throw err;
            const [yearEntry, i18nEntry] = await Promise.all([
                fetchOcmaYear(lookupYear, calendarKind, civilKey, signal),
                fetchOcmaI18n(signal).catch(() => ({ value: { fastings: { levels: OCMA_FALLBACK_LEVELS, seasons: OCMA_FALLBACK_SEASONS } }, at: Date.now() }))
            ]);
            const row = rowForOcma(yearEntry.value, civilKey, calendarKind);
            if (!row) throw new Error('Μη διαθέσιμη ημερομηνία');
            return { provider: 'ocma', entry: yearEntry, i18n: i18nEntry.value, row };
        }
    }

    // ===== Render Day Card Safely (textContent only) =====
    function resolveEffectiveHomeLanguage() {
        try {
            if (window.AthosAccount?.isSignedIn?.() && window.AthosCore?.readPrefs) {
                const l = window.AthosCore.readPrefs().language;
                return (l === 'en' || l === 'ro') ? l : 'el';
            }
            const stored = localStorage.getItem('athos-home-lang-v1');
            if (stored === 'en' || stored === 'ro') return stored;
        } catch (e) {}
        return 'el';
    }
    let homeLang = resolveEffectiveHomeLanguage();

    function formatHomeDateLocale(k, langOrEn, weekdayKey) {
        const l = langOrEn === true ? 'en' : (!langOrEn || langOrEn === 'el' ? 'el' : String(langOrEn));
        if (l === 'el') return formatGreekDate(k, true, weekdayKey);
        const intlLoc = l === 'ro' ? 'ro-RO' : 'en-GB';
        const wdRaw = new Intl.DateTimeFormat(intlLoc, { timeZone: 'UTC', weekday: 'long' }).format(utcMidday(weekdayKey || k));
        const wd = wdRaw ? `${wdRaw.charAt(0).toUpperCase()}${wdRaw.slice(1)}` : wdRaw;
        const dPart = new Intl.DateTimeFormat(intlLoc, {
            timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric'
        }).format(utcMidday(k));
        return `${wd}, ${dPart}`;
    }

    function windSpeedToBeaufort(kmh) {
        const v = Number(kmh);
        if (!Number.isFinite(v) || v < 0) return null;
        if (v < 1) return 0;
        if (v <= 5) return 1;
        if (v <= 11) return 2;
        if (v <= 19) return 3;
        if (v <= 28) return 4;
        if (v <= 38) return 5;
        if (v <= 49) return 6;
        if (v <= 61) return 7;
        if (v <= 74) return 8;
        if (v <= 88) return 9;
        if (v <= 102) return 10;
        if (v <= 117) return 11;
        return 12;
    }

    function renderDayCard(cardEl, civilKey, calendarKind, result) {
        if (!cardEl) return;
        const isConciseHome = cardEl.dataset.conciseHome === 'true';
        const curLang = isConciseHome ? homeLang : 'el';
        const isEn = curLang === 'en';
        const isRo = curLang === 'ro';
        const oldK = civilToJulianKey(civilKey);
        const dayTitle = cardEl.querySelector('[data-day-date]');
        const fastBox = cardEl.querySelector('[data-day-fast]');
        const saintsList = cardEl.querySelector('[data-day-saints]');
        const readingsBox = cardEl.querySelector('[data-day-readings]');
        const sourceBox = cardEl.querySelector('[data-day-source]');
        cardEl.querySelectorAll('details.reading-detail, .day-action-bar, .day-save-btn, .day-cal-status').forEach((d) => d.remove());

        if (dayTitle) {
            if (isConciseHome) {
                dayTitle.textContent = calendarKind === 'old'
                    ? formatHomeDateLocale(oldK, curLang, civilKey)
                    : formatHomeDateLocale(civilKey, curLang);
            } else {
                dayTitle.textContent = calendarKind === 'old'
                    ? `${formatGreekDate(oldK, false)} (Παλαιό · ${formatGreekDate(civilKey, false)})`
                    : formatGreekDate(civilKey, false);
            }
        }
        if (fastBox) fastBox.replaceChildren();
        if (saintsList) saintsList.replaceChildren();
        if (readingsBox) readingsBox.replaceChildren();

        if (result) {
            renderedFastCache[calendarKind === 'new' ? 'new' : 'old'] = window.AthosContext.translateFastInfo(result);
        }

        if (!result) {
            if (isConciseHome && saintsList) {
                const eoOffline = getGreekEortologioEntries(civilKey, calendarKind, undefined);
                if (eoOffline.length) {
                    eoOffline.forEach((n) => saintsList.append(createEl('li', '', n)));
                } else if (sourceBox) {
                    sourceBox.textContent = isRo ? 'Date temporar indisponibile.' : (isEn ? 'Calendar data temporarily unavailable.' : 'Προσωρινά μη διαθέσιμα δεδομένα.');
                }
            } else if (sourceBox) {
                sourceBox.textContent = 'Προσωρινά μη διαθέσιμα δεδομένα.';
            }
            return;
        }

        const RO_FAST = {
            'No Fast': 'Dezlegare la toate',
            'Fast Free': 'Dezlegare la toate',
            'Strict Fast': 'Post aspru',
            'Strict Fast (Wine and Oil)': 'Ajunare / dezlegare la vin și untdelemn',
            'Wine and Oil': 'Dezlegare la vin și untdelemn',
            'Fish, Wine and Oil': 'Dezlegare la pește, vin și untdelemn',
            'Dairy, Eggs, Fish, Wine and Oil': 'Dezlegare la pește, ouă și lactate (brânză albă)',
            'Nativity Fast': 'Postul Nașterii Domnului',
            'Apostles Fast': 'Postul Sfinților Apostoli',
            'Dormition Fast': 'Postul Adormirii Maicii Domnului',
            'Great Lent': 'Postul Mare',
            'Holy Week': 'Săptămâna Patimilor',
            'meat': 'carne',
            'dairy': 'lactate',
            'eggs': 'ouă',
            'fish': 'pește',
            'wine': 'vin',
            'oil': 'untdelemn'
        };
        const trFastRo = (raw) => RO_FAST[raw] || (String(raw || '').includes('Wine, and Oil') ? String(raw).replace('Fish, Wine, and Oil', 'Pește, vin și untdelemn').replace('Wine and Oil', 'Vin și untdelemn') : raw);

        if (result.provider === 'orthocal') {
            const d = result.entry.value;
            if (fastBox) {
                const fastLevelTxt = isRo ? trFastRo(d.fast_level_desc || 'No Fast') : (isEn ? (d.fast_level_desc || 'No Fast') : translateFast(d.fast_level_desc));
                fastBox.append(createEl('p', 'fast-main', fastLevelTxt));
                if (d.fast_exception_desc) {
                    fastBox.append(createEl('p', 'fast-exc', isRo ? trFastRo(d.fast_exception_desc) : (isEn ? d.fast_exception_desc : translateFast(d.fast_exception_desc))));
                }
                if (Array.isArray(d.fast_abstentions) && d.fast_abstentions.length) {
                    const items = isRo
                        ? d.fast_abstentions.map((f) => RO_FAST[f] || f).join(', ')
                        : (isEn ? d.fast_abstentions.join(', ') : d.fast_abstentions.map((f) => FOODS_EL[f] || f).join(', '));
                    fastBox.append(createEl('p', 'fast-abstain', isRo ? `Înfrânare: ${items}` : (isEn ? `Abstention: ${items}` : `Αποχή: ${items}`)));
                } else if (/no fast|fast free/i.test(String(d.fast_level_desc || ''))) {
                    fastBox.append(createEl('p', 'fast-abstain', isRo ? 'Dezlegare la toate: carne, lactate, ouă, pește, vin, untdelemn' : (isEn ? 'Allowed: meat, dairy, eggs, fish, wine, oil' : 'Επιτρέπονται: κρέας, γαλακτοκομικά, αυγά, ιχθύς, οίνος, έλαιον')));
                }
                if (result.ocmaRow) {
                    const mIdx = String(result.ocmaRow.fasting_monks_index || '');
                    const lIdx = String(result.ocmaRow.fasting_laymen_index || '');
                    const RO_LEVELS = { '1': 'Dezlegare la toate', '2': 'Dezlegare la vin și untdelemn', '3': 'Dezlegare la pește, vin și untdelemn', '4': 'Dezlegare la lactate, ouă, vin și untdelemn', '5': 'Hrană uscată (Ajunare)', '6': 'Post negru / abținere totală' };
                    const levelMap = isRo ? RO_LEVELS : (isEn ? OCMA_LEVELS_EN : OCMA_FALLBACK_LEVELS);
                    const monTxt = levelMap[mIdx];
                    const layTxt = levelMap[lIdx];
                    if (monTxt && layTxt) {
                        const typTxt = monTxt === layTxt
                            ? (isRo ? `Tipicul Mănăstirilor și al Mirenilor: ${monTxt}` : (isEn ? `Monastic & Lay Typikon: ${monTxt}` : `Τυπικό Μονών & Λαϊκών: ${monTxt}`))
                            : (isRo ? `Mănăstiri (Athos): ${monTxt} · Mireni: ${layTxt}` : (isEn ? `Monastic: ${monTxt} · Lay: ${layTxt}` : `Μονές (Άθως): ${monTxt} · Λαϊκοί: ${layTxt}`));
                        fastBox.append(createEl('p', 'fast-abstain', typTxt));
                    }
                }
                if (!isConciseHome && typeof d.tone === 'number' && d.tone >= 1 && d.tone <= 8) {
                    fastBox.append(createEl('p', 'day-tone', `Ήχος: ${TONES[d.tone - 1]}`));
                }
            }

            if (saintsList) {
                if (isEn || isRo) {
                    const storyTitles = Array.isArray(d.stories) ? d.stories.map((s) => s && s.title).filter(Boolean) : [];
                    const rawEn = [...new Set([d.summary_title, ...(d.feasts || []), ...(d.saints || []), ...storyTitles].filter((x) => typeof x === 'string' && x.trim()))];
                    if (rawEn.length) {
                        rawEn.forEach((n) => saintsList.append(createEl('li', '', n)));
                    } else {
                        saintsList.append(createEl('li', '', isRo ? 'Pomenire zilnică (Sinaxarul zilei).' : 'Daily commemoration (see Synaxarion).'));
                    }
                } else {
                    const eoItems = getGreekEortologioEntries(civilKey, calendarKind, d.pascha_distance);
                    const sunTitle = translateLiturgicalTitle(d.summary_title);
                    const combinedGr = [...new Set([...(sunTitle ? [sunTitle] : []), ...eoItems])];
                    if (combinedGr.length) {
                        combinedGr.forEach((n) => saintsList.append(createEl('li', '', n)));
                    } else {
                        saintsList.append(createEl('li', '', 'Ημερήσια ακολουθία (βλ. Ελληνικό Συναξάρι).'));
                    }
                    if (!isConciseHome) {
                        const rawEn = [...new Set([d.summary_title, ...(d.feasts || []), ...(d.saints || [])].filter((x) => typeof x === 'string' && x.trim()))];
                        if (rawEn.length) {
                            const det = createEl('details', 'reading-detail');
                            det.style.marginTop = '0.5rem';
                            const sum = document.createElement('summary');
                            sum.textContent = `Αναλυτικά λειτουργικά στοιχεία (στα αγγλικά · ${rawEn.length})`;
                            det.append(sum);
                            const enUl = createEl('ul', 'saints-list');
                            enUl.lang = 'en';
                            rawEn.forEach((n) => enUl.append(createEl('li', '', n)));
                            det.append(enUl);
                            saintsList.parentElement?.insertBefore(det, saintsList.nextSibling);
                        }
                    }
                }
            }

            if (isConciseHome) return;

            if (readingsBox && Array.isArray(d.readings) && d.readings.length) {
                const list = createEl('ul', 'readings-ref-list');
                d.readings.slice(0, 4).forEach((r) => {
                    const src = translateReadingSource(r.source, r.book);
                    const rawRef = r.display || r.short_display || '';
                    if (rawRef) list.append(createEl('li', '', `${src}: ${translateReadingRef(rawRef)}`));
                });
                if (list.childElementCount) readingsBox.append(list);
            }

            if (sourceBox) {
                sourceBox.textContent = '';
            }

            const firstGrSaint = saintsList?.querySelector('li')?.textContent || `Εορτολόγιο (${calendarKind === 'old' ? 'Παλαιό' : 'Νέο'})`;
            const readUrl = `imerologio/anagnosmata/index.html?date=${civilKey}&calendar=${calendarKind}`;
            const bar = createEl('div', 'icon-toolbar day-action-bar');
            bar.style.marginTop = '0.55rem';
            bar.style.alignItems = 'center';

            const readA = createEl('a', 'control-btn', 'Αναγνώσματα →');
            readA.href = relToRoot(readUrl);
            bar.append(readA);

            const calEvId = `day-${calendarKind}-${civilKey}`;
            const calStatus = createEl('span', 'live-note day-cal-status', '');
            if (window.AthosPersonalCalendar) {
                const isAdded = () => {
                    const list = window.AthosPersonalCalendar.readRawEvents?.() || [];
                    return list.some((e) => e.id === calEvId);
                };
                const calBtn = createEl('button', 'control-btn', '');
                calBtn.type = 'button';
                const syncCalBtn = () => {
                    const on = isAdded();
                    calBtn.textContent = on ? '✓ Στο ημερολόγιό μου' : '+ Στο ημερολόγιό μου';
                    calBtn.setAttribute('aria-pressed', String(on));
                    calBtn.classList.toggle('is-active', on);
                };
                calBtn.addEventListener('click', () => {
                    const on = isAdded();
                    if (on && window.AthosPersonalCalendar.deleteSeries) {
                        const res = window.AthosPersonalCalendar.deleteSeries(calEvId);
                        if (res?.ok) calStatus.textContent = 'Αφαιρέθηκε από το προσωπικό ημερολόγιο.';
                        else if (res?.error) calStatus.textContent = res.error === 'login-required' ? 'Απαιτείται σύνδεση με Google.' : res.error;
                    } else {
                        const res = window.AthosPersonalCalendar.saveEvent({
                            id: calEvId,
                            title: `${formatGreekDate(calendarKind === 'old' ? oldK : civilKey, false)} (${calendarKind === 'old' ? 'Παλαιό' : 'Νέο'}) — ${firstGrSaint}`.slice(0, 90),
                            date: civilKey,
                            allDay: true,
                            category: 'personal'
                        });
                        if (res?.ok) {
                            calStatus.replaceChildren('Προστέθηκε στο ημερολόγιο · ');
                            const viewA = createEl('a', 'hub-card-link', 'Προβολή →');
                            viewA.href = relToRoot('proskynitari/index.html#wsPersonalCalApp');
                            calStatus.append(viewA);
                        } else if (res?.error) {
                            calStatus.textContent = res.error;
                        }
                    }
                    syncCalBtn();
                });
                syncCalBtn();
                bar.append(calBtn);
            }

            /* Generic save removed — day card already has calendar-add + reading link */

            if (sourceBox?.parentElement) {
                sourceBox.parentElement.insertBefore(bar, sourceBox.nextSibling);
                if (calStatus) bar.parentElement.insertBefore(calStatus, bar.nextSibling);
            }
        } else {
            const row = result.row;
            const fastings = result.i18n?.fastings || { levels: OCMA_FALLBACK_LEVELS, seasons: OCMA_FALLBACK_SEASONS };
            if (fastBox) {
                fastBox.append(createEl('p', 'fast-main', fastings.seasons[row.fasting_season_index] || 'Κανονική περίοδος'));
                fastBox.append(createEl('p', 'fast-exc', `Λαϊκοί: ${fastings.levels[row.fasting_laymen_index] || 'Δεν παρέχεται'}`));
                fastBox.append(createEl('p', 'fast-abstain', `Μοναχοί (πηγή): ${fastings.levels[row.fasting_monks_index] || 'Δεν παρέχεται'}`));
            }
            if (saintsList) {
                const noteLi = createEl('li', '', isRo ? 'Pentru această zi este afișată rânduiala postului.' : (isEn ? 'Fasting rule displayed for this day.' : 'Για αυτή την ημέρα προβάλλεται μόνο ο κανόνας νηστείας.'));
                noteLi.lang = curLang;
                saintsList.append(noteLi);
            }
            if (sourceBox) {
                sourceBox.textContent = '';
            }
        }
    }

    // ===== Byzantine & Iviron Clocks + SVG Analog Hands (SunCalc 1.9.0) =====
    let lastClockKey = '';
    let solarCache = null;

    function computeSolarPair(civilKey) {
        if (!window.SunCalc) return null;
        return {
            today: window.SunCalc.getTimes(utcMidday(civilKey), ATHOS_LAT, ATHOS_LON),
            yesterday: window.SunCalc.getTimes(utcMidday(shiftCivilKey(civilKey, -1)), ATHOS_LAT, ATHOS_LON)
        };
    }

    function updateAnalogHand(el, deg) {
        if (el) el.setAttribute('transform', `rotate(${deg.toFixed(2)} 50 50)`);
    }

    function getAthoniteTypikonPhase(hourOrNow, solarPair, civilKey) {
        const now = hourOrNow instanceof Date ? hourOrNow : null;
        const key = civilKey || (now ? athensDateKey(now) : '');
        let isLentSalutationsFriday = false;
        if (key && isValidDateKey(key)) {
            const pascha = orthodoxPaschaCivil(parseKey(key).y);
            const paschaDist = diffCivilDays(pascha, key);
            isLentSalutationsFriday = [-44, -37, -30, -23, -16].includes(paschaDist);
        }
        const eveningComplineLabel = isLentSalutationsFriday ? 'Απόδειπνο & Χαιρετισμοί' : 'Απόδειπνο & Ησυχία';

        const sunrise = solarPair?.today?.sunrise;
        const sunset = solarPair?.today?.sunset;
        if (now && sunrise instanceof Date && sunset instanceof Date && !Number.isNaN(sunrise.getTime()) && !Number.isNaN(sunset.getTime())) {
            const nowMs = now.getTime();
            const sunriseMs = sunrise.getTime();
            const sunsetMs = sunset.getTime();
            if (nowMs < sunriseMs) {
                const hoursToSunrise = (sunriseMs - nowMs) / 3600000;
                if (hoursToSunrise <= 3.5) return 'Σήμαντρο & Όρθρος';
                return 'Νυκτερινή Προσευχή & Ανάπαυση';
            }
            if (nowMs < sunsetMs) {
                const hoursAfterSunrise = (nowMs - sunriseMs) / 3600000;
                const hoursToSunset = (sunsetMs - nowMs) / 3600000;
                if (hoursAfterSunrise < 2.5) return 'Θεία Λειτουργία & Πρωινή Τράπεζα';
                if (hoursToSunset <= 2.2) return 'Εσπερινός & Εσπερινή Τράπεζα';
                return 'Διακονήματα & Ησυχία';
            }
            const hoursAfterSunset = (nowMs - sunsetMs) / 3600000;
            if (hoursAfterSunset < 2.2) return eveningComplineLabel;
            return 'Νυκτερινή Προσευχή & Ανάπαυση';
        }

        const hour = typeof hourOrNow === 'number'
            ? hourOrNow
            : parseInt(athensShortFmt.format(now || new Date()).split(':')[0], 10);
        if (hour >= 3 && hour <= 6) return 'Σήμαντρο & Όρθρος';
        if (hour >= 7 && hour <= 9) return 'Θεία Λειτουργία & Πρωινή Τράπεζα';
        if (hour >= 10 && hour <= 15) return 'Διακονήματα & Ησυχία';
        if (hour >= 16 && hour <= 18) return 'Εσπερινός & Εσπερινή Τράπεζα';
        if (hour >= 19 && hour <= 21) return eveningComplineLabel;
        return 'Νυκτερινή Προσευχή & Ανάπαυση';
    }

    function tickClocks(onDayChange) {
        const now = new Date();
        const k = athensDateKey(now);
        const civTimeStr = athensClockFmt.format(now);
        const civDateStr = formatHomeDateLocale(k, homeLang);

        setText('civilClock', civTimeStr);
        document.querySelectorAll('[data-civil-clock]').forEach((el) => { el.textContent = civTimeStr; });
        document.querySelectorAll('[data-civil-date]').forEach((el) => { el.textContent = civDateStr; });

        if (k !== lastClockKey) {
            lastClockKey = k;
            const oldK = civilToJulianKey(k);
            setText('todayBanner', `${formatGreekDate(k, true)} · Παλαιό (Αγιορείτικο): ${formatGreekDate(oldK, false)}`);
            solarCache = computeSolarPair(k);
            if (typeof onDayChange === 'function') onDayChange(k);
        }

        // #38 Contextual Typikon Clock (skip injection inside home concise clock cards)
        const clockRef = document.getElementById('byzClock') || document.getElementById('civilClock');
        const isConcise = Boolean(clockRef && clockRef.closest('.home-concise-clocks'));
        if (!isConcise) {
            const clockCard = clockRef ? (clockRef.closest('.clock-box, .hub-card, .card, article, section') || clockRef.parentElement) : null;
            const typikonText = `Τυπικό ώρας: ${getAthoniteTypikonPhase(now, solarCache, k)}`;
            let typikonEl = document.getElementById('athosTypikonNow');
            if (!typikonEl && clockCard) {
                typikonEl = clockCard.querySelector('.athos-typikon-note');
                if (!typikonEl) {
                    typikonEl = createEl('p', 'live-note athos-typikon-note', '');
                    clockCard.append(typikonEl);
                }
            }
            if (typikonEl && typikonEl.textContent !== typikonText) {
                typikonEl.textContent = typikonText;
            }

            // #25 «Πρωί στον Άθωνα» (Orthros Low-Glare Mode)
            if (clockCard && !clockCard.querySelector('#orthrosDimBtn')) {
                let isDim = document.documentElement.classList.contains('orthros-dim-mode');
                try {
                    if (!isDim && sessionStorage.getItem('athos-orthros-dim') === '1') {
                        document.documentElement.classList.add('orthros-dim-mode');
                        isDim = true;
                    }
                } catch (_) {}
                const orthrosBtn = createEl(
                    'button',
                    'control-btn mini-save-btn orthros-dim-btn',
                    isDim ? 'Λειτουργία Όρθρου: Ενεργή' : 'Λειτουργία Όρθρου (Χαμηλός Φωτισμός)'
                );
                orthrosBtn.id = 'orthrosDimBtn';
                orthrosBtn.type = 'button';
                orthrosBtn.setAttribute('aria-pressed', isDim ? 'true' : 'false');
                orthrosBtn.addEventListener('click', () => {
                    const active = document.documentElement.classList.toggle('orthros-dim-mode');
                    orthrosBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
                    orthrosBtn.textContent = active ? 'Λειτουργία Όρθρου: Ενεργή' : 'Λειτουργία Όρθρου';
                    try {
                        if (active) sessionStorage.setItem('athos-orthros-dim', '1');
                        else sessionStorage.removeItem('athos-orthros-dim');
                    } catch (_) {}
                });
                clockCard.append(orthrosBtn);
            }
        }

        if (!solarCache) return;
        const { today, yesterday } = solarCache;
        const sunset = now >= today.sunset ? today.sunset : yesterday.sunset;
        const sunrise = now >= today.sunrise ? today.sunrise : yesterday.sunrise;

        const byzElapsedSec = (now.getTime() - sunset.getTime()) / 1000;
        const ivirElapsedSec = (now.getTime() - sunrise.getTime()) / 1000;
        const byzStr = formatClockSeconds(byzElapsedSec, true);
        const ivirStr = formatClockSeconds(ivirElapsedSec, true);

        const byzCivilBase = now >= today.sunset ? shiftCivilKey(k, 1) : k;
        const byzJulKey = civilToJulianKey(byzCivilBase);
        const byzDateLabel = formatHomeDateLocale(byzJulKey, homeLang, byzCivilBase);
        document.querySelectorAll('[data-byz-date]').forEach((el) => {
            if (el.textContent !== byzDateLabel) el.textContent = byzDateLabel;
        });

        setText('byzClock', byzStr);
        document.querySelectorAll('[data-byz-clock]').forEach((el) => { el.textContent = byzStr; });
        document.querySelectorAll('[data-ivir-clock]').forEach((el) => { el.textContent = ivirStr; });
        setText('byz24h', `24ωρη ένδειξη: ${formatClockSeconds(byzElapsedSec, false)}`);
        setText('solarSunrise', `Ανατολή: ${athensShortFmt.format(today.sunrise)}`);
        setText('solarSunset', `Δύση: ${athensShortFmt.format(today.sunset)}`);
        const ivirEl = document.getElementById('ivirClock');
        if (ivirEl && !ivirEl.hasAttribute('data-ivir-clock')) {
            ivirEl.textContent = `Σύστημα Ιβήρων (από ανατολή): ${ivirStr}`;
        }

        if (today.solarNoon) {
            setText('solarNoon', `Μεσημέρι: ${athensShortFmt.format(today.solarNoon)}`);
        }

        // Update optional SVG Analog Byzantine Clock hands
        const normSec = ((byzElapsedSec % 43200) + 43200) % 43200;
        updateAnalogHand(qs('#byzHandHour'), (normSec / 43200) * 360);
        updateAnalogHand(qs('#byzHandMin'), ((normSec % 3600) / 3600) * 360);
        updateAnalogHand(qs('#byzHandSec'), ((normSec % 60) / 60) * 360);
    }

    // ===== Major Orthodox Feasts Countdown (Algorithmic Paschalion + Dual Calendar) =====
    function buildUpcomingFeasts(todayCivilKey) {
        const thisYear = parseKey(todayCivilKey).y;
        const candidates = [];

        function addFixed(title, julianMonth, julianDay) {
            for (const yr of [thisYear - 1, thisYear, thisYear + 1]) {
                const newCiv = makeKey(yr, julianMonth, julianDay);
                const oldCiv = julianToCivilKey(makeKey(yr, julianMonth, julianDay));
                candidates.push({ title, cal: 'Παλαιό (πολιτική ημ/νία)', civilKey: oldCiv });
                candidates.push({ title, cal: 'Νέο ημερολόγιο', civilKey: newCiv });
            }
        }

        addFixed('Χριστούγεννα — Γέννηση του Χριστού', 12, 25);
        addFixed('Άγια Θεοφάνεια', 1, 6);
        addFixed('Ευαγγελισμός της Θεοτόκου', 3, 25);
        addFixed('Μεταμόρφωση του Σωτήρος', 8, 6);
        addFixed('Κοίμηση της Θεοτόκου', 8, 15);
        addFixed('Ύψωση του Τιμίου Σταυρού', 9, 14);

        for (const yr of [thisYear, thisYear + 1]) {
            const pascha = orthodoxPaschaCivil(yr);
            candidates.push({ title: 'Καθαρά Δευτέρα (Αρχή Μ. Τεσσαρακοστής)', cal: 'Κοινό Πασχάλιο', civilKey: shiftCivilKey(pascha, -48) });
            candidates.push({ title: 'Άγιον Πάσχα — Ανάσταση του Κυρίου', cal: 'Κοινό Πασχάλιο', civilKey: pascha });
            candidates.push({ title: 'Ανάληψη του Κυρίου', cal: 'Κοινό Πασχάλιο', civilKey: shiftCivilKey(pascha, 39) });
            candidates.push({ title: 'Αγία Πεντηκοστή', cal: 'Κοινό Πασχάλιο', civilKey: shiftCivilKey(pascha, 49) });
        }

        return candidates
            .map((c) => ({ ...c, days: diffCivilDays(todayCivilKey, c.civilKey) }))
            .filter((c) => c.days >= 0)
            .sort((a, b) => a.days - b.days);
    }

    function renderCountdownGrid(container, todayCivilKey, limit) {
        if (!container) return;
        const items = buildUpcomingFeasts(todayCivilKey).slice(0, limit || 6);
        container.replaceChildren();
        items.forEach((f) => {
            const card = createEl('article', 'countdown-card');
            card.append(createEl('span', 'countdown-cal', f.cal));
            card.append(createEl('h3', 'countdown-title', f.title));
            card.append(createEl('p', 'countdown-date', formatGreekDate(f.civilKey, false)));
            const badge = f.days === 0 ? 'Σήμερα' : f.days === 1 ? '1 ημέρα' : `${f.days} ημέρες`;
            card.append(createEl('p', 'countdown-days', badge));
            container.append(card);
        });
    }

    // ===== Weather (Open-Meteo: Karyes, Dafni, Summit) =====
    async function fetchPointWeather(pt, wantDaily) {
        const params = wantDaily
            ? 'current=temperature_2m,wind_speed_10m&daily=temperature_2m_min,temperature_2m_max,precipitation_probability_max&timezone=Europe%2FAthens&forecast_days=7'
            : 'current=temperature_2m,wind_speed_10m&daily=temperature_2m_min,temperature_2m_max,precipitation_probability_max&timezone=Europe%2FAthens&forecast_days=1';
        const url = `${OPEN_METEO_URL}?latitude=${pt.lat}&longitude=${pt.lon}&${params}`;
        const todayK = athensDateKey(new Date());
        return getCachedJSON(
            url,
            null,
            (d) => Boolean(d?.daily?.time?.[0] === todayK && Number.isFinite(d.current?.temperature_2m) && Number.isFinite(d.current?.wind_speed_10m)),
            TTL_WEATHER
        );
    }

    async function renderWeatherTargets(fullMode) {
        const homeStrip = qs('#homeWeather');
        const grid = qs('#weatherGrid');
        if (!homeStrip && !grid) return;

        if (homeStrip) {
            try {
                const res = await fetchPointWeather(WEATHER_POINTS[0], false);
                const d = res.value;
                const rain = d.daily?.precipitation_probability_max?.[0];
                homeStrip.textContent = `Καρυές: ${d.current.temperature_2m} °C · Άνεμος ${d.current.wind_speed_10m} km/h · Πιθανότητα βροχής ${rain ?? '—'}% (ενημέρωση ${d.current.time.replace('T', ' ')})`;
            } catch (e) {
                homeStrip.textContent = 'Η πρόγνωση καιρού δεν είναι προσωρινά διαθέσιμη.';
            }
        }

        if (grid) {
            grid.replaceChildren();
            const jobs = WEATHER_POINTS.map(async (pt) => {
                const card = createEl('article', 'info-card weather-card');
                card.append(createEl('h2', '', pt.name));
                card.append(createEl('p', 'muted-sub', pt.sub));
                const currentEl = createEl('p', 'weather-current', 'Ανάκτηση πρόγνωσης…');
                card.append(currentEl);
                grid.append(card);
                try {
                    const res = await fetchPointWeather(pt, fullMode);
                    const d = res.value;
                    if (res.stale) {
                        currentEl.textContent = 'Παλαιότερη πρόγνωση — δεν προβάλλεται ως τρέχουσα.';
                        return;
                    }
                    const rain0 = d.daily?.precipitation_probability_max?.[0] ?? '—';
                    currentEl.textContent = `Θερμοκρασία: ${d.current.temperature_2m} °C · Άνεμος: ${d.current.wind_speed_10m} km/h · Πιθ. βροχής: ${rain0}% (ώρα μοντέλου ${d.current.time.replace('T', ' ')})`;

                    if (fullMode && Array.isArray(d.daily?.time)) {
                        const list = createEl('ul', 'chronicle-list');
                        d.daily.time.forEach((dayK, idx) => {
                            const tMin = d.daily.temperature_2m_min[idx];
                            const tMax = d.daily.temperature_2m_max[idx];
                            const pRain = d.daily.precipitation_probability_max[idx];
                            const li = document.createElement('li');
                            li.append(createEl('span', '', formatGreekDate(dayK, true)));
                            li.append(createEl('span', 'chronicle-value', `${tMin}° / ${tMax}°C · ${pRain ?? '—'}% βροχή`));
                            list.append(li);
                        });
                        card.append(list);
                    }
                } catch (e) {
                    currentEl.textContent = 'Προσωρινά μη διαθέσιμη πρόγνωση.';
                }
            });
            await Promise.all(jobs);
        }

        const placeSel = qs('#kairosPlaceSelect');
        const placeBtn = qs('#kairosPlaceBtn');
        const placeOut = qs('#kairosPlaceOut');
        if (placeSel && placeOut && window.ATHOS_PLACES?.places) {
            if (!placeSel.options.length) {
                window.ATHOS_PLACES.places.forEach((pl) => placeSel.append(new Option(pl.name, pl.id)));
            }
            const loadPlaceWeather = async () => {
                const pl = window.ATHOS_PLACES.places.find((x) => x.id === placeSel.value) || window.ATHOS_PLACES.places[0];
                if (!pl) return;
                placeOut.replaceChildren(createEl('p', 'live-note', `Ανάκτηση πρόγνωσης για ${pl.name}…`));
                try {
                    const res = await fetchPointWeather({ lat: pl.lat.toFixed(2), lon: pl.lon.toFixed(2) }, true);
                    const d = res.value;
                    placeOut.replaceChildren();
                    if (res.stale) {
                        placeOut.append(createEl('p', 'live-note', 'Παλαιότερη πρόγνωση — ελέγξτε ξανά όταν είστε online.'));
                        return;
                    }
                    placeOut.append(createEl('p', 'fast-main', `${pl.name}: ${d.current.temperature_2m} °C · Άνεμος ${d.current.wind_speed_10m} km/h (ενημέρωση ${d.current.time.replace('T', ' ')})`));
                    if (Array.isArray(d.daily?.time)) {
                        const ul = createEl('ul', 'chronicle-list');
                        d.daily.time.forEach((dk, idx) => {
                            const li = document.createElement('li');
                            li.append(createEl('span', '', formatGreekDate(dk, true)), createEl('span', 'chronicle-value', `${d.daily.temperature_2m_min[idx]}° / ${d.daily.temperature_2m_max[idx]}°C · ${d.daily.precipitation_probability_max[idx] ?? '—'}%`));
                            ul.append(li);
                        });
                        placeOut.append(ul);
                    }
                } catch (e) {
                    placeOut.replaceChildren(createEl('p', 'live-note', 'Η πρόγνωση για τη Μονή δεν είναι προσωρινά διαθέσιμη.'));
                }
            };
            placeSel.onchange = loadPlaceWeather;
            if (placeBtn) placeBtn.onclick = loadPlaceWeather;
            loadPlaceWeather();
        }
    }

    // ===== ICS Calendar Export =====
    function downloadDayIcs(civilKey, calendarKind, titleText, fastText) {
        const dateCompact = civilKey.replace(/-/g, '');
        const nextCompact = shiftCivilKey(civilKey, 1).replace(/-/g, '');
        const label = calendarKind === 'old' ? 'Παλαιό Αγιορείτικο Ημερολόγιο' : 'Νέο Εκκλησιαστικό Ημερολόγιο';
        const oldK = civilToJulianKey(civilKey);
        const desc = `${label} | Πολιτική ημ/νία: ${civilKey} | Παλαιό: ${oldK}${fastText ? ' | ' + fastText : ''}`;
        const ics = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//Agioritiko Proskynima//Orthodox Calendar//EL',
            'CALSCALE:GREGORIAN',
            'BEGIN:VEVENT',
            `UID:athos-${calendarKind}-${dateCompact}@fyleas.github.io`,
            `DTSTART;VALUE=DATE:${dateCompact}`,
            `DTEND;VALUE=DATE:${nextCompact}`,
            `SUMMARY:${(titleText || label).replace(/\r?\n/g, ' ')}`,
            `DESCRIPTION:${desc.replace(/\r?\n/g, ' ')}`,
            'END:VEVENT',
            'END:VCALENDAR'
        ].join('\r\n');
        const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `athos-${calendarKind}-${civilKey}.ics`;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    }

    // ===== Home Page Live Hub & Shared Day Loader =====
    let activeAbort = null;
    let activeSeq = 0;
    let lastLoadedDual = { key: '', old: null, new: null };

    async function loadDualDayCards(civilKey) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(civilKey) || civilKey < '1925-01-01' || civilKey > '2099-12-31') return;
        const oldCard = qs('#oldDayCard');
        const newCard = qs('#newDayCard');
        if (!oldCard && !newCard) return;

        if (activeAbort) activeAbort.abort();
        activeAbort = new AbortController();
        const signal = activeAbort.signal;
        const seq = ++activeSeq;
        lastLoadedDual = { key: civilKey, old: null, new: null };

        setText('liveDayStatus', `Ανάκτηση στοιχείων για ${formatGreekDate(civilKey, true)}…`);
        if (oldCard && oldCard.querySelector('[data-day-source]')) oldCard.querySelector('[data-day-source]').textContent = 'Ανάκτηση δεδομένων…';
        if (newCard && newCard.querySelector('[data-day-source]')) newCard.querySelector('[data-day-source]').textContent = 'Ανάκτηση δεδομένων…';

        const jobs = [
            ['old', oldCard],
            ['new', newCard]
        ].map(async ([kind, card]) => {
            if (!card) return true;
            try {
                const res = await fetchDayWithFallback(civilKey, kind, signal);
                if (seq !== activeSeq) return false;
                lastLoadedDual[kind] = res;
                renderDayCard(card, civilKey, kind, res);
                return true;
            } catch (err) {
                if (signal.aborted || seq !== activeSeq) return false;
                lastLoadedDual[kind] = null;
                renderDayCard(card, civilKey, kind, null);
                return false;
            }
        });

        const ok = await Promise.all(jobs);
        if (seq === activeSeq) {
            setText('liveDayStatus', ok.every(Boolean)
                ? `Προβολή για ${formatGreekDate(civilKey, true)}`
                : 'Ορισμένα δεδομένα δεν είναι προσωρινά διαθέσιμα.');
        }
    }

    // ===== Full Monthly Interactive Calendar (/imerologio/) =====
    function initMonthlyCalendar() {
        const grid = qs('#monthGrid');
        if (!grid) return;

        const dateInput = qs('#calDateInput');
        const prevBtn = qs('#calPrevMonth');
        const nextBtn = qs('#calNextMonth');
        const todayBtn = qs('#calTodayBtn');
        const printBtn = qs('#calPrintBtn');
        const icsBtn = qs('#calIcsBtn');
        const monthHeading = qs('#calMonthHeading');
        const fastFilter = qs('#calFastFilter');
        const calButtons = Array.from(document.querySelectorAll('[data-cal-mode]'));

        let calMode = AthosContext.getCal() === 'new' ? 'new' : 'old';
        let selectedCivil = AthosContext.getDate();
        let viewYear = parseKey(selectedCivil).y;
        let viewMonth = parseKey(selectedCivil).m;
        let monthOcmaCache = null;

        function syncShareUrl(push) {
            setSharedContext({ date: selectedCivil, calendar: calMode, explicitDate: true }, { push: Boolean(push) });
        }

        function syncModeButtons() {
            calButtons.forEach((btn) => {
                const active = btn.dataset.calMode === calMode;
                btn.setAttribute('aria-pressed', active ? 'true' : 'false');
            });
        }

        async function renderMonthGrid() {
            const titleSuffix = calMode === 'old' ? ' (πολιτικό πλέγμα · ένδειξη Παλαιού)' : ' (Νέο Εκκλησιαστικό)';
            setText(monthHeading, `${MONTHS_NOM[viewMonth - 1]} ${viewYear}${titleSuffix}`);

            const daysInMonth = new Date(Date.UTC(viewYear, viewMonth, 0)).getUTCDate();
            const firstDow = (new Date(Date.UTC(viewYear, viewMonth - 1, 1)).getUTCDay() + 6) % 7;
            const todayCivil = athensDateKey(new Date());
            const filterVal = fastFilter ? fastFilter.value : 'all';
            const diffStatsEl = qs('#calDiffStats');

            const monthStartK = makeKey(viewYear, viewMonth, 1);
            const monthEndK = makeKey(viewYear, viewMonth, daysInMonth);
            const personalByDate = new Map();
            if (window.AthosPersonalCalendar) {
                window.AthosPersonalCalendar.getOccurrencesInRange(monthStartK, monthEndK, {}).forEach((ev) => {
                    if (!personalByDate.has(ev.occurrenceDate)) personalByDate.set(ev.occurrenceDate, []);
                    personalByDate.get(ev.occurrenceDate).push(ev);
                });
            }

            const persSummaryBox = qs('#calPersonalOverlay');
            if (persSummaryBox && window.AthosPersonalCalendar) {
                const selEvs = personalByDate.get(selectedCivil) || [];
                persSummaryBox.replaceChildren();
                const hdr = createEl('span', 'hub-card-kicker', `Προσωπικό Ημερολόγιο · ${formatGreekDate(selectedCivil, true)} (σταθερή πολιτική ημερομηνία)`);
                persSummaryBox.append(hdr);
                if (!selEvs.length) {
                    persSummaryBox.append(createEl('p', 'live-note', 'Καμία προσωπική καταχώριση για αυτήν την ημέρα.'));
                } else {
                    selEvs.forEach((ev) => {
                        const rowP = createEl('p', 'fast-main', `${ev.allDay ? 'Ολοήμερο' : `${ev.startTime}–${ev.endTime}`} · ${ev.title} (${ev.categoryLabel})`);
                        rowP.style.borderLeft = `4px solid ${ev.color}`;
                        rowP.style.paddingLeft = '0.5rem';
                        persSummaryBox.append(rowP);
                    });
                }
                const manageA = createEl('a', 'control-btn mini-save-btn', 'Διαχείριση στο Προσωπικό Ημερολόγιο →');
                manageA.href = relToRoot('proskynitari/index.html#wsPersonalCalApp');
                manageA.style.marginTop = '0.45rem';
                persSummaryBox.append(manageA);
            }

            let yearMap = null;
            let orthoByCivil = null;
            let fastDiffCount = 0;
            let feastDiffCount = 0;

            const ocmaPromise = (viewYear >= 1925 && viewYear <= 2099)
                ? (async () => {
                    try {
                        const ySample = makeKey(viewYear, viewMonth, 15);
                        const lookupYr = parseKey(calMode === 'old' ? civilToJulianKey(ySample) : ySample).y;
                        const ocmaRes = await fetchOcmaYear(lookupYr, calMode, ySample, null);
                        let merged = ocmaRes.value;
                        if (viewMonth === 1 && calMode === 'old' && viewYear - 1 >= 1925) {
                            const prevSample = makeKey(viewYear, 1, 1);
                            const prevLookupYr = parseKey(civilToJulianKey(prevSample)).y;
                            if (prevLookupYr !== lookupYr) {
                                try {
                                    const prevRes = await fetchOcmaYear(prevLookupYr, 'old', prevSample, null);
                                    if (prevRes?.value?.[prevLookupYr]) {
                                        merged = Object.assign({}, merged, { [prevLookupYr]: prevRes.value[prevLookupYr] });
                                    }
                                } catch (e) {}
                            }
                        }
                        return merged;
                    } catch (e) { return null; }
                })()
                : Promise.resolve(null);

            const orthoPromise = (async () => {
                try {
                    const [newRes, oldRes] = await Promise.all([
                        fetchOrthocalMonth(viewYear, viewMonth, 'new', null),
                        fetchOrthocalMonth(viewYear, viewMonth, 'old', null)
                    ]);
                    const byJdn = new Map(oldRes.value.map((x) => [x.julian_day_number, x]));
                    const map = new Map();
                    newRes.value.forEach((nRow) => {
                        const oRow = byJdn.get(nRow.julian_day_number);
                        if (oRow) {
                            const cKey = makeKey(nRow.year, nRow.month, nRow.day);
                            const fDiff = nRow.fast_level !== oRow.fast_level || nRow.fast_exception !== oRow.fast_exception;
                            const sDiff = (nRow.summary_title || '') !== (oRow.summary_title || '');
                            if (fDiff) fastDiffCount++;
                            if (sDiff) feastDiffCount++;
                            map.set(cKey, { newRow: nRow, oldRow: oRow, fDiff, sDiff });
                        }
                    });
                    return map;
                } catch (e) { return null; }
            })();

            [yearMap, orthoByCivil] = await Promise.all([ocmaPromise, orthoPromise]);
            monthOcmaCache = yearMap;

            if (diffStatsEl) {
                diffStatsEl.textContent = orthoByCivil
                    ? `Σύγκριση μήνα: ${daysInMonth} ημέρες · διαφορετική ένδειξη νηστείας: ${fastDiffCount} ημέρες · διαφορετική κύρια εορτή: ${feastDiffCount} ημέρες.`
                    : 'Σύγκριση διαφοράς ημερολογίων προσωρινά μη διαθέσιμη.';
            }

            const existingPersonal = new Map();
            if (window.AthosPersonalCalendar) {
                window.AthosPersonalCalendar.getOccurrencesInRange(monthStartK, monthEndK, {}).forEach((ev) => {
                    if (!existingPersonal.has(ev.occurrenceDate)) existingPersonal.set(ev.occurrenceDate, []);
                    existingPersonal.get(ev.occurrenceDate).push(ev);
                });
            }

            grid.replaceChildren();
            for (let i = 0; i < firstDow; i++) {
                grid.append(createEl('div', 'cal-cell cal-empty', ''));
            }

            for (let d = 1; d <= daysInMonth; d++) {
                const cKey = makeKey(viewYear, viewMonth, d);
                const oKey = civilToJulianKey(cKey);
                const oParts = parseKey(oKey);
                const row = yearMap ? rowForOcma(yearMap, cKey, calMode) : null;
                const orthoPair = orthoByCivil ? orthoByCivil.get(cKey) : null;
                const levelCode = row ? String(row.fasting_laymen_index || '') : '';
                const levelMeta = OCMA_LEVEL_META[levelCode];
                const isSun = new Date(Date.UTC(viewYear, viewMonth - 1, d)).getUTCDay() === 0;
                const dayPersonal = existingPersonal.get(cKey) || [];

                const matches = filterVal === 'all'
                    || (filterVal === 'sunday' && isSun)
                    || (filterVal === 'fast-diff' && Boolean(orthoPair?.fDiff))
                    || (filterVal === 'feast-diff' && Boolean(orthoPair?.sDiff))
                    || (levelMeta && levelMeta.cls === filterVal);

                const extraCls = (orthoPair?.fDiff ? ' has-diff' : '')
                    + (cKey === todayCivil ? ' is-today' : '')
                    + (cKey === selectedCivil ? ' is-selected' : '')
                    + (matches ? '' : ' is-dimmed');

                const btn = createEl('button', 'cal-cell' + (levelMeta ? ` ${levelMeta.cls}` : '') + extraCls);
                btn.type = 'button';
                btn.dataset.civil = cKey;
                btn.setAttribute('aria-pressed', cKey === selectedCivil ? 'true' : 'false');
                btn.setAttribute('aria-label', `${formatGreekDate(cKey, true)}, Παλαιό ${formatGreekDate(oKey, false)}${levelMeta ? ', ' + levelMeta.label : ''}${orthoPair?.fDiff ? ', διαφορετική ένδειξη νηστείας Παλαιού–Νέου' : ''}${dayPersonal.length ? `, ${dayPersonal.length} προσωπικές καταχωρίσεις` : ''}`);

                const topRow = createEl('span', 'cal-day-top');
                topRow.append(createEl('strong', 'cal-day-num', String(d)));
                topRow.append(createEl('span', 'cal-day-old', `${oParts.d}/${oParts.m}`));
                btn.append(topRow);

                if (levelMeta) {
                    btn.append(createEl('span', 'cal-day-fast', levelMeta.label));
                }
                if (dayPersonal.length) {
                    const pChip = createEl('span', 'ws-cal-chip', `${dayPersonal[0].title}${dayPersonal.length > 1 ? ` (+${dayPersonal.length - 1})` : ''}`);
                    pChip.style.borderLeftColor = dayPersonal[0].color || '#b99a58';
                    btn.append(pChip);
                }

                btn.addEventListener('click', () => {
                    selectedCivil = cKey;
                    if (dateInput) dateInput.value = cKey;
                    syncShareUrl(true);
                    renderMonthGrid();
                    loadDualDayCards(cKey);
                    if (window.innerWidth <= 820) {
                        const target = qs('#oldDayCard') || qs('#liveDayStatus');
                        target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }
                });
                grid.append(btn);
            }
        }

        if (dateInput) {
            dateInput.value = selectedCivil;
            dateInput.addEventListener('change', (e) => {
                if (!isValidDateKey(e.target.value)) return;
                selectedCivil = e.target.value;
                const p = parseKey(selectedCivil);
                viewYear = p.y;
                viewMonth = p.m;
                syncShareUrl(true);
                renderMonthGrid();
                loadDualDayCards(selectedCivil);
            });
        }

        if (prevBtn) {
            prevBtn.addEventListener('click', () => {
                viewMonth--;
                if (viewMonth < 1) { viewMonth = 12; viewYear--; }
                if (viewYear < 1925) { viewYear = 1925; viewMonth = 1; }
                renderMonthGrid();
            });
        }

        if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                viewMonth++;
                if (viewMonth > 12) { viewMonth = 1; viewYear++; }
                if (viewYear > 2099) { viewYear = 2099; viewMonth = 12; }
                renderMonthGrid();
            });
        }

        if (todayBtn) {
            todayBtn.addEventListener('click', () => {
                selectedCivil = athensDateKey(new Date());
                const p = parseKey(selectedCivil);
                viewYear = p.y;
                viewMonth = p.m;
                if (dateInput) dateInput.value = selectedCivil;
                syncShareUrl(true);
                renderMonthGrid();
                loadDualDayCards(selectedCivil);
            });
        }

        const calSubFn = (st) => {
            const nextC = st.calendar === 'new' ? 'new' : 'old';
            if (st.date === selectedCivil && nextC === calMode) return;
            selectedCivil = st.date;
            calMode = nextC;
            const p = parseKey(selectedCivil);
            viewYear = p.y;
            viewMonth = p.m;
            if (dateInput) dateInput.value = selectedCivil;
            syncModeButtons();
            renderMonthGrid();
            loadDualDayCards(selectedCivil);
        };
        contextSubscribers.add(calSubFn);
        liveUnsubs.push(() => contextSubscribers.delete(calSubFn));

        if (fastFilter) {
            fastFilter.addEventListener('change', renderMonthGrid);
        }

        calButtons.forEach((btn) => {
            btn.addEventListener('click', () => {
                calMode = btn.dataset.calMode;
                syncModeButtons();
                setSharedContext({ calendar: calMode }, { persistPref: true });
                syncShareUrl(false);
                renderMonthGrid();
            });
        });

        if (printBtn) {
            printBtn.addEventListener('click', () => window.print());
        }

        if (icsBtn) {
            icsBtn.addEventListener('click', () => {
                const oldS = qs('#oldDayCard [data-day-saints] li')?.textContent || 'Παλαιό Ημερολόγιο';
                const oldF = qs('#oldDayCard .fast-main')?.textContent || '';
                const newS = qs('#newDayCard [data-day-saints] li')?.textContent || 'Νέο Ημερολόγιο';
                const newF = qs('#newDayCard .fast-main')?.textContent || '';
                const fold = (line) => {
                    const enc = new TextEncoder();
                    let out = ''; let len = 0;
                    for (const ch of line) {
                        const n = enc.encode(ch).length;
                        if (len + n > 75) { out += '\r\n '; len = 1; }
                        out += ch; len += n;
                    }
                    return out;
                };
                const escIcs = (s) => String(s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
                const d1 = selectedCivil.replace(/-/g, '');
                const d2 = shiftCivilKey(selectedCivil, 1).replace(/-/g, '');
                const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
                const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Agioritiko Proskynima//Dual Calendar//EL', 'CALSCALE:GREGORIAN'];
                [['old', `Παλαιό (${civilToJulianKey(selectedCivil)}): ${oldS}`, oldF], ['new', `Νέο (${selectedCivil}): ${newS}`, newF]].forEach(([cal, sum, f]) => {
                    lines.push('BEGIN:VEVENT', `UID:athos-${cal}-${d1}@fyleas.github.io`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d1}`, `DTEND;VALUE=DATE:${d2}`, `SUMMARY:${escIcs(sum)}`, `DESCRIPTION:${escIcs(f || 'Εκκλησιαστικό ημερολόγιο (όχι επίσημο αγιορείτικο τυπικό)')}`, 'END:VEVENT');
                });
                lines.push('END:VCALENDAR');
                const blob = new Blob([lines.map(fold).join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' });
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = `athos-calendars-${selectedCivil}.ics`;
                document.body.append(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(a.href), 1500);
            });
        }

        const shareBtn = qs('#calShareBtn');
        if (shareBtn) {
            shareBtn.addEventListener('click', async () => {
                syncShareUrl(false);
                const label = formatGreekDate(selectedCivil, false);
                if (navigator.share) {
                    try {
                        await navigator.share({ title: `Εορτολόγιο ${label}`, url: window.location.href });
                        setText('liveDayStatus', `Κοινοποιήθηκε η ημέρα ${label}.`);
                        return;
                    } catch (e) {}
                }
                try {
                    await navigator.clipboard.writeText(window.location.href);
                    setText('liveDayStatus', `Αντιγράφηκε σύνδεσμος για ${label}.`);
                } catch (e) {
                    setText('liveDayStatus', 'Αντιγράψτε τη διεύθυνση από τη γραμμή του browser.');
                }
            });
        }

        syncModeButtons();
        window.addEventListener('athos:calendar-updated', renderMonthGrid, liveAbort ? { signal: liveAbort.signal } : undefined);
        renderMonthGrid();
        loadDualDayCards(selectedCivil);
    }

    // ===== Readings Page (/imerologio/anagnosmata/) + Patristic Text Archive (CC BY 4.0) =====
    const USFM_TO_PTA = {
        GEN: 'Gen', EXO: 'Exod', LEV: 'Lev', NUM: 'Num', DEU: 'Deut',
        JOS: 'Josh', JDG: 'Judg', '1SA': '1Sam', '2SA': '2Sam',
        '1KI': '1Kgs', '2KI': '2Kgs', '1CH': '1Chr', '2CH': '2Chr',
        EZR: 'Ezra', '1ES': '1Esd', EST: 'Esth', JOB: 'Job', PSA: 'Ps',
        PRO: 'Prov', ECC: 'Eccl', SNG: 'Song', SOL: 'Song', WIS: 'Wis', SIR: 'Sir',
        ISA: 'Isa', JER: 'Jer', BAR: 'Bar', EZK: 'Ezek', EZE: 'Ezek', DAN: 'Dan',
        HOS: 'Hos', JOL: 'Joel', AMO: 'Amos', JON: 'Jonah', MIC: 'Mic',
        NAM: 'Nah', HAB: 'Hab', ZEP: 'Zeph', HAG: 'Hag', ZEC: 'Zech', MAL: 'Mal',
        TOB: 'Tob', '1MA': '1Macc', '2MA': '2Macc',
        MAT: 'Mt', MRK: 'Mk', LUK: 'Lk', JHN: 'Jn', ACT: 'Ac',
        ROM: 'Rm', '1CO': '1Co', '2CO': '2Co', GAL: 'Ga', EPH: 'Eph',
        PHP: 'Php', COL: 'Col', '1TH': '1Th', '2TH': '2Th', '1TI': '1Tm',
        '2TI': '2Tm', TIT: 'Tt', PHM: 'Phm', HEB: 'Heb', JAS: 'Jm',
        '1PE': '1Pe', '2PE': '2Pe', '1JN': '1Jn', REV: 'Rv'
    };

    const PTA_AVAILABLE_BOOKS = new Set([
        '1Chr', '1Co', '1Esd', '1Jn', '1Kgs', '1Macc', '1Pe', '1Sam', '1Th', '1Tm',
        '2Chr', '2Co', '2Kgs', '2Macc', '2Pe', '2Sam', '2Th', '2Tm', 'Ac', 'Amos',
        'Bar', 'Col', 'Dan', 'Deut', 'Eccl', 'Eph', 'Esth', 'Exod', 'Ezek', 'Ezra',
        'Ga', 'Gen', 'Hab', 'Hag', 'Heb', 'Hos', 'Isa', 'Jer', 'Jm', 'Jn', 'Job',
        'Joel', 'Jonah', 'Josh', 'Judg', 'Lev', 'Lk', 'Mal', 'Mic', 'Mk', 'Mt',
        'Nah', 'Num', 'Phm', 'Php', 'Prov', 'Ps', 'Rm', 'Rv', 'Sir', 'Song',
        'Tob', 'Tt', 'Wis', 'Zech', 'Zeph'
    ]);
    const ptaBookCache = new Map();

    async function loadPtaBook(bookCode, ptaBase) {
        if (!PTA_AVAILABLE_BOOKS.has(bookCode)) return [];
        if (ptaBookCache.has(bookCode)) return ptaBookCache.get(bookCode);
        const baseClean = ptaBase.endsWith('/') ? ptaBase : `${ptaBase}/`;
        const promise = fetch(`${baseClean}${bookCode}.json`, { credentials: 'omit' })
            .then((r) => (r.ok ? r.json() : []))
            .catch(() => []);
        ptaBookCache.set(bookCode, promise);
        return promise;
    }

    async function appendPtaReferences(card, readings, ptaBase, seq, getSeq, calKey, civilKey) {
        if (!ptaBase || !Array.isArray(readings) || !readings.length) return;
        const chapterVerses = new Map(); // bookCode -> Map<ch, Set<v>>
        readings.forEach((r) => {
            if (!Array.isArray(r.passage)) return;
            const svc = translateReadingSource(r.source, r.book);
            r.passage.forEach((v) => {
                const ptaBook = USFM_TO_PTA[v.book];
                if (!ptaBook || !PTA_AVAILABLE_BOOKS.has(ptaBook)) return;
                if (!chapterVerses.has(ptaBook)) chapterVerses.set(ptaBook, new Map());
                const chMap = chapterVerses.get(ptaBook);
                if (!chMap.has(v.chapter)) chMap.set(v.chapter, { verses: new Set(), svc });
                chMap.get(v.chapter).verses.add(Number(v.verse));
            });
        });
        if (!chapterVerses.size) return;

        const matches = [];
        const seen = new Set();
        await Promise.all(Array.from(chapterVerses.entries()).map(async ([bk, chMap]) => {
            const entries = await loadPtaBook(bk, ptaBase);
            entries.forEach((row) => {
                const slot = chMap.get(row.c);
                if (!slot) return;
                const qStart = Number(row.v);
                const qEnd = Number(row.e || row.v);
                let matched = false;
                for (let vv = qStart; vv <= qEnd; vv++) {
                    if (slot.verses.has(vv)) { matched = true; break; }
                }
                if (!matched) return;
                const dedup = `${row.a}|${row.w}|${row.u}|${row.c}:${row.v}`;
                if (seen.has(dedup)) return;
                seen.add(dedup);
                matches.push({ book: bk, svc: slot.svc, ...row });
            });
        }));

        if (seq !== getSeq() || !matches.length) return;
        const det = createEl('details', 'reading-detail pta-citations');
        const sum = document.createElement('summary');
        sum.textContent = `Πατερικές / αρχαίες βιβλικές αναφορές στην περικοπή (${matches.length})`;
        det.append(sum);

        const note = createEl('p', 'muted-sub', 'Βιβλικές παραπομπές από το Πατερικό Αρχείο Κειμένων — δεν συνιστούν αυτόματα πλήρη ερμηνεία της περικοπής.');
        note.style.marginTop = '0.45rem';
        det.append(note);

        const ul = createEl('ul', 'saints-list');
        ul.style.marginTop = '0.5rem';
        let shown = 0;
        const PAGE = 10;

        function renderMore() {
            const slice = matches.slice(shown, shown + PAGE);
            slice.forEach((m) => {
                const li = document.createElement('li');
                li.className = 'pta-cite-item';
                const a = document.createElement('a');
                a.href = m.u;
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
                const bkEl = PTA_BOOK_EL[m.book] || m.book;
                const vRange = m.e && m.e > m.v ? `${m.v}-${m.e}` : String(m.v);
                a.textContent = `${m.a}: ${m.w} (${bkEl} ${m.c}:${vRange}${m.ed ? ', έκδ. ' + m.ed : ''})`;
                li.append(a);
                /* Generic save removed — PTA references have direct links */
                ul.append(li);
            });
            shown += slice.length;
            moreBtn.hidden = shown >= matches.length;
            moreBtn.textContent = `Περισσότερες παραπομπές (${shown}/${matches.length})`;
        }

        const moreBtn = createEl('button', 'control-btn', '');
        moreBtn.type = 'button';
        moreBtn.style.marginTop = '0.55rem';
        moreBtn.addEventListener('click', renderMore);

        det.append(ul);
        det.append(moreBtn);
        renderMore();
        card.append(det);
    }

    function initReadingsPage() {
        const container = qs('#readingsContainer');
        if (!container) return;

        const dateInput = qs('#readDateInput');
        const prevBtn = qs('#readPrevBtn');
        const nextBtn = qs('#readNextBtn');
        const todayBtn = qs('#readTodayBtn');
        const ptaBase = container.dataset.ptaBase || '';
        let currentKey = AthosContext.getDate();
        let readAbort = null;
        let readSeq = 0;

        async function loadReadings(civilKey, pushUrl) {
            if (!isValidDateKey(civilKey)) return;
            currentKey = civilKey;
            if (dateInput) dateInput.value = civilKey;
            if (pushUrl !== false) {
                setSharedContext({ date: civilKey, explicitDate: true }, { push: pushUrl === 'push' });
            }
            setText('readDayHeader', `${formatGreekDate(civilKey, true)} · Παλαιό: ${formatGreekDate(civilToJulianKey(civilKey), false)}`);
            container.replaceChildren(createEl('p', 'status-msg', 'Ανάκτηση αναγνωσμάτων…'));

            if (readAbort) readAbort.abort();
            readAbort = new AbortController();
            const seq = ++readSeq;

            const order = AthosContext.getCal() === 'new'
                ? [{ cal: 'new', title: 'Νέο · Εκκλησιαστικό (Ελλάδος)' }, { cal: 'old', title: 'Παλαιό · Ιουλιανό (Αγιορείτικο)' }]
                : [{ cal: 'old', title: 'Παλαιό · Ιουλιανό (Αγιορείτικο)' }, { cal: 'new', title: 'Νέο · Εκκλησιαστικό (Ελλάδος)' }];

            const jobs = order.map(async ({ cal, title }) => {
                const card = createEl('article', `info-card readings-cal-card${cal === 'old' ? ' priority-old' : ''}`);
                card.append(createEl('p', 'hero-kicker', title));
                card.append(createEl('h2', '', cal === 'old' ? formatGreekDate(civilToJulianKey(civilKey), false) : formatGreekDate(civilKey, false)));
                try {
                    const entry = await fetchOrthocalDay(civilKey, cal, readAbort.signal);
                    if (seq !== readSeq) return card;
                    const d = entry.value;
                    const grTitle = translateLiturgicalTitle(d.summary_title);
                    const eoList = getGreekEortologioEntries(civilKey, cal, d.pascha_distance);
                    if (grTitle || eoList.length) {
                        card.append(createEl('p', 'fast-main', grTitle || eoList[0]));
                    }
                    if (Array.isArray(d.readings) && d.readings.length) {
                        d.readings.forEach((r, rIdx) => {
                            const det = createEl('details', 'reading-detail');
                            const sum = document.createElement('summary');
                            const src = translateReadingSource(r.source, r.book);
                            const refGr = translateReadingRef(r.display || r.short_display || '');
                            sum.textContent = `${src} — ${refGr}`;
                            det.append(sum);
                            if (Array.isArray(r.passage) && r.passage.length) {
                                const text = r.passage.map((v) => `${v.verse}. ${v.content}`).join(' ');
                                const p = createEl('p', 'reading-passage', text);
                                p.lang = 'en';
                                det.append(p);
                            }
                            /* Generic save removed — readings auto-checkpoint on view */
                            card.append(det);
                        });
                        appendPtaReferences(card, d.readings, ptaBase, seq, () => readSeq, cal, civilKey);
                    } else {
                        card.append(createEl('p', 'muted-sub', 'Δεν διατίθενται περικοπές για αυτή την ημερομηνία.'));
                    }
                } catch (err) {
                    if (!readAbort.signal.aborted) {
                        card.append(createEl('p', 'muted-sub', 'Τα αναγνώσματα δεν είναι διαθέσιμα αυτή τη στιγμή.'));
                    }
                }
                return card;
            });

            const cards = await Promise.all(jobs);
            if (seq === readSeq) {
                container.replaceChildren(...cards);
                window.AthosCompanion?.refresh?.();
            }
        }

        const fontBtn = qs('#readFontCtrl');
        if (fontBtn) {
            let big = false;
            fontBtn.addEventListener('click', () => {
                big = !big;
                container.classList.toggle('large-reading-text', big);
                fontBtn.textContent = big ? 'Κανονική γραμματοσειρά' : 'Μεγαλύτερη γραμματοσειρά';
            });
        }

        if (dateInput) dateInput.addEventListener('change', (e) => isValidDateKey(e.target.value) && loadReadings(e.target.value, 'push'));
        if (prevBtn) prevBtn.addEventListener('click', () => loadReadings(shiftCivilKey(currentKey, -1), 'push'));
        if (nextBtn) nextBtn.addEventListener('click', () => loadReadings(shiftCivilKey(currentKey, 1), 'push'));
        if (todayBtn) todayBtn.addEventListener('click', () => loadReadings(athensDateKey(new Date()), 'push'));

        const readSubFn = (st) => {
            if (st.date !== currentKey) loadReadings(st.date, false);
        };
        contextSubscribers.add(readSubFn);
        liveUnsubs.push(() => contextSubscribers.delete(readSubFn));

        loadReadings(currentKey, false);
    }

    // ===== Fasting Periods Dynamic Dates (/imerologio/nisteies/) =====
    function initNisteiesPeriods() {
        const list = qs('#dynamicFastingPeriods');
        if (!list) return;
        const yr = parseKey(athensDateKey(new Date())).y;
        const pascha = orthodoxPaschaCivil(yr);
        const apStart = shiftCivilKey(pascha, 57);
        const apNewEnd = makeKey(yr, 6, 28);
        const apOldEnd = julianToCivilKey(makeKey(yr, 6, 28));
        const apNewText = apStart <= apNewEnd
            ? `${formatGreekDate(apStart, false)} – 28 Ιουνίου ${yr} (Νέο)`
            : 'Δεν τελείται (το Πάσχα έπεσε αργά) (Νέο)';
        const apOldText = apStart <= apOldEnd
            ? `${formatGreekDate(apStart, false)} – ${formatGreekDate(apOldEnd, false)} (Παλαιό, πολ. ημ/νία)`
            : 'Δεν τελείται (το Πάσχα έπεσε αργά) (Παλαιό)';
        const periods = [
            { name: 'Μεγάλη Τεσσαρακοστή', range: `${formatGreekDate(shiftCivilKey(pascha, -48), false)} – ${formatGreekDate(shiftCivilKey(pascha, -9), false)}` },
            { name: 'Μεγάλη Εβδομάδα', range: `${formatGreekDate(shiftCivilKey(pascha, -6), false)} – ${formatGreekDate(shiftCivilKey(pascha, -1), false)}` },
            { name: 'Νηστεία Αγίων Αποστόλων', range: `${apNewText} / ${apOldText}` },
            { name: 'Νηστεία Δεκαπενταυγούστου', range: `1–14 Αυγούστου ${yr} (Νέο) · 14–27 Αυγούστου ${yr} (Παλαιό, πολ. ημ/νία)` },
            { name: 'Νηστεία Χριστουγέννων', range: `15 Νοεμβρίου–24 Δεκεμβρίου (Νέο) · 28 Νοεμβρίου–6 Ιανουαρίου (Παλαιό, πολ. ημ/νία)` }
        ];
        list.replaceChildren();
        periods.forEach((p) => {
            const li = document.createElement('li');
            li.append(createEl('span', '', p.name));
            li.append(createEl('span', 'chronicle-value', p.range));
            list.append(li);
        });
    }

    // ===== Isolated Synaxarion.gr Widget (Click-to-load in Sandboxed Iframe) =====
    function initSynaxariWidget() {
        const container = qs('#synContainer');
        const dateInput = qs('#synDateInput');
        const showBtn = qs('#synShowBtn');
        const todayBtn = qs('#synTodayBtn');
        const statusEl = qs('#synStatus');
        if (!container || !dateInput) return;

        dateInput.value = AthosContext.getDate();

        function loadIsolatedSynaxari() {
            const val = dateInput.value;
            if (!dateInput.checkValidity() || !isValidDateKey(val)) {
                setText(statusEl, 'Επιλέξτε έγκυρη ημερομηνία (1925–2099).');
                return;
            }
            setSharedContext({ date: val, explicitDate: true }, { push: true });
            const { y, m, d } = parseKey(val);
            if (y < 1925 || y > 2099 || m < 1 || m > 12 || d < 1 || d > 31) return;

            const theme = document.documentElement.dataset.theme || 'byzantine-dark';
            const isLight = theme === 'parchment-light';
            const isHigh = theme === 'high-contrast';
            const reqWidth = Math.min(420, Math.max(260, Math.floor((container.clientWidth || 380) - 24)));

            const url = new URL('https://www.synaxarion.gr/sxtodaysaints.aspx');
            url.searchParams.set('ctlw', String(reqWidth));
            url.searchParams.set('saintd', String(d));
            url.searchParams.set('saintm', String(m));
            url.searchParams.set('sainty', String(y));
            url.searchParams.set('nextday', '0');

            const frame = document.createElement('iframe');
            frame.title = 'Αγιολόγιο Μεγάλου Συναξαριστή';
            frame.setAttribute('sandbox', 'allow-scripts allow-popups allow-popups-to-escape-sandbox');
            frame.referrerPolicy = 'no-referrer';
            frame.className = 'synaxari-frame';

            const bg = isLight ? '#f4ecd8' : (isHigh ? '#000000' : '#1b140f');
            const cardBg = isLight ? '#efe3c6' : (isHigh ? '#111111' : '#241b14');
            const headBg = isLight ? '#6b222a' : (isHigh ? '#4c1016' : '#531920');
            const fg = isLight ? '#231910' : '#f2e8d4';
            const gold = isLight ? '#7a5214' : '#e4cc8e';
            const linkCol = isLight ? '#6b222a' : '#f0d896';
            const mutedCol = isLight ? '#5a4a38' : '#c9b898';
            const borderCol = isLight ? 'rgba(130,96,42,0.45)' : 'rgba(212,179,108,0.36)';

            const frameCss = [
                `html,body{background:${bg} !important;color:${fg} !important;margin:0 !important;padding:12px !important;font-family:Georgia,'Times New Roman',serif !important;font-size:15px !important;line-height:1.6 !important;overflow-wrap:anywhere !important}`,
                `#pnlContainer{background:transparent !important;color:${fg} !important}`,
                `#tblContent,table{width:100% !important;max-width:100% !important;border-collapse:collapse !important;background:${cardBg} !important;border:1px solid ${borderCol} !important;border-radius:8px !important;overflow:hidden !important}`,
                `#tblContent tbody,#tblContent tr,#tblContent td,#tblContent th,#pnlContainer div,#pnlContainer p,#pnlContainer span,#pnlContainer center,#pnlContainer font{background-color:transparent !important;background-image:none !important;color:${fg} !important;border:none !important;border-bottom:1px solid ${borderCol} !important;font-family:inherit !important;font-size:14px !important;font-weight:normal !important;line-height:1.5 !important}`,
                `#tblContent td,#tblContent th{padding:7px 10px !important;text-align:center !important}`,
                `#tblContent tr:first-child td,#tblContent th{background:${headBg} !important;color:#f6ebd2 !important;font-weight:700 !important;font-size:15px !important;letter-spacing:0.05em !important;padding:12px !important}`,
                `#tblContent tr:first-child td *,#tblContent th *{color:#f6ebd2 !important;font-weight:700 !important;border:none !important}`,
                `#pnlContainer a,#pnlContainer a.rightPane,#pnlContainer a.rightPane:link,#pnlContainer a.rightPane:visited,#pnlContainer a.rightPane:active,#pnlContainer a font{color:${linkCol} !important;font-family:inherit !important;font-size:14.5px !important;font-weight:600 !important;text-decoration:underline !important;text-decoration-color:${borderCol} !important;text-underline-offset:3px !important}`,
                `#pnlContainer a:hover,#pnlContainer a.rightPane:hover{color:#ffffff !important;text-decoration-color:${linkCol} !important}`,
                `#pnlContainer b,#pnlContainer strong{color:${gold} !important;font-weight:700 !important;border:none !important}`,
                `#pnlContainer img{display:block !important;margin:6px auto !important;max-width:100% !important;height:auto !important;border:1px solid ${borderCol} !important;border-radius:6px !important;padding:3px !important;background:${bg} !important}`,
                `#tblContent tr:last-child td,#tblContent tr:last-child td *{color:${mutedCol} !important;font-size:12.5px !important;border-bottom:none !important}`
            ].join('');

            const safeSrc = url.href.replace(/&/g, '&amp;');
            frame.srcdoc = '<!doctype html><html lang="el"><head><meta charset="utf-8">'
                + '<meta name="viewport" content="width=device-width,initial-scale=1">'
                + '<meta name="referrer" content="no-referrer">'
                + '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src https://www.synaxarion.gr; style-src \'unsafe-inline\'; img-src https:; base-uri \'none\'; form-action \'none\'">'
                + '<style>' + frameCss + '</style>'
                + '</head><body>'
                + '<script src="' + safeSrc + '"><' + '/script></body></html>';

            container.replaceChildren(frame);
            setText(statusEl, `Προβολή Μεγάλου Συναξαριστή (Νέο Ημερολόγιο) για ${formatGreekDate(val, false)}.`);
        }

        if (showBtn) showBtn.addEventListener('click', loadIsolatedSynaxari);
        if (todayBtn) {
            todayBtn.addEventListener('click', () => {
                dateInput.value = athensDateKey(new Date());
                loadIsolatedSynaxari();
            });
        }
        const synSubFn = (st) => {
            if (dateInput && dateInput.value !== st.date) {
                dateInput.value = st.date;
                if (container.childElementCount) loadIsolatedSynaxari();
            }
        };
        contextSubscribers.add(synSubFn);
        liveUnsubs.push(() => contextSubscribers.delete(synSubFn));
    }

    // ===== Weekly Archive Spotlight (Deterministic Zero-Maintenance Rotation) =====
    function initArchiveHighlight() {
        const dataEl = qs('#archiveSpotlightData');
        const box = qs('#archiveSpotlight');
        const shuffleBtn = qs('#archiveShuffleBtn');
        if (!dataEl || !box) return;

        let manifest = null;
        try {
            manifest = JSON.parse(dataEl.textContent || 'null');
        } catch (e) {
            return;
        }
        if (!manifest || !Array.isArray(manifest.monasteries) || !manifest.monasteries.length) return;

        let offset = Math.floor(utcMidday(athensDateKey(new Date())).getTime() / (7 * DAY_MS));

        function drawSpotlight() {
            const moni = manifest.monasteries[offset % manifest.monasteries.length];
            const photo = Array.isArray(manifest.photos) && manifest.photos.length
                ? manifest.photos[offset % manifest.photos.length]
                : null;

            box.replaceChildren();
            const cardMoni = createEl('article', 'hub-card');
            cardMoni.append(createEl('span', 'hub-card-kicker', 'Καθίδρυμα · Από το Αρχείο μας'));
            const hMoni = document.createElement('h3');
            const aMoni = createEl('a', '', moni.name);
            aMoni.href = moni.href;
            hMoni.append(aMoni);
            cardMoni.append(hMoni);
            cardMoni.append(createEl('p', '', moni.desc));
            const ctaMoni = createEl('a', 'hub-card-link', 'Πληροφορίες & Επικοινωνία →');
            ctaMoni.href = moni.href;
            cardMoni.append(ctaMoni);
            box.append(cardMoni);

            if (photo) {
                const cardPhoto = createEl('article', 'hub-card archive-photo-card');
                cardPhoto.append(createEl('span', 'hub-card-kicker', 'Τεκμήριο Αρχείου · 577 Τεκμήρια'));
                const fig = document.createElement('figure');
                fig.className = 'archive-thumb-wrap';
                const img = document.createElement('img');
                img.src = photo.src;
                img.alt = photo.caption;
                img.loading = 'lazy';
                fig.append(img);
                cardPhoto.append(fig);
                cardPhoto.append(createEl('p', 'archive-caption', photo.caption));
                const ctaPhoto = createEl('a', 'hub-card-link', 'Όλο το Οδοιπορικό · 577 τεκμήρια αρχείου (φωτογραφίες, αγιογραφίες & χάρτες) →');
                ctaPhoto.href = photo.href;
                cardPhoto.append(ctaPhoto);
                box.append(cardPhoto);
            }
        }

        if (shuffleBtn) {
            shuffleBtn.addEventListener('click', () => {
                offset += 7;
                drawSpotlight();
            });
        }
        drawSpotlight();
    }

    // ===== 7. Liturgical Year Explorer & Julian/Civil Converter (/imerologio/kyklos/) =====
    function initLiturgicalCycle() {
        const grid = qs('#cycleGrid');
        if (!grid) return;

        const yearInput = qs('#cycleYearInput');
        const calSelect = qs('#cycleCalSelect');
        const calBaseHref = grid.dataset.calHref || relToRoot('imerologio/index.html');
        const todayCivil = athensDateKey(new Date());

        if (yearInput) yearInput.value = String(parseKey(todayCivil).y);

        function fixedStartEnd(yr, julianStartM, julianStartD, julianEndM, julianEndD, mode) {
            if (mode === 'old') {
                return {
                    start: julianToCivilKey(makeKey(yr, julianStartM, julianStartD)),
                    end: julianToCivilKey(makeKey(julianEndM < julianStartM ? yr + 1 : yr, julianEndM, julianEndD))
                };
            }
            return {
                start: makeKey(yr, julianStartM, julianStartD),
                end: makeKey(julianEndM < julianStartM ? yr + 1 : yr, julianEndM, julianEndD)
            };
        }

        function renderCycle() {
            const yr = Math.min(2099, Math.max(1925, Number(yearInput?.value) || parseKey(todayCivil).y));
            const rawSel = calSelect?.value || 'both';
            const modesToShow = rawSel === 'both' ? ['old', 'new'] : [rawSel === 'new' ? 'new' : 'old'];
            const pascha = orthodoxPaschaCivil(yr);

            const periods = [];
            modesToShow.forEach((mode) => {
                const nativity = fixedStartEnd(yr, 11, 15, 12, 24, mode);
                const dodeka = fixedStartEnd(yr, 12, 25, 1, 4, mode);
                const dormition = fixedStartEnd(yr, 8, 1, 8, 14, mode);
                const apEnd = mode === 'old' ? julianToCivilKey(makeKey(yr, 6, 28)) : makeKey(yr, 6, 28);
                const apStart = shiftCivilKey(pascha, 57);
                const apOmitted = apStart > apEnd;
                const apostlesRange = apOmitted
                    ? { start: null, end: null, rangeLabel: 'Δεν τελείται (το Πάσχα έπεσε αργά)' }
                    : { start: apStart, end: apEnd };
                const calBadge = mode === 'old' ? 'Παλαιό · Πολιτική ημ/νία' : 'Νέο Ημερολόγιο';

                if (modesToShow.length === 1 || mode === 'old') {
                    periods.push(
                        {
                            title: 'Αγία & Μεγάλη Τεσσαρακοστή',
                            cls: 'fast-strict',
                            calMode: mode,
                            calBadge: 'Κοινό Ορθόδοξο Πασχάλιο',
                            start: shiftCivilKey(pascha, -48),
                            end: shiftCivilKey(pascha, -9),
                            desc: 'Από την Καθαρά Δευτέρα έως την Παρασκευή προ του Λαζάρου (κοινό Ορθόδοξο Πασχάλιο).'
                        },
                        {
                            title: 'Μεγάλη Εβδομάδα',
                            cls: 'fast-xero',
                            calMode: mode,
                            calBadge: 'Κοινό Ορθόδοξο Πασχάλιο',
                            start: shiftCivilKey(pascha, -6),
                            end: shiftCivilKey(pascha, -1),
                            desc: 'Τα Άγια Πάθη του Κυρίου από τη Μεγάλη Δευτέρα έως το Μεγάλο Σάββατο.'
                        },
                        {
                            title: 'Διακαινήσιμος Εβδομάδα',
                            cls: 'fast-free',
                            calMode: mode,
                            calBadge: 'Κοινό Ορθόδοξο Πασχάλιο',
                            start: pascha,
                            end: shiftCivilKey(pascha, 6),
                            desc: 'Χαρμόσυνη εβδομάδα μετά το Άγιον Πάσχα με κατάλυση εις πάντα κατά το τυπικό.'
                        },
                        {
                            title: 'Πεντηκοστάριο (Πάσχα έως Αγ. Πάντων)',
                            cls: 'fast-wine',
                            calMode: mode,
                            calBadge: 'Κοινό Ορθόδοξο Πασχάλιο',
                            start: pascha,
                            end: shiftCivilKey(pascha, 56),
                            desc: 'Η περίοδος από το Άγιον Πάσχα έως την Κυριακή των Αγίων Πάντων.'
                        }
                    );
                }

                periods.push(
                    {
                        title: `Νηστεία Αγίων Αποστόλων (${mode === 'old' ? 'Π.Η.' : 'Ν.Η.'})`,
                        cls: 'fast-fish',
                        calMode: mode,
                        calBadge,
                        start: apostlesRange.start,
                        end: apostlesRange.end,
                        rangeLabel: apostlesRange.rangeLabel,
                        linkDate: apOmitted ? makeKey(yr, 6, 29) : apostlesRange.start,
                        desc: !apOmitted
                            ? 'Από τη Δευτέρα μετά των Αγίων Πάντων έως την παραμονή Πέτρου & Παύλου.'
                            : 'Κατά το τρέχον έτος το Πάσχα έπεσε αργά, οπότε η νηστεία δεν τελείται στο Νέο ημερολόγιο.'
                    },
                    {
                        title: `Νηστεία Δεκαπενταυγούστου (${mode === 'old' ? 'Π.Η.' : 'Ν.Η.'})`,
                        cls: 'fast-strict',
                        calMode: mode,
                        calBadge,
                        start: dormition.start,
                        end: dormition.end,
                        desc: 'Δεκαπενθήμερη περίοδος Παρακλήσεων έως την Κοίμηση της Θεοτόκου.'
                    },
                    {
                        title: `Νηστεία Χριστουγέννων (${mode === 'old' ? 'Π.Η.' : 'Ν.Η.'})`,
                        cls: 'fast-wine',
                        calMode: mode,
                        calBadge,
                        start: nativity.start,
                        end: nativity.end,
                        desc: 'Σαράντα ημέρες προετοιμασίας (15 Νοεμβρίου–24 Δεκεμβρίου κατά το επιλεγμένο ημερολόγιο).'
                    },
                    {
                        title: `Δωδεκαήμερο Χριστουγέννων–Θεοφανείων (${mode === 'old' ? 'Π.Η.' : 'Ν.Η.'})`,
                        cls: 'fast-free',
                        calMode: mode,
                        calBadge,
                        start: dodeka.start,
                        end: dodeka.end,
                        desc: 'Χριστούγεννα έως παραμονή Θεοφανείων (5 Ιανουαρίου παραμονή: αυστηρή νηστεία).'
                    }
                );
            });

            grid.replaceChildren();
            periods.forEach((p) => {
                const isNow = Boolean(p.start && p.end && todayCivil >= p.start && todayCivil <= p.end);
                const card = createEl('article', `hub-card ${p.cls}` + (isNow ? ' is-selected' : ''));
                card.append(createEl('span', 'hub-card-kicker', isNow ? `ΤΡΕΧΟΥΣΑ ΠΕΡΙΟΔΟΣ · ${p.calBadge}` : p.calBadge));
                card.append(createEl('h3', '', p.title));
                const rangeStr = p.rangeLabel
                    ? p.rangeLabel
                    : (p.start === p.end
                        ? formatGreekDate(p.start, false)
                        : `${formatGreekDate(p.start, false)} – ${formatGreekDate(p.end, false)}`);
                card.append(createEl('p', 'countdown-date', rangeStr));
                card.append(createEl('p', '', p.desc));
                const link = createEl('a', 'hub-card-link', 'Άνοιγμα στο Ημερολόγιο →');
                link.href = `${calBaseHref}?date=${p.linkDate || p.start || pascha}&calendar=${p.calMode || 'old'}`;
                card.append(link);
                grid.append(card);
            });
        }

        const convCivil = qs('#convCivilInput');
        const convOldOut = qs('#convOldOut');
        const convOld = qs('#convOldInput');
        const convCivilOut = qs('#convCivilOut');

        if (convCivil && convOldOut) {
            convCivil.value = todayCivil;
            const upd1 = () => {
                if (/^\d{4}-\d{2}-\d{2}$/.test(convCivil.value)) {
                    setText(convOldOut, `Παλαιό (Ιουλιανό): ${formatGreekDate(civilToJulianKey(convCivil.value), false)}`);
                }
            };
            convCivil.addEventListener('change', upd1);
            upd1();
        }
        if (convOld && convCivilOut) {
            convOld.value = civilToJulianKey(todayCivil);
            const upd2 = () => {
                if (/^\d{4}-\d{2}-\d{2}$/.test(convOld.value)) {
                    const civ = julianToCivilKey(convOld.value);
                    setText(convCivilOut, `Πολιτική ημερομηνία: ${formatGreekDate(civ, true)}`);
                }
            };
            convOld.addEventListener('change', upd2);
            upd2();
        }

        if (yearInput) yearInput.addEventListener('change', renderCycle);
        if (calSelect) calSelect.addEventListener('change', renderCycle);
        renderCycle();
    }

    // ===== 8. Educational Byzantine Clock Simulator (/ora-athonos/) =====
    function initByzantineSimulator() {
        const simDate = qs('#simDate');
        const simTime = qs('#simTime');
        const simOut = qs('#simOutput');
        if (!simDate || !simTime || !simOut || !window.SunCalc) return;

        const nowAthens = athensDateKey(new Date());
        simDate.value = sharedState.explicitDate ? AthosContext.getDate() : nowAthens;
        simTime.value = '20:00';

        function computeSim() {
            const k = simDate.value;
            const tVal = simTime.value;
            if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !/^\d{2}:\d{2}$/.test(tVal)) return;
            const [hh, mm] = tVal.split(':').map(Number);

            const midday = utcMidday(k);
            // Athens UTC offset on that date via Intl timeZoneName
            const offsetParts = new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'shortOffset' }).formatToParts(midday);
            const tzPart = offsetParts.find((x) => x.type === 'timeZoneName')?.value || 'GMT+2';
            const match = tzPart.match(/GMT([+-]\d+)/);
            const offsetHours = match ? parseInt(match[1], 10) : 2;
            const sign = offsetHours >= 0 ? `+${pad2(offsetHours)}` : `-${pad2(Math.abs(offsetHours))}`;
            const instant = new Date(`${k}T${pad2(hh)}:${pad2(mm)}:00${sign}:00`);

            const todayT = window.SunCalc.getTimes(midday, ATHOS_LAT, ATHOS_LON);
            const prevT = window.SunCalc.getTimes(utcMidday(shiftCivilKey(k, -1)), ATHOS_LAT, ATHOS_LON);
            const sunset = instant >= todayT.sunset ? todayT.sunset : prevT.sunset;
            const sunrise = instant >= todayT.sunrise ? todayT.sunrise : prevT.sunrise;

            const byzStr = formatClockSeconds((instant.getTime() - sunset.getTime()) / 1000, true);
            const ivirStr = formatClockSeconds((instant.getTime() - sunrise.getTime()) / 1000, true);

            simOut.replaceChildren();
            simOut.append(createEl('p', 'fast-main', `Επιλεγμένη στιγμή: ${formatGreekDate(k, true)}, ώρα Ελλάδος ${tVal}`));
            simOut.append(createEl('p', '', `Δύση στον Άθωνα: ${athensShortFmt.format(todayT.sunset)} · Ανατολή: ${athensShortFmt.format(todayT.sunrise)}`));
            simOut.append(createEl('p', 'clock-value', byzStr));
            simOut.append(createEl('p', 'clock-meta', `Βυζαντινή ώρα (Δύση = 12:00) · Σύστημα Ιβήρων (Ανατολή = 12:00): ${ivirStr}`));
        }

        document.querySelectorAll('[data-sim-preset]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const p = btn.dataset.simPreset;
                const yr = parseKey(nowAthens).y;
                simDate.value = p === 'today' ? nowAthens : `${yr}-${p}`;
                computeSim();
            });
        });
        simDate.addEventListener('change', computeSim);
        simTime.addEventListener('change', computeSim);
        computeSim();
    }

    // ===== 9. Local Pilgrimage Planner (/proskynima/) — Hardened P0 Fixes & Unified AthosPlan =====
    function initPilgrimagePlanner() {
        const container = qs('#pilgrimPlanner');
        if (!container) return;

        const STORAGE_KEY = PLAN_KEY;
        const arrival = qs('#planArrival');
        const departure = qs('#planDeparture');
        const summaryEl = qs('#planSummary');
        const pagerBox = qs('#planPager');
        const checks = Array.from(document.querySelectorAll('[data-plan-check]'));
        const monChecks = Array.from(document.querySelectorAll('[data-plan-moni]'));

        let lastRangeKey = '';
        let pageOffset = 0;
        let previewAbort = null;
        let previewSeq = 0;

        function ensureSelectedPlacesHost() {
            let host = qs('#planSelectedPlaces');
            if (!host && summaryEl?.parentElement) {
                const wrapCard = createEl('div', 'planner-card');
                const h = createEl('h2', 'section-title', 'Επιλεγμένες Μονές, Επικοινωνία & Χάρτης');
                h.style.fontSize = '1.3rem';
                const p = createEl('p', 'live-note', 'Μονές/Σκήτες που προσθέσατε από τον κατάλογο, την αναζήτηση ή τη λίστα παρακάτω — με άμεση επικοινωνία, χάρτη και offline ετοιμότητα.');
                host = createEl('div', 'hub-grid');
                host.id = 'planSelectedPlaces';
                host.style.marginTop = '0.85rem';
                wrapCard.append(h, p, host);
                summaryEl.parentElement.after(wrapCard);
            }
            return host;
        }

        function renderSelectedPlaces(state) {
            const host = ensureSelectedPlacesHost();
            if (!host) return;
            const places = (state.placeIds || []).map((id) => resolvePlaceRecord(id)).filter(Boolean);
            host.replaceChildren();
            if (!places.length) {
                host.append(createEl('p', 'live-note', 'Δεν έχετε προσθέσει ακόμη Μονές στο προσκύνημά σας. Πατήστε «+ Στο προσκύνημά μου» σε οποιαδήποτε Μονή ή επιλέξτε από τη λίστα παρακάτω.'));
                return;
            }
            places.forEach((pl, idx) => {
                const card = createEl('article', 'hub-card');
                card.append(createEl('span', 'hub-card-kicker', `${idx + 1}η Στάση · ${pl.rank || 'Άγιον Όρος'}`));
                const h3 = document.createElement('h3');
                const aMon = createEl('a', '', pl.name);
                aMon.href = relToRoot(pl.url);
                h3.append(aMon);
                card.append(h3);
                if (pl.desc) card.append(createEl('p', 'muted-sub', pl.desc));
                const contacts = [];
                if (pl.tel) contacts.push(`Τηλ: ${pl.tel}`);
                if (pl.email) contacts.push(`Email: ${pl.email}`);
                if (contacts.length) card.append(createEl('p', 'live-note', contacts.join(' · ')));

                const row = createEl('div', 'icon-toolbar');
                const Ico = window.AthosIcons;
                if (pl.tel) {
                    const telA = Ico
                        ? Ico.makeControl({ href: `tel:${pl.tel.replace(/\s+/g, '')}`, icon: 'phone', label: `Τηλέφωνο: ${pl.name} (${pl.tel})`, tooltip: `Κλήση: ${pl.tel}`, labeled: true, shortLabel: pl.tel })
                        : createEl('a', 'control-btn mini-save-btn', pl.tel);
                    if (!Ico) telA.href = `tel:${pl.tel.replace(/\s+/g, '')}`;
                    row.append(telA);
                }
                const mapUrl = relToRoot(`topothesia/index.html?place=${encodeURIComponent(pl.id)}#locationApp`);
                const mapA = Ico
                    ? Ico.makeControl({ href: mapUrl, icon: 'map-pin', label: `Προβολή στον χάρτη: ${pl.name}`, tooltip: 'Προβολή στον χάρτη' })
                    : createEl('a', 'control-btn mini-save-btn', 'Χάρτης');
                if (!Ico) mapA.href = mapUrl;
                row.append(mapA);
                const remBtn = Ico
                    ? Ico.makeControl({ icon: 'x', label: `Αφαίρεση από το πρόγραμμα: ${pl.name}`, tooltip: 'Αφαίρεση από τη λίστα' })
                    : createEl('button', 'control-btn mini-save-btn', 'Αφαίρεση');
                remBtn.type = 'button';
                remBtn.addEventListener('click', () => {
                    const res = window.AthosPlan.removePlace(pl.id);
                    if (res && !res.ok && summaryEl) {
                        summaryEl.textContent = res.error === 'login-required' ? 'Απαιτείται σύνδεση με Google για αποθήκευση.' : (res.error || 'Αποτυχία ενημέρωσης σχεδίου.');
                    }
                });
                row.append(remBtn);
                card.append(row);
                host.append(card);
            });
            const routeCard = createEl('article', 'hub-card');
            routeCard.append(createEl('span', 'hub-card-kicker', 'Επόμενο Βήμα Διαδρομής'));
            routeCard.append(createEl('h3', '', `Προβολή ${places.length} στάσεων στον Χάρτη & Πυξίδα`));
            routeCard.append(createEl('p', 'muted-sub', 'Δείτε ευθείες αποστάσεις, θαλάσσια πρόγνωση και λειτουργία επιτόπου στο Άγιον Όρος (με χειροκίνητη επιλογή ή GPS).'));
            const mapAll = createEl('a', 'btn-ecclesiastical', 'Άνοιγμα Χάρτη Προσκυνήματος →');
            mapAll.href = relToRoot('topothesia/index.html#locationApp');
            mapAll.style.marginTop = '0.5rem';
            routeCard.append(mapAll);
            host.append(routeCard);
        }

        function buildState() {
            const existing = readPlan();
            const checkedMonis = [];
            const checkedIds = [];
            monChecks.forEach((c) => {
                if (!c.checked) return;
                if (c.dataset.planMoni) checkedMonis.push(c.dataset.planMoni);
                const pid = c.dataset.planId || resolvePlaceRecord(c.dataset.planMoni)?.id;
                if (pid && !checkedIds.includes(pid)) checkedIds.push(pid);
            });
            return {
                arrival: arrival?.value || '',
                departure: departure?.value || '',
                checks: checks.filter((c) => c.checked).map((c) => c.dataset.planCheck),
                monis: checkedMonis,
                placeIds: checkedIds,
                itinerary: existing.itinerary || []
            };
        }

        function applyStateToCheckboxes(st) {
            const idSet = new Set(st.placeIds || []);
            const nameNorms = new Set((st.monis || []).map((m) => normPlaceToken(m)));
            checks.forEach((c) => { c.checked = (st.checks || []).includes(c.dataset.planCheck); });
            monChecks.forEach((c) => {
                const pid = c.dataset.planId || resolvePlaceRecord(c.dataset.planMoni)?.id;
                const nm = normPlaceToken(c.dataset.planMoni);
                c.checked = (pid && idSet.has(pid)) || (nm && nameNorms.has(nm));
            });
        }

        function saveState(persist) {
            const state = buildState();
            if (persist !== false) {
                const res = window.AthosPlan.setPlan(state);
                if (!res.ok) {
                    applyStateToCheckboxes(readPlan());
                    if (summaryEl) {
                        summaryEl.textContent = res.error === 'login-required'
                            ? 'Απαιτείται σύνδεση με Google για αποθήκευση του σχεδίου.'
                            : (res.error || 'Αποτυχία αποθήκευσης σχεδίου.');
                    }
                    return;
                }
            }
            updateSummary(state);
        }

        function updateSummary(state) {
            const box = qs('#planDailyPreview');
            renderSelectedPlaces(state);
            const validDates = isValidDateKey(state.arrival) && isValidDateKey(state.departure) && state.departure >= state.arrival;

            if (!validDates) {
                if (previewAbort) previewAbort.abort();
                previewSeq++;
                lastRangeKey = '';
                if (box) box.replaceChildren();
                if (pagerBox) pagerBox.replaceChildren();
                if (summaryEl) {
                    summaryEl.textContent = (state.arrival || state.departure)
                        ? 'Μη έγκυρο εύρος ημερομηνιών: ελέγξτε ότι η αναχώρηση είναι μετά ή ίση με την άφιξη (1925–2099).'
                        : 'Επιλέξτε έγκυρες ημερομηνίες άφιξης και αναχώρησης.';
                }
                return;
            }

            const totalDays = diffCivilDays(state.arrival, state.departure) + 1;
            const durTxt = `Διάρκεια: ${totalDays} ημέρες (${Math.max(0, totalDays - 1)} διανυκτερεύσεις)`;
            const selCount = Math.max(state.placeIds?.length || 0, state.monis?.length || 0);
            if (summaryEl) {
                summaryEl.textContent = `${durTxt} · Επιλεγμένες Μονές/Σκήτες: ${selCount} · Ολοκληρωμένα βήματα: ${state.checks.length}/${checks.length}. (Αποθηκεύεται τοπικά στον browser.)`;
            }

            const nextRangeKey = `${state.arrival}|${state.departure}`;
            if (nextRangeKey !== lastRangeKey) {
                lastRangeKey = nextRangeKey;
                pageOffset = 0;
                renderTripDailyPreview(state.arrival, state.departure, 0);
            }
        }

        async function renderTripDailyPreview(startKey, endKey, offset) {
            const box = qs('#planDailyPreview');
            if (!box || !isValidDateKey(startKey) || !isValidDateKey(endKey) || endKey < startKey) return;

            const totalDays = diffCivilDays(startKey, endKey) + 1;
            const startIdx = Math.max(0, Math.min(offset || 0, Math.max(0, totalDays - 1)));
            const pageLen = Math.min(14, totalDays - startIdx);
            pageOffset = startIdx;

            if (previewAbort) previewAbort.abort();
            previewAbort = new AbortController();
            const signal = previewAbort.signal;
            const seq = ++previewSeq;

            if (pagerBox) {
                pagerBox.replaceChildren();
                if (totalDays > 14) {
                    pagerBox.append(createEl('span', 'live-note', `Εμφάνιση ημερών ${startIdx + 1}–${startIdx + pageLen} από ${totalDays} (σελιδοποίηση ανά 14 ημέρες)`));
                    if (startIdx > 0) {
                        const prev = createEl('button', 'control-btn', '← Προηγούμενες 14');
                        prev.type = 'button';
                        prev.addEventListener('click', () => renderTripDailyPreview(startKey, endKey, Math.max(0, startIdx - 14)));
                        pagerBox.append(prev);
                    }
                    if (startIdx + pageLen < totalDays) {
                        const nxt = createEl('button', 'control-btn', 'Επόμενες 14 →');
                        nxt.type = 'button';
                        nxt.addEventListener('click', () => renderTripDailyPreview(startKey, endKey, startIdx + 14));
                        pagerBox.append(nxt);
                    }
                }
            }

            box.replaceChildren(createEl('p', 'status-msg', 'Ανάκτηση ημερήσιων στοιχείων ταξιδιού…'));

            const todayK = athensDateKey(new Date());
            let needWeather = false;
            const monthMap = new Map();
            const distinctMonths = new Set();
            for (let i = 0; i < pageLen; i++) {
                const cK = shiftCivilKey(startKey, startIdx + i);
                distinctMonths.add(cK.slice(0, 7));
                const hDiff = diffCivilDays(todayK, cK);
                if (hDiff >= 0 && hDiff <= 6) needWeather = true;
            }

            const curPlan = readPlan();
            const primaryPlace = (curPlan.placeIds || []).map((id) => resolvePlaceRecord(id)).find((p) => p && Number.isFinite(p.lat));
            const wxPt = primaryPlace ? { lat: primaryPlace.lat.toFixed(2), lon: primaryPlace.lon.toFixed(2), name: primaryPlace.name } : WEATHER_POINTS[0];
            let weatherDaily = null;

            await Promise.all([
                ...Array.from(distinctMonths).map(async (ym) => {
                    const [y, m] = ym.split('-').map(Number);
                    try {
                        const res = await fetchOrthocalMonth(y, m, 'old', signal);
                        res.value.forEach((r) => monthMap.set(r.julian_day_number, r));
                    } catch (e) {}
                }),
                (async () => {
                    if (!needWeather) return;
                    try {
                        const wRes = await fetchPointWeather(wxPt, true);
                        if (!wRes.stale && Array.isArray(wRes.value?.daily?.time)) {
                            weatherDaily = wRes.value.daily;
                        }
                    } catch (e) {}
                })()
            ]);

            if (seq !== previewSeq || signal.aborted) return;

            const frag = document.createDocumentFragment();
            for (let i = 0; i < pageLen; i++) {
                const dayNum = startIdx + i;
                const cKey = shiftCivilKey(startKey, dayNum);
                const oKey = civilToJulianKey(cKey);
                const { y, m, d } = parseKey(cKey);
                const jdn = gregorianToJdn(y, m, d);
                const ortho = monthMap.get(jdn);

                const card = createEl('article', 'hub-card');
                card.append(createEl('span', 'hub-card-kicker', `Ημέρα ${dayNum + 1} · Παλαιό: ${formatGreekDate(oKey, false)}`));
                const h3 = document.createElement('h3');
                const aDay = createEl('a', '', formatGreekDate(cKey, true));
                aDay.href = relToRoot(`imerologio/index.html?date=${cKey}&calendar=old`);
                h3.append(aDay);
                card.append(h3);

                if (window.SunCalc) {
                    const times = window.SunCalc.getTimes(utcMidday(cKey), ATHOS_LAT, ATHOS_LON);
                    card.append(createEl('p', 'muted-sub', `Ανατολή: ${athensShortFmt.format(times.sunrise)} · Δύση: ${athensShortFmt.format(times.sunset)}`));
                }
                const hDiff = diffCivilDays(todayK, cKey);
                if (hDiff >= 0 && hDiff <= 6) {
                    const wIdx = weatherDaily?.time?.indexOf(cKey) ?? -1;
                    if (wIdx >= 0) {
                        const tMin = weatherDaily.temperature_2m_min[wIdx];
                        const tMax = weatherDaily.temperature_2m_max[wIdx];
                        const pRain = weatherDaily.precipitation_probability_max[wIdx];
                        card.append(createEl('p', 'muted-sub', `Καιρός (${wxPt.name}): ${tMin}°/${tMax}°C · ${pRain ?? '—'}% βροχή`));
                    } else {
                        card.append(createEl('p', 'muted-sub', '7ήμερη πρόγνωση καιρού προσωρινά μη διαθέσιμη.'));
                    }
                } else {
                    card.append(createEl('p', 'muted-sub', 'Καιρός: Εκτός ορίζοντα 7ήμερης πρόγνωσης (ελέγξτε 1–7 ημέρες πριν την άφιξη).'));
                }

                if (ortho) {
                    card.append(createEl('p', 'fast-main', `${translateFast(ortho.fast_level_desc)} · ${translateFast(ortho.fast_exception_desc)}`));
                    const eoNames = getGreekEortologioEntries(cKey, 'old', ortho.pascha_distance);
                    const grTitle = translateLiturgicalTitle(ortho.summary_title) || eoNames[0];
                    if (grTitle) card.append(createEl('p', '', grTitle));
                } else {
                    const eoFallback = getGreekEortologioEntries(cKey, 'old', undefined);
                    if (eoFallback.length) card.append(createEl('p', 'fast-main', eoFallback[0]));
                    else card.append(createEl('p', 'muted-sub', 'Ημερήσιο εορτολόγιο Παλαιού ημερολογίου (μη διαθέσιμο).'));
                }

                // — Λειτουργικός Δρομολογητής: feast cross-reference —
                var feastMatches = findFeastsForDateAndPlaces(cKey, curPlan.placeIds || []);
                feastMatches.forEach(function (edge) {
                    var monaName = edge.targetName || edge.targetId;
                    var alert = createEl('p', 'feast-panegyri-alert', '\u2726 \u03A0\u03B1\u03BD\u03B7\u03B3\u03CD\u03C1\u03B9 ' + edge.saintName + ' \u2014 ' + monaName);
                    alert.style.background = 'linear-gradient(90deg, #fff8e1 60%, #ffe082)';
                    alert.style.borderLeft = '4px solid #ffc107';
                    alert.style.padding = '6px 10px';
                    alert.style.marginTop = '6px';
                    alert.style.borderRadius = '4px';
                    alert.style.fontWeight = '600';
                    card.append(alert);
                });

                // — #32 Trail Provisions Advisor (Χρονολόγιο Νηστείας Διαδρομής) —
                let trailNote;
                if (ortho) {
                    const ab = Array.isArray(ortho.fast_abstentions) ? ortho.fast_abstentions : [];
                    const lvl = String(ortho.fast_level_desc || '').toLowerCase();
                    const exc = String(ortho.fast_exception_desc || '').toLowerCase();
                    if (ortho.fast_level === 0 || lvl.includes('no fast') || lvl.includes('fast free')) {
                        trailNote = 'Κανονική αγιορείτικη τράπεζα (κατάλυση)';
                    } else if (!ab.includes('fish') && (exc.includes('fish') || lvl.includes('fish'))) {
                        trailNote = 'Κατάλυση ιχθύος, οίνου & ελαίου';
                    } else if (!ab.includes('oil') && (exc.includes('wine and oil') || lvl.includes('wine and oil'))) {
                        trailNote = 'Κατάλυση οίνου & ελαίου';
                    } else if (ab.includes('oil') || lvl.includes('strict') || ortho.fast_level === 2 || ortho.fast_level === 1) {
                        trailNote = 'Νηστεία · ξηρά τροφή/ξηροί καρποί για το μονοπάτι';
                    } else {
                        trailNote = 'Κατάλυση οίνου & ελαίου';
                    }
                } else {
                    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
                    if (dow === 1 || dow === 3 || dow === 5) {
                        trailNote = 'Νηστεία · ξηρά τροφή/ξηροί καρποί για το μονοπάτι';
                    } else if (dow === 2 || dow === 4) {
                        trailNote = 'Κανονική αγιορείτικη τράπεζα';
                    } else {
                        trailNote = 'Κατάλυση οίνου & ελαίου';
                    }
                }
                card.append(createEl('p', 'live-note', `Εφόδια διαδρομής: ${trailNote}`));

                frag.append(card);
            }
            box.replaceChildren(frag);
        }

        let moniParamApplied = false;
        function applyPlannerFromScope() {
            const rawSaved = window.AthosAccount ? window.AthosAccount.readRaw(PLAN_KEY) : null;
            let baseState = rawSaved ? readPlan() : {
                arrival: sharedState.explicitDate ? AthosContext.getDate() : athensDateKey(new Date()),
                departure: shiftCivilKey(sharedState.explicitDate ? AthosContext.getDate() : athensDateKey(new Date()), 3),
                checks: [],
                placeIds: [],
                monis: []
            };
            let needPersistMoni = false;
            if (!moniParamApplied && window.location.search) {
                const moniParam = new URLSearchParams(window.location.search).get('moni');
                if (moniParam) {
                    moniParamApplied = true;
                    const rec = resolvePlaceRecord(moniParam);
                    if (rec) {
                        const nextIds = Array.isArray(baseState.placeIds) ? [...baseState.placeIds] : [];
                        const nextNames = Array.isArray(baseState.monis) ? [...baseState.monis] : [];
                        if (!nextIds.includes(rec.id)) {
                            nextIds.push(rec.id);
                            if (rec.name && !nextNames.includes(rec.name)) nextNames.push(rec.name);
                            baseState = { ...baseState, placeIds: nextIds, monis: nextNames };
                            needPersistMoni = true;
                        }
                    }
                }
            }
            if (arrival) arrival.value = isValidDateKey(baseState.arrival) ? baseState.arrival : '';
            if (departure) departure.value = isValidDateKey(baseState.departure) ? baseState.departure : '';
            applyStateToCheckboxes(baseState);
            if (needPersistMoni) saveState(true);
            else updateSummary(baseState);
        }
        applyPlannerFromScope();

        const unsubPlan = window.AthosPlan.subscribe((updated) => {
            const box = qs('#pilgrimPlanner');
            if (!box || !document.contains(box)) return;
            if (!updated || !window.AthosAccount || !window.AthosAccount.readRaw(PLAN_KEY)) {
                applyPlannerFromScope();
                return;
            }
            if (arrival && isValidDateKey(updated.arrival) && arrival.value !== updated.arrival) arrival.value = updated.arrival;
            if (departure && isValidDateKey(updated.departure) && departure.value !== updated.departure) departure.value = updated.departure;
            applyStateToCheckboxes(updated);
            updateSummary(updated);
        });
        if (typeof unsubPlan === 'function') liveUnsubs.push(unsubPlan);
        if (!document.body.dataset.plannerAccBound) {
            document.body.dataset.plannerAccBound = '1';
            window.addEventListener('athos:account-changed', () => {
                moniParamApplied = false; // allow re-reading URL param for new account
                if (qs('#pilgrimPlanner')) applyPlannerFromScope();
            });
        }

        [arrival, departure].forEach((el) => el && el.addEventListener('change', () => saveState(true)));
        [...checks, ...monChecks].forEach((el) => el.addEventListener('change', () => saveState(true)));

        qs('#planPrintBtn')?.addEventListener('click', () => window.print());
        qs('#planIcsBtn')?.addEventListener('click', () => {
            const st = buildState();
            if (!isValidDateKey(st.arrival) || !isValidDateKey(st.departure) || st.departure < st.arrival) {
                if (summaryEl) summaryEl.textContent = 'Επιλέξτε έγκυρες ημερομηνίες άφιξης και αναχώρησης πριν την εξαγωγή .ics.';
                return;
            }
            const dStart = st.arrival.replace(/-/g, '');
            const dEndExcl = shiftCivilKey(st.departure, 1).replace(/-/g, '');
            const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
            const selPlaces = (st.placeIds || []).map((id) => resolvePlaceRecord(id)).filter(Boolean);
            const selectedNames = selPlaces.length
                ? `Επιλεγμένες Μονές: ${selPlaces.map((p) => `${p.name}${p.tel ? ` (${p.tel})` : ''}`).join(', ')}`
                : (st.monis.length ? `Επιλεγμένες Μονές: ${st.monis.join(', ')}` : 'Προσωπικό σχέδιο προσκυνήματος');
            const escI = (s) => String(s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
            const ics = [
                'BEGIN:VCALENDAR',
                'VERSION:2.0',
                'PRODID:-//Agioritiko Proskynima//Pilgrimage Planner//EL',
                'CALSCALE:GREGORIAN',
                'BEGIN:VEVENT',
                `UID:athos-trip-${dStart}-${dEndExcl}@fyleas.github.io`,
                `DTSTAMP:${stamp}`,
                `DTSTART;VALUE=DATE:${dStart}`,
                `DTEND;VALUE=DATE:${dEndExcl}`,
                `SUMMARY:${escI('Προσκύνημα στο Άγιον Όρος')}`,
                `DESCRIPTION:${escI(selectedNames + ' | ' + st.arrival + ' έως ' + st.departure + ' (Προσωπικό σχέδιο — απαιτείται Διαμονητήριο)')}`,
                'END:VEVENT',
                'END:VCALENDAR'
            ].join('\r\n');
            const blob = new Blob([ics + '\r\n'], { type: 'text/calendar;charset=utf-8' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `athos-proskynima-${st.arrival}-to-${st.departure}.ics`;
            document.body.append(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(a.href), 1500);
        });

        qs('#planClearBtn')?.addEventListener('click', () => {
            const res = window.AthosPlan.clear();
            if (res && res.ok === false) {
                if (summaryEl) summaryEl.textContent = res.error === 'login-required' ? 'Απαιτείται σύνδεση με Google για εκκαθάριση σχεδίου.' : (res.error || 'Αποτυχία εκκαθάρισης.');
                return;
            }
            checks.forEach((c) => { c.checked = false; });
            monChecks.forEach((c) => { c.checked = false; });
            if (arrival) arrival.value = '';
            if (departure) departure.value = '';
            if (summaryEl) summaryEl.textContent = 'Καθαρίστηκαν τα τοπικά αποθηκευμένα στοιχεία. Επιλέξτε νέες ημερομηνίες όταν θέλετε να αποθηκεύσετε νέο σχέδιο.';
        });

        qs('#planResetBtn')?.addEventListener('click', () => {
            if (window.AthosAccount && !window.AthosAccount.requireAuth('save-plan')) {
                if (summaryEl) summaryEl.textContent = 'Απαιτείται σύνδεση με Google για αποθήκευση του σχεδίου.';
                return;
            }
            checks.forEach((c) => { c.checked = false; });
            monChecks.forEach((c) => { c.checked = false; });
            if (arrival) arrival.value = athensDateKey(new Date());
            if (departure && arrival) departure.value = shiftCivilKey(arrival.value, 3);
            saveState(true);
        });

        // Portable Public-Only Plan Sharing (Export / Copy / Safe Preview Import — zero PII/notes/GPS)
        const shareStatusEl = qs('#planShareStatus');
        const sharePreviewHost = qs('#planSharePreview');
        const shareExcludeChecks = qs('#planShareExcludeChecks');
        const buildPortableSharePayload = () => {
            const st = buildState();
            const selPlaces = (st.placeIds || []).map((id) => resolvePlaceRecord(id)).filter(Boolean);
            return {
                schema: 'athos-shared-plan-v1',
                exportedAt: new Date().toISOString().slice(0, 10),
                privacyNotice: 'Δημόσιο προσκυνηματικό σχέδιο — χωρίς ονόματα, ιδιωτικές σημειώσεις, κρατήσεις ή GPS.',
                arrival: st.arrival || '',
                departure: st.departure || '',
                placeIds: selPlaces.map((p) => p.id),
                places: selPlaces.map((p) => ({ id: p.id, name: p.name, tel: p.tel || '', url: p.url || '' })),
                checks: shareExcludeChecks?.checked ? [] : (st.checks || [])
            };
        };

        qs('#planShareCopyBtn')?.addEventListener('click', async () => {
            const payload = buildPortableSharePayload();
            const names = payload.places.map((p, idx) => `${idx + 1}. ${p.name}${p.tel ? ` (Τηλ. ${p.tel})` : ''}`).join('\n');
            const summaryText = `Κοινό Προσκυνηματικό Πρόγραμμα (Άγιον Όρος)\nΗμερομηνίες: ${payload.arrival || '—'} έως ${payload.departure || '—'}\nΣτάσεις (${payload.places.length}):\n${names || '—'}`;
            try {
                await navigator.clipboard.writeText(summaryText);
                if (shareStatusEl) shareStatusEl.textContent = 'Η περίληψη προγράμματος (χωρίς προσωπικές σημειώσεις) αντιγράφηκε στο πρόχειρο.';
            } catch (e) {}
        });

        const encodeFellowshipRendezvous = (payload) => {
            const slim = { a: payload.arrival || '', d: payload.departure || '', p: Array.isArray(payload.placeIds) ? payload.placeIds : [] };
            let encoded = '';
            try {
                encoded = btoa(unescape(encodeURIComponent(JSON.stringify(slim))))
                    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
            } catch (e) {
                encoded = JSON.stringify(slim);
            }
            return `${relToRoot('topothesia/index.html')}?rendezvous=${encodeURIComponent(encoded)}`;
        };

        const showSharedPreviewBox = (rawObj, headingLabel) => {
            if (!sharePreviewHost) return;
            const rawIds = Array.isArray(rawObj.placeIds) ? rawObj.placeIds : (Array.isArray(rawObj.p) ? rawObj.p : []);
            const validIds = rawIds.map((id) => resolvePlaceRecord(id)).filter(Boolean);
            const rawA = rawObj.arrival || rawObj.a || '';
            const rawD = rawObj.departure || rawObj.d || '';
            const arrK = isValidDateKey(rawA) ? rawA : '';
            const depK = isValidDateKey(rawD) ? rawD : '';
            sharePreviewHost.replaceChildren();
            const box = createEl('div', 'hub-card');
            box.append(createEl('span', 'hub-card-kicker', headingLabel || 'Προεπισκόπηση Εισαγωγής Σχεδίου Συντροφιάς'));
            box.append(createEl('h3', '', `${arrK || '—'} έως ${depK || '—'} · ${validIds.length} Ι. Μονές / Σκήτες`));
            box.append(createEl('p', 'muted-sub', validIds.map((p) => p.name).join(' · ') || 'Καμία στάση'));
            const btnRow = createEl('div', 'hero-cta-row');
            btnRow.style.justifyContent = 'flex-start';
            btnRow.style.marginTop = '0.5rem';
            const applyBtn = createEl('button', 'btn-ecclesiastical', 'Εφαρμογή στο Πρόγραμμά μου');
            applyBtn.type = 'button';
            applyBtn.addEventListener('click', () => {
                const res = window.AthosPlan.setPlan({
                    arrival: arrK || buildState().arrival,
                    departure: depK || buildState().departure,
                    placeIds: validIds.map((p) => p.id),
                    checks: Array.isArray(rawObj.checks) ? rawObj.checks.filter((c) => typeof c === 'string') : buildState().checks
                });
                if (!res || !res.ok) {
                    if (shareStatusEl) {
                        shareStatusEl.textContent = res?.error === 'login-required'
                            ? 'Απαιτείται σύνδεση με Google για αποθήκευση του σχεδίου.'
                            : (res?.error || 'Αποτυχία αποθήκευσης σχεδίου.');
                    }
                    return;
                }
                sharePreviewHost.replaceChildren();
                if (shareStatusEl) shareStatusEl.textContent = `Εισήχθη το κοινό πρόγραμμα (${validIds.length} στάσεις) στον δικό σας τοπικό χώρο.`;
            });
            const cancelBtn = createEl('button', 'control-btn', 'Ακύρωση');
            cancelBtn.type = 'button';
            cancelBtn.addEventListener('click', () => sharePreviewHost.replaceChildren());
            btnRow.append(applyBtn, cancelBtn);
            box.append(btnRow);
            sharePreviewHost.append(box);
        };

        qs('#planShareQrBtn')?.addEventListener('click', async () => {
            const payload = buildPortableSharePayload();
            const shareRel = encodeFellowshipRendezvous(payload);
            let shareUrl = shareRel;
            try {
                const u = new URL(shareRel, window.location.href);
                shareUrl = (u.hostname === '127.0.0.1' || u.hostname === 'localhost')
                    ? `https://fyleas.github.io${u.pathname}${u.search}`
                    : u.href;
            } catch (e) {}
            if (sharePreviewHost) {
                sharePreviewHost.replaceChildren();
                const card = createEl('div', 'hub-card');
                card.append(createEl('span', 'hub-card-kicker', 'Σύνδεσμος & QR Συντροφιάς (μόνο Μονές & Ημερομηνίες)'));
                if (window.AthosQR?.createSvg) {
                    card.append(window.AthosQR.createSvg(shareUrl, 160));
                }
                const aLink = createEl('a', 'muted-sub', shareUrl);
                aLink.href = shareUrl;
                aLink.style.wordBreak = 'break-all';
                card.append(aLink);
                sharePreviewHost.append(card);
            }
            try { await navigator.clipboard.writeText(shareUrl); } catch (e) {}
            if (shareStatusEl) shareStatusEl.textContent = 'Δημιουργήθηκε σύνδεσμος & QR συντροφιάς (χωρίς προσωπικές σημειώσεις/GPS).';
        });

        try {
            const rdvParam = new URLSearchParams(window.location.search).get('rendezvous');
            if (rdvParam) {
                const b64 = rdvParam.replace(/-/g, '+').replace(/_/g, '/');
                const padded = b64 + '==='.slice((b64.length + 3) % 4);
                const rawJson = rdvParam.trim().startsWith('{')
                    ? rdvParam
                    : decodeURIComponent(escape(atob(padded)));
                const parsed = JSON.parse(rawJson);
                if (parsed && typeof parsed === 'object') {
                    showSharedPreviewBox(parsed, 'Λήψη Κοινού Σχεδίου Συντροφιάς (μέσω Συνδέσμου / QR)');
                }
            }
        } catch (e) {}

        updateSummary(buildState());
    }

    // ===== 10. Browser-Local Personal Library v2 (/anagnostirio/) =====
    function initPersonalReader() {
        const listEl = qs('#bmList');
        const addBtn = qs('#bmAddBtn');
        const titleIn = qs('#bmTitle');
        const catIn = qs('#bmCategory');
        const noteIn = qs('#bmNote');
        const urlIn = qs('#bmUrl');
        const filterCat = qs('#bmFilterCat');
        const statusEl = qs('#bmStatus');
        if (!listEl) return;

        function renderList() {
            const all = window.AthosLibrary.read();
            const wanted = filterCat ? filterCat.value : 'all';
            const items = wanted === 'all' ? all : all.filter((x) => x.type === wanted);
            listEl.replaceChildren();
            if (statusEl) {
                const isSigned = window.AthosAccount?.isSignedIn?.();
                const syncState = window.AthosCore?.getSyncStatus?.();
                const storageMode = isSigned
                    ? `Συνδεδεμένος (${syncState?.text || 'Συγχρονισμένο'})`
                    : 'Τοπικά στον browser';
                statusEl.textContent = `Συνολικά αποθηκευμένα: ${all.length} (${storageMode}).`;
            }
            if (!items.length) {
                listEl.append(createEl('p', 'live-note', all.length
                    ? 'Δεν υπάρχουν αποθηκευμένες καταχωρίσεις σε αυτή την κατηγορία.'
                    : 'Δεν έχετε προσθέσει ακόμη περιεχόμενο. Χρησιμοποιήστε τις ενέργειες «Ακολουθώ», «Προγραμματίζω», «Εορτή» ή «Πρόγραμμα γεύματος» για να προσθέσετε στοιχεία, ή χρησιμοποιήστε τη φόρμα παραπάνω.'));
                return;
            }
            items.forEach((it) => {
                const card = createEl('article', 'hub-card');
                const meta = [it.type, it.civilDate ? formatGreekDate(it.civilDate, false) : it.createdAt, it.calendar === 'old' ? 'Παλαιό' : it.calendar === 'new' ? 'Νέο' : ''].filter(Boolean).join(' · ');
                card.append(createEl('span', 'hub-card-kicker', meta));
                if (it.url) {
                    const h3 = document.createElement('h3');
                    const a = document.createElement('a');
                    a.href = it.url;
                    if (it.url.startsWith('http')) {
                        a.target = '_blank';
                        a.rel = 'noopener noreferrer';
                    }
                    a.textContent = it.title;
                    h3.append(a);
                    card.append(h3);
                } else {
                    card.append(createEl('h3', '', it.title));
                }
                if (it.note) card.append(createEl('p', '', it.note));

                const actions = createEl('div', 'hero-cta-row');
                actions.style.justifyContent = 'flex-start';
                actions.style.marginTop = '0.55rem';
                if (it.url) {
                    const goA = createEl('a', 'control-btn', 'Άνοιγμα →');
                    goA.href = it.url;
                    if (it.url.startsWith('http')) {
                        goA.target = '_blank';
                        goA.rel = 'noopener noreferrer';
                    }
                    actions.append(goA);
                }
                const del = createEl('button', 'control-btn', 'Διαγραφή');
                del.type = 'button';
                del.addEventListener('click', () => {
                    const res = window.AthosLibrary.remove(it.id, it.civilDate || '', it.calendar || '');
                    if (res && !res.ok) {
                        if (statusEl) statusEl.textContent = res.error === 'login-required' ? 'Απαιτείται σύνδεση με Google για διαγραφή.' : (res.error || 'Αποτυχία διαγραφής.');
                        return;
                    }
                    renderList();
                });
                actions.append(del);
                card.append(actions);
                listEl.append(card);
            });
        }

        if (addBtn && titleIn) {
            addBtn.addEventListener('click', () => {
                const t = titleIn.value.trim();
                if (!t) return;
                const res = window.AthosLibrary.save({
                    id: `manual-${Date.now()}`,
                    type: catIn?.value || 'Σημείωση',
                    title: t,
                    url: urlIn?.value?.trim() || '',
                    note: noteIn?.value?.trim() || '',
                    source: 'Χειροκίνητη καταχώριση'
                });
                if (!res.ok) {
                    if (statusEl) statusEl.textContent = res.error;
                    return;
                }
                titleIn.value = '';
                if (noteIn) noteIn.value = '';
                if (urlIn) urlIn.value = '';
                renderList();
            });
        }

        filterCat?.addEventListener('change', renderList);
        window.addEventListener('athos:library-updated', renderList, liveAbort ? { signal: liveAbort.signal } : undefined);

        qs('#bmClearBtn')?.addEventListener('click', () => {
            const res = window.AthosLibrary.clear();
            if (res && res.ok === false) {
                if (statusEl) statusEl.textContent = res.error === 'login-required' ? 'Απαιτείται σύνδεση με Google για εκκαθάριση.' : (res.error || 'Αποτυχία εκκαθάρισης.');
                return;
            }
            renderList();
        });

        renderList();
    }

    // ===== Initialize Modules Conditionally (Supports Persistent PJAX Soft Navigation) =====
    let clockTimerStarted = false;
    let weatherTimerStarted = false;

    function handleClockDayRoll(newDayKey) {
        if (qs('#oldDayCard') && !qs('#monthGrid')) {
            loadDualDayCards(newDayKey);
        }
        if (qs('#feastsCountdown')) {
            const limit = Number(qs('#feastsCountdown').dataset.limit || 6);
            renderCountdownGrid(qs('#feastsCountdown'), newDayKey, limit);
        }
        if (typeof sharedState === 'object' && !sharedState.explicitDate) {
            sharedState.date = newDayKey;
            syncAllContextLinks();
        }
    }

    function mountLivePrimary() {
        const todayKey = athensDateKey(new Date());

        if (qs('#civilClock') || qs('#byzClock')) {
            tickClocks(handleClockDayRoll);
            if (!clockTimerStarted) {
                clockTimerStarted = true;
                setInterval(() => {
                    if (document.hidden) return;
                    if (qs('#civilClock') || qs('#byzClock')) tickClocks(handleClockDayRoll);
                }, 1000);
                document.addEventListener('visibilitychange', () => {
                    if (!document.hidden && (qs('#civilClock') || qs('#byzClock'))) tickClocks(handleClockDayRoll);
                });
            }
        }

        if (qs('#monthGrid')) {
            initMonthlyCalendar();
        } else if (qs('#oldDayCard') && qs('#newDayCard')) {
            const cardDate = qs('#dynamicFastingPeriods') ? AthosContext.getDate() : todayKey;
            loadDualDayCards(cardDate);
            if (qs('#dynamicFastingPeriods') && !document.body.dataset.nisteiesCtxBound) {
                document.body.dataset.nisteiesCtxBound = '1';
                contextSubscribers.add((st) => { if (qs('#dynamicFastingPeriods')) loadDualDayCards(st.date); });
            }
        }

        syncAllContextLinks();

        const barInput = qs('#sharedDateInput');
        if (barInput) {
            const liveSig = liveAbort ? { signal: liveAbort.signal } : undefined;
            barInput.value = AthosContext.getDate();
            barInput.addEventListener('change', () => {
                if (isValidDateKey(barInput.value)) setSharedContext({ date: barInput.value, explicitDate: true }, { push: true });
            }, liveSig);
            qs('#sharedPrevBtn')?.addEventListener('click', () => setSharedContext({ date: shiftCivilKey(AthosContext.getDate(), -1), explicitDate: true }, { push: true }), liveSig);
            qs('#sharedNextBtn')?.addEventListener('click', () => setSharedContext({ date: shiftCivilKey(AthosContext.getDate(), 1), explicitDate: true }, { push: true }), liveSig);
            qs('#sharedTodayBtn')?.addEventListener('click', () => setSharedContext({ date: athensDateKey(new Date()), explicitDate: true }, { push: true }), liveSig);
            document.querySelectorAll('[data-shared-cal]').forEach((b) => {
                b.addEventListener('click', () => setSharedContext({ calendar: b.dataset.sharedCal }, { push: true, persistPref: true }), liveSig);
            });
            qs('#sharedShareBtn')?.addEventListener('click', async () => {
                const label = formatGreekDate(AthosContext.getDate(), false);
                if (navigator.share) {
                    try { await navigator.share({ title: `Μελέτη ημέρας ${label}`, url: window.location.href }); return; } catch (e) {}
                }
                try {
                    await navigator.clipboard.writeText(window.location.href);
                    setText('sharedDateLabel', `Αντιγράφηκε σύνδεσμος για ${label}`);
                } catch (e) {}
            }, liveSig);
        }

        if (qs('#feastsCountdown') && !qs('#civilClock')) {
            const limit = Number(qs('#feastsCountdown').dataset.limit || 12);
            renderCountdownGrid(qs('#feastsCountdown'), todayKey, limit);
        }

        if (qs('#homeWeather') || qs('#weatherGrid')) {
            const isFullWeather = qs('#weatherGrid')?.dataset.full === 'true';
            renderWeatherTargets(Boolean(isFullWeather));
            if (!weatherTimerStarted) {
                weatherTimerStarted = true;
                setInterval(() => {
                    if (document.hidden) return;
                    if (qs('#homeWeather') || qs('#weatherGrid')) {
                        renderWeatherTargets(qs('#weatherGrid')?.dataset.full === 'true');
                    }
                }, TTL_WEATHER);
            }
        }

        if (qs('#readingsContainer')) {
            initReadingsPage();
        }

        if (qs('#dynamicFastingPeriods')) {
            initNisteiesPeriods();
        }

        if (qs('#synContainer')) {
            initSynaxariWidget();
        }
    }

    // ===== 11. Open-Meteo Marine Forecast (/kairos/) =====
    async function renderMarineForecast() {
        const box = qs('#marineWeatherBox');
        if (!box) return;
        const MARINE_COASTS = [
            { id: 'west', label: 'Δυτική ακτή (Ουρανούπολη–Δάφνη)', lat: 40.18, lon: 24.10 },
            { id: 'east', label: 'Ανατολική ακτή (Ιερισσός–Ανατ. ακτή)', lat: 40.38, lon: 24.15 }
        ];
        const results = await Promise.allSettled(
            MARINE_COASTS.map((c) => {
                const url = `https://marine-api.open-meteo.com/v1/marine?latitude=${c.lat}&longitude=${c.lon}&hourly=wave_height,wave_period&timezone=Europe%2FAthens&forecast_days=2`;
                return getCachedJSON(url, null, (d) => Array.isArray(d?.hourly?.wave_height) && d.hourly.wave_height.length > 0, TTL_WEATHER)
                    .then((res) => ({ coast: c, data: res.value }));
            })
        );
        const sections = results.filter((r) => r.status === 'fulfilled').map((r) => r.value);
        if (!sections.length) {
            box.textContent = 'Η θαλάσσια πρόγνωση δεν είναι προσωρινά διαθέσιμη.';
            return;
        }
        box.replaceChildren();
        sections.forEach(({ coast, data: d }) => {
            const sec = createEl('div', 'marine-coast-block');
            sec.style.marginBottom = '0.9rem';
            sec.append(createEl('h3', '', coast.label));
            sec.append(createEl('p', 'muted-sub', `Ενδεικτική πρόγνωση κυματισμού (${Number(d.latitude).toFixed(2)}° Β, ${Number(d.longitude).toFixed(2)}° Α) · δεν αποτελεί μέτρηση λιμένα.`));
            const list = createEl('ul', 'chronicle-list');
            for (let i = 0; i < Math.min(36, d.hourly.time.length); i += 6) {
                const li = document.createElement('li');
                li.append(createEl('span', '', d.hourly.time[i].replace('T', ' ')));
                const wh = d.hourly.wave_height[i];
                const wp = d.hourly.wave_period[i];
                li.append(createEl('span', 'chronicle-value', `Κύμα ~${wh ?? '—'} μ. · Περίοδος ${wp ?? '—'} δευτ.`));
                list.append(li);
            }
            sec.append(list);
            box.append(sec);
        });
    }

    // ===== 11b. Weather-to-Pilgrimage Bridge (/kairos/) =====
    function initKairosPilgrimBridge() {
        if (!qs('#kairosPilgrimBridge')) return;

        const BRIDGE_PORTS = [
            { id: 'ouranoupoli', name: 'Ουρανούπολη', coast: 'west', lat: 40.3261, lon: 23.9806 },
            { id: 'dafni', name: 'Δάφνη', coast: 'west', lat: 40.2144, lon: 24.2194 },
            { id: 'ierissos', name: 'Ιερισσός', coast: 'east', lat: 40.3992, lon: 23.8764 }
        ];

        function readPilgrimageDatesFallback(acc, startK, endK) {
            const raw = acc?.readKey?.('athos-personal-events-v1', []);
            if (!Array.isArray(raw)) return [];
            const out = [];
            raw.forEach((ev) => {
                if (!ev || ev.category !== 'pilgrimage' || !isValidDateKey(ev.date)) return;
                const evEnd = isValidDateKey(ev.endDate) && ev.endDate >= ev.date ? ev.endDate : ev.date;
                for (let d = 0; d <= 6; d++) {
                    const ck = shiftCivilKey(startK, d);
                    if (ck > endK) break;
                    if (ck >= ev.date && ck <= evEnd) {
                        out.push({ occurrenceDate: ck, title: ev.title || 'Προσκύνημα' });
                    }
                }
            });
            return out;
        }

        function extractDailyRow(forecast, dateKey) {
            const times = forecast?.daily?.time;
            if (!Array.isArray(times)) return null;
            const idx = times.indexOf(dateKey);
            if (idx < 0) return null;
            return {
                tMin: forecast.daily.temperature_2m_min?.[idx],
                tMax: forecast.daily.temperature_2m_max?.[idx],
                rainMm: forecast.daily.precipitation_sum?.[idx],
                windMax: forecast.daily.wind_speed_10m_max?.[idx]
            };
        }

        function isSevereWeather(row) {
            if (!row) return false;
            return (Number(row.windMax) >= 35) || (Number(row.rainMm) >= 10);
        }

        function formatPortLine(label, row) {
            if (!row) return `${label}: Μη διαθέσιμη πρόγνωση`;
            const tMin = row.tMin ?? '—';
            const tMax = row.tMax ?? '—';
            const rain = row.rainMm ?? '—';
            const wind = row.windMax ?? '—';
            return `${label}: ${tMin}° / ${tMax}°C · Βροχή ${rain} mm · Άνεμος έως ${wind} km/h`;
        }

        async function renderBridge() {
            const statusEl = qs('#kairosBridgeStatus');
            const gridEl = qs('#kairosBridgeGrid');
            if (!statusEl || !gridEl) return;

            const acc = window.AthosAccount;
            if (!acc?.isSignedIn?.()) {
                statusEl.textContent = 'Συνδεθείτε με Google για να βλέπετε αυτόματα διασταύρωση 7ήμερου καιρού & ανέμων με τις προγραμματισμένες ημερομηνίες προσκυνήματος (AthosPersonalCalendar) και τις επιλεγμένες Μονές σας (AthosPlan).';
                const guestCard = createEl('article', 'hub-card');
                guestCard.append(createEl('h3', '', 'Προσωπικός Έλεγχος Προσκυνήματος'));
                guestCard.append(createEl('p', 'muted-sub', 'Οι συνδεδεμένοι προσκυνητές βλέπουν εδώ τον καιρό δυτικής (Ουρανούπολη–Δάφνη) & ανατολικής ακτής (Ιερισσός) ακριβώς για τις ημέρες του ταξιδιού τους.'));
                const link = createEl('a', 'btn-ecclesiastical', 'Σύνδεση στο Προσκυνητάρι');
                link.href = relToRoot('proskynitari/index.html');
                link.style.marginTop = '0.5rem';
                guestCard.append(link);
                gridEl.replaceChildren(guestCard);
                return;
            }

            const todayK = athensDateKey(new Date());
            const plus6K = shiftCivilKey(todayK, 6);
            const occs = window.AthosPersonalCalendar?.getOccurrencesInRange
                ? (window.AthosPersonalCalendar.getOccurrencesInRange(todayK, plus6K, { category: 'pilgrimage' }) || [])
                : readPilgrimageDatesFallback(acc, todayK, plus6K);
            const plannedPlaces = window.AthosPlan?.getSelectedPlaces?.() || [];

            const byDate = new Map();
            occs.forEach((ev) => {
                const dk = ev.occurrenceDate || ev.date;
                if (!dk || dk < todayK || dk > plus6K) return;
                if (!byDate.has(dk)) byDate.set(dk, []);
                const title = String(ev.title || 'Προσκύνημα').trim();
                const list = byDate.get(dk);
                if (!list.includes(title)) list.push(title);
            });

            if (byDate.size === 0 && plannedPlaces.length === 0) {
                statusEl.textContent = 'Δεν βρέθηκαν προγραμματισμένες επισκέψεις προσκυνήματος ή επιλεγμένες Μονές για τις επόμενες 7 ημέρες.';
                const planCard = createEl('article', 'hub-card');
                planCard.append(createEl('h3', '', 'Προσθήκη Προσκυνήματος'));
                planCard.append(createEl('p', 'muted-sub', 'Ορίστε ημερομηνίες στο Προσωπικό Ημερολόγιο (κατηγορία «Προσκύνημα») για να βλέπετε ειδοποιήσεις καιρού.'));
                const row = createEl('div', 'cal-toolbar');
                row.style.justifyContent = 'flex-start';
                row.style.marginTop = '0.5rem';
                const calLink = createEl('a', 'control-btn', 'Προσωπικό Ημερολόγιο');
                calLink.href = relToRoot('imerologio/index.html');
                row.append(calLink);
                planCard.append(row);
                gridEl.replaceChildren(planCard);
                return;
            }

            statusEl.textContent = 'Ανάκτηση 7ήμερης πρόγνωσης δυτικής (Ουρανούπολη–Δάφνη) & ανατολικής ακτής (Ιερισσός)…';
            gridEl.replaceChildren();

            const portUrls = BRIDGE_PORTS.map((pt) =>
                `${OPEN_METEO_URL}?latitude=${pt.lat}&longitude=${pt.lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max&timezone=Europe%2FAthens&forecast_days=7`
            );
            const westMarineUrl = 'https://marine-api.open-meteo.com/v1/marine?latitude=40.18&longitude=24.10&daily=wave_height_max&timezone=Europe%2FAthens&forecast_days=7';
            const eastMarineUrl = 'https://marine-api.open-meteo.com/v1/marine?latitude=40.38&longitude=24.15&daily=wave_height_max&timezone=Europe%2FAthens&forecast_days=7';

            const [ourRes, dafRes, ierRes, westMarRes, eastMarRes] = await Promise.allSettled([
                getCachedJSON(portUrls[0], null, (d) => Array.isArray(d?.daily?.time) && d.daily.time.length > 0, TTL_WEATHER),
                getCachedJSON(portUrls[1], null, (d) => Array.isArray(d?.daily?.time) && d.daily.time.length > 0, TTL_WEATHER),
                getCachedJSON(portUrls[2], null, (d) => Array.isArray(d?.daily?.time) && d.daily.time.length > 0, TTL_WEATHER),
                getCachedJSON(westMarineUrl, null, (d) => Array.isArray(d?.daily?.time) && d.daily.time.length > 0, TTL_WEATHER),
                getCachedJSON(eastMarineUrl, null, (d) => Array.isArray(d?.daily?.time) && d.daily.time.length > 0, TTL_WEATHER)
            ]);

            const ourData = ourRes.status === 'fulfilled' ? ourRes.value?.value : null;
            const dafData = dafRes.status === 'fulfilled' ? dafRes.value?.value : null;
            const ierData = ierRes.status === 'fulfilled' ? ierRes.value?.value : null;
            const westMarData = westMarRes.status === 'fulfilled' ? westMarRes.value?.value : null;
            const eastMarData = eastMarRes.status === 'fulfilled' ? eastMarRes.value?.value : null;

            if (!ourData && !dafData && !ierData) {
                statusEl.textContent = 'Η 7ήμερη πρόγνωση λιμένων (Ουρανούπολης, Δάφνης & Ιερισσού) δεν είναι προσωρινά διαθέσιμη.';
                return;
            }

            const placeNames = plannedPlaces.map((p) => p.name).filter(Boolean);
            const targetDates = byDate.size > 0
                ? Array.from(byDate.keys()).sort()
                : Array.from({ length: 7 }, (_, i) => shiftCivilKey(todayK, i));

            if (byDate.size > 0) {
                statusEl.textContent = `Βρέθηκαν ${targetDates.length} προγραμματισμένες ημέρες προσκυνήματος στις επόμενες 7 ημέρες${placeNames.length ? ` · Επιλεγμένες Μονές: ${placeNames.join(', ')}` : ''}.`;
            } else {
                statusEl.textContent = `Επιλεγμένες Μονές (${placeNames.join(', ')}) — δεν υπάρχουν καταχωρημένες ημερομηνίες προσκυνήματος στο Ημερολόγιο. Προβάλλεται ενδεικτικά η 7ήμερη πρόγνωση δυτικής (Ουρανούπολη–Δάφνη) & ανατολικής ακτής (Ιερισσός):`;
            }

            const cards = targetDates.map((dk) => {
                const u = extractDailyRow(ourData, dk);
                const df = extractDailyRow(dafData, dk);
                const ier = extractDailyRow(ierData, dk);
                const wMarIdx = Array.isArray(westMarData?.daily?.time) ? westMarData.daily.time.indexOf(dk) : -1;
                const westWaveMax = wMarIdx >= 0 ? westMarData.daily.wave_height_max?.[wMarIdx] : null;
                const eMarIdx = Array.isArray(eastMarData?.daily?.time) ? eastMarData.daily.time.indexOf(dk) : -1;
                const eastWaveMax = eMarIdx >= 0 ? eastMarData.daily.wave_height_max?.[eMarIdx] : null;
                const severeWest = isSevereWeather(u) || isSevereWeather(df);
                const severeEast = isSevereWeather(ier);
                const severe = severeWest || severeEast;

                const card = createEl('article', 'hub-card');
                card.append(createEl('h3', '', formatGreekDate(dk, true)));
                const titles = byDate.get(dk);
                if (titles?.length) {
                    card.append(createEl('p', 'muted-sub', titles.join(' · ')));
                }
                card.append(createEl('p', 'muted-sub', 'Δυτική ακτή (Ουρανούπολη–Δάφνη):'));
                card.append(createEl('p', 'live-note', formatPortLine('Ουρανούπολη', u)));
                card.append(createEl('p', 'live-note', formatPortLine('Δάφνη', df)));
                if (westWaveMax !== null && westWaveMax !== undefined) {
                    card.append(createEl('p', 'muted-sub', `Κύμα δυτικής ακτής: έως ${westWaveMax} μ.`));
                }
                card.append(createEl('p', 'muted-sub', 'Ανατολική ακτή (Ιερισσός–Ανατ. ακτή):'));
                card.append(createEl('p', 'live-note', formatPortLine('Ιερισσός', ier)));
                if (eastWaveMax !== null && eastWaveMax !== undefined) {
                    card.append(createEl('p', 'muted-sub', `Κύμα ανατολικής ακτής: έως ${eastWaveMax} μ.`));
                }
                if (severe) {
                    const coastNote = severeWest && severeEast
                        ? 'δυτική & ανατολική ακτή'
                        : (severeWest ? 'δυτική ακτή (Ουρανούπολη–Δάφνη)' : 'ανατολική ακτή (Ιερισσός)');
                    const warn = createEl('p', 'live-note', `Ενισχυμένοι άνεμοι/βροχόπτωση (${coastNote}) — ελέγξτε τις λιμενικές αρχές & Αγιορείτικες Γραμμές (η πρόγνωση καιρού δεν αποτελεί δελτίο πλόων)`);
                    warn.style.color = '#8b1e1e';
                    warn.style.fontWeight = '600';
                    card.append(warn);
                }
                if (placeNames.length && byDate.size > 0) {
                    card.append(createEl('p', 'muted-sub', `Μονές πλάνου: ${placeNames.join(', ')}`));
                }
                return card;
            });

            gridEl.replaceChildren(...cards);
        }

        if (!document.body.dataset.kairosBridgeAccBound) {
            document.body.dataset.kairosBridgeAccBound = '1';
            window.addEventListener('athos:account-changed', () => {
                if (qs('#kairosPilgrimBridge')) renderBridge();
            });
            window.addEventListener('athos:plan-updated', () => {
                if (qs('#kairosPilgrimBridge')) renderBridge();
            });
        }

        renderBridge();
    }

    // ===== 12. Interactive Generic Monastery Schematic (/agion-oros/) & Knowledge Graph Atlas =====
    function initInteractiveGuides() {
        const archInfo = qs('#archRoomInfo');
        const archBtns = Array.from(document.querySelectorAll('[data-arch-room]'));
        if (archInfo && archBtns.length) {
            const ROOMS = {
                katholikon: 'Καθολικό: Ο κεντρικός ναός στο κέντρο της αυλής της Μονής, όπου τελούνται οι κύριες καθημερινές ακολουθίες, οι αγρυπνίες και οι πανηγύρεις.',
                trapeza: 'Τράπεζα: Η κοινή εστίαση των μοναχών και των φιλοξενουμένων, συνήθως απέναντι από τη δυτική θύρα του Καθολικού, με αγιογραφίες και αναγνώσματα.',
                archontariki: 'Αρχονταρίκι: Ο χώρος υποδοχής των προσκυνητών όπου γίνεται η καταγραφή του Διαμονητηρίου και η τακτοποίηση της φιλοξενίας.',
                kellia: 'Κελιά & Αμυντικός Πύργος: Οι πτέρυγες διαμονής περιμετρικά της αυλής και ο ιστορικός πύργος που προστάτευε τη Μονή και στέγαζε παλαιά κειμήλια ή βιβλιοθήκη.'
            };
            archBtns.forEach((btn) => {
                btn.addEventListener('click', () => {
                    archBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
                    archInfo.textContent = ROOMS[btn.dataset.archRoom] || '';
                });
            });
        }

        const atlasList = qs('#atlasEntities');
        if (atlasList) {
            const ENTITIES = [
                {
                    id: 'athanasios',
                    name: 'Άγιος Αθανάσιος ο Αθωνίτης (ίδρ. 963 μ.Χ.)',
                    calDate: '5 Ιουλίου (Παλαιό · 18 Ιουλίου πολ.)',
                    isoExample: '2026-07-18',
                    rel: 'Ιδρυτής της Ιεράς Μονής Μεγίστης Λαύρας — πρωτοπόρος του οργανωμένου κοινοβιακού μοναχισμού στον Άθωνα.',
                    moniHref: relToRoot('mones/moni-01/index.html'),
                    moniLabel: 'Ι.Μ. Μεγίστης Λαύρας'
                },
                {
                    id: 'paisios',
                    name: 'Όσιος Παΐσιος ο Αγιορείτης',
                    calDate: '29 Ιουνίου / 12 Ιουλίου (Νέο) · 29 Ιουνίου (Παλαιό)',
                    isoExample: '2026-07-12',
                    rel: 'Ασκήτευσε στην Ι.Μ. Εσφιγμένου, στην Ι.Μ. Φιλοθέου, στη Μονή Στομίου και στο Κελλί Παναγούδας (Ι.Μ. Κουτλουμουσίου).',
                    moniHref: relToRoot('mones/moni-06/index.html'),
                    moniLabel: 'Ι.Μ. Κουτλουμουσίου & Φιλοθέου'
                },
                {
                    id: 'silouanos',
                    name: 'Όσιος Σιλουανός ο Αθωνίτης',
                    calDate: '11 Σεπτεμβρίου (Παλαιό · 24 Σεπτεμβρίου πολ.)',
                    isoExample: '2026-09-24',
                    rel: 'Μοναχός της Ιεράς Μονής Αγίου Παντελεήμονος (Ρωσικό), διδάσκαλος της προσευχής υπέρ παντός του κόσμου.',
                    moniHref: relToRoot('mones/moni-19/index.html'),
                    moniLabel: 'Ι.Μ. Αγίου Παντελεήμονος'
                },
                {
                    id: 'palamas',
                    name: 'Άγιος Γρηγόριος ο Παλαμάς',
                    calDate: 'Β΄ Κυριακή Νηστειών & 14 Νοεμβρίου',
                    isoExample: '2026-11-27',
                    rel: 'Ασκήτευσε στη Μεγίστη Λαύρα, στη Σκήτη Γλωσσίας και διετέλεσε ηγούμενος στην Ι.Μ. Εσφιγμένου (ησυχαστική παράδοση).',
                    moniHref: relToRoot('mones/moni-18/index.html'),
                    moniLabel: 'Ι.Μ. Εσφιγμένου & Λαύρα'
                }
            ];
            atlasList.replaceChildren();
            ENTITIES.forEach((e) => {
                const card = createEl('article', 'hub-card');
                card.append(createEl('span', 'hub-card-kicker', e.calDate));
                card.append(createEl('h3', '', e.name));
                const srcBtn = createEl('button', 'choice-sources-btn', '(πληροφορίες)');
                srcBtn.type = 'button';
                srcBtn.setAttribute('aria-expanded', 'false');
                const infoBody = createEl('div', 'choice-info-body');
                infoBody.hidden = true;
                infoBody.append(createEl('p', '', e.rel));
                card.append(srcBtn, infoBody);
                const row = createEl('div', 'hero-cta-row');
                row.style.justifyContent = 'flex-start';
                const aMon = createEl('a', 'hub-card-link', `${e.moniLabel} →`);
                aMon.href = e.moniHref;
                const aCal = createEl('a', 'hub-card-link', 'Ημερολόγιο →');
                aCal.href = relToRoot(`imerologio/index.html?date=${e.isoExample}&calendar=old`);
                row.append(aMon, aCal);
                card.append(row);
                atlasList.append(card);
            });
        }
    }

    // ===== 13. Live Crossref & OpenAlex Bibliography Search (/vivliothiki/) =====
    function initBibSearch() {
        const formBox = qs('#bibSearchBox');
        const qIn = qs('#bibQuery');
        const btn = qs('#bibSearchBtn');
        const statusEl = qs('#bibStatus');
        const out = qs('#bibResults');
        if (!formBox || !qIn || !out) return;

        let bibAbort = null;

        async function runBibSearch(query, displayLabel) {
            const cleanQ = String(query || '').trim();
            const label = displayLabel || cleanQ;
            if (cleanQ.length < 2) {
                setText(statusEl, 'Εισαγάγετε τουλάχιστον 2 χαρακτήρες.');
                return;
            }
            if (bibAbort) bibAbort.abort();
            bibAbort = new AbortController();
            setText(statusEl, `Αναζήτηση βιβλιογραφίας («${label}»)…`);
            out.replaceChildren();

            const crUrl = `https://api.crossref.org/works?query=${encodeURIComponent(cleanQ)}&rows=6&select=DOI,title,author,published,URL,publisher,type`;
            const oaUrl = `https://api.openalex.org/works?search=${encodeURIComponent(cleanQ)}&per-page=6&select=id,doi,title,publication_year,authorships,primary_location`;

            const results = [];
            let crCount = 0;
            let oaCount = 0;

            await Promise.all([
                getCachedJSON(crUrl, bibAbort.signal, (d) => Array.isArray(d?.message?.items), TTL_DAILY)
                    .then((res) => {
                        res.value.message.items.forEach((it) => {
                            const doi = (it.DOI || '').toLowerCase();
                            if (!doi) return;
                            crCount++;
                            results.push({
                                key: doi,
                                src: 'Crossref',
                                title: Array.isArray(it.title) ? it.title[0] : (it.title || it.DOI),
                                authors: Array.isArray(it.author) ? it.author.slice(0, 3).map((a) => [a.given, a.family].filter(Boolean).join(' ')).join(', ') : '',
                                yr: it.published?.['date-parts']?.[0]?.[0] || '',
                                pub: it.publisher || '',
                                url: it.URL || `https://doi.org/${it.DOI}`,
                                doi: it.DOI
                            });
                        });
                    }).catch(() => {}),
                getCachedJSON(oaUrl, bibAbort.signal, (d) => Array.isArray(d?.results), TTL_DAILY)
                    .then((res) => {
                        res.value.results.forEach((it) => {
                            const rawDoi = (it.doi || '').replace(/^https?:\/\/doi\.org\//i, '');
                            const key = rawDoi ? rawDoi.toLowerCase() : it.id;
                            if (!key) return;
                            oaCount++;
                            results.push({
                                key,
                                src: 'OpenAlex',
                                title: it.title || it.id,
                                authors: Array.isArray(it.authorships) ? it.authorships.slice(0, 3).map((a) => a.author?.display_name).filter(Boolean).join(', ') : '',
                                yr: it.publication_year || '',
                                pub: it.primary_location?.source?.display_name || '',
                                url: it.doi || it.id,
                                doi: rawDoi || it.id
                            });
                        });
                    }).catch(() => {})
            ]);

            if (bibAbort.signal.aborted) return;
            const deduped = [];
            const seen = new Set();
            results.forEach((r) => {
                if (seen.has(r.key)) return;
                seen.add(r.key);
                deduped.push(r);
            });

            if (!deduped.length) {
                setText(statusEl, 'Δεν βρέθηκαν καταχωρίσεις για αυτόν τον όρο.');
                return;
            }
            setText(statusEl, `Βρέθηκαν ${deduped.length} σχετικές δημοσιεύσεις.`);
            deduped.forEach((it) => {
                const card = createEl('article', 'hub-card');
                card.append(createEl('span', 'hub-card-kicker', [it.yr, it.pub].filter(Boolean).join(' · ') || 'Βιβλιογραφία'));
                const h3 = document.createElement('h3');
                const a = document.createElement('a');
                a.href = it.url;
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
                a.textContent = it.title;
                h3.append(a);
                card.append(h3);
                if (it.authors) card.append(createEl('p', 'muted-sub', it.authors));
                const actions = createEl('div', 'icon-toolbar');
                const Ico = window.AthosIcons;
                const copyBtn = Ico
                    ? Ico.makeControl({ icon: 'copy', label: `Αντιγραφή παραπομπής: ${it.title}`, tooltip: 'Αντιγραφή παραπομπής' })
                    : createEl('button', 'control-btn', 'Αντιγραφή παραπομπής');
                copyBtn.type = 'button';
                copyBtn.addEventListener('click', async () => {
                    try {
                        await navigator.clipboard.writeText(`${it.title}${it.authors ? ' — ' + it.authors : ''} (${it.yr}) ${it.url}`);
                        if (Ico) {
                            copyBtn.classList.add('is-active');
                            Ico.setIconElement(copyBtn, 'check', { label: 'Αντιγράφηκε' });
                            Ico.setCardStatus(copyBtn, 'Αντιγράφηκε η παραπομπή');
                        } else {
                            copyBtn.textContent = 'Αντιγράφηκε';
                        }
                    } catch (e) {}
                });
                /* Generic save removed — bibliography has copy-citation */
                actions.append(copyBtn);
                card.append(actions);
                out.append(card);
            });
        }

        btn?.addEventListener('click', () => {
            const raw = String(qIn.value || '').trim();
            const map = { 'Άγιον Όρος': 'Mount Athos', 'Μεγίστη Λαύρα': 'Great Lavra Athos', 'Βατοπέδι': 'Vatopedi Athos', 'Αθωνικά Χειρόγραφα': 'Byzantine manuscripts Athos' };
            runBibSearch(map[raw] || raw, raw);
        });
        qIn.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                btn?.click();
            }
        });
        document.querySelectorAll('[data-bib-preset]').forEach((chip) => {
            chip.addEventListener('click', () => {
                qIn.value = chip.dataset.bibPreset;
                runBibSearch(chip.dataset.bibApi || chip.dataset.bibPreset, chip.dataset.bibPreset);
            });
        });
    }

    // ===== Canonical Reverse Ecclesiastical Readings Index (Algorithmic Pascha / Fixed Dates) =====
    const REVERSE_READINGS_INDEX = [
        { id: 'telonou', title: 'Κυριακή Τελώνου & Φαρισαίου (Άνοιγμα Τριωδίου)', ref: 'Λουκ. 18:10-14', refQ: 'Λουκ. 18:10', keywords: 'τελωνου φαρισαιου ανοιγμα τριωδιου ταπεινωση λουκ 18 10', movableOffset: -70 },
        { id: 'asotou', title: 'Κυριακή του Ασώτου Υιού (Παραβολή)', ref: 'Λουκ. 15:11-32', refQ: 'Λουκ. 15:11', keywords: 'ασωτου υιου παραβολη πατερικη επιστροφη λουκ 15 11', movableOffset: -63 },
        { id: 'apokreo', title: 'Κυριακή της Απόκρεω (Μέλλοντος Κρίσεως)', ref: 'Ματθ. 25:31-46', refQ: 'Ματθ. 25:31', keywords: 'αποκρεω μελλουσης κρισεως πεινων διψων ματθ 25 31', movableOffset: -56 },
        { id: 'tyrofagou', title: 'Κυριακή της Τυροφάγου (Συγχώρησης)', ref: 'Ματθ. 6:14-21', refQ: 'Ματθ. 6:14', keywords: 'τυροφαγου συγχωρησεως θησαυρος ουρανος ματθ 6 14', movableOffset: -49 },
        { id: 'kathara-devtera', title: 'Καθαρά Δευτέρα (Αρχή Μεγάλης Τεσσαρακοστής)', ref: 'Ησαΐας 1:1-20 · Μ. Απόδειπνον', refQ: 'Ησαΐας 1', keywords: 'καθαρα δευτερα μεγαλη τεσσαρακοστη σαρακοστη αρχη νηστειας', movableOffset: -48 },
        { id: 'orthodoxias', title: 'Α΄ Κυριακή Νηστειών — Της Ορθοδοξίας', ref: 'Ιωάν. 1:43-51', refQ: 'Ιωάν. 1:43', keywords: 'ορθοδοξιας εικονων πρωτη κυριακη νηστειων φιλιππος ναθαναηλ ιωαν 1 43', movableOffset: -42 },
        { id: 'palamas', title: 'Β΄ Κυριακή Νηστειών — Αγίου Γρηγορίου Παλαμά', ref: 'Μάρκ. 2:1-12', refQ: 'Μάρκ. 2:1', keywords: 'γρηγοριου παλαμα δευτερα κυριακη νηστειων παραλυτικος καπερναουμ μαρκ 2 1', movableOffset: -35 },
        { id: 'stavroproskynisi', title: 'Γ΄ Κυριακή Νηστειών — Σταυροπροσκυνήσεως', ref: 'Μάρκ. 8:34–9:1', refQ: 'Μάρκ. 8:34', keywords: 'σταυροπροσκυνησεως σταυρο τιμιος σταυρος απαρνησασθω εαυτον μαρκ 8 34', movableOffset: -28 },
        { id: 'klimakos', title: 'Δ΄ Κυριακή Νηστειών — Οσίου Ιωάννου της Κλίμακος', ref: 'Μάρκ. 9:17-31', refQ: 'Μάρκ. 9:17', keywords: 'ιωαννου κλιμακος κλιμαξ δαιμονιζομενος νηστεια προσευχη μαρκ 9 17', movableOffset: -21 },
        { id: 'akathistos', title: 'Σάββατο του Ακαθίστου Ύμνου (Ε΄ Εβδ. Νηστειών / Χαιρετισμοί)', ref: 'Ψαλμ. & Ακάθιστος (Χαίρε Νύμφη Ανύμφευτε)', refQ: 'Λουκ. 1:26', keywords: 'ακαθιστος υμνος χαιρετισμοι θεοτοκου παντων χαρα μαριας', movableOffset: -15 },
        { id: 'aigyptias', title: 'Ε΄ Κυριακή Νηστειών — Οσίας Μαρίας της Αιγυπτίας', ref: 'Μάρκ. 10:32-45', refQ: 'Μάρκ. 10:32', keywords: 'μαριας αιγυπτιας μετανοια ποτηριον μαρκ 10 32', movableOffset: -14 },
        { id: 'vaion', title: 'Κυριακή των Βαΐων (Είσοδος στα Ιεροσόλυμα)', ref: 'Ιωάν. 12:1-18', refQ: 'Ιωάν. 12:1', keywords: 'βαιων λαζαρου ωσαννα ιεροσολυμα ιωαν 12 1', movableOffset: -7 },
        { id: 'pascha', title: 'Αγία & Μεγάλη Κυριακή του Πάσχα', ref: 'Ιωάν. 1:1-17 (Εν αρχή ην ο Λόγος)', refQ: 'Ιωάν. 1:1', keywords: 'πασχα ανασταση εν αρχη ην ο λογος ιωαν 1 1 αγιο φως', movableOffset: 0 },
        { id: 'thoma', title: 'Κυριακή του Θωμά (Αντίπασχα)', ref: 'Ιωάν. 20:19-31', refQ: 'Ιωάν. 20:19', keywords: 'θωμα αντιπασχα ψηλαφηση πιστος ιωαν 20 19', movableOffset: 7 },
        { id: 'samaritidos', title: 'Κυριακή της Σαμαρείτιδος (Φωτεινής)', ref: 'Ιωάν. 4:5-42', refQ: 'Ιωάν. 4:5', keywords: 'σαμαρειτιδος φρεαρ ιακωβ υδωρ ζων ιωαν 4 5', movableOffset: 28 },
        { id: 'pateron', title: 'Κυριακή Αγίων Πατέρων Α΄ Οικουμενικής Συνόδου', ref: 'Ιωάν. 17:1-13 (Αρχιερατική προσευχή)', refQ: 'Ιωάν. 17:1', keywords: 'αγιων πατερων οικουμενικη συνοδος ιν ωσιν εν ιωαν 17 1', movableOffset: 42 },
        { id: 'pentikosti', title: 'Κυριακή της Πεντηκοστής', ref: 'Ιωάν. 7:37-52, 8:12', refQ: 'Ιωάν. 7:37', keywords: 'πεντηκοστη αγιο πνευμα υδωρ ιωαν 7 37 πραξεις 2', movableOffset: 49 },
        { id: 'agion-panton', title: 'Κυριακή Αγίων Πάντων', ref: 'Ματθ. 10:32-38, 19:27-30', refQ: 'Ματθ. 10:32', keywords: 'αγιων παντων ομολογηση αρκη ματθ 10 32', movableOffset: 56 },
        { id: 'kalos-samaritis', title: 'Παραβολή του Καλού Σαμαρείτη (Κυριακή Η΄ Λουκά)', ref: 'Λουκ. 10:25-37', refQ: 'Λουκ. 10:25', keywords: 'καλου σαμαρειτη σαμαρειτης πλησιον ελεος λουκ 10 25', sundayWindow: { m: 11, start: 12, end: 18 }, seasonNote: 'Αναγιγνώσκεται την Κυριακή μεταξύ 12 και 18 Νοεμβρίου κατά το εκάστοτε ημερολόγιο (Κυριακή Η΄ Λουκά).' },
        { id: 'gennisi', title: 'Γέννηση του Χριστού (Χριστούγεννα)', ref: 'Ματθ. 2:1-12', refQ: 'Ματθ. 2:1', keywords: 'χριστουγεννα γεννηση μαγοι βηθλεεμ αστηρ ματθ 2 1', fixedNew: '12-25', fixedOldSameJulian: true },
        { id: 'theofaneia', title: 'Άγια Θεοφάνεια (Βάπτιση του Κυρίου)', ref: 'Ματθ. 3:13-17 · Ιορδάνης', refQ: 'Ματθ. 3:13', keywords: 'θεοφανεια βαπτιση ιορδανης αγιασμος ματθ 3 13', fixedNew: '01-06', fixedOldSameJulian: true },
        { id: 'evangelismos', title: 'Ευαγγελισμός της Υπεραγίας Θεοτόκου', ref: 'Λουκ. 1:24-38', refQ: 'Λουκ. 1:24', keywords: 'ευαγγελισμος γαβριηλ χαιρε κεχαριτωμενη λουκ 1 24 λουκ 1 26', fixedNew: '03-25', fixedOldSameJulian: true },
        { id: 'koimisi', title: 'Κοίμηση της Υπεραγίας Θεοτόκου', ref: 'Λουκ. 10:38-42, 11:27-28', refQ: 'Λουκ. 10:38', keywords: 'κοιμηση θεοτοκου δεκαπενταυγουστος μαρθα μαρια λουκ 10 38', fixedNew: '08-15', fixedOldSameJulian: true },
        { id: 'nicodemus-night', title: 'Ευαγγέλιο Ιωάν. 3:16 (Ούτω γαρ ηγάπησεν ο Θεός τον κόσμον)', ref: 'Ιωάν. 3:16-21 (Τρίτη της Διακαινησίμου Β΄ εβδομάδας / Τρίτη του Θωμά)', refQ: 'Ιωάν. 3:16', keywords: 'ιωαν 3 16 ιωαννην 3 16 κατα ιωαννην ουτω γαρ ηγαπησεν νικοδημος θωμα διακαινησιμου', movableOffset: 9, seasonNote: 'Ανάγνωσμα Τρίτης του Θωμά (Τρίτης Β΄ εβδομάδας από του Πάσχα)· συναφές ανάγνωσμα (Ιωάν. 3:13-17) τελείται και την Κυριακή προ της Υψώσεως.' }
    ];

    function normGreekText(s) {
        return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ς/g, 'σ').replace(/[:.;,/]/g, ' ').trim();
    }

    function queryReverseReadingsImpl(queryRaw, yearIn) {
        const y = Math.min(2099, Math.max(1925, Number(yearIn) || Number(athensDateKey(new Date()).slice(0, 4))));
        const pascha = orthodoxPaschaCivil(y);
        const q = normGreekText(queryRaw);
        const tokens = q.split(/\s+/).filter(Boolean);
        return REVERSE_READINGS_INDEX.filter((item) => {
            if (!tokens.length) return true;
            const hay = normGreekText(`${item.title} ${item.ref} ${item.keywords}`);
            return tokens.every((tk) => hay.includes(tk));
        }).map((item) => {
            let civilNew = '';
            let civilOld = '';
            if (typeof item.movableOffset === 'number') {
                civilNew = shiftCivilKey(pascha, item.movableOffset);
                civilOld = civilNew; // Movable Paschalion is shared!
            } else if (item.sundayWindow) {
                const { m, start, end } = item.sundayWindow;
                for (let d = start; d <= end; d++) {
                    const k = makeKey(y, m, d);
                    if (utcMidday(k).getUTCDay() === 0) { civilNew = k; break; }
                }
                for (let d = start; d <= end; d++) {
                    const k = julianToCivilKey(makeKey(y, m, d));
                    if (utcMidday(k).getUTCDay() === 0) { civilOld = k; break; }
                }
            } else if (item.fixedNew) {
                civilNew = `${y}-${item.fixedNew}`;
                civilOld = item.fixedOldSameJulian ? julianToCivilKey(civilNew) : civilNew;
            }
            return { ...item, year: y, civilNew, civilOld };
        });
    }

    // ===== Birthdate / Historical Date Explorer (/imerologio/) — ZERO STORAGE =====
    function initBirthdateExplorer() {
        const box = qs('#birthdateExplorerBox');
        const textIn = qs('#birthDateText');
        const pickIn = qs('#birthDatePicker');
        const btn = qs('#birthExploreBtn');
        const out = qs('#birthExplorerResult');
        if (!box || !out) return;

        function parseFlexibleDate(raw) {
            const s = String(raw || '').trim();
            if (isValidDateKey(s)) return s;
            const m = s.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2}|\d{4})$/);
            if (!m) return null;
            const d = Number(m[1]);
            const mo = Number(m[2]);
            let y = Number(m[3]);
            if (m[3].length === 2) y += y >= 25 ? 1900 : 2000;
            if (y < 1925 || y > 2099) return null;
            const k = makeKey(y, mo, d);
            return isValidDateKey(k) ? k : null;
        }

        async function runExplore(rawInput) {
            const civilKey = parseFlexibleDate(rawInput);
            out.replaceChildren();
            if (!civilKey) {
                out.append(createEl('p', 'live-note', 'Εισαγάγετε έγκυρη ημερομηνία μεταξύ 1925 και 2099 (π.χ. 15/05/1984).'));
                return;
            }
            if (pickIn) pickIn.value = civilKey;
            const oldKey = civilToJulianKey(civilKey);
            const yr = Number(civilKey.slice(0, 4));
            const pascha = orthodoxPaschaCivil(yr);
            const paschaDist = diffCivilDays(pascha, civilKey);
            const eoNew = getGreekEortologioEntries(civilKey, 'new', paschaDist);
            const eoOld = getGreekEortologioEntries(civilKey, 'old', paschaDist);

            let seasonTxt = 'Κανονική περίοδος έτους';
            if (paschaDist >= -70 && paschaDist <= -49) seasonTxt = 'Περίοδος Τριωδίου';
            else if (paschaDist >= -48 && paschaDist <= -8) seasonTxt = 'Αγία & Μεγάλη Τεσσαρακοστή';
            else if (paschaDist >= -7 && paschaDist <= -1) seasonTxt = 'Αγία & Μεγάλη Εβδομάδα';
            else if (paschaDist === 0) seasonTxt = 'Κυριακή του Πάσχα!';
            else if (paschaDist > 0 && paschaDist <= 49) seasonTxt = 'Περίοδος Πεντηκοσταρίου (Διακαινήσιμος / Αναστάσιμη περίοδος)';

            const card = createEl('article', 'hub-card');
            card.append(createEl('span', 'hub-card-kicker', `Ιστορικός Υπολογισμός (1925–2099) · Χωρίς αποθήκευση · ${seasonTxt}`));
            card.append(createEl('h3', '', `${formatGreekDate(civilKey, true)}`));
            card.append(createEl('p', 'countdown-date', `Παλαιό Ιουλιανό (Αγιορείτικο): ${formatGreekDate(oldKey, false)} (η Εκκλησία της Ελλάδος υιοθέτησε το Νέο το 1924)`));
            card.append(createEl('p', 'muted-sub', `Μνήμες (Νέο): ${eoNew.length ? eoNew.join(', ') : 'Δείτε το πλήρες Συναξάρι'} · (Παλαιό): ${eoOld.length ? eoOld.join(', ') : '—'}`));

            const statusLine = createEl('p', 'live-note', 'Έλεγχος νηστείας ημέρας…');
            card.append(statusLine);

            const row = createEl('div', 'hero-cta-row');
            row.style.justifyContent = 'flex-start';
            row.style.marginTop = '0.55rem';
            const goCal = createEl('a', 'control-btn', 'Άνοιγμα Ημερολογίου για αυτή τη μέρα →');
            goCal.href = `?date=${civilKey}#liveDayStatus`;
            const goRead = createEl('a', 'control-btn', 'Αναγνώσματα ημέρας →');
            goRead.href = `anagnosmata/index.html?date=${civilKey}`;
            row.append(goCal, goRead);
            card.append(row);
            out.append(card);

            try {
                const daySt = await fetchDayWithFallback(civilKey, 'old', null);
                const inf = window.AthosContext.translateFastInfo(daySt);
                statusLine.textContent = inf
                    ? `Νηστεία (Παλαιό): ${inf.levelDesc} — ${inf.exceptionDesc}`
                    : 'Τοπικός υπολογισμός ολοκληρώθηκε.';
            } catch (e) {
                statusLine.textContent = 'Υπολογισμός ημέρας εβδομάδας & Πασχαλίου ολοκληρώθηκε (εκτός δικτύου για πίνακα νηστείας).';
            }
        }

        btn?.addEventListener('click', () => runExplore(textIn?.value?.trim() || pickIn?.value || ''));
        pickIn?.addEventListener('change', () => {
            if (textIn) textIn.value = pickIn.value.split('-').reverse().join('/');
            runExplore(pickIn.value);
        });
        textIn?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); runExplore(textIn.value); }
        });
    }

    // ===== Reverse Readings UI (/imerologio/anagnosmata/) =====
    function initReverseReadingsExplorer() {
        const box = qs('#reverseReadingsBox');
        const qIn = qs('#revReadQuery');
        const yrIn = qs('#revReadYear');
        const out = qs('#revReadResults');
        if (!box || !out) return;

        const nowYr = Number(athensDateKey(new Date()).slice(0, 4));
        if (yrIn && !yrIn.value) yrIn.value = String(nowYr);

        function render() {
            const yr = Number(yrIn?.value) || nowYr;
            const hits = queryReverseReadingsImpl(qIn?.value || '', yr);
            out.replaceChildren();
            if (!hits.length) {
                out.append(createEl('p', 'live-note', 'Δεν βρέθηκε αντίστοιχη παραβολή ή εορτή στο τοπικό ευρετήριο αναγνωσμάτων.'));
                return;
            }
            hits.slice(0, 12).forEach((it) => {
                const card = createEl('article', 'hub-card');
                card.append(createEl('span', 'hub-card-kicker', `${it.ref} · Έτος ${it.year}`));
                card.append(createEl('h3', '', it.title));
                const dTxt = it.civilNew === it.civilOld
                    ? `Ημερομηνία (Παλαιό & Νέο): ${formatGreekDate(it.civilNew, true)}`
                    : `Νέο: ${formatGreekDate(it.civilNew, true)} · Παλαιό (Αγιορ.): ${formatGreekDate(it.civilOld, true)}`;
                card.append(createEl('p', 'countdown-date', dTxt));
                if (it.seasonNote) card.append(createEl('p', 'muted-sub', it.seasonNote));
                const row = createEl('div', 'hero-cta-row');
                row.style.justifyContent = 'flex-start';
                row.style.marginTop = '0.5rem';
                const goR = createEl('a', 'control-btn', 'Αναγνώσματα ημέρας →');
                goR.href = `?date=${it.civilOld}`;
                row.append(goR);
                const evgLink = createEl('a', 'control-btn', 'Μελέτη 1904 →');
                evgLink.href = relToRoot(`evangelio/index.html?q=${encodeURIComponent(it.refQ)}`);
                row.append(evgLink);
                if (window.AthosPersonalCalendar) {
                    const addCal = createEl('button', 'control-btn', '+ Στο Ημερολόγιό μου');
                    addCal.type = 'button';
                    addCal.addEventListener('click', () => {
                        const res = window.AthosPersonalCalendar.saveEvent({
                            title: it.title,
                            date: it.civilOld,
                            category: 'feast',
                            allDay: true,
                            color: '#b99a58'
                        });
                        if (res?.ok) {
                            addCal.textContent = 'Προστέθηκε ✓';
                            addCal.disabled = true;
                        }
                    });
                    row.append(addCal);
                }
                card.append(row);
                out.append(card);
            });
        }

        qIn?.addEventListener('input', render);
        yrIn?.addEventListener('change', render);
        document.querySelectorAll('[data-rev-preset]').forEach((b) => {
            b.addEventListener('click', () => {
                if (qIn) qIn.value = b.dataset.revPreset;
                render();
            });
        });
        render();
    }

    // ===== Public Fullscreen Kiosk Display (/ora-athonos/?display=kiosk) =====
    function initKioskDisplay() {
        const toggleBtn = qs('#kioskToggleBtn');
        const wakeBtn = qs('#kioskWakeBtn');
        const exitBtn = qs('#kioskExitBtn');
        const banner = qs('#kioskPublicBanner');
        const photoImg = qs('#kioskPhotoImg');
        const photoCap = qs('#kioskPhotoCaption');
        if (!toggleBtn || !banner) return;

        const ARCHIVE_PHOTOS = [
            { src: relToRoot('photos/hero_icon_cross.jpg'), cap: 'Άγιον Όρος — Κορυφή & Σταυρός Άθωνα (Δημόσιο Αρχείο)' },
            { src: relToRoot('photos/nature/nature_001.jpg'), cap: 'Αθωνικά Καθιδρύματα — Φύση & Ησυχία (Προσκυνηματικό Αρχείο)' },
            { src: relToRoot('photos/nature/nature_002.jpg'), cap: 'Ιερές Μονές Άθωνα — Παραδοσιακή Αρχιτεκτονική' },
            { src: relToRoot('photos/nature/nature_003.jpg'), cap: 'Περιβόλι της Παναγίας — Άποψη Αγίου Όρους' }
        ];
        let pIdx = 0;
        let wakeSentinel = null;
        let isKiosk = false;

        async function loadPublicTodayInfo() {
            const todayK = athensDateKey(new Date());
            const pascha = orthodoxPaschaCivil(Number(todayK.slice(0, 4)));
            const saints = getGreekEortologioEntries(todayK, 'old', diffCivilDays(pascha, todayK));
            setText('kioskSaintsSummary', saints.length ? saints.slice(0, 3).join(' · ') : 'Ημερήσια μνήμη Αγίων (Δείτε Ημερολόγιο)');
            try {
                const st = await fetchDayWithFallback(todayK, 'old', null);
                const fi = window.AthosContext.translateFastInfo(st);
                if (fi) setText('kioskFastBadge', `Παλαιό Ημερολόγιο · ${fi.levelDesc} (${fi.exceptionDesc})`);
            } catch (e) {}
        }

        function rotatePhoto() {
            if (!photoImg) return;
            pIdx = (pIdx + 1) % ARCHIVE_PHOTOS.length;
            photoImg.src = ARCHIVE_PHOTOS[pIdx].src;
            if (photoCap) photoCap.textContent = ARCHIVE_PHOTOS[pIdx].cap;
        }

        async function setKioskMode(on) {
            isKiosk = Boolean(on);
            document.body.classList.toggle('athos-kiosk-mode', isKiosk);
            banner.hidden = !isKiosk;
            if (wakeBtn) wakeBtn.hidden = !isKiosk;
            if (exitBtn) exitBtn.hidden = !isKiosk;
            toggleBtn.textContent = isKiosk ? 'Ενεργή Αγιορείτικη Οθόνη (Δημόσια)' : 'Λειτουργία Πλήρους Οθόνης (Αγιορείτικη Οθόνη / Tablet / Ενορία)';
            if (isKiosk) {
                await loadPublicTodayInfo();
                if (!liveSlideTimer) liveSlideTimer = setInterval(rotatePhoto, 20000);
                if (document.fullscreenEnabled && !document.fullscreenElement && document.documentElement.requestFullscreen) {
                    document.documentElement.requestFullscreen().catch(() => {});
                }
            } else {
                if (liveSlideTimer) { clearInterval(liveSlideTimer); liveSlideTimer = null; }
                if (wakeSentinel) { try { await wakeSentinel.release(); } catch (e) {} wakeSentinel = null; }
                if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
            }
        }

        toggleBtn.addEventListener('click', () => setKioskMode(!isKiosk));
        exitBtn?.addEventListener('click', () => setKioskMode(false));
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isKiosk) setKioskMode(false); }, liveAbort ? { signal: liveAbort.signal } : undefined);
        wakeBtn?.addEventListener('click', async () => {
            if (!('wakeLock' in navigator)) {
                wakeBtn.textContent = 'Ο browser δεν υποστηρίζει Wake Lock';
                return;
            }
            try {
                wakeSentinel = await navigator.wakeLock.request('screen');
                wakeBtn.textContent = 'Οθόνη Ενεργή (Wake Lock) ✓';
            } catch (e) {
                wakeBtn.textContent = 'Αδύνατη η δέσμευση Wake Lock';
            }
        });

        try {
            if (new URLSearchParams(window.location.search).get('display') === 'kiosk') setKioskMode(true);
        } catch (e) {}
    }

    // ===== Read-Only Source Freshness & Health Panel (/piges/) =====
    function initPigesFreshness() {
        const box = qs('#pigesHealthBox');
        const sum = qs('#pigesFreshnessSummary');
        const grid = qs('#pigesHealthGrid');
        if (!box || !grid) return;

        const news = window.ATHOS_NEWS;
        const ts = news?.generatedAt ? new Date(news.generatedAt) : null;
        const tsValid = ts && !Number.isNaN(ts.getTime());
        const ageHours = tsValid ? Math.round((Date.now() - ts.getTime()) / 3600000) : null;
        const isStale = ageHours === null || ageHours > 72;
        if (sum) {
            sum.textContent = tsValid
                ? `Τελευταία ενημέρωση ειδήσεων: ${ts.toLocaleString('el-GR', { timeZone: 'Europe/Athens' })} (${ageHours} ώρες πριν).`
                : 'Δεν βρέθηκαν πρόσφατες καταγραφές ειδήσεων.';
        }

        const cards = [
            {
                k: 'Εκκλησιαστική Επικαιρότητα',
                t: tsValid ? `${(news.items || []).length} άρθρα από ${(news.sources || []).filter((s) => s.ok).length}/${(news.sources || []).length} πηγές` : 'Μη διαθέσιμο',
                d: tsValid ? `Καταγράφηκε: ${news.generatedAt}. Διατηρούνται οι τελευταίες επιτυχείς δημοσιεύσεις.` : 'Αναμένεται ενημέρωση πηγών.'
            },
            {
                k: 'Εορτολόγιο & Νηστεία',
                t: 'Εκκλησιαστικό Ημερολόγιο (Παλαιό & Νέο)',
                d: 'Άμεση προβολή εορτών και νηστειών χωρίς αλλοίωση παραδόσεων (1925–2099).'
            },
            {
                k: 'Καιρός Άθωνα & Θάλασσα',
                t: 'Ζωντανή Μετεωρολογική & Θαλάσσια Πρόγνωση',
                d: 'Ανάκτηση ζωντανών προγνώσεων χωρίς καταγραφή χρηστών.'
            },
            {
                k: 'Χάρτες & Ενορίες',
                t: 'Αναζήτηση Ναών & Προγράμματα Ενοριών',
                d: 'Εμφάνιση κοντινών ναών μόνο έπειτα από δική σας επιλογή πόλης ή θέσης.'
            }
        ];
        grid.replaceChildren();
        cards.forEach((c) => {
            const card = createEl('article', 'hub-card');
            card.append(createEl('span', 'hub-card-kicker', c.k));
            card.append(createEl('h3', '', c.t));
            card.append(createEl('p', 'muted-sub', c.d));
            grid.append(card);
        });
    }

    let liveAbort = null;
    let liveUnsubs = [];
    let liveSlideTimer = null;
    let liveWeatherTimer = null;
    let lastWeatherFetchAt = 0;

    function unmountLivePage() {
        if (liveAbort) {
            liveAbort.abort();
            liveAbort = null;
        }
        if (liveUnsubs.length) {
            liveUnsubs.forEach((fn) => { try { if (typeof fn === 'function') fn(); } catch (e) {} });
            liveUnsubs = [];
        }
        if (liveSlideTimer) {
            clearInterval(liveSlideTimer);
            liveSlideTimer = null;
        }
        if (liveWeatherTimer) {
            clearInterval(liveWeatherTimer);
            liveWeatherTimer = null;
        }
    }

    const HOME_I18N = {
        el: {
            brandName: 'Αγιορείτικο Προσκύνημα',
            searchPlaceholder: 'Αναζήτηση...',
            searchAria: 'Αναζήτηση περιεχομένων',
            accountLink: 'Προσκυνητάρι',
            heroTitle: 'Αγιορείτικο Προσκύνημα',
            heroKicker: 'Προσκυνηματική Συντροφιά',
            psalmVerse: '«Ἐξομολογεῖσθε τῷ Κυρίῳ»',
            psalmRef: 'Ψαλμὸς ρλε΄ (135ος)',
            homeCalMainTitle: 'Εορτολόγιο',
            julianCalTitle: 'Ιουλιανό ημερολόγιο (παλαιό)',
            gregorianCalTitle: 'Γρηγοριανό Ημερολόγιο (νέο)',
            byzLabel: 'Βυζαντινή Ώρα',
            ivirLabel: 'Τάξη Ι.Μ. Ιβήρων',
            civilLabel: 'Κοσμική Ώρα',
            athosWeatherTitle: 'Πρόγνωση Καιρού Άθωνα',
            marineWeatherTitle: 'Θαλάσσια Πρόγνωση',
            todayParen: '(σήμερα)',
            viewCards: 'Κάρτες',
            viewCompact: 'Κατάλογος',
            btnPrev: 'Προηγούμενη',
            btnNext: 'Επόμενη',
            btnFullImg: 'Πλήρης εικόνα',
            secAKicker: 'Α΄ · Η Συντροφιά μας',
            secATitle: 'Η Προσκυνηματική μας Συντροφιά',
            secAP1: 'Το «ΑΓΙΟΡΕΙΤΙΚΟ ΠΡΟΣΚΥΝΗΜΑ» αποτελεί μία προσκυνηματική συντροφιά θρησκευόμενων Ορθοδόξων Χριστιανών, που μοιραζόμαστε τη κοινή μας αγάπη για το ‘Περιβόλι της Παναγιάς’.',
            secAP2: 'Πραγματοποιούμε συχνές επισκέψεις στο Άγιον Όρος προκειμένου να ασκήσουμε τα θρησκευτικά μας καθήκοντα σε περιβάλλον απόλυτης κατάνυξης επιδιώκοντας περισυλλογή και πνευματική ανάταση.',
            secAQuoteLead: 'Απώτερος σκοπός η...',
            secAQuoteVerse: '«καλήν απολογίαν την επί του φοβερού βήματος του Χριστού αιτησώμεθα»',
            secBKicker: 'Β΄ · Ιστορία & Παράδοση',
            secBTitle: 'Στο Περιβόλι της Παναγίας',
            secBP1: 'Το Άγιον Όρος ή Αθωνική Πολιτεία είναι αυτοδιοίκητο τμήμα του Ελληνικού Κράτους στη χερσόνησο του Άθω, το οποίο υπάγεται πνευματικά στο Οικουμενικό Πατριαρχείο Κωνσταντινουπόλεως. Αποτελεί το κορυφαίο παγκόσμιο πνευματικό κέντρο του Ορθόδοξου μοναχισμού και είναι γνωστό στην εκκλησιαστική παράδοση ως «Περιβόλι της Παναγίας»',
            secBSubHeading: 'Βασικά Χαρακτηριστικά & Θεσμικό Πλαίσιο',
            secBItem1Title: 'Διοικητικό και Εκκλησιαστικό Καθεστώς.',
            secBItem1Body: 'Η λειτουργία του κατοχυρώνεται από το άρθρο 105 του Συντάγματος της Ελλάδας και τον Καταστατικό Χάρτη του Αγίου Όρους (1924/1926). Πνευματικά ανήκει στη δικαιοδοσία του Οικουμενικού Πατριαρχείου, ενώ η εσωτερική διοίκηση ασκείται από τις 20 κυρίαρχες Ιερές Μονές μέσω της Ιεράς Κοινότητας και της Ιεράς Επιστασίας στις Καρυές. Το Ελληνικό Κράτος εκπροσωπείται από τον Πολιτικό Διοικητή (μέσω του Υπουργείου Εξωτερικών).',
            secBItem2Title: 'Μοναστική Οργάνωση.',
            secBItem2Body: 'Αποτελείται από 20 Ιερές Μονές (Πατριαρχικές και Σταυροπηγιακές) και τα εξαρτήματά τους (12 Σκήτες, Κελλιά, Καλύβες, Καθίσματα και Ησυχαστήρια). Οι μοναχοί ακολουθούν την κοινοβιακή ή την ησυχαστική παράδοση, αφιερωμένοι στην αδιάλειπτη προσευχή, τη λατρεία και την άσκηση.',
            secBItem3Title: 'Το Άβατο και η Παράδοση.',
            secBItem3Body: 'Βάσει της χιλιόχρονης μοναστικής τάξης και του Καταστατικού Χάρτη (άρθρο 186), ισχύει το άβατο, δηλαδή η απαγόρευση εισόδου στις γυναίκες, για τη διαφύλαξη της μοναστικής ησυχίας και της αφιέρωσης στην Υπεραγία Θεοτόκο.',
            secBItem4Title: 'Πνευματική και Πολιτιστική Κιβωτός.',
            secBItem4Body: 'Με αδιάκοπη μοναστική παρουσία ήδη από τους πρώτους χριστιανικούς αιώνες (και θεσμική οργάνωση από τον 10ο αιώνα με τον Άγιο Αθανάσιο τον Αθωνίτη), το Άγιον Όρος διαφυλάσσει ανεκτίμητα ιερά λείψανα, θαυματουργές εικόνες, χειρόγραφα και βυζαντινά κειμήλια. Από το 1988 περιλαμβάνεται στα Μνημεία Παγκόσμιας Κληρονομιάς της UNESCO.',
            secCKicker: 'Γ΄ · Προετοιμασία & Τυπικό',
            secCTitle: 'Οδηγός Προσκυνητή',
            secCIntro: 'Για την πραγματοποίηση ενός προσκυνήματος στο Άγιον Όρος απαιτείται έγκαιρη οργάνωση, καθώς ισχύει αυστηρό τυπικό εισόδου και φιλοξενίας. Σύμφωνα με τις οδηγίες της Αγιορειτικής Εστίας και των Ιερών Μονών (όπως της Ιεράς Μονής Παντοκράτορος), τα βασικά βήματα είναι τα εξής:',
            secCStep1Title: 'Έκδοση Διαμονητηρίου.',
            secCStep1Pre: 'Αποτελεί την υποχρεωτική άδεια εισόδου και παραμονής (διάρκειας 4 ημερών / 3 διανυκτερεύσεων) και αφορά αποκλειστικά άνδρες. Η κράτηση γίνεται τηλεφωνικά έως και 1 μήνα νωρίτερα στο Γραφείο Προσκυνητών Αγίου Όρους στη Θεσσαλονίκη (Εγνατία 109, Τ.Κ. 54635, email:',
            secCStep1Post: ', τηλέφωνο ημεδαπών: 2310 252575, αλλοδαπών: 2310 252578). Το κόστος ανέρχεται στα 25€ για Ορθοδόξους, 30€–35€ για αλλοδόξους, 10€–18€ για ειδικές κατηγορίες (μαθητές, φοιτητές, κληρωτούς) και δωρεάν για πολύτεκνους.',
            secCStep2Title: 'Κράτηση Φιλοξενίας.',
            secCStep2Body: 'Αφού εξασφαλιστεί η ημερομηνία του Διαμονητηρίου, ο προσκυνητής οφείλει να επικοινωνήσει τηλεφωνικά με το Αρχονταρίκι της κάθε Ιεράς Μονής ή Σκήτης που επιθυμεί να επισκεφθεί, ώστε να δηλώσει την άφιξή του και να εξασφαλίσει διανυκτέρευση. Η φιλοξενία στα Μοναστήρια παρέχεται δωρεάν.',
            secCStep3Title: 'Προκράτηση Ακτοπλοϊκών Εισιτηρίων.',
            secCStep3Body: 'Η πρόσβαση γίνεται αποκλειστικά διά θαλάσσης από την Ουρανούπολη (για τη δυτική πλευρά και τη Δάφνη) ή την Ιερισσό (για την ανατολική πλευρά). Απαιτείται έγκαιρη κράτηση θέσης στα πλοία (π.χ. μέσω της κοινοπραξίας Αγιορειτικές Γραμμές).',
            secCStep4Title: 'Παραλαβή Εγγράφων & Είσοδος.',
            secCStep4Body: 'Την ημέρα της εισόδου, ο προσκυνητής προσέρχεται τουλάχιστον μία ώρα νωρίτερα στο Γραφείο Προσκυνητών της Ουρανούπολης (ή στο λιμάνι της Ιερισσού, κατόπιν συνεννόησης) με την Αστυνομική του Ταυτότητα ή το Διαβατήριο, ώστε να παραλάβει το έντυπο Διαμονητήριο πριν την επιβίβαση.',
            secCRulesHeading: 'Βασικοί Κανόνες Συμπεριφοράς:',
            secCRule1: 'Απαιτείται σεμνή και ευπρεπής ένδυση (υποχρεωτικά μακριά παντελόνια και μακρυμάνικα ρούχα· απαγορεύονται οι βερμούδες και τα κοντά παντελόνια).',
            secCRule2: 'Απαγορεύονται αυστηρά οι βιντεοκάμερες, τα drones, το κάπνισμα στους μοναστηριακούς χώρους, καθώς και η φωτογράφηση εντός των Μονών χωρίς ειδική άδεια.',
            secCWebHeading: 'Χρήσιμες ιστοσελίδες',
            secCTrailsHeading: 'Πίνακας Μονοπατιών Αγίου Όρους',
            secCTrailsBtn: 'Διαδρομές',
            secCTrailsLead: 'Κατάσταση, εκτιμώμενη διάρκεια, αναλυτικές περιγραφές και ίχνη GPS για 130 διαδρομές στο Άγιον Όρος.',
            secCTrailsSearchPh: 'Αναζήτηση αφετηρίας, προορισμού ή σημειώσεων (π.χ. Λαύρα, Καρυές)...',
            secCTrailsAll: 'Όλες (130)',
            secCTrailsGood: 'Καλή',
            secCTrailsPassable: 'Βατή',
            secCTrailsClosed: 'Κλειστή / Παράκαμψη',
            secCTrailsGpxOnly: 'Με ίχνος GPS (.gpx)',
            secCTrailsColFrom: 'Από',
            secCTrailsColTo: 'Προς',
            secCTrailsColStatus: 'Κατάσταση Διαδρομής',
            secCTrailsColDur: 'Διάρκεια',
            secCTrailsColGpx: 'Ίχνη GPS',
            secDKicker: 'Δ΄ · Ιερές Μονές & Σκήτες',
            secDTitle: 'Ιερά Καθιδρύματα',
            secDSketesHeading: 'Ιερές Σκήτες',
            secDFeastsHeading: 'Πανηγύρεις των Ιερών Μονών και Σκητών',
            secDFeastsNote: 'Κυριότερες πανηγύρεις (έως 3 ανά καθίδρυμα — Ιουλιανό εορτολόγιο Αγίου Όρους).',
            secDFColInst: 'Ιερά Μονή / Σκήτη',
            secDFCol1: '1η Πανήγυρις',
            secDFCol2: '2η Πανήγυρις',
            secDFCol3: '3η Πανήγυρις',
            secDMapKicker: 'Γεωγραφία & Διαδρομές',
            secDMapTitle: 'Διαδραστικός Χάρτης Αγίου Όρους',
            secDMapDesc: 'Όλες οι Ιερές Μονές, Σκήτες, Καρυές και λιμένες στον χάρτη με συντεταγμένες και πυξίδα.',
            secDMapLink: 'Άνοιγμα Χάρτη →',
            secDArkKicker: '6 · Επίσημο Αρχείο',
            secDArkTitle: 'Αθωνική Ψηφιακή Κιβωτός και Εικονικές Περιηγήσεις',
            secDArkDesc: 'Ψηφιακά προσκυνητάρια, κειμήλια και εικονικές περιηγήσεις της Αθωνικής Πολιτείας.',
            secDArkLink: 'Επίσκεψη στη Κιβωτό ↗',
            secDPhoneDirBtn: 'Τηλεφωνικός Κατάλογος Αγίου Όρους ↗',
            secEKicker: 'Ε΄ · Οπτικό Υλικό',
            secETitle: 'Αγιορείτικο Οδοιπορικό (Οπτικό Υλικό)',
            secEPhotosHeading: 'Φωτογραφίες',
            secECatNature: 'Καθιδρύματα και φύση (459)',
            secECatTeam: 'Η ομάδα μας (92)',
            secECatIcons: 'Ιερές Εικόνες και Αγιογραφίες (19)',
            secECatMaps: 'Χάρτες (7)',
            secECatNatureLink: 'Καθιδρύματα & Φύση →',
            secECatTeamLink: 'Η ομάδα μας →',
            secECatIconsLink: 'Ιερές Εικόνες & Αγιογραφίες →',
            secECatMapsLink: 'Χάρτες →',
            secFKicker: 'ΣΤ΄ · Βίντεο & Πνευματικές Αναρτήσεις',
            secFTitle: 'Οπτικοακουστικό Αρχείο',
            secFPostsHeading: 'Πνευματικές αναρτήσεις',
            secGKicker: 'Ζ΄ · Εκκλησιαστικές & Αθωνικές Πηγές',
            secGTitle: 'Προτεινόμενα Κανάλια',
            secGK1: 'Πατριαρχείο',
            secGN1: 'Οικουμενικό Πατριαρχείο',
            secGK2: 'Αρχιεπισκοπή Ελλάδος',
            secGN2: 'Ιερά Αρχιεπισκοπή Αθηνών & Εκκλησία της Ελλάδος',
            secGK3: 'Αγία Γραφή',
            secGN3: 'Αποστολική Διακονία — Παλαιά & Καινή Διαθήκη',
            secGK4: 'Πνευματικό Περιοδικό',
            secGN4: 'Πεμπτουσία',
            secGK5: 'Ορθόδοξο Ραδιόφωνο',
            secGN5L: 'Λυδία η Φιλιππησία (Ζωντανή Μετάδοση)',
            secHKicker: 'Η΄ · Μοναστηριακή Τράπεζα',
            secHTitle: 'Αγιορείτικες Συνταγές',
            secHName: 'Αγιορείτικες Συνταγές — π. Νικήτας',
            secHDesc: 'Παραδοσιακή αγιορείτικη μαγειρική και νηστίσιμα εδέσματα από τον μοναχό π. Νικήτα Αγιορείτη (YouTube: agioritikessintages).',
            secHBtn: 'Προβολή στο YouTube ↗',
            btnSources: '(πηγές)',
            btnInfo: '(πληροφορίες)',
            secIKicker: 'Θ΄ · Ψηφιακά Βοηθήματα & Σελίδες',
            secITitle: 'Προτεινόμενες Εφαρμογές / Σελίδες',
            secIName: 'Λαυριωτικό Εγκόλπιο',
            secIDesc: 'Ψηφιακός λειτουργικός συνοδός με τις ακολουθίες και τις προσευχές της Ιεράς Μονής Μεγίστης Λαύρας του Αγίου Όρους (εφαρμογή Android).',
            secI1K: 'Android Εφαρμογή',
            secI1L: 'Λήψη Εφαρμογής ↗',
            secI2K: 'Ιερές Αγρυπνίες',
            secI2T: 'ΑΓΡΥΠΝΙΕΣ',
            secI2D: 'Πρόγραμμα ιερών αγρυπνιών και πανηγύρεων (agrypnies.blogspot.com).',
            secI3K: 'Χάρτες & Διαδρομές',
            secI3D: 'Ψηφιακός χάρτης πεζοπορικών διαδρομών Αγίου Όρους (Mount Athos Atlas · mountathosatlas.gr).',
            secGN5: 'Αθωνικά Μονοπάτια',
            secGK6: 'Πύλη Αγίου Όρους',
            secI4T: 'Επίσημη Πύλη Αγίου Όρους',
            secGD6: 'Κιβωτός Αγίου Όρους & Ψηφιακά Προσκυνητάρια (mountathos.org).',
            secI4L: 'Άνοιγμα Πύλης ↗',
            secGK7: 'Συναξαριστής',
            secI5T: 'Ορθόδοξος Συναξαριστής',
            secGD7: 'Ορθόδοξος Συναξαριστής & Εορτολόγιο (saint.gr).',
            secI5L: 'Επίσκεψη ↗',
            secI6K: 'Αθωνική Κληρονομιά',
            secI6Name: 'Φίλοι του Αγίου Όρους',
            secI6Desc: 'Διεθνής οργανισμός προστασίας και ανάδειξης της αθωνικής κληρονομιάς (athosfriends.org).',
            secJKicker: 'Ι΄ · Καθημερινή Ενημέρωση',
            secJTitle: 'Εκκλησιαστική Επικαιρότητα & Ενημέρωση',
            secJDesc: 'Καθημερινή συγκέντρωση εκκλησιαστικών ειδήσεων και ανακοινώσεων.',
            secJBtn: 'Πλήρης Ροή Επικαιρότητας & Αναγνώστης →',
            secKKicker: 'ΙΑ΄ · Εκκλησιαστικά Εργαλεία & Μελέτη',
            secKTitle: 'Εκκλησιαστικό Ημερολόγιο, Ευαγγέλιο & Προσομοιώσεις',
            secK1K: '1 · Πασχάλιο',
            secK1T: 'Μεγάλες Εορτές & Πασχάλιο',
            secK1D: 'Αντίστροφη μέτρηση Δεσποτικών και Θεομητορικών εορτών σε Παλαιό & Νέο ημερολόγιο.',
            secK1L: 'Άνοιγμα Πασχαλίου →',
            secK2K: '2 · Ευρετήριο Περικοπών',
            secK2T: 'Πότε διαβάζουν μια περικοπή ή παραβολή;',
            secK2D: 'Αναζήτηση παραβολών, θαυμάτων και εορτών με ημερομηνία ανάγνωσης στην Εκκλησία.',
            secK2L: 'Αναζήτηση Περικοπής →',
            secK3K: '3 · Ιερά Κείμενα και Ακολουθίες',
            secK3T: 'Ιερά Κείμενα & Διαδραστικό Ευαγγέλιο',
            secK3D: 'Ολόκληρη η Καινή & Παλαιά Διαθήκη (Ο΄), το Ψαλτήρι του Δαυίδ, οι Χαιρετισμοί της Θεοτόκου (κείμενο & μετάφραση) και ανάλυση Ευαγγελίου.',
            secK3L: 'Μελέτη Ιερών Κειμένων →',
            secK4K: '4 · Παλαιό & Νέο Μαζί',
            secK4T: 'Εκκλησιαστικός Κύκλος του Έτους',
            secK4D: 'Τριώδιο, Πεντηκοστάριο, νηστείες και ταυτόχρονη σύγκριση Παλαιού & Νέου ημερολογίου.',
            secK4L: 'Προβολή Κύκλου →',
            secK5K: '7 · Ευχετήριες Κάρτες',
            secK5T: 'Δημιουργία Καρτών Εορτών & Ευχών',
            secK5D: 'Σχεδίαση καλαίσθητων βυζαντινών καρτών εορτής και προσκυνηματικών ευχών.',
            secK5L: 'Δημιουργία Κάρτας →',
            secK6K: '5 · Διαδραστικοί Υπολογισμοί',
            secK6T: 'Προσομοίωση Βυζαντινής Ώρας, Πάσχα & Κινητών Εορτών',
            secK6D: 'Εκπαιδευτικός προσομοιωτής ωρολογίου Άθωνα και υπολογιστής Πάσχα (1925–2099).',
            secK6L1: 'Βυζαντινή Ώρα →',
            secK6L2: 'Υπολογιστής Πάσχα →',
            secTrustKicker: 'Διαφάνεια & Προστασία Δεδομένων',
            secTrustTitle: 'Πολιτική Απορρήτου & Κέντρο Αξιόπιστων Πηγών',
            secTrustPrivTitle: 'Πολιτική Απορρήτου και Δεδομένων',
            secTrustPrivDesc: 'Πώς προστατεύονται τα δεδομένα λογαριασμού, η τοπική αποθήκευση και ο προαιρετικός συγχρονισμός cloud.',
            secTrustPrivLink: 'Ανάγνωση Πολιτικής →',
            secTrustSrcTitle: 'Κέντρο Αξιόπιστων Πηγών',
            secTrustSrcDesc: 'Αναλυτική τεκμηρίωση των πηγών για Ιερά Καθιδρύματα, Πασχάλιο, Αγία Γραφή και μετεωρολογία.',
            secTrustSrcLink: 'Προβολή Πηγών →',
            closingQuote: '«Ευλογημένη η Στιγμή που ο Πανάγαθος Θεός Οδήγησε τα Βήματά μας στο Περιβόλι της Παναγιάς»',
            footerBrand: 'Αγιορείτικο Προσκύνημα – Προσκυνηματική Συντροφιά',
            footerContact: 'Για πληροφορίες & Επικοινωνία:',
            footerDisclaimer: 'Ο παρών ιστόχωρος είναι ιδιωτικός, ενημερωτικός, μη κερδοσκοπικός και λειτουργεί αφιλοκερδώς. Οι επισκέπτες επωμίζονται την αποκλειστική ευθύνη για να επιβεβαιώσουν τις παρεχόμενες πληροφορίες. Ενημερώστε μας άμεσα στο ενδεχόμενο να θίγουμε άθελά μας πνευματικά δικαιώματα.',
            chantTitle: 'Ἐξομολογεῖσθε τῷ Κυρίῳ',
            chantSub: 'Ψαλμὸς ρλε΄',
            navCats: ['Συντροφιά & Άγιον Όρος', 'Ιερές Μονές & Χάρτης', 'Ημερολόγιο & Ευαγγέλιο', 'Χρόνος, Καιρός & Ζωή', 'Οδοιπορικό & Αρχείο', 'Επικαιρότητα & Πληροφορίες']
        },
        en: {
            brandName: 'Agioritiko Proskynima',
            searchPlaceholder: 'Search...',
            searchAria: 'Search site content',
            accountLink: 'Workspace',
            heroTitle: 'Agioritiko Proskynima',
            heroKicker: 'Mount Athos Pilgrimage Fellowship',
            psalmVerse: '“O give thanks unto the Lord”',
            psalmRef: 'Psalm 135 (134 LXX)',
            homeCalMainTitle: 'Feast Calendar',
            julianCalTitle: 'Julian Calendar (Old)',
            gregorianCalTitle: 'Gregorian Calendar (New)',
            byzLabel: 'Byzantine Time',
            ivirLabel: 'Iviron Monastery Order',
            civilLabel: 'Secular Time',
            athosWeatherTitle: 'Mount Athos Weather Forecast',
            marineWeatherTitle: 'Marine Forecast',
            todayParen: '(today)',
            viewCards: 'Cards',
            viewCompact: 'List',
            btnPrev: 'Previous',
            btnNext: 'Next',
            btnFullImg: 'Full image',
            secAKicker: 'I · Our Fellowship',
            secATitle: 'Our Pilgrimage Fellowship',
            secAP1: '“AGIORITIKO PROSKYNIMA” is a pilgrimage fellowship of devout Orthodox Christians who share a common love for the “Garden of the Panagia”.',
            secAP2: 'We make frequent pilgrimages to Mount Athos to fulfill our religious duties in an atmosphere of deep compunction, seeking stillness and spiritual renewal.',
            secAQuoteLead: 'Our ultimate prayer is...',
            secAQuoteVerse: '“a good defense before the fearful judgment seat of Christ”',
            secBKicker: 'II · History & Tradition',
            secBTitle: 'In the Garden of the Panagia',
            secBP1: 'Mount Athos, or the Athonite State, is an autonomous self-governing part of the Greek State on the Athos peninsula, under the spiritual jurisdiction of the Ecumenical Patriarchate of Constantinople. It is the foremost global spiritual center of Orthodox monasticism and is known in ecclesiastical tradition as the “Garden of the Panagia”.',
            secBSubHeading: 'Key Characteristics & Institutional Framework',
            secBItem1Title: 'Administrative and Ecclesiastical Status.',
            secBItem1Body: 'Its status is enshrined in Article 105 of the Constitution of Greece and the Constitutional Charter of Mount Athos (1924/1926). Spiritually it belongs to the jurisdiction of the Ecumenical Patriarchate, while internal governance is exercised by the 20 sovereign Holy Monasteries through the Holy Community and the Holy Epistasia in Karyes. The Greek State is represented by the Civil Governor (through the Ministry of Foreign Affairs).',
            secBItem2Title: 'Monastic Organization.',
            secBItem2Body: 'It comprises 20 Holy Monasteries (Patriarchal and Stavropegic) and their dependencies (12 Sketes, Cells, Kalyves, Kathismata, and Hesychasteria). The monks follow either the cenobitic or the hesychastic tradition, devoted to unceasing prayer, worship, and ascetic life.',
            secBItem3Title: 'The Avaton and Tradition.',
            secBItem3Body: 'Based on the thousand-year monastic order and the Constitutional Charter (Article 186), the Avaton—the prohibition of entry to women—is observed to safeguard monastic stillness and devotion to the Most Holy Theotokos.',
            secBItem4Title: 'Spiritual and Cultural Ark.',
            secBItem4Body: 'With uninterrupted monastic presence since the early Christian centuries (and institutional organization from the 10th century by Saint Athanasios the Athonite), Mount Athos preserves priceless holy relics, wonderworking icons, manuscripts, and Byzantine treasures. Since 1988 it has been inscribed as a UNESCO World Heritage Site.',
            secCKicker: 'III · Preparation & Typikon',
            secCTitle: 'Pilgrim Guide',
            secCIntro: 'Planning a pilgrimage to Mount Athos requires timely preparation, as strict entry and hospitality rules apply. According to the guidelines of the Mount Athos Center (Agioritiki Estia) and the Holy Monasteries (such as Pantokratoros Monastery), the essential steps are:',
            secCStep1Title: 'Issuance of Diamonitirion.',
            secCStep1Pre: 'The mandatory entry and stay permit (valid for 4 days / 3 nights), issued exclusively to men. Reservations are made by phone up to 1 month in advance at the Mount Athos Pilgrims Bureau in Thessaloniki (109 Egnatia St., 54635, email:',
            secCStep1Post: ', Greek callers: +30 2310 252575, foreign callers: +30 2310 252578). Fees are €25 for Orthodox pilgrims, €30–35 for non-Orthodox, €10–18 for special categories (students, conscripts), and free for large families.',
            secCStep2Title: 'Hospitality Reservation.',
            secCStep2Body: 'Once the Diamonitirion date is confirmed, the pilgrim must call the Archontariki (guesthouse) of each Holy Monastery or Skete they plan to visit to arrange arrival and overnight lodging. Hospitality in the Monasteries is offered free of charge.',
            secCStep3Title: 'Ferry Ticket Booking.',
            secCStep3Body: 'Access is exclusively by sea from Ouranoupoli (for the western coast and Dafni) or Ierissos (for the eastern coast). Early ferry seat booking is required (e.g. via Agioreitikes Grammes).',
            secCStep4Title: 'Document Pickup & Entry.',
            secCStep4Body: 'On the day of entry, the pilgrim arrives at least one hour early at the Ouranoupoli Pilgrims Bureau (or Ierissos port by arrangement) with ID or Passport to collect the printed Diamonitirion before boarding.',
            secCRulesHeading: 'Basic Rules of Conduct:',
            secCRule1: 'Modest and respectful attire is required (long trousers and long-sleeved shirts are mandatory; shorts and Bermudas are prohibited).',
            secCRule2: 'Video cameras, drones, smoking inside monastic grounds, and photography within Monasteries without special permission are strictly prohibited.',
            secCWebHeading: 'Useful Websites',
            secCTrailsHeading: 'Mount Athos Footpaths Table',
            secCTrailsBtn: 'Routes',
            secCTrailsLead: 'Condition, estimated walking time, detailed guides, and GPS tracks for 130 Mount Athos routes.',
            secCTrailsSearchPh: 'Search origin, destination, or notes (e.g. Lavra, Karyes)...',
            secCTrailsAll: 'All (130)',
            secCTrailsGood: 'Good',
            secCTrailsPassable: 'Passable',
            secCTrailsClosed: 'Closed / Detour',
            secCTrailsGpxOnly: 'With GPS track (.gpx)',
            secCTrailsColFrom: 'From',
            secCTrailsColTo: 'To',
            secCTrailsColStatus: 'Route Condition',
            secCTrailsColDur: 'Duration',
            secCTrailsColGpx: 'GPS Tracks',
            secDKicker: 'IV · Holy Monasteries & Sketes',
            secDTitle: 'Holy Institutions',
            secDSketesHeading: 'Holy Sketes',
            secDFeastsHeading: 'Feast Days of Holy Monasteries and Sketes',
            secDFeastsNote: 'Major patronal feasts (up to 3 per institution — Julian Mount Athos calendar).',
            secDFColInst: 'Holy Monastery / Skete',
            secDFCol1: '1st Feast',
            secDFCol2: '2nd Feast',
            secDFCol3: '3rd Feast',
            secDMapKicker: 'Geography & Routes',
            secDMapTitle: 'Interactive Map of Mount Athos',
            secDMapDesc: 'All Holy Monasteries, Sketes, Karyes, and ports on the map with coordinates and compass.',
            secDMapLink: 'Open Map →',
            secDArkKicker: '6 · Official Archive',
            secDArkTitle: 'Athonite Digital Ark & Virtual Tours',
            secDArkDesc: 'Digital shrines, treasures, and virtual tours of the Athonite State.',
            secDArkLink: 'Visit the Digital Ark ↗',
            secDPhoneDirBtn: 'Mount Athos Telephone Directory ↗',
            secEKicker: 'V · Visual Archive',
            secETitle: 'Mount Athos Visual Journey',
            secEPhotosHeading: 'Photographs',
            secECatNature: 'Monasteries & Nature (459)',
            secECatTeam: 'Our Fellowship (92)',
            secECatIcons: 'Holy Icons & Frescoes (19)',
            secECatMaps: 'Maps (7)',
            secECatNatureLink: 'Monasteries & Nature →',
            secECatTeamLink: 'Our Fellowship →',
            secECatIconsLink: 'Holy Icons & Frescoes →',
            secECatMapsLink: 'Maps →',
            secFKicker: 'VI · Videos & Spiritual Posts',
            secFTitle: 'Audiovisual Archive',
            secFPostsHeading: 'Spiritual Posts',
            secGKicker: 'VII · Ecclesiastical & Athonite Sources',
            secGTitle: 'Recommended Channels',
            secGK1: 'Patriarchate',
            secGN1: 'Ecumenical Patriarchate',
            secGK2: 'Archdiocese of Greece',
            secGN2: 'Holy Archdiocese of Athens & Church of Greece',
            secGK3: 'Holy Bible',
            secGN3: 'Apostoliki Diakonia — Old & New Testament',
            secGK4: 'Spiritual Journal',
            secGN4: 'Pemptousia',
            secGK5: 'Orthodox Radio',
            secGN5L: 'Lydia the Philippian (Live Radio)',
            secHKicker: 'VIII · Monastic Cuisine',
            secHTitle: 'Athonite Recipes',
            secHName: 'Athonite Recipes — Fr. Nikitas',
            secHDesc: 'Traditional Mount Athos monastic cooking and fasting dishes by Elder Nikitas the Athonite (YouTube: agioritikessintages).',
            secHBtn: 'Watch on YouTube ↗',
            btnSources: '(sources)',
            btnInfo: '(info)',
            secIKicker: 'IX · Digital Companions & Pages',
            secITitle: 'Recommended Applications / Pages',
            secIName: 'Lavriotiko Egkolpio',
            secIDesc: 'Digital liturgical companion with daily services and prayers of the Holy Monastery of Great Lavra on Mount Athos (Android app).',
            secI1K: 'Android App',
            secI1L: 'Download App ↗',
            secI2K: 'Holy Vigils',
            secI2T: 'AGRYPNIES (VIGILS)',
            secI2D: 'Schedule of holy vigils and monastery feasts (agrypnies.blogspot.com).',
            secI3K: 'Maps & Trails',
            secI3D: 'Digital map of Mount Athos hiking trails (Mount Athos Atlas · mountathosatlas.gr).',
            secGN5: 'Athonite Trails',
            secGK6: 'Mount Athos Portal',
            secI4T: 'Official Mount Athos Portal',
            secGD6: 'Athonite Digital Ark & Virtual Shrines (mountathos.org).',
            secI4L: 'Open Portal ↗',
            secGK7: 'Synaxarion',
            secI5T: 'Orthodox Synaxarion',
            secGD7: 'Orthodox Synaxarion & Feast Calendar (saint.gr).',
            secI5L: 'Visit ↗',
            secI6K: 'Athonite Heritage',
            secI6Name: 'Friends of Mount Athos',
            secI6Desc: 'International charity dedicated to protecting and sharing the heritage of Mount Athos (athosfriends.org).',
            secJKicker: 'X · Daily Orthodox News',
            secJTitle: 'Church News & Official Updates',
            secJDesc: 'Daily roundup of Orthodox ecclesiastical announcements and news.',
            secJBtn: 'Full News Feed & Reader →',
            secKKicker: 'XI · Ecclesiastical Tools & Study',
            secKTitle: 'Ecclesiastical Calendar, Gospel & Simulations',
            secK1K: '1 · Paschalion',
            secK1T: 'Major Feasts & Paschalion',
            secK1D: 'Countdown to Lord’s and Theotokos feasts on Old and New calendars.',
            secK1L: 'Open Paschalion →',
            secK2K: '2 · Readings Index',
            secK2T: 'When is a Gospel reading or parable read?',
            secK2D: 'Search parables, miracles, and feasts with exact Church reading dates.',
            secK2L: 'Search Reading →',
            secK3K: '3 · Sacred Texts & Services',
            secK3T: 'Sacred Texts & Interactive Gospel',
            secK3D: 'Complete New & Old Testament (LXX), Psalter of David, Akathist Hymn (text & translation), and interactive Gospel analysis.',
            secK3L: 'Read Sacred Texts →',
            secK4K: '4 · Old & New Combined',
            secK4T: 'Ecclesiastical Cycle of the Year',
            secK4D: 'Triodion, Pentecostarion, fasts, and side-by-side Old & New calendar comparison.',
            secK4L: 'View Cycle →',
            secK5K: '7 · Greeting Cards',
            secK5T: 'Feast & Blessing Cards Maker',
            secK5D: 'Design Byzantine-style feast day cards and pilgrimage greetings.',
            secK5L: 'Create Card →',
            secK6K: '5 · Interactive Calculations',
            secK6T: 'Byzantine Time, Pascha & Movable Feasts Simulator',
            secK6D: 'Educational Mount Athos clock simulator and Pascha calculator (1925–2099).',
            secK6L1: 'Byzantine Time →',
            secK6L2: 'Pascha Calculator →',
            secTrustKicker: 'Transparency & Data Protection',
            secTrustTitle: 'Privacy Policy & Reliable Sources Center',
            secTrustPrivTitle: 'Privacy & Data Policy',
            secTrustPrivDesc: 'How your account data, local storage, and optional cloud sync are protected.',
            secTrustPrivLink: 'Read Policy →',
            secTrustSrcTitle: 'Reliable Sources Center',
            secTrustSrcDesc: 'Detailed documentation of sources for Monasteries, Paschalion, Holy Scripture, and weather.',
            secTrustSrcLink: 'View Sources →',
            closingQuote: '“Blessed is the Moment when the All-Good God Guided our Steps to the Garden of the Panagia”',
            footerBrand: 'Agioritiko Proskynima – Mount Athos Pilgrimage Fellowship',
            footerContact: 'For information & Contact:',
            footerDisclaimer: 'This website is private, informational, non-profit, and operates free of any financial gain. Visitors bear sole responsibility for verifying the information provided. Please notify us immediately if we inadvertently infringe any copyright.',
            chantTitle: 'Exomologisthe to Kyrio',
            chantSub: 'Psalm 135',
            navCats: ['Fellowship & Mt. Athos', 'Monasteries & Map', 'Calendar & Gospel', 'Time, Weather & Life', 'Journey & Archive', 'News & Information']
        },
        ro: {
            brandName: 'Pelerinaj Athonit',
            searchPlaceholder: 'Căutare...',
            searchAria: 'Căutare în conținut',
            accountLink: 'Altărelul meu',
            heroTitle: 'Pelerinaj Athonit',
            heroKicker: 'Frăția de Pelerinaj',
            psalmVerse: '«Mărturisiți-vă Domnului»',
            psalmRef: 'Psalmul 135',
            homeCalMainTitle: 'Calendar Ortodox',
            julianCalTitle: 'Calendarul Iulian (Stil Vechi)',
            gregorianCalTitle: 'Calendarul Gregorian (Stil Nou)',
            byzLabel: 'Ora Bizantină',
            ivirLabel: 'Rânduiala Mănăstirii Iviron',
            civilLabel: 'Ora Civilă',
            athosWeatherTitle: 'Prognoza Meteo Athos',
            marineWeatherTitle: 'Prognoza Marină',
            todayParen: '(astăzi)',
            viewCards: 'Carduri',
            viewCompact: 'Listă',
            btnPrev: 'Anterior',
            btnNext: 'Următor',
            btnFullImg: 'Imagine completă',
            secAKicker: 'I · Frăția Noastră',
            secATitle: 'Frăția Noastră de Pelerinaj',
            secAP1: '«PELERINAJ ATHONIT» este o frăție de pelerinaj a creștinilor ortodocși evlavioși, uniți de dragostea comună pentru «Grădina Maicii Domnului».',
            secAP2: 'Facem pelerinaje dese la Sfântul Munte Athos pentru a ne împlini datoriile duhovnicești într-o atmosferă de profundă umilință, căutând reculegere și înălțare sufletească.',
            secAQuoteLead: 'Scopul nostru suprem este...',
            secAQuoteVerse: '«răspuns bun la înfricoșătoarea judecată a lui Hristos să cerem»',
            secBKicker: 'II · Istorie & Tradiție',
            secBTitle: 'În Grădina Maicii Domnului',
            secBP1: 'Sfântul Munte Athos, sau Republica Athonită, este o parte autonomă autoadministrată a Statului Elen pe peninsula Athos, sub jurisdicția duhovnicească a Patriarhiei Ecumenice de Constantinopol. Este cel mai important centru spiritual al monahismului ortodox și este cunoscut în tradiția bisericească drept «Grădina Maicii Domnului».',
            secBSubHeading: 'Caracteristici Principale & Cadru Instituțional',
            secBItem1Title: 'Statut Administrativ și Bisericesc.',
            secBItem1Body: 'Statutul său este garantat de articolul 105 al Constituției Greciei și de Carta Constituțională a Sfântului Munte Athos (1924/1926). Duhovnicește aparține Patriarhiei Ecumenice, iar conducerea internă este exercitată de cele 20 de Sfinte Mănăstiri suverane prin Sfânta Chinotită și Sfânta Epistasie din Careia. Statul Elen este reprezentat de Guvernatorul Civil.',
            secBItem2Title: 'Organizarea Monahală.',
            secBItem2Body: 'Cuprinde 20 de Sfinte Mănăstiri (patriarhale și stavropighiale) și așezămintele lor (12 Schituri, Chilii, Colibe, Cathisme și Isihasterii). Monahii urmează tradiția chinovială sau isihastă, dedicați rugăciunii neîncetate, slujirii și nevoinței.',
            secBItem3Title: 'Avaton-ul și Tradiția.',
            secBItem3Body: 'Pe temeiul rânduielii monahale milenare și al Cartei Constituționale (art. 186), se păzește Avaton-ul — interzicerea accesului femeilor — pentru ocrotirea liniștii monahale și a dăruirii depline Preasfintei Născătoare de Dumnezeu.',
            secBItem4Title: 'Chivot Duhovnicesc și Cultural.',
            secBItem4Body: 'Cu prezență monahală neîntreruptă încă din primele veacuri creștine (și organizare instituțională din secolul al X-lea prin Sfântul Atanasie Athonitul), Sfântul Munte păstrează sfinte moaște neprețuite, icoane făcătoare de minuni, manuscrise și odoare bizantine. Din 1988 este înscris în Patrimoniul Mondial UNESCO.',
            secCKicker: 'III · Pregătire & Tipic',
            secCTitle: 'Ghidul Pelerinului',
            secCIntro: 'Realizarea unui pelerinaj în Sfântul Munte Athos necesită pregătire din timp, deoarece se aplică un tipic strict de intrare și găzduire. Conform îndrumărilor Biroului de Pelerini și ale Sfintelor Mănăstiri, pașii de bază sunt următorii:',
            secCStep1Title: 'Eliberarea Diamonitirion-ului.',
            secCStep1Pre: 'Permisul obligatoriu de intrare și ședere (valabil 4 zile / 3 nopți), eliberat exclusiv bărbaților. Rezervarea se face telefonic cu până la 1 lună înainte la Biroul de Pelerini din Tesalonic (str. Egnatia 109, 54635, email:',
            secCStep1Post: ', tel. Grecia: +30 2310 252575, străini: +30 2310 252578). Taxa este 25€ pentru ortodocși, 30–35€ pentru neortodocși, 10–18€ categorii speciale (elevi, studenți) și gratuit pentru familii numeroase.',
            secCStep2Title: 'Rezervarea Găzduirii.',
            secCStep2Body: 'După confirmarea datei Diamonitirion-ului, pelerinul trebuie să sune la Arhondaricul fiecărei Sfinte Mănăstiri sau Schit pe care dorește să o viziteze pentru a anunța sosirea și a primi găzduire. Găzduirea în Mănăstiri este gratuită.',
            secCStep3Title: 'Rezervarea Biletelor de Vapor.',
            secCStep3Body: 'Accesul se face exclusiv pe mare din Ouranoupoli (pentru coasta de vest și Dafni) sau Ierissos (pentru coasta de est). Este necesară rezervarea din timp a locurilor pe vapor (de ex. prin Agioreitikes Grammes).',
            secCStep4Title: 'Ridicarea Actelor & Intrarea.',
            secCStep4Body: 'În ziua intrării, pelerinul ajunge cu cel puțin o oră mai devreme la Biroul de Pelerini din Ouranoupoli (sau portul Ierissos) cu cartea de identitate sau pașaportul pentru a ridica Diamonitirion-ul înainte de îmbarcare.',
            secCRulesHeading: 'Reguli Principale de Conduită:',
            secCRule1: 'Este obligatorie îmbrăcămintea modestă și cuviincioasă (pantaloni lungi și mâneci lungi; pantalonii scurți sunt interziși).',
            secCRule2: 'Sunt strict interzise camerele video, dronele, fumatul în incinta mănăstirilor, precum și fotografierea în interior fără permisiune specială.',
            secCWebHeading: 'Pagini utile',
            secCTrailsHeading: 'Tabelul Cărărilor Sfântului Munte Athos',
            secCTrailsBtn: 'Trasee',
            secCTrailsLead: 'Stare, durată estimată, descrieri detaliate și trasee GPS pentru 130 de rute pe Sfântul Munte Athos.',
            secCTrailsSearchPh: 'Căutare punct de plecare, destinație sau note...',
            secCTrailsAll: 'Toate (130)',
            secCTrailsGood: 'Bună',
            secCTrailsPassable: 'Practicabilă',
            secCTrailsClosed: 'Închisă / Ocolire',
            secCTrailsGpxOnly: 'Cu urmă GPS (.gpx)',
            secCTrailsColFrom: 'De la',
            secCTrailsColTo: 'Către',
            secCTrailsColStatus: 'Starea Traseului',
            secCTrailsColDur: 'Durată',
            secCTrailsColGpx: 'Urme GPS',
            secDKicker: 'IV · Sfinte Mănăstiri & Schituri',
            secDTitle: 'Sfinte Așezăminte',
            secDSketesHeading: 'Sfinte Schituri',
            secDFeastsHeading: 'Hramurile Sfintelor Mănăstiri și Schituri',
            secDFeastsNote: 'Principalele hramuri (până la 3 pentru fiecare așezământ — calendarul iulian athonit).',
            secDFColInst: 'Sfânta Mănăstire / Schit',
            secDFCol1: 'Hram I',
            secDFCol2: 'Hram II',
            secDFCol3: 'Hram III',
            secDMapKicker: 'Geografie & Trasee',
            secDMapTitle: 'Harta Interactivă a Sfântului Munte Athos',
            secDMapDesc: 'Toate Sfintele Mănăstiri, Schituri, Careia și porturile pe hartă cu coordonate și busolă.',
            secDMapLink: 'Deschide Harta →',
            secDArkKicker: '6 · Arhivă Oficială',
            secDArkTitle: 'Chivotul Digital Athonit și Tururi Virtuale',
            secDArkDesc: 'Altare digitale, odoare și tururi virtuale ale Statului Athonit.',
            secDArkLink: 'Vizitează Chivotul ↗',
            secDPhoneDirBtn: 'Agenda Telefonică a Sfântului Munte ↗',
            secEKicker: 'V · Arhivă Vizuală',
            secETitle: 'Itinerar Athonit (Material Vizual)',
            secEPhotosHeading: 'Fotografii',
            secECatNature: 'Mănăstiri și natură (459)',
            secECatTeam: 'Frăția noastră (92)',
            secECatIcons: 'Sfinte Icoane și Fresce (19)',
            secECatMaps: 'Hărți (7)',
            secECatNatureLink: 'Mănăstiri & Natură →',
            secECatTeamLink: 'Frăția noastră →',
            secECatIconsLink: 'Icoane & Fresce →',
            secECatMapsLink: 'Hărți →',
            secFKicker: 'VI · Video & Articole Duhovnicești',
            secFTitle: 'Arhivă Audiovizuală',
            secFPostsHeading: 'Articole duhovnicești',
            secGKicker: 'VII · Surse Bisericești',
            secGTitle: 'Canale Recomandate',
            secGK1: 'Patriarhie',
            secGN1: 'Patriarhia Ecumenică',
            secGK2: 'Arhiepiscopia Greciei',
            secGN2: 'Arhiepiscopia Atenei & Biserica Greciei',
            secGK3: 'Sfânta Scriptură',
            secGN3: 'Apostoliki Diakonia — Vechiul & Noul Testament',
            secGK4: 'Revistă Duhovnicească',
            secGN4: 'Pemptousia',
            secGK5: 'Radio Ortodox',
            secGN5L: 'Radio Lydia (Transmisiune Live)',
            secHKicker: 'VIII · Trapeza Monahală',
            secHTitle: 'Rețete Athonite',
            secHName: 'Rețete Athonite — Părintele Nichita',
            secHDesc: 'Gastronomie monahală tradițională și mâncăruri de post de la Părintele Nichita Athonitul (YouTube: agioritikessintages).',
            secHBtn: 'Urmărește pe YouTube ↗',
            btnSources: '(surse)',
            btnInfo: '(informații)',
            secIKicker: 'IX · Aplicații & Pagini Utile',
            secITitle: 'Aplicații / Pagini Recomandate',
            secIName: 'Lavriotiko Egkolpio',
            secIDesc: 'Însoțitor liturgic digital cu slujbele și rugăciunile Sfintei Mănăstiri Marea Lavră din Athos (aplicație Android).',
            secI1K: 'Aplicație Android',
            secI1L: 'Descarcă Aplicația ↗',
            secI2K: 'Sfinte Privegheri',
            secI2T: 'PRIVEGHERI (AGRYPNIES)',
            secI2D: 'Programul sfintelor privegheri și al hramurilor (agrypnies.blogspot.com).',
            secI3K: 'Hărți & Poteci',
            secI3D: 'Harta digitală a traseelor de drumeție din Sfântul Munte (Mount Athos Atlas · mountathosatlas.gr).',
            secGN5: 'Trasee Athonite',
            secGK6: 'Portalul Sfântului Munte',
            secI4T: 'Portalul Oficial al Sfântului Munte',
            secGD6: 'Chivotul Athonit & Altare Digitale (mountathos.org).',
            secI4L: 'Deschide Portalul ↗',
            secGK7: 'Sinaxar',
            secI5T: 'Sinaxarul Ortodox',
            secGD7: 'Sinaxarul Ortodox & Calendar (saint.gr).',
            secI5L: 'Vizitează ↗',
            secI6K: 'Patrimoniu Athonit',
            secI6Name: 'Prietenii Sfântului Munte Athos',
            secI6Desc: 'Organizație internațională pentru ocrotirea și promovarea moștenirii athonite (athosfriends.org).',
            secJKicker: 'X · Știri Zilnice',
            secJTitle: 'Actualitate Bisericească',
            secJDesc: 'Sinteză zilnică a știrilor și comunicatelor bisericești ortodoxe.',
            secJBtn: 'Flux Complet de Știri & Cititor →',
            secKKicker: 'XI · Instrumente Liturgice & Studiu',
            secKTitle: 'Calendar Bisericesc, Evanghelie & Simulări',
            secK1K: '1 · Pascalie',
            secK1T: 'Marile Praznice & Pascalia',
            secK1D: 'Numărătoare inversă pentru Praznicele Împărătești și ale Maicii Domnului pe Stil Vechi și Nou.',
            secK1L: 'Deschide Pascalia →',
            secK2K: '2 · Index Pericope',
            secK2T: 'Când se citește o pericopă sau pildă?',
            secK2D: 'Căutare de pilde, minuni și sărbători cu data exactă a citirii în Biserică.',
            secK2L: 'Caută Pericopa →',
            secK3K: '3 · Sfintele Scripturi și Slujbe',
            secK3T: 'Texte Sacre & Evanghelia Interactivă',
            secK3D: 'Noul și Vechiul Testament (Septuaginta), Psaltirea lui David, Acatistul Maicii Domnului (text și traducere) și Evanghelia Interactivă.',
            secK3L: 'Citește Textele Sacre →',
            secK4K: '4 · Stil Vechi & Nou Împreună',
            secK4T: 'Ciclul Bisericesc al Anului',
            secK4D: 'Triod, Penticostar, posturi și comparație paralelă între Stil Vechi și Stil Nou.',
            secK4L: 'Vezi Ciclul Anului →',
            secK5K: '7 · Felicitări',
            secK5T: 'Creator de Felicitări & Urări de Sărbători',
            secK5D: 'Creare de felicitări bizantine elegante pentru sărbători și pelerinaje.',
            secK5L: 'Creează Felicitare →',
            secK6K: '5 · Calcule Interactive',
            secK6T: 'Simulare Oră Bizantină, Paști & Sărbători Mobile',
            secK6D: 'Simulator educativ al orei athonite și calculator al Sfintelor Paști (1925–2099).',
            secK6L1: 'Ora Bizantină →',
            secK6L2: 'Calculator Paști →',
            secTrustKicker: 'Transparență & Protecția Datelor',
            secTrustTitle: 'Politica de Confidențialitate & Centrul Surselor de Încredere',
            secTrustPrivTitle: 'Politica de Confidențialitate și Date',
            secTrustPrivDesc: 'Cum sunt protejate datele contului, stocarea pe dispozitiv și sincronizarea opțională.',
            secTrustPrivLink: 'Citește Politica →',
            secTrustSrcTitle: 'Centrul Surselor de Încredere',
            secTrustSrcDesc: 'Prezentarea surselor bisericești și științifice pentru Mănăstiri, Pascalie și Sfânta Scriptură.',
            secTrustSrcLink: 'Vezi Sursele →',
            closingQuote: '«Binecuvântat este ceasul în care Preabunul Dumnezeu ne-a călăuzit pașii spre Grădina Maicii Domnului»',
            footerBrand: 'Pelerinaj Athonit – Frăția de Pelerinaj',
            footerContact: 'Pentru informații & Contact:',
            footerDisclaimer: 'Acest site este privat, informativ, non-profit și funcționează fără scop lucrativ. Vizitatorii poartă responsabilitatea exclusivă de a verifica informațiile furnizate. Vă rugăm să ne anunțați imediat în cazul în care încălcăm involuntar vreun drept de autor.',
            chantTitle: 'Exomologisthe to Kyrio',
            chantSub: 'Psalmul 135',
            navCats: ['Frăția & Athos', 'Mănăstiri & Hartă', 'Calendar & Evanghelie', 'Timp, Vreme & Viață', 'Itinerar & Arhivă', 'Actualitate & Informații']
        }
    };

    let lastHomeWeatherData = null;
    let lastHomeMarineData = null;

    function renderHomeWeatherBox(pointsData) {
        const box = qs('#homeAthosWeatherBox');
        if (!box) return;
        const isEn = homeLang === 'en';
        const isRo = homeLang === 'ro';
        if (!pointsData) {
            box.textContent = isRo ? 'Se încarcă prognoza meteo Athos…' : (isEn ? 'Fetching Mount Athos weather forecast…' : 'Ανάκτηση πρόγνωσης καιρού Άθωνα…');
            return;
        }
        const PT_NAMES_EN = { karyes: 'Karyes', dafni: 'Dafni', summit: 'Mt. Athos Summit' };
        const PT_NAMES_RO = { karyes: 'Careia', dafni: 'Dafni', summit: 'Vârful Athos' };
        const ul = createEl('ul', 'chronicle-list home-weather-list');
        pointsData.forEach(({ pt, data, err }) => {
            const li = document.createElement('li');
            const label = isRo ? (PT_NAMES_RO[pt.id] || pt.name) : (isEn ? (PT_NAMES_EN[pt.id] || pt.name) : pt.name);
            li.append(createEl('span', '', label));
            if (err || !data) {
                li.append(createEl('span', 'chronicle-value', isRo ? 'Indisponibil' : (isEn ? 'Unavailable' : 'Μη διαθέσιμο')));
            } else {
                const rain = data.daily?.precipitation_probability_max?.[0] ?? '—';
                const bft = windSpeedToBeaufort(data.current?.wind_speed_10m);
                const bftUnit = isRo ? 'bft' : (isEn ? 'Bft' : 'μποφόρ');
                const bftTxt = bft !== null ? ` (${bft} ${bftUnit})` : '';
                li.append(createEl('span', 'chronicle-value', `${data.current.temperature_2m}°C · ${data.current.wind_speed_10m} km/h${bftTxt} · ${rain}%`));
            }
            ul.append(li);
        });
        box.replaceChildren(ul);
    }

    function renderHomeMarineBox(marineList) {
        const box = qs('#homeMarineWeatherBox');
        if (!box) return;
        const isEn = homeLang === 'en';
        const isRo = homeLang === 'ro';
        if (!marineList) {
            box.textContent = isRo ? 'Se încarcă prognoza marină…' : (isEn ? 'Fetching marine forecast…' : 'Ανάκτηση θαλάσσιας πρόγνωσης…');
            return;
        }
        const ul = createEl('ul', 'chronicle-list home-weather-list');
        marineList.forEach((row) => {
            const li = document.createElement('li');
            const label = isRo ? (row.roLabel || row.enLabel) : (isEn ? row.enLabel : row.elLabel);
            li.append(createEl('span', '', label));
            if (row.err) {
                li.append(createEl('span', 'chronicle-value', isRo ? 'Indisponibil' : (isEn ? 'Unavailable' : 'Μη διαθέσιμο')));
            } else {
                const bftUnit = isRo ? 'bft' : (isEn ? 'Bft' : 'μποφόρ');
                const waveUnit = isRo ? 'm val' : (isEn ? 'm wave' : 'μ. κύμα');
                const bftStr = row.bft !== null ? `${row.bft} ${bftUnit}` : '—';
                const waveStr = row.wave !== null ? `${row.wave} ${waveUnit}` : '—';
                li.append(createEl('span', 'chronicle-value', `${bftStr} (${row.wind ?? '—'} km/h) · ${waveStr}`));
            }
            ul.append(li);
        });
        box.replaceChildren(ul);
    }

    async function loadHomeWeatherAndBeaufort() {
        const wBox = qs('#homeAthosWeatherBox');
        const mBox = qs('#homeMarineWeatherBox');
        if (!wBox && !mBox) return;
        lastWeatherFetchAt = Date.now();
        if (wBox) {
            const wRes = await Promise.all(WEATHER_POINTS.map(async (pt) => {
                try {
                    const r = await fetchPointWeather(pt, false);
                    return { pt, data: r.value, err: false };
                } catch (e) {
                    return { pt, data: null, err: true };
                }
            }));
            lastHomeWeatherData = wRes;
            renderHomeWeatherBox(wRes);
        }
        if (mBox) {
            const COASTS = [
                { elLabel: 'Ουρανούπολη – Δάφνη', enLabel: 'Ouranoupoli – Dafni', roLabel: 'Ouranoupoli – Dafni', lat: 40.18, lon: 24.10 },
                { elLabel: 'Ιερισσός – Ανατ. ακτή', enLabel: 'Ierissos – East Coast', roLabel: 'Ierissos – Coasta de Est', lat: 40.38, lon: 24.15 }
            ];
            const mRes = await Promise.all(COASTS.map(async (c) => {
                try {
                    const wUrl = `${OPEN_METEO_URL}?latitude=${c.lat}&longitude=${c.lon}&current=wind_speed_10m&timezone=Europe%2FAthens&forecast_days=1`;
                    const mUrl = `https://marine-api.open-meteo.com/v1/marine?latitude=${c.lat}&longitude=${c.lon}&hourly=wave_height&timezone=Europe%2FAthens&forecast_days=1`;
                    const [wOut, mOut] = await Promise.all([
                        getCachedJSON(wUrl, null, (d) => Number.isFinite(d?.current?.wind_speed_10m), TTL_WEATHER).catch(() => null),
                        getCachedJSON(mUrl, null, (d) => Array.isArray(d?.hourly?.wave_height) && d.hourly.wave_height.length > 0, TTL_WEATHER).catch(() => null)
                    ]);
                    const wind = wOut?.value?.current?.wind_speed_10m ?? null;
                    const wave = mOut?.value?.hourly?.wave_height?.[0] ?? null;
                    return { ...c, wind, bft: windSpeedToBeaufort(wind), wave, err: wind === null && wave === null };
                } catch (e) {
                    return { ...c, wind: null, bft: null, wave: null, err: true };
                }
            }));
            lastHomeMarineData = mRes;
            renderHomeMarineBox(mRes);
        }
    }

    function applyHomeLanguage(langCode, persistChoice) {
        homeLang = (langCode === 'en' || langCode === 'ro') ? langCode : 'el';
        if (persistChoice === true) {
            if (window.AthosAccount?.isSignedIn?.() && window.AthosCore?.savePrefs && window.AthosCore?.readPrefs) {
                const curP = window.AthosCore.readPrefs();
                if (curP.language !== homeLang) {
                    window.AthosCore.savePrefs({ ...curP, language: homeLang });
                }
            } else {
                try { localStorage.setItem('athos-home-lang-v1', homeLang); } catch (e) {}
            }
        }
        document.documentElement.lang = homeLang;
        const dict = HOME_I18N[homeLang] || HOME_I18N.el;
        document.querySelectorAll('[data-home-lang]').forEach((btn) => {
            btn.setAttribute('aria-pressed', btn.dataset.homeLang === homeLang ? 'true' : 'false');
        });
        document.querySelectorAll('[data-home-i18n]').forEach((el) => {
            const k = el.dataset.homeI18n;
            if (dict[k]) el.textContent = dict[k];
        });
        document.querySelectorAll('[data-home-i18n-placeholder]').forEach((el) => {
            const k = el.dataset.homeI18nPlaceholder;
            if (dict[k]) el.placeholder = dict[k];
        });
        const brandSpan = qs('.nav-logo span');
        if (brandSpan) brandSpan.textContent = dict.brandName;
        const catBtns = document.querySelectorAll('#navLinks .nav-cat-toggle');
        if (Array.isArray(dict.navCats)) {
            catBtns.forEach((btn, idx) => {
                if (!dict.navCats[idx]) return;
                btn.replaceChildren(document.createTextNode(`${dict.navCats[idx]} `));
                const arrSpan = document.createElement('span');
                arrSpan.setAttribute('aria-hidden', 'true');
                arrSpan.textContent = '▾';
                btn.append(arrSpan);
            });
        }
        const navInput = qs('#navSearchInput');
        if (navInput) {
            navInput.placeholder = dict.searchPlaceholder;
            navInput.setAttribute('aria-label', dict.searchAria);
        }
        const chantTitleEl = qs('.chant-title');
        if (chantTitleEl) chantTitleEl.textContent = dict.chantTitle;
        const chantSubEl = qs('.chant-meta-row span');
        if (chantSubEl) chantSubEl.textContent = dict.chantSub;
        window.dispatchEvent(new CustomEvent('athos:home-lang', { detail: { lang: homeLang } }));

        if (lastLoadedDual.key) {
            if (qs('#oldDayCard')) renderDayCard(qs('#oldDayCard'), lastLoadedDual.key, 'old', lastLoadedDual.old);
            if (qs('#newDayCard')) renderDayCard(qs('#newDayCard'), lastLoadedDual.key, 'new', lastLoadedDual.new);
        }
        tickClocks(null);
        renderHomeWeatherBox(lastHomeWeatherData);
        renderHomeMarineBox(lastHomeMarineData);
    }

    function mountLivePage() {
        unmountLivePage();
        liveAbort = new AbortController();
        try {
            const p = new URLSearchParams(window.location.search);
            const qpDate = p.get('date');
            const qpCal = p.get('calendar');
            if (qpDate && isValidDateKey(qpDate)) {
                sharedState.date = qpDate;
                sharedState.explicitDate = true;
            } else {
                sharedState.date = athensDateKey(new Date());
                sharedState.explicitDate = false;
            }
            if (qpCal === 'old' || qpCal === 'new' || qpCal === 'both') {
                sharedState.calendar = qpCal;
            } else {
                const wsPrefCal = window.AthosCore?.readPrefs?.()?.calendar;
                const pref = wsPrefCal || (window.AthosAccount ? window.AthosAccount.readRaw('athos-pref-calendar') : null);
                sharedState.calendar = (pref === 'new' || pref === 'old' || pref === 'both') ? pref : 'old';
            }
        } catch (e) {}

        mountLivePrimary();
        if (qs('#homeAthosWeatherBox') || qs('#homeMarineWeatherBox')) {
            loadHomeWeatherAndBeaufort();
            liveWeatherTimer = setInterval(() => {
                if (document.visibilityState === 'visible') loadHomeWeatherAndBeaufort();
            }, TTL_WEATHER);
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible' && Date.now() - lastWeatherFetchAt >= TTL_WEATHER) {
                    loadHomeWeatherAndBeaufort();
                }
            }, { signal: liveAbort.signal });
        }
        const flagBar = qs('#homeLangFlags');
        const syncHomeLangFromOwner = () => {
            const nextL = resolveEffectiveHomeLanguage();
            if (nextL !== homeLang) applyHomeLanguage(nextL, false);
        };
        if (flagBar) {
            flagBar.querySelectorAll('[data-home-lang]').forEach((btn) => {
                btn.addEventListener('click', () => applyHomeLanguage(btn.dataset.homeLang, true), { signal: liveAbort.signal });
            });
            homeLang = resolveEffectiveHomeLanguage();
            applyHomeLanguage(homeLang, false);
            window.addEventListener('athos:account-changed', syncHomeLangFromOwner, { signal: liveAbort.signal });
            window.addEventListener('athos:profile-updated', syncHomeLangFromOwner, { signal: liveAbort.signal });
        }
        if (qs('#bibSearchBox')) initBibSearch();
        initBirthdateExplorer();
        initReverseReadingsExplorer();
        initKioskDisplay();
        initPigesFreshness();
        if (qs('#marineWeatherBox')) renderMarineForecast();
        if (qs('#kairosPilgrimBridge')) initKairosPilgrimBridge();
        initInteractiveGuides();
        if (qs('#archiveSpotlight')) initArchiveHighlight();
        if (qs('#cycleGrid')) initLiturgicalCycle();
        if (qs('#simDate')) initByzantineSimulator();
        if (qs('#pilgrimPlanner')) initPilgrimagePlanner();
        if (qs('#bmList')) initPersonalReader();
    }
    mountLivePage();
    if (window.AthosPageNav) {
        window.AthosPageNav.onMount('live', mountLivePage);
        window.AthosPageNav.onUnmount?.('live', unmountLivePage);
    } else {
        (window.__ATHOS_MOUNTS = window.__ATHOS_MOUNTS || []).push(['live', mountLivePage]);
        (window.__ATHOS_UNMOUNTS = window.__ATHOS_UNMOUNTS || []).push(['live', unmountLivePage]);
    }
})();
