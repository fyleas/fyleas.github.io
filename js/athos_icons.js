/*
 * Fyleas Unified Vector Icon System & Semantic Registry
 * Uses locally vendored Lucide SVG paths (ISC License: Copyright (c) for portions of Lucide
 * are held by Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright (c) for Lucide
 * are held by Lucide Contributors 2022). Zero external CDN, zero runtime icon fonts.
 */
(function () {
    'use strict';

    const SVG_NS = 'http://www.w3.org/2000/svg';

    const ICONS = {
        'bell': '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
        'bell-ring': '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="M4 2C2.8 3.7 2 5.7 2 8"/><path d="M22 8c0-2.3-.8-4.3-2-6"/>',
        'bookmark': '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
        'bookmark-check': '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z"/><path d="m9 10 2 2 4-4"/>',
        'heart': '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
        'calendar-plus': '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="M10 16h4"/><path d="M12 14v4"/>',
        'calendar-check': '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="m9 16 2 2 4-4"/>',
        'cross': '<path d="M12 2v20"/><path d="M5 8h14"/>',
        'star': '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
        'circle': '<circle cx="12" cy="12" r="10"/>',
        'circle-check': '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
        'map-pin': '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
        'navigation': '<polygon points="3 11 22 2 13 21 11 13 3 11"/>',
        'locate-fixed': '<line x1="2" x2="5" y1="12" y2="12"/><line x1="19" x2="22" y1="12" y2="12"/><line x1="12" x2="12" y1="2" y2="5"/><line x1="12" x2="12" y1="19" y2="22"/><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3"/>',
        'compass': '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
        'phone': '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
        'mail': '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
        'copy': '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
        'check': '<path d="M20 6 9 17l-5-5"/>',
        'share-2': '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/>',
        'qr-code': '<rect width="5" height="5" x="3" y="3" rx="1"/><rect width="5" height="5" x="16" y="3" rx="1"/><rect width="5" height="5" x="3" y="16" rx="1"/><path d="M21 16h-3a2 2 0 0 0-2 2v3"/><path d="M21 21v.01"/><path d="M12 7v3a2 2 0 0 1-2 2H7"/><path d="M3 12h.01"/><path d="M12 3h.01"/><path d="M12 16v.01"/><path d="M16 12h1"/><path d="M21 12v.01"/><path d="M12 21v-1"/>',
        'download': '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
        'cloud-download': '<path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M12 12v9"/><path d="m8 17 4 4 4-4"/>',
        'upload': '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
        'refresh-cw': '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
        'book-open': '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
        'headphones': '<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>',
        'play': '<polygon points="6 3 20 12 6 21 6 3"/>',
        'pause': '<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',
        'square': '<rect width="14" height="14" x="5" y="5" rx="2"/>',
        'printer': '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
        'x': '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
        'trash-2': '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
        'layout-grid': '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
        'list': '<line x1="8" x2="21" y1="6" y2="6"/><line x1="8" x2="21" y1="12" y2="12"/><line x1="8" x2="21" y1="18" y2="18"/><line x1="3" x2="3.01" y1="6" y2="6"/><line x1="3" x2="3.01" y1="12" y2="12"/><line x1="3" x2="3.01" y1="18" y2="18"/>',
        'settings': '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
        'search': '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
        'chevron-left': '<path d="m15 18-6-6 6-6"/>',
        'chevron-right': '<path d="m9 18 6-6-6-6"/>',
        'chevron-down': '<path d="m6 9 6 6 6-6"/>',
        'external-link': '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
        'file-pen': '<path d="M12.5 22H18a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v9.5"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M13.378 15.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z"/>',
        'sun': '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
        'calendar': '<rect width="18" height="18" x="3" y="4" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/>',
        'landmark': '<line x1="3" x2="21" y1="22" y2="22"/><line x1="6" x2="6" y1="18" y2="11"/><line x1="10" x2="10" y1="18" y2="11"/><line x1="14" x2="14" y1="18" y2="11"/><line x1="18" x2="18" y1="18" y2="11"/><polygon points="12 2 20 7 4 7"/>',
        'user': '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
        'more-horizontal': '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
        'film': '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18"/><path d="M3 7.5h4"/><path d="M3 12h18"/><path d="M3 16.5h4"/><path d="M17 3v18"/><path d="M17 7.5h4"/><path d="M17 16.5h4"/>'
    };

    const SEMANTIC_REGISTRY = {
        follow: {
            el: { inactive: 'Ακολουθώ (ενημερώσεις εντός σελίδας)', active: 'Ακολουθείται (εντός σελίδας)', shortOff: 'Ακολουθώ', shortOn: 'Ακολουθείται' },
            en: { inactive: 'Follow in-site updates', active: 'Following in-site updates', shortOff: 'Follow', shortOn: 'Following' },
            icon: 'bell',
            activeIcon: 'bell-ring'
        },
        save: {
            el: { inactive: 'Αποθήκευση στη Βιβλιοθήκη', active: 'Αποθηκευμένο στη Βιβλιοθήκη (πάτημα για αφαίρεση)', shortOff: 'Αποθήκευση', shortOn: 'Αποθηκευμένο' },
            en: { inactive: 'Save to Library', active: 'Saved in Library (click to remove)', shortOff: 'Save', shortOn: 'Saved' },
            icon: 'bookmark',
            activeIcon: 'bookmark-check'
        },
        favorite: {
            el: { inactive: 'Προσθήκη στα Αγαπημένα', active: 'Αγαπημένο (πάτημα για αφαίρεση)', shortOff: 'Αγαπημένο', shortOn: 'Αγαπημένο' },
            en: { inactive: 'Add to Favorites', active: 'Favorited (click to remove)', shortOff: 'Favorite', shortOn: 'Favorited' },
            icon: 'heart',
            activeIcon: 'heart'
        },
        trip: {
            el: { inactive: 'Προσθήκη στο πρόγραμμα προσκυνήματος', active: 'Προγραμματισμένο στο προσκύνημα', shortOff: 'Στο πρόγραμμα', shortOn: 'Προγραμματισμένο' },
            en: { inactive: 'Add to pilgrimage itinerary', active: 'In pilgrimage itinerary', shortOff: 'Add to trip', shortOn: 'In trip' },
            icon: 'calendar-plus',
            activeIcon: 'calendar-check'
        },
        visited: {
            el: { inactive: 'Σημείωση ως Επισκέφθηκα', active: 'Επισκέφθηκα', shortOff: 'Επισκέφθηκα', shortOn: 'Επισκέφθηκα' },
            en: { inactive: 'Mark as Visited', active: 'Visited', shortOff: 'Mark visited', shortOn: 'Visited' },
            icon: 'circle',
            activeIcon: 'circle-check'
        },
        feast: {
            el: { inactive: 'Προσθήκη στις προσωπικές εορτές', active: 'Στις προσωπικές εορτές', shortOff: 'Στις εορτές', shortOn: 'Στις εορτές' },
            en: { inactive: 'Add to personal feasts', active: 'In personal feasts', shortOff: 'Add feast', shortOn: 'In feasts' },
            icon: 'calendar-plus',
            activeIcon: 'calendar-check'
        },
        map: {
            el: { inactive: 'Προβολή στον χάρτη', active: 'Προβολή στον χάρτη' },
            en: { inactive: 'View on map', active: 'View on map' },
            icon: 'map-pin'
        },
        directions: {
            el: { inactive: 'Οδηγίες μετάβασης', active: 'Οδηγίες μετάβασης' },
            en: { inactive: 'Directions', active: 'Directions' },
            icon: 'navigation'
        },
        gps: {
            el: { inactive: 'Η θέση μου (GPS)', active: 'Η θέση μου (GPS)' },
            en: { inactive: 'My location (GPS)', active: 'My location (GPS)' },
            icon: 'locate-fixed'
        },
        call: {
            el: { inactive: 'Τηλεφωνική επικοινωνία', active: 'Τηλεφωνική επικοινωνία' },
            en: { inactive: 'Telephone', active: 'Telephone' },
            icon: 'phone'
        },
        email: {
            el: { inactive: 'Αποστολή email φιλοξενίας', active: 'Αποστολή email φιλοξενίας' },
            en: { inactive: 'Send hospitality email', active: 'Send hospitality email' },
            icon: 'mail'
        },
        copy: {
            el: { inactive: 'Αντιγραφή', active: 'Αντιγράφηκε' },
            en: { inactive: 'Copy', active: 'Copied' },
            icon: 'copy',
            activeIcon: 'check'
        },
        share: {
            el: { inactive: 'Κοινοποίηση', active: 'Κοινοποιήθηκε' },
            en: { inactive: 'Share', active: 'Shared' },
            icon: 'share-2'
        },
        qr: {
            el: { inactive: 'Κωδικός QR', active: 'Κωδικός QR' },
            en: { inactive: 'QR Code', active: 'QR Code' },
            icon: 'qr-code'
        },
        download: {
            el: { inactive: 'Λήψη', active: 'Έγινε λήψη' },
            en: { inactive: 'Download', active: 'Downloaded' },
            icon: 'download'
        },
        sync: {
            el: { inactive: 'Συγχρονισμός', active: 'Συγχρονίστηκε' },
            en: { inactive: 'Sync', active: 'Synced' },
            icon: 'refresh-cw'
        },
        read: {
            el: { inactive: 'Ανάγνωση', active: 'Ανάγνωση' },
            en: { inactive: 'Read', active: 'Read' },
            icon: 'book-open'
        },
        listen: {
            el: { inactive: 'Ακρόαση', active: 'Ακρόαση' },
            en: { inactive: 'Listen', active: 'Listen' },
            icon: 'headphones'
        },
        print: {
            el: { inactive: 'Εκτύπωση', active: 'Εκτύπωση' },
            en: { inactive: 'Print', active: 'Print' },
            icon: 'printer'
        },
        remove: {
            el: { inactive: 'Αφαίρεση από τη λίστα', active: 'Αφαίρεση' },
            en: { inactive: 'Remove from list', active: 'Remove' },
            icon: 'x'
        },
        delete: {
            el: { inactive: 'Οριστική διαγραφή', active: 'Οριστική διαγραφή' },
            en: { inactive: 'Delete permanently', active: 'Delete permanently' },
            icon: 'trash-2'
        },
        note: {
            el: { inactive: 'Προσθήκη / επεξεργασία σημείωσης', active: 'Επεξεργασία σημείωσης' },
            en: { inactive: 'Add / edit note', active: 'Edit note' },
            icon: 'file-pen'
        },
        settings: {
            el: { inactive: 'Ρυθμίσεις', active: 'Ρυθμίσεις' },
            en: { inactive: 'Settings', active: 'Settings' },
            icon: 'settings'
        }
    };

    function getLang() {
        return (document.documentElement.lang || '').toLowerCase().startsWith('en') ? 'en' : 'el';
    }

    function ensureSpriteInjected() {
        if (document.getElementById('ico-bell')) return;
        const container = document.createElementNS(SVG_NS, 'svg');
        container.setAttribute('xmlns', SVG_NS);
        container.setAttribute('style', 'display:none');
        container.setAttribute('aria-hidden', 'true');
        Object.keys(ICONS).forEach((name) => {
            const sym = document.createElementNS(SVG_NS, 'symbol');
            sym.id = `ico-${name}`;
            sym.setAttribute('viewBox', '0 0 24 24');
            // Safe static constant Lucide paths parsed into SVG DOM
            const doc = new DOMParser().parseFromString(`<svg xmlns="${SVG_NS}">${ICONS[name]}</svg>`, 'image/svg+xml');
            Array.from(doc.documentElement.childNodes).forEach((n) => sym.appendChild(document.importNode(n, true)));
            container.appendChild(sym);
        });
        document.body?.prepend(container);
    }

    function createSvg(name, size) {
        const iconName = ICONS[name] ? name : 'bookmark';
        const px = Number(size) || 20;
        if (!document.getElementById(`ico-${iconName}`)) ensureSpriteInjected();
        const svg = document.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('class', 'athos-ico');
        svg.setAttribute('width', String(px));
        svg.setAttribute('height', String(px));
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', 'none');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '1.85');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');
        const useEl = document.createElementNS(SVG_NS, 'use');
        useEl.setAttribute('href', `#ico-${iconName}`);
        svg.appendChild(useEl);
        return svg;
    }

    function setIconElement(btnOrLink, iconName, opts) {
        const o = opts || {};
        const svg = createSvg(iconName, o.size || 20);
        const nodes = [svg];
        if (o.visibleText) {
            const sp = document.createElement('span');
            sp.className = 'icon-btn-label';
            sp.textContent = o.visibleText;
            nodes.push(sp);
        } else {
            const sr = document.createElement('span');
            sr.className = 'sr-only';
            sr.textContent = o.label || '';
            nodes.push(sr);
        }
        btnOrLink.replaceChildren(...nodes);
    }

    function metaFor(actionKey, isActive, subject) {
        const lang = getLang();
        const entry = SEMANTIC_REGISTRY[actionKey] || SEMANTIC_REGISTRY.save;
        const dict = entry[lang] || entry.el;
        const base = isActive ? (dict.active || dict.inactive) : dict.inactive;
        const label = subject ? `${base}: ${subject}` : base;
        return {
            label,
            shortLabel: isActive ? (dict.shortOn || base) : (dict.shortOff || base),
            tooltip: label,
            icon: (isActive && entry.activeIcon) ? entry.activeIcon : entry.icon
        };
    }

    function setCardStatus(hostEl, msg) {
        if (!hostEl) return;
        const card = hostEl.closest('.monastery-card, .hub-card, article');
        const live = card?.querySelector('[data-action-status]');
        if (!live) return;
        live.textContent = msg;
    }

    function makeControl(opts) {
        const o = opts || {};
        const isLink = Boolean(o.href);
        const el = document.createElement(isLink ? 'a' : 'button');
        if (isLink) {
            el.href = o.href;
            if (o.external) { el.target = '_blank'; el.rel = 'noopener noreferrer'; }
        } else {
            el.type = 'button';
        }
        el.className = `icon-btn${o.labeled ? ' icon-btn-labeled' : ''}${o.className ? ' ' + o.className : ''}`;
        if (o.tooltip) {
            el.dataset.tooltip = o.tooltip;
            el.title = o.tooltip;
        }
        if (o.label) el.setAttribute('aria-label', o.label);
        if (typeof o.pressed === 'boolean') {
            el.setAttribute('aria-pressed', o.pressed ? 'true' : 'false');
            el.classList.toggle('is-active', o.pressed);
        }
        setIconElement(el, o.icon || 'bookmark', {
            size: o.size || 20,
            visibleText: o.labeled ? (o.shortLabel || o.label) : '',
            label: o.label || ''
        });
        return el;
    }

    // Hydrate copy buttons and contact disclosure controls on static HTML cards
    function hydrateStaticIconActions() {
        document.querySelectorAll('.js-copy-text').forEach((btn) => {
            if (btn.dataset.icoBound === '1' || btn.dataset.copyBound === '1') return;
            btn.dataset.icoBound = '1';
            btn.dataset.copyBound = '1';
            btn.addEventListener('click', async (e) => {
                e.preventDefault();
                e.stopPropagation();
                const val = btn.dataset.copyValue || '';
                if (!val) return;
                try {
                    await navigator.clipboard.writeText(val);
                    const m = metaFor('copy', true);
                    btn.classList.add('is-active');
                    btn.setAttribute('aria-label', m.label);
                    btn.dataset.tooltip = m.tooltip;
                    btn.title = m.tooltip;
                    setIconElement(btn, 'check', { size: 18, label: m.label });
                    setCardStatus(btn, `${m.label}: ${val}`);
                    setTimeout(() => {
                        const rest = metaFor('copy', false);
                        btn.classList.remove('is-active');
                        btn.setAttribute('aria-label', rest.label);
                        btn.dataset.tooltip = rest.tooltip;
                        btn.title = rest.tooltip;
                        setIconElement(btn, 'copy', { size: 18, label: rest.label });
                    }, 1800);
                } catch (err) {}
            });
        });

        // Monastery card email disclosure toggle (compact reveal & copy without stretching 4-col grid)
        document.querySelectorAll('.js-email-toggle').forEach((btn) => {
            if (btn.dataset.icoBound === '1' || btn.dataset.emailBound === '1') return;
            btn.dataset.icoBound = '1';
            btn.dataset.emailBound = '1';
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const card = btn.closest('.monastery-card, .monastery-contact, article');
                const panel = card?.querySelector('.moni-email-drawer');
                if (!panel) return;
                const willOpen = panel.hidden;
                panel.hidden = !willOpen;
                btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
                btn.classList.toggle('is-active', willOpen);
            });
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', hydrateStaticIconActions);
    } else {
        hydrateStaticIconActions();
    }

    if (window.AthosPageNav && typeof window.AthosPageNav.onMount === 'function') {
        window.AthosPageNav.onMount('icons', hydrateStaticIconActions);
    } else {
        (window.__ATHOS_MOUNTS = window.__ATHOS_MOUNTS || []).push(['icons', hydrateStaticIconActions]);
    }

    window.AthosIcons = {
        ICONS,
        svg: createSvg,
        setIconElement,
        metaFor,
        makeControl,
        setCardStatus,
        hydrateStaticIconActions
    };
})();
