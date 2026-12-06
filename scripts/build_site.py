"""Deterministic production static site generator for fyleas.github.io.
Builds all 78 canonical HTML pages plus sitemap.xml, robots.txt, llms.txt, llms-full.txt
from data/site_data.json and js/media_data.js. Never modifies or deploys temp/.
"""
from pathlib import Path
import json, html, os, re

ROOT = Path(__file__).resolve().parents[1]
DATA = json.loads((ROOT / 'data' / 'site_data.json').read_text(encoding='utf-8'))
HIST_ITEMS = json.loads((ROOT / 'data' / 'monasteries_history.json').read_text(encoding='utf-8')).get('items', {})
PLACES_BY_ID = {
    p['id']: p
    for p in json.loads((ROOT / 'data' / 'athos_places.json').read_text(encoding='utf-8')).get('places', [])
    if isinstance(p, dict) and p.get('id')
}
MEDIA_JS = (ROOT / 'js' / 'media_data.js').read_text(encoding='utf-8')
CATEGORIES = json.loads(
    re.search(r'window\.MEDIA_CATEGORIES\s*=\s*(\{.*?\});', MEDIA_JS, re.S).group(1)
)
NEW_LOCAL_VIDEOS = json.loads(
    re.search(r'window\.NEW_LOCAL_VIDEOS\s*=\s*(\[.*?\]);', MEDIA_JS, re.S).group(1)
)

YOUTUBE_VIDEOS = [
    {
        'src': 'https://www.youtube.com/embed/gNTsjJX26zE?autoplay=1',
        'watchUrl': 'https://www.youtube.com/watch?v=gNTsjJX26zE',
        'thumb': 'https://i.ytimg.com/vi/gNTsjJX26zE/hqdefault.jpg',
        'caption': 'Απολυτίκιον Αγίου Αθανασίου του εν Άθω',
    },
    {
        'src': 'https://www.youtube.com/embed/videoseries?list=PL8Q_VyyqmnTk4WHmzWcRY1SllPQ3aVFIn&autoplay=1',
        'watchUrl': 'https://www.youtube.com/playlist?list=PL8Q_VyyqmnTk4WHmzWcRY1SllPQ3aVFIn',
        'thumb': 'https://i.ytimg.com/vi/NXNJoryjLZ4/hqdefault.jpg',
        'caption': 'Παναγία η Μητέρα του Φωτός (Πλήρης Σειρά)',
    },
    {
        'src': 'https://www.youtube.com/embed/8Quzcqf6ZXA?autoplay=1',
        'watchUrl': 'https://www.youtube.com/watch?v=8Quzcqf6ZXA',
        'thumb': 'https://i.ytimg.com/vi/8Quzcqf6ZXA/hqdefault.jpg',
        'caption': 'Πνευματική Στιγμή',
    },
    {
        'src': 'https://www.youtube.com/embed/-23bOKvQoyQ?autoplay=1',
        'watchUrl': 'https://www.youtube.com/watch?v=-23bOKvQoyQ',
        'thumb': 'https://i.ytimg.com/vi/-23bOKvQoyQ/hqdefault.jpg',
        'caption': 'Λόγος Παρηγοριάς',
    },
    {
        'src': 'https://www.youtube.com/embed/yblIjaWSrGs?autoplay=1',
        'watchUrl': 'https://www.youtube.com/watch?v=yblIjaWSrGs',
        'thumb': 'https://i.ytimg.com/vi/yblIjaWSrGs/hqdefault.jpg',
        'caption': 'Πνευματική Ομιλία',
    },
]

EXISTING_LOCAL_VIDEOS = [
    {
        'src': 'videos/0-02-05-375992f4dc66f9742d6bbb23220ef4da669464dd27d0cb33534bd1d5ae1b5d3c_f1b6997920e3438f.mp4',
        'name': 'Στιγμές από το Άγιον Όρος #1',
    },
    {
        'src': 'videos/0-02-05-4f1cbac594ec223c654869f67035ded7978c68db9cfbac22e0205930f01e0c0d_6a81c1334329b2b1.mp4',
        'name': 'Στιγμές από το Άγιον Όρος #2',
    },
    {
        'src': 'videos/0-02-05-8383896b0f5c49b578d2d82e2cc638679754e0334def8952303c5752f9c4b486_fff670569b1479bb.mp4',
        'name': 'Στιγμές από το Άγιον Όρος #3',
    },
]

SITE_URL = 'https://fyleas.github.io/'
KEYWORDS = (
    'Αγιορείτικο Προσκύνημα, Άγιον Όρος, Άθως, Περιβόλι της Παναγίας, Προσκυνηματική Συντροφιά, '
    'Ιερές Μονές Αγίου Όρους, τηλέφωνα μονών Αγίου Όρους, email μονών Αγίου Όρους, '
    'Ιερές Σκήτες Αγίου Όρους, Διαμονητήριο Άγιον Όρος, επίσκεψη Άγιον Όρος, Ουρανούπολη, Ιερισσός, '
    'Μεγίστη Λαύρα, Βατοπέδι, Ιβήρων, Χιλανδαρίου, Διονυσίου, Κουτλουμουσίου, Παντοκράτορος, '
    'Ξηροποτάμου, Ζωγράφου, Δοχειαρίου, Καρακάλλου, Φιλοθέου, Σίμωνος Πέτρας, Αγίου Παύλου, '
    'Σταυρονικήτα, Ξενοφώντος, Γρηγορίου, Εσφιγμένου, Αγίου Παντελεήμονος, Κωνσταμονίτου, '
    'Σκήτη Αγίας Άννας, Νέα Σκήτη, Καυσοκαλύβια, Σκήτη Προφήτη Ηλία, Σκήτη Τιμίου Προδρόμου, '
    'Σκήτη Αγίου Ανδρέου, αγιογραφίες Αγίου Όρους, χάρτες Αγίου Όρους, αθωνικά αποφθέγματα, '
    'βυζαντινοί ψαλμοί, Εξομολογείσθε τω Κυρίω, Mount Athos pilgrimage, Mount Athos monasteries contact'
)

NAV_ITEMS = [
    ('Α΄ · Συντροφιά', 'syntrofia/index.html'),
    ('Β΄ · Άγιον Όρος', 'agion-oros/index.html'),
    ('Γ΄ · Οδηγός', 'odigos/index.html'),
    ('Δ΄ · Ιερές Μονές', 'mones/index.html'),
    ('Ε΄–ΣΤ΄ · Οδοιπορικό', 'odoiporiko/index.html'),
    ('Ζ΄ · Κανάλια', 'index.html#homeSectionG'),
    ('Η΄ · Συνταγές', 'syntages/index.html'),
    ('Θ΄ · Εφαρμογές', 'index.html#homeSectionI'),
    ('Ι΄ · Επικαιρότητα', 'epikairotita/index.html'),
    ('ΙΑ΄ · Ημερολόγιο & Ευαγγέλιο', 'evangelio/index.html'),
    ('Βυζαντινή Ώρα & Καιρός', 'ora-athonos/index.html'),
    ('Υμνολογία', 'ymnologia/index.html'),
    ('Πηγές & Απόρρητο', 'aporrito/index.html'),
    ('Αναζήτηση', 'anazitisi/index.html'),
]

SPRITE = (
    '<svg xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true">'
    '<symbol id="ornament-divider" viewBox="0 0 340 30">'
    '<g fill="none" stroke="currentColor" stroke-width="1.2">'
    '<path d="M5 15H70Q95 -5 120 15Q145 35 160 15M5 15H70Q95 35 120 15Q145 -5 160 15'
    'M335 15H270Q245 -5 220 15Q195 35 180 15M335 15H270Q245 35 220 15Q195 -5 180 15"/>'
    '<path d="M170 2V28M160 10H180"/></g></symbol>'
    '<symbol id="ornament-diamond" viewBox="0 0 300 24">'
    '<g fill="none" stroke="currentColor" stroke-width="1.2">'
    '<path d="M0 12H130L150 2L170 12H300M130 12L150 22L170 12"/><circle cx="150" cy="12" r="3"/></g></symbol>'
    '<symbol id="ico-bell" viewBox="0 0 24 24"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></symbol>'
    '<symbol id="ico-bell-ring" viewBox="0 0 24 24"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="M4 2C2.8 3.7 2 5.7 2 8"/><path d="M22 8c0-2.3-.8-4.3-2-6"/></symbol>'
    '<symbol id="ico-bookmark" viewBox="0 0 24 24"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></symbol>'
    '<symbol id="ico-bookmark-check" viewBox="0 0 24 24"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z"/><path d="m9 10 2 2 4-4"/></symbol>'
    '<symbol id="ico-heart" viewBox="0 0 24 24"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></symbol>'
    '<symbol id="ico-calendar-plus" viewBox="0 0 24 24"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="M10 16h4"/><path d="M12 14v4"/></symbol>'
    '<symbol id="ico-calendar-check" viewBox="0 0 24 24"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="m9 16 2 2 4-4"/></symbol>'
    '<symbol id="ico-circle" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/></symbol>'
    '<symbol id="ico-circle-check" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></symbol>'
    '<symbol id="ico-map-pin" viewBox="0 0 24 24"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></symbol>'
    '<symbol id="ico-navigation" viewBox="0 0 24 24"><polygon points="3 11 22 2 13 21 11 13 3 11"/></symbol>'
    '<symbol id="ico-locate-fixed" viewBox="0 0 24 24"><line x1="2" x2="5" y1="12" y2="12"/><line x1="19" x2="22" y1="12" y2="12"/><line x1="12" x2="12" y1="2" y2="5"/><line x1="12" x2="12" y1="19" y2="22"/><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3"/></symbol>'
    '<symbol id="ico-compass" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></symbol>'
    '<symbol id="ico-phone" viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></symbol>'
    '<symbol id="ico-mail" viewBox="0 0 24 24"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></symbol>'
    '<symbol id="ico-copy" viewBox="0 0 24 24"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></symbol>'
    '<symbol id="ico-check" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></symbol>'
    '<symbol id="ico-share-2" viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/></symbol>'
    '<symbol id="ico-qr-code" viewBox="0 0 24 24"><rect width="5" height="5" x="3" y="3" rx="1"/><rect width="5" height="5" x="16" y="3" rx="1"/><rect width="5" height="5" x="3" y="16" rx="1"/><path d="M21 16h-3a2 2 0 0 0-2 2v3"/><path d="M21 21v.01"/><path d="M12 7v3a2 2 0 0 1-2 2H7"/><path d="M3 12h.01"/><path d="M12 3h.01"/><path d="M12 16v.01"/><path d="M16 12h1"/><path d="M21 12v.01"/><path d="M12 21v-1"/></symbol>'
    '<symbol id="ico-download" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></symbol>'
    '<symbol id="ico-cloud-download" viewBox="0 0 24 24"><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M12 12v9"/><path d="m8 17 4 4 4-4"/></symbol>'
    '<symbol id="ico-upload" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></symbol>'
    '<symbol id="ico-refresh-cw" viewBox="0 0 24 24"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></symbol>'
    '<symbol id="ico-book-open" viewBox="0 0 24 24"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></symbol>'
    '<symbol id="ico-headphones" viewBox="0 0 24 24"><path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/></symbol>'
    '<symbol id="ico-play" viewBox="0 0 24 24"><polygon points="6 3 20 12 6 21 6 3"/></symbol>'
    '<symbol id="ico-pause" viewBox="0 0 24 24"><rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/></symbol>'
    '<symbol id="ico-square" viewBox="0 0 24 24"><rect width="14" height="14" x="5" y="5" rx="2"/></symbol>'
    '<symbol id="ico-printer" viewBox="0 0 24 24"><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/></symbol>'
    '<symbol id="ico-x" viewBox="0 0 24 24"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></symbol>'
    '<symbol id="ico-trash-2" viewBox="0 0 24 24"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></symbol>'
    '<symbol id="ico-layout-grid" viewBox="0 0 24 24"><rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/></symbol>'
    '<symbol id="ico-list" viewBox="0 0 24 24"><line x1="8" x2="21" y1="6" y2="6"/><line x1="8" x2="21" y1="12" y2="12"/><line x1="8" x2="21" y1="18" y2="18"/><line x1="3" x2="3.01" y1="6" y2="6"/><line x1="3" x2="3.01" y1="12" y2="12"/><line x1="3" x2="3.01" y1="18" y2="18"/></symbol>'
    '<symbol id="ico-settings" viewBox="0 0 24 24"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></symbol>'
    '<symbol id="ico-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></symbol>'
    '<symbol id="ico-chevron-left" viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></symbol>'
    '<symbol id="ico-chevron-right" viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></symbol>'
    '<symbol id="ico-chevron-down" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></symbol>'
    '<symbol id="ico-external-link" viewBox="0 0 24 24"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></symbol>'
    '<symbol id="ico-file-pen" viewBox="0 0 24 24"><path d="M12.5 22H18a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v9.5"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M13.378 15.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z"/></symbol>'
    '<symbol id="ico-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></symbol>'
    '<symbol id="ico-calendar" viewBox="0 0 24 24"><rect width="18" height="18" x="3" y="4" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></symbol>'
    '<symbol id="ico-landmark" viewBox="0 0 24 24"><line x1="3" x2="21" y1="22" y2="22"/><line x1="6" x2="6" y1="18" y2="11"/><line x1="10" x2="10" y1="18" y2="11"/><line x1="14" x2="14" y1="18" y2="11"/><line x1="18" x2="18" y1="18" y2="11"/><polygon points="12 2 20 7 4 7"/></symbol>'
    '<symbol id="ico-user" viewBox="0 0 24 24"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></symbol>'
    '<symbol id="ico-more-horizontal" viewBox="0 0 24 24"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></symbol>'
    '<symbol id="ico-film" viewBox="0 0 24 24"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18"/><path d="M3 7.5h4"/><path d="M3 12h18"/><path d="M3 16.5h4"/><path d="M17 3v18"/><path d="M17 7.5h4"/><path d="M17 16.5h4"/></symbol>'
    '<symbol id="ico-clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></symbol>'
    '<symbol id="ico-cloud-sun" viewBox="0 0 24 24"><path d="M12 2v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="M20 12h2"/><path d="m19.07 4.93-1.41 1.41"/><path d="M15.947 12.65a4 4 0 0 0-5.925-4.128"/><path d="M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z"/></symbol>'
    '<symbol id="ico-utensils" viewBox="0 0 24 24"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></symbol>'
    '<symbol id="ico-shield" viewBox="0 0 24 24"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/></symbol>'
    '<symbol id="ico-rss" viewBox="0 0 24 24"><path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1"/></symbol>'
    '<symbol id="ico-globe" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></symbol>'
    '</svg>'
)


def ico_svg(name, size=20):
    return (
        f'<svg class="athos-ico" width="{size}" height="{size}" viewBox="0 0 24 24" '
        f'fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" '
        f'stroke-linejoin="round" aria-hidden="true" focusable="false">'
        f'<use href="#ico-{esc(name)}"/></svg>'
    )

CREATED = []
CHANGED_ROUTES = set()


def write_if_changed(out_path: Path, content: str) -> bool:
    if out_path.exists():
        try:
            if out_path.read_text(encoding='utf-8') == content:
                return False
        except Exception:
            pass
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(content, encoding='utf-8')
    return True


def esc(val):
    return html.escape(str(val), quote=True)


def rel(from_route, to_path):
    from_dir = (ROOT / from_route).parent
    return os.path.relpath(ROOT / to_path, from_dir).replace(os.sep, '/')


def canonical_url(route):
    if route == 'index.html':
        return SITE_URL
    return SITE_URL + route[:-len('index.html')]


def diamond_svg():
    return '<svg class="ornament-diamond" aria-hidden="true"><use href="#ornament-diamond"/></svg>'


def divider_svg():
    return '<svg class="ornament-svg" aria-hidden="true"><use href="#ornament-divider"/></svg>'


def site_root_rel(route):
    r = os.path.relpath(ROOT, (ROOT / route).parent).replace(os.sep, '/')
    return './' if r == '.' else r + '/'


LAZY_SCRIPTS_FOR_PAGE = {
    'index.html': ['js/athos_hub.js'],
    'mones/': ['js/athos_hub.js', 'js/athos_qr.js', 'js/athos_location.js', 'js/athos_companion.js'],
    'imerologio/eortes/': ['js/athos_calendar.js', 'js/athos_hub.js', 'js/athos_growth.js', 'js/athos_companion.js'],
    'imerologio/nisteies/': ['js/athos_calendar.js', 'js/athos_growth.js', 'js/athos_hub.js', 'js/athos_companion.js'],
    'imerologio/': ['js/athos_calendar.js', 'js/athos_hub.js', 'js/athos_companion.js'],
    'proskynitari/': ['js/athos_workspace.js', 'js/athos_calendar.js', 'js/athos_hub.js', 'js/athos_companion.js'],
    'anagnostirio/': ['js/athos_workspace.js', 'js/athos_hub.js', 'js/athos_companion.js'],
    'anazitisi/': ['js/athos_workspace.js', 'js/athos_hub.js', 'js/athos_companion.js'],
    'syntages/': ['js/athos_growth.js', 'js/athos_calendar.js', 'js/athos_companion.js'],
    'topothesia/': ['js/athos_qr.js', 'js/athos_location.js', 'js/athos_calendar.js', 'js/athos_companion.js'],
    'kartes/': ['js/athos_growth.js', 'js/athos_companion.js'],
    'widgets/': ['js/athos_growth.js', 'js/athos_companion.js'],
    'en/calendar/': ['js/athos_hub.js', 'js/athos_growth.js', 'js/athos_companion.js'],
    'evangelio/': ['js/athos_parish_gospel.js', 'js/athos_companion.js'],
    'proskynima/': ['js/athos_companion.js', 'js/athos_hub.js', 'js/athos_qr.js'],
    'akolouthies/': ['js/athos_parish_gospel.js', 'js/athos_qr.js', 'js/athos_calendar.js', 'js/athos_companion.js'],
    'kairos/': ['js/athos_calendar.js', 'js/athos_hub.js', 'js/athos_companion.js'],
    'analogio/': ['js/athos_analogion.js', 'js/athos_hub.js', 'js/athos_companion.js'],
}
DEFAULT_LAZY_SCRIPTS = ['js/athos_hub.js', 'js/athos_companion.js']

# Data scripts that specific lazy scripts depend on
LAZY_DATA_DEPS = {
    'js/athos_companion.js': ['data/relationships.js'],
}


def _page_lazy_scripts(route):
    """Return the list of lazy JS files this page needs."""
    # Check exact match first (index.html), then prefix match
    if route in LAZY_SCRIPTS_FOR_PAGE:
        return list(LAZY_SCRIPTS_FOR_PAGE[route])
    for prefix, scripts in LAZY_SCRIPTS_FOR_PAGE.items():
        if prefix.endswith('/') and route.startswith(prefix):
            return list(scripts)
    return list(DEFAULT_LAZY_SCRIPTS)


def live_scripts(route, with_news=False, with_search=False, with_growth_next=False):
    parts = [
        f'<script defer src="{esc(rel(route, "data/eortologio-gr.js"))}"></script>',
        f'<script defer src="{esc(rel(route, "data/synaxari-full.js"))}"></script>',
        f'<script defer src="{esc(rel(route, "data/athos_places.js"))}"></script>',
        f'<script defer src="{esc(rel(route, "data/trails.js"))}"></script>',
        f'<script defer src="{esc(rel(route, "js/vendor/suncalc.js"))}"></script>',
    ]
    if with_news:
        parts.append(f'<script defer src="{esc(rel(route, "data/news.js"))}"></script>')
    if with_search:
        parts.append(f'<script defer src="{esc(rel(route, "data/search-index.js"))}"></script>')
    # athos_live.js is always needed (core live engine)
    parts.append(f'<script defer src="{esc(rel(route, "js/athos_live.js"))}"></script>')

    # Determine which lazy scripts this page needs
    lazy = _page_lazy_scripts(route)
    if with_growth_next and 'js/athos_parish_gospel.js' not in lazy:
        lazy.append('js/athos_parish_gospel.js')

    # Add data dependencies first, then the lazy scripts
    added_data = set()
    for script in lazy:
        for dep in LAZY_DATA_DEPS.get(script, []):
            if dep not in added_data:
                parts.append(f'<script defer src="{esc(rel(route, dep))}"></script>')
                added_data.add(dep)
    for script in lazy:
        parts.append(f'<script defer src="{esc(rel(route, script))}"></script>')

    return ''.join(parts)


def shared_date_bar_html(route):
    return f'''
        <div class="shared-date-bar" id="sharedDateBar" role="region" aria-label="Κοινή επιλογή ημερομηνίας μελέτης">
            <div class="shared-date-top">
                <strong id="sharedDateLabel">Επιλεγμένη ημερομηνία: —</strong>
                <div class="shared-date-controls">
                    <button type="button" class="icon-btn" id="sharedPrevBtn" aria-label="Προηγούμενη ημέρα" data-tooltip="Προηγούμενη ημέρα" title="Προηγούμενη ημέρα">{ico_svg('chevron-left', 20)}</button>
                    <label class="sr-only" for="sharedDateInput">Κοινή ημερομηνία μελέτης</label>
                    <input type="date" id="sharedDateInput" class="cal-date-input" min="1925-01-01" max="2099-12-31">
                    <button type="button" class="icon-btn" id="sharedNextBtn" aria-label="Επόμενη ημέρα" data-tooltip="Επόμενη ημέρα" title="Επόμενη ημέρα">{ico_svg('chevron-right', 20)}</button>
                    <button type="button" class="control-btn" id="sharedTodayBtn">Σήμερα</button>
                    <button type="button" class="control-btn" data-shared-cal="old" aria-pressed="true">Παλαιό</button>
                    <button type="button" class="control-btn" data-shared-cal="new" aria-pressed="false">Νέο</button>
                    <button type="button" class="control-btn" data-shared-cal="both" aria-pressed="false">Και τα δύο</button>
                    <button type="button" class="icon-btn" id="sharedShareBtn" aria-label="Κοινοποίηση ημερομηνίας" data-tooltip="Κοινοποίηση" title="Κοινοποίηση">{ico_svg('share-2', 20)}</button>
                </div>
            </div>
            <div class="shared-date-links">
                <a class="control-btn" data-context-sync href="{esc(rel(route, 'imerologio/index.html'))}">Ημερολόγιο</a>
                <a class="control-btn" data-context-sync href="{esc(rel(route, 'synaxari/index.html'))}">Συναξάρι</a>
                <a class="control-btn" data-context-sync href="{esc(rel(route, 'imerologio/anagnosmata/index.html'))}">Αναγνώσματα &amp; Πατέρες</a>
                <a class="control-btn" data-context-sync href="{esc(rel(route, 'imerologio/nisteies/index.html'))}">Νηστειολόγιο</a>
            </div>
        </div>'''


def fast_legend_html():
    tiers = [
        ('fast-xero', 'Γκρι · Ξηροφαγία'),
        ('fast-strict', 'Πορφυρό · Αυστηρή νηστεία'),
        ('fast-wine', 'Χρυσό · Κατάλυση οίνου και ελαίου'),
        ('fast-fish', 'Κυανό · Κατάλυση ιχθύος'),
        ('fast-free', 'Πράσινο · Κατάλυση εις πάντα'),
        ('fast-dairy', 'Μπεζ · Κατάλυση γαλακτοκομικών'),
    ]
    items = ''.join(f'<span class="fast-legend-item {cls}">{esc(txt)}</span>' for cls, txt in tiers)
    return f'<div class="fast-legend" role="region" aria-label="Υπόμνημα χρωμάτων νηστείας">{items}</div>'


def page_intro(kicker, title, lead=''):
    lead_html = f'<p class="page-lead">{esc(lead)}</p>' if lead else ''
    return (
        f'<header class="page-intro">'
        f'<p class="hero-kicker">{esc(kicker)}</p>'
        f'<h1>{esc(title)}</h1>'
        f'{diamond_svg()}'
        f'{lead_html}'
        f'</header>'
    )


def hub_cards(route, items):
    out = ['<div class="hub-grid">']
    for item in items:
        kicker, title, desc, target = item[:4]
        anchor_id = item[4] if len(item) > 4 else ''
        id_attr = f' id="{esc(anchor_id)}"' if anchor_id else ''
        href = esc(rel(route, target))
        out.append(
            f'<article class="hub-card"{id_attr}>'
            f'<span class="hub-card-kicker">{esc(kicker)}</span>'
            f'<h2><a href="{href}">{esc(title)}</a></h2>'
            f'<p>{esc(desc)}</p>'
            f'<a class="hub-card-link" href="{href}">Περισσότερα →</a>'
            f'</article>'
        )
    out.append('</div>')
    return ''.join(out)


def chant_player_html(route):
    audio_src = esc(rel(route, 'audio/eksomologhste.mp3'))
    return f'''
    <audio id="bgMusic" loop src="{audio_src}" preload="none"></audio>
    <div class="chant-player" id="chantPlayer" role="region" aria-label="Αναπαραγωγή βυζαντινού ψαλμού">
        <button type="button" id="musicToggle" class="chant-play-btn" aria-label="Αναπαραγωγή ψαλμού" aria-pressed="false">
            <svg id="iconPlay" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <polygon points="6 4 20 12 6 20 6 4"/>
            </svg>
            <svg id="iconPause" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style="display: none;">
                <rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>
            </svg>
        </button>
        <div class="chant-details">
            <span class="chant-title">Ἐξομολογεῖσθε τῷ Κυρίῳ</span>
            <div class="chant-meta-row">
                <span>Ψαλμὸς ρλε΄</span>
                <span id="chantTime">0:00 / 0:00</span>
            </div>
            <label class="sr-only" for="chantSeek">Θέση αναπαραγωγής</label>
            <input type="range" id="chantSeek" class="chant-seek" min="0" max="100" step="0.5" value="0" aria-label="Θέση αναπαραγωγής">
            <span id="chantError" class="chant-error" role="status" hidden></span>
        </div>
        <div class="chant-volume-wrap">
            <label class="sr-only" for="chantVolume">Ένταση ήχου</label>
            <input type="range" id="chantVolume" class="chant-volume" min="0" max="1" step="0.05" value="0.7" aria-label="Ένταση ήχου">
        </div>
        <button type="button" id="chantCollapseBtn" class="control-btn chant-collapse-btn" aria-label="Σύμπτυξη / ανάπτυξη player" aria-expanded="true">{ico_svg('chevron-down', 18)}</button>
    </div>'''


def mobile_bottom_nav(route, group, lang='el'):
    tabs = (
        [
            ('Today', 'en/index.html', 'today', ico_svg('sun', 20)),
            ('Calendar', 'en/calendar/index.html', 'imerologio', ico_svg('calendar', 20)),
            ('Athos', 'en/monasteries/index.html', 'mones', ico_svg('landmark', 20)),
            ('Guide', 'en/pilgrim-guide/index.html', 'anagnostirio', ico_svg('book-open', 20)),
            ('Account', 'proskynitari/index.html', 'proskynitari', ico_svg('user', 20)),
        ]
        if lang == 'en'
        else [
            ('Σήμερα', 'index.html', 'today', ico_svg('sun', 20)),
            ('Ημερολόγιο', 'imerologio/index.html', 'imerologio', ico_svg('calendar', 20)),
            ('Άθως', 'mones/index.html', 'mones', ico_svg('landmark', 20)),
            ('Βιβλιοθήκη', 'anagnostirio/index.html', 'anagnostirio', ico_svg('book-open', 20)),
            ('Εγώ', 'proskynitari/index.html', 'proskynitari', ico_svg('user', 20)),
        ]
    )
    links = []
    for lbl, target, tid, icon in tabs:
        is_curr = (
            (tid == 'today' and route in ('index.html', 'en/index.html'))
            or (tid == 'imerologio' and (route.startswith('imerologio/') or route.startswith('synaxari/') or route.startswith('akolouthies/') or route == 'en/calendar/index.html'))
            or (tid == 'mones' and (route.startswith('mones/') or route.startswith('topothesia/') or route.startswith('proskynima/') or route.startswith('odigos/') or route == 'en/monasteries/index.html'))
            or (tid == 'anagnostirio' and (route.startswith('anagnostirio/') or route.startswith('vivliothiki/') or route.startswith('analogio/') or route.startswith('ymnologia/') or route.startswith('evangelio/') or route == 'en/pilgrim-guide/index.html'))
            or (tid == 'proskynitari' and (route.startswith('proskynitari/') or group == 'proskynitari/index.html'))
        )
        curr_attr = ' aria-current="page"' if is_curr else ''
        links.append(f'<a href="{esc(rel(route, target))}" class="mobile-bottom-link"{curr_attr}>{icon}<span>{esc(lbl)}</span></a>')
    nav_label = 'Mobile primary navigation' if lang == 'en' else 'Κύρια πλοήγηση κινητού'
    return f'<nav class="mobile-bottom-nav" id="mobileBottomNav" aria-label="{nav_label}">' + ''.join(links) + '</nav>'


def breadcrumb_ld(route, title, parent=None, lang='el'):
    elems = [{'@type': 'ListItem', 'position': 1, 'name': 'Home' if lang == 'en' else 'Αρχική', 'item': SITE_URL}]
    pos = 2
    if parent:
        elems.append({'@type': 'ListItem', 'position': pos, 'name': parent[1], 'item': canonical_url(parent[0])})
        pos += 1
    elems.append({'@type': 'ListItem', 'position': pos, 'name': title, 'item': canonical_url(route)})
    return {'@type': 'BreadcrumbList', 'itemListElement': elems}


HREFLANG_PAIRS = {
    'index.html': 'en/index.html',
    'en/index.html': 'index.html',
    'mones/index.html': 'en/monasteries/index.html',
    'en/monasteries/index.html': 'mones/index.html',
    'odigos/index.html': 'en/pilgrim-guide/index.html',
    'en/pilgrim-guide/index.html': 'odigos/index.html',
    'ora-athonos/index.html': 'en/byzantine-time/index.html',
    'en/byzantine-time/index.html': 'ora-athonos/index.html',
    'imerologio/index.html': 'en/calendar/index.html',
    'en/calendar/index.html': 'imerologio/index.html',
    'aporrito/index.html': 'en/privacy/index.html',
    'en/privacy/index.html': 'aporrito/index.html',
}


def write_page(route, title, description, body_html, group='', parent=None, extra_ld=None, include_player=True, extra_scripts='', lang='el', body_class='', minimal_home=False, minimal_footer=False):
    out_path = ROOT / route
    out_path.parent.mkdir(parents=True, exist_ok=True)
    canon = canonical_url(route)
    full_title = (
        'Αγιορείτικο Προσκύνημα | Προσκυνηματική Συντροφιά στο Άγιον Όρος'
        if route == 'index.html'
        else (f'{title} | Agioritiko Proskynima' if lang == 'en' else f'{title} | Αγιορείτικο Προσκύνημα')
    )
    hreflang_tags = ''
    if route in HREFLANG_PAIRS:
        other = HREFLANG_PAIRS[route]
        el_r = route if lang == 'el' else other
        en_r = other if lang == 'el' else route
        hreflang_tags = (
            f'\n    <link rel="alternate" hreflang="el" href="{esc(canonical_url(el_r))}">'
            f'\n    <link rel="alternate" hreflang="en" href="{esc(canonical_url(en_r))}">'
            f'\n    <link rel="alternate" hreflang="x-default" href="{esc(canonical_url(el_r))}">'
        )

    nav_items = (
        [
            ('Overview', 'en/index.html'),
            ('Monasteries', 'en/monasteries/index.html'),
            ('Pilgrim Guide', 'en/pilgrim-guide/index.html'),
            ('Byzantine Time', 'en/byzantine-time/index.html'),
            ('Paschalion', 'en/calendar/index.html'),
            ('Privacy', 'en/privacy/index.html'),
            ('Ελληνικά', 'index.html'),
        ]
        if lang == 'en'
        else NAV_ITEMS
    )
    nav_links = []
    for label, target in nav_items:
        curr = ' aria-current="page"' if (route == target or (lang == 'el' and group == target)) else ''
        nav_links.append(f'<li><a href="{esc(rel(route, target))}"{curr}>{esc(label)}</a></li>')

    crumb_html = ''
    if route != 'index.html':
        home_lbl = 'Home' if lang == 'en' else 'Αρχική'
        crumb_aria = 'Breadcrumb' if lang == 'en' else 'Ιεραρχία σελίδας'
        parts = [f'<a href="{esc(rel(route, "index.html"))}">{home_lbl}</a>']
        if parent:
            parts.append(f'<a href="{esc(rel(route, parent[0]))}">{esc(parent[1])}</a>')
        parts.append(f'<span>{esc(title)}</span>')
        crumb_html = f'<nav class="breadcrumb" aria-label="{crumb_aria}">' + ' <span aria-hidden="true">/</span> '.join(parts) + '</nav>'

    if extra_ld is not None:
        ld_json = json.dumps(extra_ld, ensure_ascii=False)
    else:
        ld_obj = {
            '@context': 'https://schema.org',
            '@graph': [
                {
                    '@type': 'WebPage',
                    'url': canon,
                    'name': full_title,
                    'description': description,
                    'inLanguage': lang,
                    'isPartOf': {'@id': SITE_URL + '#website'},
                    'breadcrumb': breadcrumb_ld(route, title, parent, lang=lang),
                }
            ],
        }
        ld_json = json.dumps(ld_obj, ensure_ascii=False)

    player_html = chant_player_html(route) if include_player else ''
    og_locale = 'en_US' if lang == 'en' else 'el_GR'
    site_name = 'Agioritiko Proskynima' if lang == 'en' else 'Αγιορείτικο Προσκύνημα'
    skip_txt = 'Skip to content' if lang == 'en' else 'Μετάβαση στο περιεχόμενο'
    nav_aria = 'Main navigation' if lang == 'en' else 'Κύρια πλοήγηση'
    brand_href = rel(route, 'en/index.html' if lang == 'en' else 'index.html')
    ws_title = 'My Workspace (Greek)' if lang == 'en' else 'Το Προσκυνητάρι μου'
    footer_brand = 'Agioritiko Proskynima – Mount Athos Pilgrimage Fellowship' if lang == 'en' else 'Αγιορείτικο Προσκύνημα – Προσκυνηματική Συντροφιά'
    footer_contact = 'For information &amp; Contact: ' if lang == 'en' else 'Για πληροφορίες &amp; Επικοινωνία: '
    footer_disclaimer_txt = (
        'This website is private, informational, non-profit, and operates free of any financial gain. Visitors bear sole responsibility for verifying the information provided. Please notify us immediately if we inadvertently infringe any copyright.'
        if lang == 'en'
        else 'Ο παρών ιστόχωρος είναι ιδιωτικός, ενημερωτικός, μη κερδοσκοπικός και λειτουργεί αφιλοκερδώς. Οι επισκέπτες επωμίζονται την αποκλειστική ευθύνη για να επιβεβαιώσουν τις παρεχόμενες πληροφορίες. Ενημερώστε μας άμεσα στο ενδεχόμενο να θίγουμε άθελά μας πνευματικά δικαιώματα.'
    )
    lang_switch_target = rel(route, 'index.html' if lang == 'en' else 'en/index.html')
    lang_switch_attr = 'el' if lang == 'en' else 'en'
    lang_switch_label = 'Ελληνικά' if lang == 'en' else 'English'
    privacy_target = rel(route, 'en/privacy/index.html' if lang == 'en' else 'aporrito/index.html')
    privacy_lbl = 'Privacy' if lang == 'en' else 'Απόρρητο'
    sources_lbl = 'Sources &amp; Reliability' if lang == 'en' else 'Πηγές Αξιοπιστίας'
    contact_lbl = 'Contact' if lang == 'en' else 'Επικοινωνία'

    search_placeholder = 'Search content...' if lang == 'en' else 'Αναζήτηση...'
    search_aria = 'Search site content' if lang == 'en' else 'Αναζήτηση περιεχομένων'
    search_action = esc(rel(route, 'anazitisi/index.html'))

    splash_html = (
        f'<div id="mobileSplash" class="mobile-splash" aria-hidden="true">'
        f'<img src="{esc(rel(route, "photos/hero_icon_cross.jpg"))}" alt="Αγιορείτικο Προσκύνημα" class="mobile-splash-img">'
        f'</div>'
        f'<script>if(window.innerWidth>768||window.__athosSplashDone){{var s=document.getElementById("mobileSplash");if(s)s.hidden=true;}}</script>'
        if minimal_home else ''
    )
    fixed_bg_html = '<div class="home-fixed-bg" aria-hidden="true"></div>' if minimal_home else ''
    cls_attr = f' class="{esc(body_class)}"' if body_class else ''

    footer_html = (
        f'''<footer class="main-footer home-minimal-footer">
        <div class="wrap footer-content">
            <div class="footer-brand-bar home-minimal-brand">
                <img src="{esc(rel(route, 'photos/hero_icon_cross.jpg'))}" alt="Αγιορείτικο Προσκύνημα" width="76" height="76" loading="lazy" class="footer-emblem">
                <div>
                    <p class="footer-text" data-home-i18n="footerBrand">Αγιορείτικο Προσκύνημα – Προσκυνηματική Συντροφιά</p>
                    <p class="footer-contact"><span data-home-i18n="footerContact">Για πληροφορίες &amp; Επικοινωνία:</span> <a href="mailto:fyleas@yahoo.com">fyleas@yahoo.com</a></p>
                </div>
            </div>
            <p class="footer-disclaimer" data-home-i18n="footerDisclaimer">{esc(footer_disclaimer_txt)}</p>
        </div>
    </footer>'''
        if (minimal_home or minimal_footer)
        else f'''<aside id="contextualNextStrip" class="contextual-companion-strip" aria-label="Σχετικά επόμενα βήματα" hidden></aside>
    <footer class="main-footer">
        <div class="wrap footer-content">
            <div class="footer-brand-bar">
                <img src="{esc(rel(route, 'photos/hero_icon_cross.jpg'))}" alt="" width="56" height="56" loading="lazy" class="footer-emblem">
                <div>
                    <p class="footer-text">{footer_brand}</p>
                    <p class="footer-contact">{footer_contact}<a href="mailto:fyleas@yahoo.com">fyleas@yahoo.com</a></p>
                </div>
            </div>
            <p class="footer-disclaimer">{esc(footer_disclaimer_txt)}</p>
            <div class="footer-utility-bar">
                <a class="footer-util-link" href="{esc(rel(route, 'piges/index.html'))}">{ico_svg('check', 16)}<span>{sources_lbl}</span></a>
                <a class="footer-util-link" href="{esc(privacy_target)}">{ico_svg('shield', 16)}<span>{privacy_lbl}</span></a>
                <a class="footer-util-link" href="mailto:fyleas@yahoo.com">{ico_svg('mail', 16)}<span>{contact_lbl}</span></a>
                <a class="footer-util-link" href="{esc(rel(route, 'feed.xml'))}">{ico_svg('rss', 16)}<span>RSS</span></a>
                <a class="footer-util-link" href="{esc(rel(route, 'sitemap.xml'))}">{ico_svg('list', 16)}<span>Sitemap</span></a>
                <a class="footer-util-link" href="{esc(lang_switch_target)}" lang="{lang_switch_attr}">{ico_svg('globe', 16)}<span>{lang_switch_label}</span></a>
            </div>
        </div>
    </footer>
    {mobile_bottom_nav(route, group, lang=lang)}'''
    )

    html_doc = f'''<!DOCTYPE html>
<html lang="{esc(lang)}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <title>{esc(full_title)}</title>
    <meta name="description" content="{esc(description)}">
    <meta name="keywords" content="{esc(KEYWORDS)}">
    <meta name="author" content="Αγιορείτικο Προσκύνημα — Προσκυνηματική Συντροφιά">
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
    <meta name="geo.region" content="GR-69">
    <meta name="geo.placename" content="Άγιον Όρος (Άθως), Ελλάδα">
    <meta name="geo.position" content="40.1583;24.3267">
    <meta name="ICBM" content="40.1583, 24.3267">
    <link rel="canonical" href="{esc(canon)}">{hreflang_tags}
    <link rel="alternate" type="application/rss+xml" title="Αγιορείτικο Προσκύνημα — RSS Feed" href="{SITE_URL}feed.xml">
    <link rel="alternate" type="text/plain" title="LLM Summary (llms.txt)" href="{SITE_URL}llms.txt">
    <link rel="alternate" type="text/plain" title="LLM Full Context (llms-full.txt)" href="{SITE_URL}llms-full.txt">
    <meta name="theme-color" content="#17130f">
    <meta name="referrer" content="strict-origin-when-cross-origin">
    <meta property="og:type" content="website">
    <meta property="og:locale" content="{og_locale}">
    <meta property="og:site_name" content="{site_name}">
    <meta property="og:url" content="{esc(canon)}">
    <meta property="og:title" content="{esc(full_title)}">
    <meta property="og:description" content="{esc(description)}">
    <meta property="og:image" content="{SITE_URL}photos/hero_icon_cross.jpg">
    <meta property="og:image:alt" content="Σταυρός κορυφής Άθωνα — Αγιορείτικο Προσκύνημα">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="{esc(full_title)}">
    <meta name="twitter:description" content="{esc(description)}">
    <meta name="twitter:image" content="{SITE_URL}photos/hero_icon_cross.jpg">
    <link rel="icon" href="{esc(rel(route, 'favicon.ico'))}?v=2" sizes="any">
    <link rel="shortcut icon" href="{esc(rel(route, 'favicon.ico'))}?v=2">
    <link rel="icon" type="image/png" sizes="32x32" href="{esc(rel(route, 'favicon-32x32.png'))}?v=2">
    <link rel="apple-touch-icon" href="{esc(rel(route, 'apple-touch-icon.png'))}?v=2">
    <link rel="manifest" href="{esc(rel(route, 'manifest.webmanifest'))}">
    <script type="application/ld+json">{ld_json}</script>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Noto+Serif:ital,wght@0,400;0,600;0,700;1,400&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="{esc(rel(route, 'css/style.css'))}">
</head>
<body data-site-root="{esc(site_root_rel(route))}"{cls_attr}>
    {splash_html}
    {fixed_bg_html}
    <a class="skip-link" href="#main">{skip_txt}</a>
    {SPRITE}
    <nav class="main-nav" id="mainNav" aria-label="{nav_aria}">
        <div class="nav-inner">
            <a href="{esc(brand_href)}" class="nav-logo nav-brand-wrap">
                <img src="{esc(rel(route, 'photos/hero_icon_cross.jpg'))}" alt="" width="38" height="38" class="nav-logo-img">
                <span>{site_name}</span>
            </a>
            <ul class="nav-links" id="navLinks">
                {''.join(nav_links)}
            </ul>
            <div class="nav-controls">
                <form class="nav-search-form" role="search" action="{search_action}" method="get" data-search-target="{search_action}">
                    <label class="sr-only" for="navSearchInput">{search_aria}</label>
                    <input type="search" id="navSearchInput" name="q" class="nav-search-input" placeholder="{search_placeholder}" autocomplete="off">
                    <button type="submit" class="icon-btn nav-search-btn" aria-label="{search_aria}">{ico_svg('search', 18)}</button>
                </form>
                <a href="{esc(rel(route, 'proskynitari/index.html'))}" id="navWorkspaceLink" class="control-btn nav-workspace-btn" title="{ws_title}">{'Account' if lang == 'en' else 'Προσκυνητάρι'}</a>
            </div>
        </div>
    </nav>
    <main id="main">
        {crumb_html}
        {body_html}
    </main>
    {footer_html}
    {player_html}
    <script defer src="{esc(rel(route, 'js/athos_icons.js'))}"></script>
    <script defer src="{esc(rel(route, 'js/athos_account.js'))}"></script>
    <script defer src="{esc(rel(route, 'js/athos_core_sync.js'))}"></script>
    {extra_scripts}
    <script defer src="{esc(rel(route, 'js/site.js'))}"></script>
</body>
</html>'''
    if write_if_changed(out_path, html_doc):
        CHANGED_ROUTES.add(route)
    CREATED.append((route, title, description))


def monastery_card_html(route, item, detail_route=None, show_detail_link=True, inst_id=''):
    rank_html = f'<span class="monastery-rank">{esc(item["rank"])}</span>' if item.get('rank') else ''
    name_esc = esc(item['name'])
    title_html = (
        f'<h3><a href="{esc(rel(route, detail_route))}">{name_esc}</a></h3>'
        if (show_detail_link and detail_route)
        else f'<h3>{name_esc}</h3>'
    )
    tel_val = item.get('tel') or ''
    email_val = item.get('email') or ''
    if show_detail_link:
        tel_html = (
            f'<a href="{esc(item["telHref"])}" class="moni-phone-link" aria-label="Τηλεφωνική επικοινωνία: {name_esc} ({esc(tel_val)})">'
            f'{ico_svg("phone", 16)}<span>{esc(tel_val)}</span></a>'
            if tel_val else ''
        )
        email_btns = (
            f'<a href="mailto:{esc(email_val)}" class="icon-btn" data-tooltip="Αποστολή email φιλοξενίας" title="Αποστολή email: {esc(email_val)}" aria-label="Αποστολή email φιλοξενίας: {name_esc}">{ico_svg("mail", 18)}</a>'
            f'<button type="button" class="icon-btn js-email-toggle" aria-expanded="false" data-tooltip="Προβολή &amp; αντιγραφή email" title="Προβολή &amp; αντιγραφή email" aria-label="Προβολή email: {esc(email_val)}">{ico_svg("copy", 18)}</button>'
            if email_val else ''
        )
        email_drawer = (
            f'<div class="moni-email-drawer" hidden>'
            f'<a href="mailto:{esc(email_val)}" class="contact-link">{esc(email_val)}</a>'
            f'<button type="button" class="icon-btn js-copy-text" data-copy-value="{esc(email_val)}" data-tooltip="Αντιγραφή email" title="Αντιγραφή email" aria-label="Αντιγραφή {esc(email_val)}">{ico_svg("copy", 16)}</button>'
            f'</div>'
            if email_val else ''
        )
        contact_inner = f'<div class="moni-contact-strip">{tel_html}{email_btns}</div>{email_drawer}'
    else:
        tel_html = (
            f'<div class="monastery-contact-row"><span class="moni-contact-label">{ico_svg("phone", 16)} Τηλ.</span> '
            f'<a href="{esc(item["telHref"])}" class="contact-link">{esc(tel_val)}</a></div>'
            if tel_val else ''
        )
        email_html = (
            f'<div class="monastery-contact-row"><span class="moni-contact-label">{ico_svg("mail", 16)} Email</span> '
            f'<a href="mailto:{esc(email_val)}" class="contact-link">{esc(email_val)}</a> '
            f'<button type="button" class="icon-btn js-copy-text" data-copy-value="{esc(email_val)}" data-tooltip="Αντιγραφή email" title="Αντιγραφή email" aria-label="Αντιγραφή {esc(email_val)}">{ico_svg("copy", 16)}</button></div>'
            if email_val else ''
        )
        contact_inner = f'{tel_html}{email_html}'

    follow_attr = f' data-follow-moni="{esc(inst_id)}"' if inst_id else ''
    save_attr = (
        f''
        f''
        f''
        if inst_id else ''
    )
    search_attr = esc(f"{item['name']} {item['desc']} {tel_val} {email_val}")
    return (
        f'<article class="monastery-card" data-filter-item data-search="{search_attr}"{follow_attr}{save_attr}>'
        f'{rank_html}'
        f'{title_html}'
        f'<p>{esc(item["desc"])}</p>'
        f'<div class="monastery-contact">{contact_inner}</div>'
        f'<div class="moni-card-actions icon-toolbar"></div>'
        f'<p class="moni-action-status" data-action-status aria-live="polite">Επίλεξε μια προσωπική ενέργεια</p>'
        f'</article>'
    )


def build():
    # 1. HOME PAGE (index.html)
    home_ld = {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'WebSite',
                '@id': SITE_URL + '#website',
                'url': SITE_URL,
                'name': 'Αγιορείτικο Προσκύνημα',
                'alternateName': 'Προσκυνηματική Συντροφιά — Αγιορείτικο Προσκύνημα',
                'inLanguage': 'el',
                'description': 'Ορθόδοξη προσκυνηματική συντροφιά στο Άγιον Όρος.',
                'publisher': {'@id': SITE_URL + '#organization'},
                'potentialAction': {
                    '@type': 'SearchAction',
                    'target': {'@type': 'EntryPoint', 'urlTemplate': SITE_URL + 'anazitisi/?q={search_term_string}'},
                    'query-input': 'required name=search_term_string',
                },
            },
            {
                '@type': 'Organization',
                '@id': SITE_URL + '#organization',
                'name': 'Αγιορείτικο Προσκύνημα — Προσκυνηματική Συντροφιά',
                'url': SITE_URL,
                'email': 'fyleas@yahoo.com',
                'logo': {'@type': 'ImageObject', 'url': SITE_URL + 'photos/hero_icon_cross.jpg'},
                'image': SITE_URL + 'photos/hero_icon_cross.jpg',
                'description': 'Ανεξάρτητη προσκυνηματική συντροφιά θρησκευόμενων Ορθοδόξων Χριστιανών με συχνές επισκέψεις στο Άγιον Όρος.',
            },
            {
                '@type': 'Place',
                '@id': SITE_URL + '#mount-athos',
                'name': 'Άγιον Όρος',
                'alternateName': ['Άθως', 'Περιβόλι της Παναγίας', 'Mount Athos'],
                'description': 'Αυτοδιοίκητη μοναστική πολιτεία στη χερσόνησο της Χαλκιδικής, με 20 κυρίαρχες Ιερές Μονές και περίπου 2.000 μοναχούς.',
                'address': {'@type': 'PostalAddress', 'addressRegion': 'Χαλκιδική', 'addressCountry': 'GR'},
                'geo': {'@type': 'GeoCoordinates', 'latitude': 40.1583, 'longitude': 24.3267, 'elevation': '2033 m'},
                'sameAs': [
                    'https://el.wikipedia.org/wiki/%CE%86%CE%B3%CE%B9%CE%BF%CE%BD_%CE%8C%CF%81%CE%BF%CF%82',
                    'https://en.wikipedia.org/wiki/Mount_Athos',
                    'https://whc.unesco.org/en/list/454/',
                ],
            },
            {
                '@type': 'WebPage',
                '@id': SITE_URL + '#webpage',
                'url': SITE_URL,
                'name': 'Αγιορείτικο Προσκύνημα | Προσκυνηματική Συντροφιά στο Άγιον Όρος',
                'inLanguage': 'el',
                'isPartOf': {'@id': SITE_URL + '#website'},
                'about': {'@id': SITE_URL + '#mount-athos'},
                'primaryImageOfPage': {'@type': 'ImageObject', 'url': SITE_URL + 'photos/hero_icon_cross.jpg'},
                'mainEntity': {'@id': SITE_URL + '#monasteries-list'},
                'audio': {'@id': SITE_URL + '#chant-audio'},
            },
            {
                '@type': 'AudioObject',
                '@id': SITE_URL + '#chant-audio',
                'name': 'Ἐξομολογεῖσθε τῷ Κυρίῳ (Ψαλμὸς ρλε΄)',
                'contentUrl': SITE_URL + 'audio/eksomologhste.mp3',
                'encodingFormat': 'audio/mpeg',
                'inLanguage': 'el',
            },
            {
                '@type': 'ItemList',
                '@id': SITE_URL + '#monasteries-list',
                'name': 'Οι 20 Κυρίαρχες Ιερές Μονές του Αγίου Όρους',
                'numberOfItems': 20,
                'itemListElement': [
                    {
                        '@type': 'ListItem',
                        'position': i,
                        'item': {
                            '@type': 'Place',
                            'name': m['name'],
                            'url': canonical_url(f'mones/moni-{i:02d}/index.html'),
                            **({'telephone': m['telHref'].replace('tel:', '')} if m.get('telHref') else {}),
                            **({'email': m['email']} if m.get('email') else {}),
                        },
                    }
                    for i, m in enumerate(DATA['monasteries'], 1)
                ],
            },
            {
                '@type': 'ItemList',
                '@id': SITE_URL + '#sketes-list',
                'name': 'Ιερές Σκήτες του Αγίου Όρους',
                'numberOfItems': 6,
                'itemListElement': [
                    {
                        '@type': 'ListItem',
                        'position': i,
                        'item': {
                            '@type': 'Place',
                            'name': s['name'],
                            'url': canonical_url(f'mones/skiti-{i:02d}/index.html'),
                            **({'telephone': s['telHref'].replace('tel:', '')} if s.get('telHref') else {}),
                            **({'email': s['email']} if s.get('email') else {}),
                        },
                    }
                    for i, s in enumerate(DATA['sketes'], 1)
                ],
            },
        ],
    }

    flag_el_svg = (
        '<svg width="34" height="22" viewBox="0 0 27 18" aria-hidden="true">'
        '<rect width="27" height="18" fill="#0D5EAF"/>'
        '<rect y="2" width="27" height="2" fill="#FFF"/>'
        '<rect y="6" width="27" height="2" fill="#FFF"/>'
        '<rect y="10" width="27" height="2" fill="#FFF"/>'
        '<rect y="14" width="27" height="2" fill="#FFF"/>'
        '<rect width="10" height="10" fill="#0D5EAF"/>'
        '<rect x="4" width="2" height="10" fill="#FFF"/>'
        '<rect y="4" width="10" height="2" fill="#FFF"/>'
        '</svg>'
    )
    flag_en_svg = (
        '<svg width="34" height="22" viewBox="0 0 60 30" aria-hidden="true">'
        '<clipPath id="ukFlagClip"><rect width="60" height="30"/></clipPath>'
        '<g clip-path="url(#ukFlagClip)">'
        '<rect width="60" height="30" fill="#012169"/>'
        '<path d="M0,0 L60,30 M60,0 L0,30" stroke="#FFF" stroke-width="6"/>'
        '<path d="M0,0 L60,30 M60,0 L0,30" stroke="#C8102E" stroke-width="2"/>'
        '<path d="M30,0 V30 M0,15 H60" stroke="#FFF" stroke-width="10"/>'
        '<path d="M30,0 V30 M0,15 H60" stroke="#C8102E" stroke-width="6"/>'
        '</g></svg>'
    )

    hero_html = f'''
    <header class="hero home-hero" id="top">
        <div class="hero-inner">
            <figure class="hero-engraving">
                <img src="photos/hero_icon_cross.jpg" alt="Αυθεντική ασπρόμαυρη χαρακτική του Σταυρού στην κορυφή του Άθωνα — Αγιορείτικο Προσκύνημα" width="1074" height="1082" fetchpriority="high" class="hero-icon-img">
            </figure>
            <h1 class="hero-title" data-home-i18n="heroTitle">Αγιορείτικο Προσκύνημα</h1>
            <p class="hero-kicker" data-home-i18n="heroKicker">Προσκυνηματική Συντροφιά</p>
            {divider_svg()}
            <p class="hero-psalm-verse" data-home-i18n="psalmVerse">«Ἐξομολογεῖσθε τῷ Κυρίῳ»</p>
            <p class="hero-psalm-ref" data-home-i18n="psalmRef">Ψαλμὸς ρλε΄ (135ος)</p>
            <div class="lang-flag-bar" id="homeLangFlags" role="group" aria-label="Επιλογή γλώσσας">
                <button type="button" class="lang-flag-btn" data-home-lang="el" aria-label="Ελληνικά" title="Ελληνικά" aria-pressed="true">{flag_el_svg}</button>
                <button type="button" class="lang-flag-btn" data-home-lang="en" aria-label="English" title="English" aria-pressed="false">{flag_en_svg}</button>
            </div>
        </div>
    </header>'''

    home_hub = [
        ('Α΄', 'Η Συντροφιά', 'Η ταυτότητα και ο σκοπός της προσκυνηματικής μας συντροφιάς.', 'syntrofia/index.html', 'about'),
        ('Β΄', 'Το Περιβόλι της Παναγίας', 'Ιστορία, γεωγραφία και στατιστικά στοιχεία του Αγίου Όρους.', 'agion-oros/index.html', 'athos'),
        ('Γ΄', 'Ιερές Μονές και Σκήτες', 'Πλήρης κατάλογος των 20 κυρίαρχων Μονών και των 6 Σκητών με τηλέφωνα και email.', 'mones/index.html', 'monasteries'),
        ('Δ΄', 'Πνευματικός Λόγος', '14 πνευματικές αναρτήσεις, αθωνικά αποφθέγματα και προσευχές.', 'pneumatikos-logos/index.html', 'posts'),
        ('Ε΄', 'Αγιορείτικο Οδοιπορικό', '577 τεκμήρια αρχείου (φωτογραφίες, αγιογραφίες & χάρτες), 14 βίντεο και προτεινόμενα κανάλια.', 'odoiporiko/index.html', 'spiritual'),
        ('ΣΤ΄', 'Οδηγός Προσκυνητή', 'Διαμονητήριο, πρόσβαση, φιλοξενία και συχνές ερωτήσεις.', 'odigos/index.html', 'access'),
        ('Ζ΄', 'Ψηφιακά βοηθήματα', 'Το Λαυριωτικό Εγκόλπιο για Android και λειτουργικοί σύνδεσμοι.', 'voithimata/index.html', 'apps'),
        ('Η΄', 'Βυζαντινή Υμνολογία', 'Ακρόαση του ψαλμού «Ἐξομολογεῖσθε τῷ Κυρίῳ».', 'ymnologia/index.html', 'ymnologia'),
        ('Θ΄', 'Εκκλησιαστικό Ημερολόγιο', 'Διπλό Παλαιό & Νέο μηνιαίο ημερολόγιο, νηστειολόγιο, αναγνώσματα και .ics.', 'imerologio/index.html', 'imerologio'),
        ('Ι΄', 'Εκκλησιαστική Επικαιρότητα', 'Καθημερινή ενημέρωση από επίσημες εκκλησιαστικές πηγές και ακρόαση.', 'epikairotita/index.html', 'epikairotita'),
        ('ΙΑ΄', 'Ημερολόγιο, Ευαγγέλιο & Προσομοιώσεις', 'Πασχάλιο, Περικοπές, Ολόκληρο Ευαγγέλιο 1904, Κύκλος Έτους, Κάρτες & Προσομοιώσεις.', 'evangelio/index.html', 'evangelio'),
    ]

    closing_quote = '''
    <section class="quote-section home-closing-quote">
        <div class="wrap">
            <blockquote class="main-quote">
                <p data-home-i18n="closingQuote">«Ευλογημένη η Στιγμή που ο Πανάγαθος Θεός Οδήγησε τα Βήματά μας στο Περιβόλι της Παναγιάς»</p>
            </blockquote>
        </div>
    </section>'''

    shared_clock_row_html = '''
            <div class="home-cal-clocks home-concise-clocks">
                <div class="home-clock-card">
                    <span class="clock-label" data-home-i18n="byzLabel">Βυζαντινή Ώρα</span>
                    <div class="clock-sub-date" id="byzDate" data-byz-date>—</div>
                    <div class="clock-value" id="byzClock" data-byz-clock>--:--:--</div>
                    <span class="clock-sub-label" data-home-i18n="ivirLabel">Τάξη Ι.Μ. Ιβήρων</span>
                    <div class="clock-sub-value" id="ivirClock" data-ivir-clock>--:--:--</div>
                </div>
                <div class="home-clock-card">
                    <span class="clock-label" data-home-i18n="civilLabel">Κοσμική Ώρα</span>
                    <div class="clock-sub-date" data-civil-date>—</div>
                    <div class="clock-value" id="civilClock" data-civil-clock>--:--:--</div>
                </div>
            </div>'''

    live_home_section = f'''
    <section class="page-section home-clean-section" id="today-athos">
        <div class="wrap">
            <div class="home-dual-layout">
                <article class="live-cal-card priority-old" id="oldDayCard" data-concise-home="true">
                    <h2 class="cal-col-title" data-home-i18n="julianCalTitle">Ιουλιανό ημερολόγιο (παλαιό)</h2>
                    <p class="cal-date-head" data-day-date>Φόρτωση…</p>
                    <div class="fast-box" data-day-fast></div>
                    <ul class="saints-list" data-day-saints></ul>
                </article>
                <article class="live-cal-card" id="newDayCard" data-concise-home="true">
                    <h2 class="cal-col-title" data-home-i18n="gregorianCalTitle">Γρηγοριανό Ημερολόγιο (νέο)</h2>
                    <p class="cal-date-head" data-day-date>Φόρτωση…</p>
                    <div class="fast-box" data-day-fast></div>
                    <ul class="saints-list" data-day-saints></ul>
                </article>
            </div>
            {shared_clock_row_html}

            <div class="home-weather-grid" id="homeWeatherForecastSection">
                <article class="live-cal-card home-weather-card">
                    <h2 class="cal-col-title" data-home-i18n="athosWeatherTitle">Πρόγνωση Καιρού Άθωνα</h2>
                    <div id="homeAthosWeatherBox" class="home-weather-body">Φόρτωση…</div>
                </article>
                <article class="live-cal-card home-weather-card">
                    <h2 class="cal-col-title" data-home-i18n="marineWeatherTitle">Θαλάσσια Πρόγνωση (Μποφόρ)</h2>
                    <div id="homeMarineWeatherBox" class="home-weather-body">Φόρτωση…</div>
                </article>
            </div>

            <article class="home-editorial-card" id="homeSectionA">
                <header class="page-intro">
                    <p class="hero-kicker" data-home-i18n="secAKicker">Α΄ · Η Συντροφιά μας</p>
                    <h2 class="home-section-heading" data-home-i18n="secATitle">Η Προσκυνηματική μας Συντροφιά</h2>
                    {diamond_svg()}
                </header>
                <div class="editorial-prose">
                    <p data-home-i18n="secAP1">Το «ΑΓΙΟΡΕΙΤΙΚΟ ΠΡΟΣΚΥΝΗΜΑ» αποτελεί μία προσκυνηματική συντροφιά θρησκευόμενων Ορθοδόξων Χριστιανών, που μοιραζόμαστε τη κοινή μας αγάπη για το ‘Περιβόλι της Παναγιάς’.</p>
                    <p data-home-i18n="secAP2">Πραγματοποιούμε συχνές επισκέψεις στο Άγιον Όρος προκειμένου να ασκήσουμε τα θρησκευτικά μας καθήκοντα σε περιβάλλον απόλυτης κατάνυξης επιδιώκοντας περισυλλογή και πνευματική ανάταση.</p>
                    <blockquote class="editorial-quote">
                        <span data-home-i18n="secAQuoteLead">Απώτερος σκοπός η...</span><br>
                        <span class="editorial-quote-verse" data-home-i18n="secAQuoteVerse">«καλήν απολογίαν την επί του φοβερού βήματος του Χριστού αιτησώμεθα»</span>
                    </blockquote>
                </div>
            </article>

            <article class="home-editorial-card" id="homeSectionB">
                <header class="page-intro">
                    <p class="hero-kicker" data-home-i18n="secBKicker">Β΄ · Ιστορία &amp; Παράδοση</p>
                    <h2 class="home-section-heading" data-home-i18n="secBTitle">Στο Περιβόλι της Παναγίας</h2>
                    {diamond_svg()}
                </header>
                <div class="editorial-prose">
                    <p data-home-i18n="secBP1">Το Άγιον Όρος ή Αθωνική Πολιτεία είναι αυτοδιοίκητο τμήμα του Ελληνικού Κράτους στη χερσόνησο του Άθω, το οποίο υπάγεται πνευματικά στο Οικουμενικό Πατριαρχείο Κωνσταντινουπόλεως. Αποτελεί το κορυφαίο παγκόσμιο πνευματικό κέντρο του Ορθόδοξου μοναχισμού και είναι γνωστό στην εκκλησιαστική παράδοση ως «Περιβόλι της Παναγίας»</p>
                    <h3 class="home-subheading" data-home-i18n="secBSubHeading">Βασικά Χαρακτηριστικά &amp; Θεσμικό Πλαίσιο</h3>
                    <p><strong data-home-i18n="secBItem1Title">Διοικητικό και Εκκλησιαστικό Καθεστώς.</strong> <span data-home-i18n="secBItem1Body">Η λειτουργία του κατοχυρώνεται από το άρθρο 105 του Συντάγματος της Ελλάδας και τον Καταστατικό Χάρτη του Αγίου Όρους (1924/1926). Πνευματικά ανήκει στη δικαιοδοσία του Οικουμενικού Πατριαρχείου, ενώ η εσωτερική διοίκηση ασκείται από τις 20 κυρίαρχες Ιερές Μονές μέσω της Ιεράς Κοινότητας και της Ιεράς Επιστασίας στις Καρυές. Το Ελληνικό Κράτος εκπροσωπείται από τον Πολιτικό Διοικητή (μέσω του Υπουργείου Εξωτερικών).</span></p>
                    <p><strong data-home-i18n="secBItem2Title">Μοναστική Οργάνωση.</strong> <span data-home-i18n="secBItem2Body">Αποτελείται από 20 Ιερές Μονές (Πατριαρχικές και Σταυροπηγιακές) και τα εξαρτήματά τους (12 Σκήτες, Κελλιά, Καλύβες, Καθίσματα και Ησυχαστήρια). Οι μοναχοί ακολουθούν την κοινοβιακή ή την ησυχαστική παράδοση, αφιερωμένοι στην αδιάλειπτη προσευχή, τη λατρεία και την άσκηση.</span></p>
                    <p><strong data-home-i18n="secBItem3Title">Το Άβατο και η Παράδοση.</strong> <span data-home-i18n="secBItem3Body">Βάσει της χιλιόχρονης μοναστικής τάξης και του Καταστατικού Χάρτη (άρθρο 186), ισχύει το άβατο, δηλαδή η απαγόρευση εισόδου στις γυναίκες, για τη διαφύλαξη της μοναστικής ησυχίας και της αφιέρωσης στην Υπεραγία Θεοτόκο.</span></p>
                    <p><strong data-home-i18n="secBItem4Title">Πνευματική και Πολιτιστική Κιβωτός.</strong> <span data-home-i18n="secBItem4Body">Με αδιάκοπη μοναστική παρουσία ήδη από τους πρώτους χριστιανικούς αιώνες (και θεσμική οργάνωση από τον 10ο αιώνα με τον Άγιο Αθανάσιο τον Αθωνίτη), το Άγιον Όρος διαφυλάσσει ανεκτίμητα ιερά λείψανα, θαυματουργές εικόνες, χειρόγραφα και βυζαντινά κειμήλια. Από το 1988 περιλαμβάνεται στα Μνημεία Παγκόσμιας Κληρονομιάς της UNESCO.</span></p>
                </div>
            </article>
        </div>
    </section>'''

    def home_inst_card_html(item, detail_route, inst_id=''):
        rank_html = f'<span class="monastery-rank">{esc(item["rank"])}</span>' if item.get('rank') else ''
        name_esc = esc(item['name'])
        hist = HIST_ITEMS.get(inst_id, {})
        founded_val = hist.get('founded') or ''
        founded_html = f'<p class="monastery-founded">Ίδρ. {esc(founded_val)}</p>' if founded_val else ''
        tel_val = item.get('tel') or ''
        email_val = item.get('email') or ''
        tel_html = (
            f'<div class="monastery-contact-row"><span class="moni-contact-label">{ico_svg("phone", 16)} Τηλ.</span> '
            f'<a href="{esc(item["telHref"])}" class="contact-link">{esc(tel_val)}</a></div>'
            if tel_val else ''
        )
        email_html = (
            f'<div class="monastery-contact-row"><span class="moni-contact-label">{ico_svg("mail", 16)} Email</span> '
            f'<a href="mailto:{esc(email_val)}" class="contact-link">{esc(email_val)}</a></div>'
            if email_val else ''
        )
        search_attr = esc(f"{item['name']} {founded_val} {tel_val} {email_val}")
        return (
            f'<article class="monastery-card" data-filter-item data-search="{search_attr}">'
            f'{rank_html}'
            f'<h3><a href="{esc(detail_route)}">{name_esc}</a></h3>'
            f'{founded_html}'
            f'<div class="monastery-contact">{tel_html}{email_html}</div>'
            f'</article>'
        )

    home_mon_cards = ''.join(
        home_inst_card_html(m, f'mones/moni-{i:02d}/index.html', f'moni-{i:02d}')
        for i, m in enumerate(DATA['monasteries'], 1)
    )
    home_sk_cards = ''.join(
        home_inst_card_html(s, f'mones/skiti-{i:02d}/index.html', f'skiti-{i:02d}')
        for i, s in enumerate(DATA['sketes'], 1)
    )

    def feast_table_row(inst_id, title, detail_route):
        h = HIST_ITEMS.get(inst_id, {})
        feasts = list(h.get('feasts') or [])
        while len(feasts) < 3:
            feasts.append('—')
        return (
            f'<tr>'
            f'<td><a href="{esc(detail_route)}">{esc(title)}</a></td>'
            f'<td>{esc(feasts[0])}</td>'
            f'<td>{esc(feasts[1])}</td>'
            f'<td>{esc(feasts[2])}</td>'
            f'</tr>'
        )

    home_feasts_rows_html = ''.join(
        [feast_table_row(f'moni-{i:02d}', f'{m["rank"]}. Ι.Μ. {m["name"]}', f'mones/moni-{i:02d}/index.html') for i, m in enumerate(DATA['monasteries'], 1)]
        + [feast_table_row(f'skiti-{i:02d}', s['name'], f'mones/skiti-{i:02d}/index.html') for i, s in enumerate(DATA['sketes'], 1)]
    )

    home_video_cards = []
    for yt in YOUTUBE_VIDEOS:
        thumb_img = (
            f'<img class="yt-facade-thumb" src="{esc(yt["thumb"])}" alt="{esc(yt["caption"])}" loading="lazy" referrerpolicy="no-referrer">'
            if yt.get('thumb') else ''
        )
        home_video_cards.append(
            f'<article class="video-item">'
            f'<div class="video-wrapper video-slot" data-src="{esc(yt["src"])}" data-watch="{esc(yt["watchUrl"])}" data-thumb="{esc(yt["thumb"])}" data-title="{esc(yt["caption"])}">'
            f'{thumb_img}'
            f'<a class="yt-facade-btn" href="{esc(yt["watchUrl"])}" target="_blank" rel="noopener noreferrer"><span class="yt-facade-play">▶</span><span class="yt-facade-label">Άνοιγμα στο YouTube</span></a>'
            f'</div>'
            f'<div class="video-footer"><p class="video-caption">{esc(yt["caption"])}</p>'
            f'<a class="video-ext-link" href="{esc(yt["watchUrl"])}" target="_blank" rel="noopener noreferrer">Παρακολούθηση στο YouTube →</a></div>'
            f'</article>'
        )
    for lv in EXISTING_LOCAL_VIDEOS + NEW_LOCAL_VIDEOS:
        home_video_cards.append(
            f'<article class="video-item">'
            f'<video controls preload="none" playsinline src="{esc(lv["src"])}"></video>'
            f'<div class="video-footer"><p class="video-caption">{esc(lv["name"])}</p></div>'
            f'</article>'
        )
    home_videos_html = ''.join(home_video_cards)
    home_posts_flat_html = ''.join(
        f'<a href="{esc(p["url"])}" target="_blank" rel="noopener noreferrer" class="reading-item">'
        f'<span>{esc(p["title"])}</span>'
        f'<span class="reading-item-cta reading-item-icon" title="Άνοιγμα ανάρτησης">{ico_svg("external-link", 18)}</span></a>'
        for p in DATA['posts']
    )
    home_app = DATA['app']

    home_sections_c_to_i = f'''
            <article class="home-editorial-card" id="homeSectionC">
                <header class="page-intro">
                    <p class="hero-kicker" data-home-i18n="secCKicker">Γ΄ · Προετοιμασία &amp; Τυπικό</p>
                    <h2 class="home-section-heading" data-home-i18n="secCTitle">Οδηγός Προσκυνητή</h2>
                    {diamond_svg()}
                </header>
                <div class="editorial-prose">
                    <p data-home-i18n="secCIntro">Για την πραγματοποίηση ενός προσκυνήματος στο Άγιον Όρος απαιτείται έγκαιρη οργάνωση, καθώς ισχύει αυστηρό τυπικό εισόδου και φιλοξενίας. Σύμφωνα με τις οδηγίες της Αγιορειτικής Εστίας και των Ιερών Μονών (όπως της Ιεράς Μονής Παντοκράτορος), τα βασικά βήματα είναι τα εξής:</p>
                    <ul class="home-guide-list">
                        <li><strong data-home-i18n="secCStep1Title">Έκδοση Διαμονητηρίου.</strong> <span data-home-i18n="secCStep1Pre">Αποτελεί την υποχρεωτική άδεια εισόδου και παραμονής (διάρκειας 4 ημερών / 3 διανυκτερεύσεων) και αφορά αποκλειστικά άνδρες. Η κράτηση γίνεται τηλεφωνικά έως και 1 μήνα νωρίτερα στο Γραφείο Προσκυνητών Αγίου Όρους στη Θεσσαλονίκη (Εγνατία 109, Τ.Κ. 54635, email:</span> <a href="mailto:info@agioritikiestia.gr">info@agioritikiestia.gr</a><span data-home-i18n="secCStep1Post">, τηλέφωνο ημεδαπών: 2310 252575, αλλοδαπών: 2310 252578). Το κόστος ανέρχεται στα 25€ για Ορθοδόξους, 30€–35€ για αλλοδόξους, 10€–18€ για ειδικές κατηγορίες (μαθητές, φοιτητές, κληρωτούς) και δωρεάν για πολύτεκνους.</span></li>
                        <li><strong data-home-i18n="secCStep2Title">Κράτηση Φιλοξενίας.</strong> <span data-home-i18n="secCStep2Body">Αφού εξασφαλιστεί η ημερομηνία του Διαμονητηρίου, ο προσκυνητής οφείλει να επικοινωνήσει τηλεφωνικά με το Αρχονταρίκι της κάθε Ιεράς Μονής ή Σκήτης που επιθυμεί να επισκεφθεί, ώστε να δηλώσει την άφιξή του και να εξασφαλίσει διανυκτέρευση. Η φιλοξενία στα Μοναστήρια παρέχεται δωρεάν.</span></li>
                        <li><strong data-home-i18n="secCStep3Title">Προκράτηση Ακτοπλοϊκών Εισιτηρίων.</strong> <span data-home-i18n="secCStep3Body">Η πρόσβαση γίνεται αποκλειστικά διά θαλάσσης από την Ουρανούπολη (για τη δυτική πλευρά και τη Δάφνη) ή την Ιερισσό (για την ανατολική πλευρά). Απαιτείται έγκαιρη κράτηση θέσης στα πλοία (π.χ. μέσω της κοινοπραξίας Αγιορειτικές Γραμμές).</span></li>
                        <li><strong data-home-i18n="secCStep4Title">Παραλαβή Εγγράφων &amp; Είσοδος.</strong> <span data-home-i18n="secCStep4Body">Την ημέρα της εισόδου, ο προσκυνητής προσέρχεται τουλάχιστον μία ώρα νωρίτερα στο Γραφείο Προσκυνητών της Ουρανούπολης (ή στο λιμάνι της Ιερισσού, κατόπιν συνεννόησης) με την Αστυνομική του Ταυτότητα ή το Διαβατήριο, ώστε να παραλάβει το έντυπο Διαμονητήριο πριν την επιβίβαση.</span></li>
                    </ul>
                    <h3 class="home-subheading" data-home-i18n="secCRulesHeading">Βασικοί Κανόνες Συμπεριφοράς:</h3>
                    <ul class="home-guide-list">
                        <li data-home-i18n="secCRule1">Απαιτείται σεμνή και ευπρεπής ένδυση (υποχρεωτικά μακριά παντελόνια και μακρυμάνικα ρούχα· απαγορεύονται οι βερμούδες και τα κοντά παντελόνια).</li>
                        <li data-home-i18n="secCRule2">Απαγορεύονται αυστηρά οι βιντεοκάμερες, τα drones, το κάπνισμα στους μοναστηριακούς χώρους, καθώς και η φωτογράφηση εντός των Μονών χωρίς ειδική άδεια.</li>
                    </ul>
                    <h3 class="home-subheading" data-home-i18n="secCWebHeading">Χρήσιμες ιστοσελίδες</h3>
                    <ul class="home-useful-links">
                        <li><a href="https://www.agioritikiestia.gr/" target="_blank" rel="noopener noreferrer">www.agioritikiestia.gr</a></li>
                        <li><a href="https://www.agioreitikes-grammes.com/" target="_blank" rel="noopener noreferrer">www.agioreitikes-grammes.com</a></li>
                        <li><a href="http://www.microathos.gr/" target="_blank" rel="noopener noreferrer">www.microathos.gr</a></li>
                    </ul>
                </div>
            </article>

            <article class="home-editorial-card" id="homeSectionD">
                <header class="page-intro">
                    <p class="hero-kicker" data-home-i18n="secDKicker">Δ΄ · Ιερές Μονές &amp; Σκήτες</p>
                    <h2 class="home-section-heading" data-home-i18n="secDTitle">Ιερά Καθιδρύματα</h2>
                    {diamond_svg()}
                </header>
                <div class="monastery-toolbar">
                    <label for="filterInput" class="sr-only">Αναζήτηση Μονής ή Σκήτης</label>
                    <input type="search" id="filterInput" class="search-input" placeholder="Αναζήτηση Μονής ή Σκήτης (π.χ. Λαύρα, Βατοπέδι, Αγίας Άννας)...">
                    <div class="view-toggle-group" role="group" aria-label="Τρόπος προβολής καταλόγου">
                        <button type="button" class="icon-btn icon-btn-labeled is-active" id="viewCardsBtn" aria-pressed="true" title="Προβολή καρτών">{ico_svg('layout-grid', 18)}<span>Κάρτες</span></button>
                        <button type="button" class="icon-btn icon-btn-labeled" id="viewCompactBtn" aria-pressed="false" title="Προβολή καταλόγου">{ico_svg('list', 18)}<span>Κατάλογος</span></button>
                    </div>
                </div>
                <p id="filterCount" class="status-line" aria-live="polite"></p>
                <div class="monastery-grid" id="monasteryGrid">{home_mon_cards}</div>
                <div class="subsection-heading"><h3 data-home-i18n="secDSketesHeading">Ιερές Σκήτες</h3></div>
                <div class="skete-grid" id="sketeGrid">{home_sk_cards}</div>
                <div class="subsection-heading" style="margin-top:2rem"><h3 data-home-i18n="secDFeastsHeading">Πανηγύρεις των Ιερών Μονών και Σκητών</h3></div>
                <p class="live-note centered" data-home-i18n="secDFeastsNote">Κυριότερες πανηγύρεις (έως 3 ανά καθίδρυμα — Ιουλιανό εορτολόγιο Αγίου Όρους).</p>
                <div class="table-scroll-wrap">
                    <table class="feasts-table" aria-label="Πανηγύρεις Ιερών Μονών και Σκητών">
                        <thead>
                            <tr>
                                <th data-home-i18n="secDFColInst">Ιερά Μονή / Σκήτη</th>
                                <th data-home-i18n="secDFCol1">1η Πανήγυρις</th>
                                <th data-home-i18n="secDFCol2">2η Πανήγυρις</th>
                                <th data-home-i18n="secDFCol3">3η Πανήγυρις</th>
                            </tr>
                        </thead>
                        <tbody>{home_feasts_rows_html}</tbody>
                    </table>
                </div>
                <div class="hub-grid" style="margin-top:1.5rem">
                    <article class="hub-card">
                        <span class="hub-card-kicker" data-home-i18n="secDMapKicker">Γεωγραφία &amp; Διαδρομές</span>
                        <h3><a href="topothesia/index.html" data-home-i18n="secDMapTitle">Διαδραστικός Χάρτης Αγίου Όρους</a></h3>
                        <p data-home-i18n="secDMapDesc">Όλες οι Ιερές Μονές, Σκήτες, Καρυές και λιμένες στον χάρτη με συντεταγμένες και πυξίδα.</p>
                        <a class="hub-card-link" href="topothesia/index.html" data-home-i18n="secDMapLink">Άνοιγμα Χάρτη →</a>
                    </article>
                    <article class="hub-card">
                        <span class="hub-card-kicker" data-home-i18n="secDArkKicker">Επίσημο Αρχείο</span>
                        <h3><a href="https://www.mountathos.org/el-GR/Proskinitaria/Psifiaka-Proskynitaria.aspx" target="_blank" rel="noopener noreferrer" data-home-i18n="secDArkTitle">Αθωνική Ψηφιακή Κιβωτός και Εικονικές Περιηγήσεις</a></h3>
                        <p data-home-i18n="secDArkDesc">Ψηφιακά προσκυνητάρια, κειμήλια και εικονικές περιηγήσεις της Αθωνικής Πολιτείας.</p>
                        <a class="hub-card-link" href="https://www.mountathos.org/el-GR/Proskinitaria/Psifiaka-Proskynitaria.aspx" target="_blank" rel="noopener noreferrer" data-home-i18n="secDArkLink">Επίσκεψη στη Κιβωτό ↗</a>
                    </article>
                </div>
                <div class="hero-cta-row" style="margin-top:1.25rem">
                    <a href="https://www.athoszone.com/tilefonikos-katalogos-agioy-oroys/" target="_blank" rel="noopener noreferrer" class="btn-ecclesiastical secondary" data-home-i18n="secDPhoneDirBtn">Τηλεφωνικός Κατάλογος Αγίου Όρους (athoszone.com) ↗</a>
                </div>
            </article>

            <article class="home-editorial-card" id="homeSectionE">
                <header class="page-intro">
                    <p class="hero-kicker" data-home-i18n="secEKicker">Ε΄ · Οπτικό Υλικό</p>
                    <h2 class="home-section-heading" data-home-i18n="secETitle">Αγιορείτικο Οδοιπορικό (Οπτικό Υλικό)</h2>
                    {diamond_svg()}
                </header>
                <h3 class="home-subheading" style="text-align:center" data-home-i18n="secEPhotosHeading">Φωτογραφίες</h3>
                <div class="cal-toolbar home-gallery-tabs" role="group" aria-label="Κατηγορίες φωτογραφιών">
                    <button type="button" class="control-btn is-active" data-home-gallery-cat="nature" aria-pressed="true" data-home-i18n="secECatNature">Καθιδρύματα και φύση (459)</button>
                    <button type="button" class="control-btn" data-home-gallery-cat="team" aria-pressed="false" data-home-i18n="secECatTeam">Η ομάδα μας (92)</button>
                    <button type="button" class="control-btn" data-home-gallery-cat="agiografies" aria-pressed="false" data-home-i18n="secECatIcons">Ιερές Εικόνες και Αγιογραφίες (19)</button>
                    <button type="button" class="control-btn" data-home-gallery-cat="maps" aria-pressed="false" data-home-i18n="secECatMaps">Χάρτες (7)</button>
                </div>
                <div class="gallery-toolbar">
                    <div>
                        <label class="sr-only" for="gallerySearch">Αναζήτηση στη συλλογή</label>
                        <input id="gallerySearch" class="search-input" type="search" placeholder="Αναζήτηση τίτλου ή αριθμού...">
                    </div>
                    <p id="galleryCount" class="status-line" aria-live="polite"></p>
                </div>
                <div class="gallery-grid" id="galleryGrid"></div>
                <div class="pager">
                    <button type="button" class="icon-btn icon-btn-labeled" id="prevPage" aria-label="Προηγούμενη σελίδα">{ico_svg('chevron-left', 18)}<span>Προηγούμενη</span></button>
                    <span id="pageCount"></span>
                    <button type="button" class="icon-btn icon-btn-labeled" id="nextPage" aria-label="Επόμενη σελίδα"><span>Επόμενη</span>{ico_svg('chevron-right', 18)}</button>
                </div>
                <div class="hero-cta-row" style="margin-top:1rem">
                    <a href="odoiporiko/fysi/index.html" class="btn-ecclesiastical secondary" data-home-i18n="secECatNatureLink">Καθιδρύματα &amp; Φύση →</a>
                    <a href="odoiporiko/syntrofia/index.html" class="btn-ecclesiastical secondary" data-home-i18n="secECatTeamLink">Η ομάδα μας →</a>
                    <a href="odoiporiko/agiografies/index.html" class="btn-ecclesiastical secondary" data-home-i18n="secECatIconsLink">Ιερές Εικόνες &amp; Αγιογραφίες →</a>
                    <a href="odoiporiko/xartes/index.html" class="btn-ecclesiastical secondary" data-home-i18n="secECatMapsLink">Χάρτες →</a>
                </div>
                <dialog id="galleryDialog" class="dialog-lightbox" aria-label="Προβολή εικόνας">
                    <div class="dialog-top">
                        <span id="dialogNumber"></span>
                        <div class="dialog-top-actions">
                            <button type="button" class="icon-btn" id="dialogZoom" aria-pressed="false" aria-label="Μεγέθυνση εικόνας" title="Μεγέθυνση 2×">2×</button>
                            <button type="button" class="icon-btn" id="dialogClose" aria-label="Κλείσιμο προβολής" title="Κλείσιμο" autofocus>{ico_svg('x', 20)}</button>
                        </div>
                    </div>
                    <div class="dialog-stage"><img id="dialogPhoto" alt=""></div>
                    <p id="dialogCaption" class="dialog-caption"></p>
                    <div class="hero-cta-row">
                        <button type="button" class="icon-btn icon-btn-labeled" id="dialogPrev" aria-label="Προηγούμενη εικόνα">{ico_svg('chevron-left', 18)}<span>Προηγούμενη</span></button>
                        <button type="button" class="icon-btn icon-btn-labeled" id="dialogNext" aria-label="Επόμενη εικόνα"><span>Επόμενη</span>{ico_svg('chevron-right', 18)}</button>
                        <a class="icon-btn icon-btn-labeled" id="dialogOriginal" target="_blank" rel="noopener noreferrer">{ico_svg('external-link', 18)}<span>Πλήρης εικόνα</span></a>
                    </div>
                </dialog>
            </article>

            <article class="home-editorial-card" id="homeSectionF">
                <header class="page-intro">
                    <p class="hero-kicker" data-home-i18n="secFKicker">ΣΤ΄ · Βίντεο &amp; Πνευματικές Αναρτήσεις</p>
                    <h2 class="home-section-heading" data-home-i18n="secFTitle">Οπτικοακουστικό Αρχείο</h2>
                    {diamond_svg()}
                </header>
                <div class="video-grid" id="videoGrid">{home_videos_html}</div>
                <h3 class="home-subheading" style="margin-top:2rem;text-align:center" data-home-i18n="secFPostsHeading">Πνευματικές αναρτήσεις</h3>
                <div class="reading-list home-posts-list">{home_posts_flat_html}</div>
            </article>

            <article class="home-editorial-card" id="homeSectionG">
                <header class="page-intro">
                    <p class="hero-kicker" data-home-i18n="secGKicker">Ζ΄ · Εκκλησιαστικές Πηγές</p>
                    <h2 class="home-section-heading" data-home-i18n="secGTitle">Προτεινόμενα Κανάλια</h2>
                    {diamond_svg()}
                </header>
                <div class="hub-grid">
                    <article class="hub-card"><span class="hub-card-kicker" data-home-i18n="secGK1">Πατριαρχείο</span><h3><a href="https://ec-patr.org/" target="_blank" rel="noopener noreferrer" data-home-i18n="secGN1">Οικουμενικό Πατριαρχείο</a></h3><p class="muted-sub">ec-patr.org</p></article>
                    <article class="hub-card"><span class="hub-card-kicker" data-home-i18n="secGK2">Αρχιεπισκοπή Ελλάδος</span><h3><a href="https://www.iaath.gr/" target="_blank" rel="noopener noreferrer" data-home-i18n="secGN2">Αρχιεπισκοπή Αθηνών &amp; Εκκλησία της Ελλάδος</a></h3><p class="muted-sub"><a href="https://www.iaath.gr/" target="_blank" rel="noopener noreferrer">iaath.gr</a> · <a href="https://ecclesiagreece.gr/" target="_blank" rel="noopener noreferrer">ecclesiagreece.gr</a></p></article>
                    <article class="hub-card"><span class="hub-card-kicker" data-home-i18n="secGK3">Αγία Γραφή</span><h3><a href="https://apostoliki-diakonia.gr/holybible/" target="_blank" rel="noopener noreferrer" data-home-i18n="secGN3">Αποστολική Διακονία — Παλαιά &amp; Καινή Διαθήκη</a></h3><p class="muted-sub">apostoliki-diakonia.gr/holybible</p></article>
                    <article class="hub-card"><span class="hub-card-kicker" data-home-i18n="secGK4">Πνευματικό Περιοδικό</span><h3><a href="https://www.pemptousia.gr/" target="_blank" rel="noopener noreferrer" data-home-i18n="secGN4">Πεμπτουσία</a></h3><p class="muted-sub">pemptousia.gr</p></article>
                    <article class="hub-card"><span class="hub-card-kicker" data-home-i18n="secGK5L">Ραδιοφωνικός Σταθμός</span><h3><a href="https://www.radiolydia.com/" target="_blank" rel="noopener noreferrer" data-home-i18n="secGN5L">Λυδία η Φιλιππησία (Ζωντανή Μετάδοση)</a></h3><p class="muted-sub">radiolydia.com</p></article>
                </div>
            </article>

            <article class="home-editorial-card" id="homeSectionH">
                <header class="page-intro">
                    <p class="hero-kicker" data-home-i18n="secHKicker">Η΄ · Μοναστηριακή Τράπεζα</p>
                    <h2 class="home-section-heading" data-home-i18n="secHTitle">Αγιορείτικες Συνταγές</h2>
                    {diamond_svg()}
                </header>
                <div class="reading-card">
                    <h3 data-home-i18n="secHName">Αγιορείτικες Συνταγές — π. Νικήτας</h3>
                    <p style="margin:0.75rem 0 1.25rem;color:var(--color-text-muted)" data-home-i18n="secHDesc">Παραδοσιακή αγιορείτικη μαγειρική και νηστίσιμα εδέσματα από τον μοναχό π. Νικήτα Αγιορείτη.</p>
                    <div class="hero-cta-row">
                        <a href="https://www.youtube.com/@agioritikessintages" target="_blank" rel="noopener noreferrer" class="btn-ecclesiastical" data-home-i18n="secHBtn">agioreitikessintages (YouTube) ↗</a>
                        <a href="syntages/index.html" class="btn-ecclesiastical secondary" data-home-i18n="secHLocalBtn">Αγιορείτικες Συνταγές &amp; Νηστεία →</a>
                    </div>
                </div>
            </article>

            <article class="home-editorial-card" id="homeSectionI">
                <header class="page-intro">
                    <p class="hero-kicker" data-home-i18n="secIKicker">Θ΄ · Ψηφιακά Βοηθήματα &amp; Πόροι</p>
                    <h2 class="home-section-heading" data-home-i18n="secITitle">Προτεινόμενες Εφαρμογές / Σελίδες</h2>
                    {diamond_svg()}
                </header>
                <div class="hub-grid">
                    <article class="hub-card">
                        <span class="hub-card-kicker">Android Εφαρμογή</span>
                        <h3 data-home-i18n="secIName"><a href="{esc(home_app['url'])}" target="_blank" rel="noopener noreferrer">{esc(home_app['name'])}</a></h3>
                        <p data-home-i18n="secIDesc">{esc(home_app['desc'])}</p>
                        <a class="hub-card-link" href="{esc(home_app['url'])}" target="_blank" rel="noopener noreferrer">{esc(home_app['cta'])} ↗</a>
                    </article>
                    <article class="hub-card">
                        <span class="hub-card-kicker">Ιερές Αγρυπνίες</span>
                        <h3><a href="https://agrypnies.blogspot.com/" target="_blank" rel="noopener noreferrer">ΑΓΡΥΠΝΙΕΣ</a></h3>
                        <p>Πρόγραμμα ιερών αγρυπνιών και πανηγύρεων.</p>
                        <a class="hub-card-link" href="https://agrypnies.blogspot.com/" target="_blank" rel="noopener noreferrer">agrypnies.blogspot.com ↗</a>
                    </article>
                    <article class="hub-card">
                        <span class="hub-card-kicker">Χάρτες &amp; Διαδρομές</span>
                        <h3><a href="https://www.mountathosatlas.gr/" target="_blank" rel="noopener noreferrer" data-home-i18n="secGN5">Αθωνικά Μονοπάτια (Mount Athos Atlas)</a></h3>
                        <p>Ψηφιακός χάρτης πεζοπορικών διαδρομών Αγίου Όρους.</p>
                        <a class="hub-card-link" href="https://www.mountathosatlas.gr/" target="_blank" rel="noopener noreferrer">mountathosatlas.gr ↗</a>
                    </article>
                    <article class="hub-card">
                        <span class="hub-card-kicker">Πύλη Αγίου Όρους</span>
                        <h3><a href="https://www.mountathos.org/" target="_blank" rel="noopener noreferrer">mountathos.org</a></h3>
                        <p data-home-i18n="secGD6">Κιβωτός Αγίου Όρους &amp; Ψηφιακά Προσκυνητάρια</p>
                        <a class="hub-card-link" href="https://www.mountathos.org/" target="_blank" rel="noopener noreferrer">Άνοιγμα Πύλης ↗</a>
                    </article>
                    <article class="hub-card">
                        <span class="hub-card-kicker">Συναξαριστής</span>
                        <h3><a href="https://www.saint.gr/" target="_blank" rel="noopener noreferrer">saint.gr</a></h3>
                        <p data-home-i18n="secGD7">Ορθόδοξος Συναξαριστής &amp; Εορτολόγιο</p>
                        <a class="hub-card-link" href="https://www.saint.gr/" target="_blank" rel="noopener noreferrer">Επίσκεψη ↗</a>
                    </article>
                    <article class="hub-card">
                        <span class="hub-card-kicker">Αθωνική Κληρονομιά</span>
                        <h3><a href="https://www.athosfriends.org/" target="_blank" rel="noopener noreferrer" data-home-i18n="secI6Name">Φίλοι του Αγίου Όρους</a></h3>
                        <p data-home-i18n="secI6Desc">Διεθνής οργανισμός προστασίας και ανάδειξης της αθωνικής κληρονομιάς.</p>
                        <a class="hub-card-link" href="https://www.athosfriends.org/" target="_blank" rel="noopener noreferrer">athosfriends.org ↗</a>
                    </article>
                </div>
            </article>

            <article class="home-editorial-card" id="homeSectionJ">
                <header class="page-intro">
                    <p class="hero-kicker" data-home-i18n="secJKicker">Ι΄ · Καθημερινή Ενημέρωση</p>
                    <h2 class="home-section-heading" data-home-i18n="secJTitle">Εκκλησιαστική Επικαιρότητα</h2>
                    {diamond_svg()}
                </header>
                <p class="live-note centered" data-home-i18n="secJDesc">Καθημερινή συγκέντρωση ανακοινώσεων από επίσημες ελληνορθόδοξες ροές (Οικουμενικό Πατριαρχείο, Πεμπτουσία, Ι.Μ. Βατοπαιδίου, Ορθοδοξία News, Διακόνημα).</p>
                <div class="hub-grid" id="homeNewsPreview" style="margin-top:1rem">
                    <p class="muted-sub">Φόρτωση πρόσφατης εκκλησιαστικής επικαιρότητας…</p>
                </div>
                <div class="hero-cta-row" style="margin-top:1.25rem">
                    <a href="epikairotita/index.html" class="btn-ecclesiastical" data-home-i18n="secJBtn">Πλήρης Ροή Επικαιρότητας &amp; Αναγνώστης →</a>
                </div>
            </article>

            <article class="home-editorial-card" id="homeSectionK">
                <header class="page-intro">
                    <p class="hero-kicker" data-home-i18n="secKKicker">ΙΑ΄ · Λειτουργικά Εργαλεία &amp; Μελέτη</p>
                    <h2 class="home-section-heading" data-home-i18n="secKTitle">Εκκλησιαστικό Ημερολόγιο, Ευαγγέλιο &amp; Προσομοιώσεις</h2>
                    {diamond_svg()}
                </header>
                <div class="hub-grid">
                    <article class="hub-card">
                        <span class="hub-card-kicker" data-home-i18n="secK1K">1 · Πασχάλιο</span>
                        <h3><a href="imerologio/eortes/index.html" data-home-i18n="secK1T">Μεγάλες Εορτές &amp; Πασχάλιο</a></h3>
                        <p data-home-i18n="secK1D">Αντίστροφη μέτρηση Δεσποτικών και Θεομητορικών εορτών σε Παλαιό &amp; Νέο ημερολόγιο.</p>
                        <a class="hub-card-link" href="imerologio/eortes/index.html" data-home-i18n="secK1L">Άνοιγμα Πασχαλίου →</a>
                    </article>
                    <article class="hub-card">
                        <span class="hub-card-kicker" data-home-i18n="secK2K">2 · Ευρετήριο Περικοπών</span>
                        <h3><a href="imerologio/anagnosmata/index.html" data-home-i18n="secK2T">Πότε διαβάζουν μια περικοπή ή παραβολή;</a></h3>
                        <p data-home-i18n="secK2D">Αναζήτηση παραβολών, θαυμάτων και εορτών με ημερομηνία ανάγνωσης στην Εκκλησία.</p>
                        <a class="hub-card-link" href="imerologio/anagnosmata/index.html" data-home-i18n="secK2L">Αναζήτηση Περικοπής →</a>
                    </article>
                    <article class="hub-card">
                        <span class="hub-card-kicker" data-home-i18n="secK3K">3 · Πατριαρχικό Κείμενο 1904</span>
                        <h3><a href="evangelio/index.html" data-home-i18n="secK3T">Διαδραστικό Ευαγγέλιο (Ολόκληρο Κείμενο)</a></h3>
                        <p data-home-i18n="secK3D">Και τα 4 Ιερά Ευαγγέλια (Ματθαίος, Μάρκος, Λουκάς, Ιωάννης) με ανάλυση ανά λέξη.</p>
                        <a class="hub-card-link" href="evangelio/index.html" data-home-i18n="secK3L">Μελέτη Ευαγγελίου →</a>
                    </article>
                    <article class="hub-card">
                        <span class="hub-card-kicker" data-home-i18n="secK4K">4 · Παλαιό &amp; Νέο Μαζί</span>
                        <h3><a href="imerologio/kyklos/index.html" data-home-i18n="secK4T">Εκκλησιαστικός Κύκλος του Έτους</a></h3>
                        <p data-home-i18n="secK4D">Τριώδιο, Πεντηκοστάριο, νηστείες και ταυτόχρονη σύγκριση Παλαιού &amp; Νέου ημερολογίου.</p>
                        <a class="hub-card-link" href="imerologio/kyklos/index.html" data-home-i18n="secK4L">Προβολή Κύκλου →</a>
                    </article>
                    <article class="hub-card">
                        <span class="hub-card-kicker" data-home-i18n="secK5K">5 · Ευχετήριες Κάρτες</span>
                        <h3><a href="kartes/index.html" data-home-i18n="secK5T">Δημιουργία Καρτών Εορτών &amp; Ευχών</a></h3>
                        <p data-home-i18n="secK5D">Σχεδίαση καλαίσθητων βυζαντινών καρτών εορτής και προσκυνηματικών ευχών.</p>
                        <a class="hub-card-link" href="kartes/index.html" data-home-i18n="secK5L">Δημιουργία Κάρτας →</a>
                    </article>
                    <article class="hub-card">
                        <span class="hub-card-kicker" data-home-i18n="secK6K">6 · Διαδραστικοί Υπολογισμοί</span>
                        <h3><a href="ora-athonos/index.html#byz-simulator" data-home-i18n="secK6T">Προσομοίωση Βυζαντινής Ώρας, Πάσχα &amp; Κινητών Εορτών</a></h3>
                        <p data-home-i18n="secK6D">Εκπαιδευτικός προσομοιωτής ωρολογίου Άθωνα και υπολογιστής Πάσχα (1925–2099).</p>
                        <div class="hero-cta-row" style="justify-content:flex-start;margin-top:0.5rem">
                            <a class="hub-card-link" href="ora-athonos/index.html#byz-simulator" data-home-i18n="secK6L1">Βυζαντινή Ώρα →</a>
                            <a class="hub-card-link" href="imerologio/eortes/index.html#paschaCalcBox" data-home-i18n="secK6L2">Υπολογιστής Πάσχα →</a>
                        </div>
                    </article>
                </div>
            </article>

            <article class="home-editorial-card" id="homeSectionTrust">
                <header class="page-intro">
                    <p class="hero-kicker" data-home-i18n="secTrustKicker">Διαφάνεια &amp; Τεκμηρίωση</p>
                    <h2 class="home-section-heading" data-home-i18n="secTrustTitle">Πολιτική Απορρήτου &amp; Κέντρο Αξιόπιστων Πηγών</h2>
                    {diamond_svg()}
                </header>
                <div class="hub-grid">
                    <article class="hub-card">
                        <span class="hub-card-kicker">GDPR &amp; Προσωπικά Δεδομένα</span>
                        <h3><a href="aporrito/index.html" data-home-i18n="secTrustPrivTitle">Πολιτική Απορρήτου και Δεδομένων</a></h3>
                        <p data-home-i18n="secTrustPrivDesc">Πώς προστατεύονται τα δεδομένα λογαριασμού, η τοπική αποθήκευση και ο προαιρετικός συγχρονισμός cloud.</p>
                        <a class="hub-card-link" href="aporrito/index.html" data-home-i18n="secTrustPrivLink">Ανάγνωση Πολιτικής →</a>
                    </article>
                    <article class="hub-card">
                        <span class="hub-card-kicker">Επίσημες Εκκλησιαστικές &amp; Επιστημονικές Πηγές</span>
                        <h3><a href="piges/index.html" data-home-i18n="secTrustSrcTitle">Κέντρο Αξιόπιστων Πηγών</a></h3>
                        <p data-home-i18n="secTrustSrcDesc">Αναλυτική τεκμηρίωση των πηγών για Ιερά Καθιδρύματα, Πασχάλιο, Αγία Γραφή και μετεωρολογία.</p>
                        <a class="hub-card-link" href="piges/index.html" data-home-i18n="secTrustSrcLink">Προβολή Πηγών →</a>
                    </article>
                </div>
            </article>'''

    home_body = (
        hero_html
        + live_home_section.replace('        </div>\n    </section>', home_sections_c_to_i + '\n        </div>\n    </section>')
        + closing_quote
    )
    write_page(
        'index.html',
        'Αρχική',
        'Αγιορείτικο Προσκύνημα — Ορθόδοξη προσκυνηματική συντροφιά στο Άγιον Όρος. Ιουλιανό & Γρηγοριανό εορτολόγιο, νηστειολόγιο, βυζαντινή ώρα, καιρός και θαλάσσια πρόγνωση.',
        home_body,
        extra_ld=home_ld,
        include_player=True,
        extra_scripts=live_scripts('index.html') + '\n    <script defer src="js/media_data.js"></script>',
        body_class='home-page',
        minimal_home=True,
    )

    # 2. ΣΥΝΤΡΟΦΙΑ (syntrofia/index.html)
    syntrofia_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Α΄ · Η Συντροφιά', 'Η Προσκυνηματική μας Συντροφιά')}
        <div class="editorial-prose">
            <p>Το <span class="font-medieval">«ΑΓΙΟΡΕΙΤΙΚΟ ΠΡΟΣΚΥΝΗΜΑ»</span> αποτελεί μία προσκυνηματική συντροφιά θρησκευόμενων Ορθοδόξων Χριστιανών, που μοιραζόμαστε τη κοινή μας αγάπη για το <span class="font-medieval">‘Περιβόλι της Παναγιάς’</span>.</p>
            <p>Πραγματοποιούμε συχνές επισκέψεις στο <span class="font-medieval">Άγιον Όρος</span> προκειμένου να ασκήσουμε τα θρησκευτικά μας καθήκοντα σε περιβάλλον απόλυτης κατάνυξης επιδιώκοντας περισυλλογή και πνευματική ανάταση.</p>
            <blockquote class="editorial-quote">
                Απώτερος σκοπός η...<br>
                <span class="editorial-quote-verse">«καλήν απολογίαν την επί του φοβερού βήματος του Χριστού αιτησώμεθα»</span>
            </blockquote>
        </div>
    </div></section>{closing_quote}'''
    write_page(
        'syntrofia/index.html',
        'Η Προσκυνηματική μας Συντροφιά',
        'Ποιοι είμαστε και ποιος είναι ο πνευματικός σκοπός της προσκυνηματικής συντροφιάς «Αγιορείτικο Προσκύνημα».',
        syntrofia_body,
        group='syntrofia/index.html',
    )

    # 3. ΑΓΙΟΝ ΟΡΟΣ (agion-oros/index.html)
    agion_oros_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Β΄ · Ιστορία & Παράδοση', 'Το Περιβόλι της Παναγίας')}
        <div class="content-grid">
            <div class="content-text">
                <p>Το Άγιον Όρος, γνωστό και ως <strong>«Περιβόλι της Παναγίας»</strong>, αποτελεί ένα μοναδικό κέντρο ορθόδοξου μοναχισμού από τον 9ο αιώνα μ.Χ. Βρίσκεται στο τρίτο (ανατολικό) σκέλος της χερσονήσου της <strong>Χαλκιδικής</strong>.</p>
                <p>Το <strong>963 μ.Χ.</strong>, ο Άγιος Αθανάσιος ο Αθωνίτης ίδρυσε τη <strong>Μονή Μεγίστης Λαύρας</strong>, το πρώτο οργανωμένο μοναστήρι, με τη στήριξη του Βυζαντινού αυτοκράτορα Νικηφόρου Φωκά.</p>
                <p>Η χερσόνησος εκτείνεται σε <strong>60 χιλιόμετρα</strong> μήκος με κορυφή που υψώνεται στα <strong>2.033 μέτρα</strong>. Είναι Μνημείο <strong>Παγκόσμιας Κληρονομιάς UNESCO</strong> από το 1988 και φιλοξενεί σήμερα περίπου <strong>2.000 μοναχούς</strong>.</p>
            </div>
            <aside class="info-card">
                <h2>Χρονικό &amp; Στοιχεία</h2>
                <ul class="chronicle-list">
                    <li><span>Ίδρυση Μεγίστης Λαύρας</span><span class="chronicle-value">963 μ.Χ.</span></li>
                    <li><span>Υψόμετρο Κορυφής Άθωνα</span><span class="chronicle-value">2.033 μ.</span></li>
                    <li><span>Συνολική Έκταση</span><span class="chronicle-value">335,6 km²</span></li>
                    <li><span>Κυρίαρχες Ιερές Μονές</span><span class="chronicle-value">20</span></li>
                    <li><span>Μοναχοί Σήμερα</span><span class="chronicle-value">~2.000</span></li>
                </ul>
            </aside>
        </div>
        <div class="sim-box">
            <h2 class="section-title" style="font-size:1.35rem">Διαδραστική Κάτοψη Μοναστηριακών Χώρων (Ενδεικτική)</h2>
            <p class="live-note centered">Γενικό εκπαιδευτικό σχήμα αγιορείτικης Μονής (όχι κάτοψη συγκεκριμένου καθιδρύματος). Επιλέξτε χώρο για επεξήγηση.</p>
            <div class="cal-toolbar" style="justify-content:center">
                <button type="button" class="control-btn" data-arch-room="katholikon" aria-pressed="true">Καθολικό</button>
                <button type="button" class="control-btn" data-arch-room="trapeza" aria-pressed="false">Τράπεζα</button>
                <button type="button" class="control-btn" data-arch-room="archontariki" aria-pressed="false">Αρχονταρίκι</button>
                <button type="button" class="control-btn" data-arch-room="kellia" aria-pressed="false">Κελιά &amp; Πύργος</button>
            </div>
            <p class="fast-main" id="archRoomInfo" style="text-align:center;max-width:740px;margin:0.5rem auto 0">Καθολικό: Ο κεντρικός ναός στο κέντρο της αυλής της Μονής, όπου τελούνται οι κύριες καθημερινές ακολουθίες, οι αγρυπνίες και οι πανηγύρεις.</p>
        </div>
        <div class="planner-card" style="margin-top:1.75rem">
            <h2 class="section-title" style="font-size:1.35rem">Ταξίδι στην Ιστορία του Αγίου Όρους (Ιστορικός Άτλας)</h2>
            <p class="live-note">Εξερεύνηση κατά αιώνα με διάκριση επιβεβαιωμένων και προσεγγιστικών χρονολογήσεων, χάρτες αρχείου και επίσημες ψηφιακές περιηγήσεις.</p>
            <div id="athosHistoryAtlas" style="margin-top:0.75rem"></div>
        </div>
    </div></section>'''
    write_page(
        'agion-oros/index.html',
        'Το Περιβόλι της Παναγίας',
        'Ιστορία, γεωγραφία και βασικά στοιχεία του Αγίου Όρους — Μονή Μεγίστης Λαύρας (963 μ.Χ.), 20 κυρίαρχες μονές και ~2.000 μοναχοί.',
        agion_oros_body,
        group='agion-oros/index.html',
        extra_scripts=live_scripts('agion-oros/index.html', with_growth_next=True),
    )

    # 4. ΠΝΕΥΜΑΤΙΚΟΣ ΛΟΓΟΣ (main + 3 category pages)
    post_cats = [
        ('apofthegmata', 'Αθωνικά αποφθέγματα', 'pneumatikos-logos/apofthegmata/index.html'),
        ('prosefxes', 'Προσευχές και επικλήσεις', 'pneumatikos-logos/prosefxes/index.html'),
        ('anartiseis', 'Πνευματικές αναρτήσεις', 'pneumatikos-logos/anartiseis/index.html'),
    ]
    def reading_video_item(p):
        return (
            f'<a href="{esc(p["url"])}" target="_blank" rel="noopener noreferrer" class="reading-item" '
            f'aria-label="{esc(p["title"])} — Προβολή βίντεο">'
            f'<span>{esc(p["title"])}</span>'
            f'<span class="reading-item-cta reading-item-icon" title="Προβολή βίντεο">{ico_svg("film", 20)}</span></a>'
        )

    all_posts_html = ''.join(reading_video_item(p) for p in DATA['posts'])
    pl_cards = hub_cards(
        'pneumatikos-logos/index.html',
        [
            ('', title, f'{sum(1 for p in DATA["posts"] if p["category"] == k)} υπάρχουσες αναρτήσεις.', slug)
            for k, title, slug in post_cats
        ],
    )
    pl_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Δ΄ · Πατερικός & Αθωνικός Λόγος', 'Πνευματικός Λόγος')}
        {pl_cards}
        <div class="reading-layout">
            <div class="reading-focal">
                <p class="reading-focal-kicker">Πνευματικό Αναγνωστήριο</p>
                <p class="reading-focal-quote">«Κύριε Ιησού Χριστέ, ελέησόν με»</p>
                <p class="reading-focal-note">Συλλογή 14 πνευματικών αναρτήσεων, αθωνικών αποφθεγμάτων και λόγων νουθεσίας από το κανάλι μας.</p>
            </div>
            <div class="reading-list">{all_posts_html}</div>
        </div>
    </div></section>'''
    write_page(
        'pneumatikos-logos/index.html',
        'Πνευματικός Λόγος',
        'Αθωνικά αποφθέγματα, προσευχές και 14 πνευματικές αναρτήσεις της συντροφιάς «Αγιορείτικο Προσκύνημα».',
        pl_body,
        group='pneumatikos-logos/index.html',
    )
    for k, title, slug in post_cats:
        items_html = ''.join(reading_video_item(p) for p in DATA['posts'] if p['category'] == k)
        sub_body = f'''
        <section class="page-section"><div class="wrap">
            {page_intro('Πνευματικός Λόγος', title)}
            <div class="reading-list">{items_html}</div>
        </div></section>'''
        write_page(
            slug,
            title,
            f'{title} — Πνευματικός Λόγος από το Αγιορείτικο Προσκύνημα.',
            sub_body,
            group='pneumatikos-logos/index.html',
            parent=('pneumatikos-logos/index.html', 'Πνευματικός Λόγος'),
        )

    # 5. ΙΕΡΕΣ ΜΟΝΕΣ & ΣΚΗΤΕΣ (index + kyriarches + skites + 26 individual pages)
    mones_route = 'mones/index.html'
    mon_cards_all = ''.join(
        monastery_card_html(mones_route, m, f'mones/moni-{i:02d}/index.html', inst_id=f'moni-{i:02d}')
        for i, m in enumerate(DATA['monasteries'], 1)
    )
    sk_cards_all = ''.join(
        monastery_card_html(mones_route, s, f'mones/skiti-{i:02d}/index.html', inst_id=f'skiti-{i:02d}')
        for i, s in enumerate(DATA['sketes'], 1)
    )
    mones_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Γ΄ · Ιερά Τάξις & Επικοινωνία', 'Ιερές Μονές και Σκήτες', 'Οι 20 κυρίαρχες Ιερές Μονές κατά Ιερά Τάξη και 6 κυριότερες Ιερές Σκήτες (από τις 12 του Αγίου Όρους).')}
        <div class="hero-cta-row">
            <a href="{esc(rel(mones_route, 'mones/kyriarches/index.html'))}" class="btn-ecclesiastical secondary">20 Κυρίαρχες Μονές</a>
            <a href="{esc(rel(mones_route, 'mones/skites/index.html'))}" class="btn-ecclesiastical secondary">6 Κυριότερες Σκήτες</a>
            <a href="{esc(rel(mones_route, 'proskynima/index.html'))}" class="btn-ecclesiastical secondary">Σχεδιαστής Προσκυνήματος</a>
        </div>
        <div class="planner-card" style="margin-bottom:1.5rem">
            <h2 class="section-title" style="font-size:1.25rem">Μονές που Ακολουθώ</h2>
            <p class="live-note">Απαιτείται σύνδεση με Google. Τα δεδομένα σας παραμένουν τοπικά στη συσκευή σας, εκτός αν ενεργοποιήσετε προαιρετικά τον συγχρονισμό cloud.</p>
            <div class="hub-grid" id="followedMonasteriesBox" style="margin-top:0.75rem"></div>
        </div>
        <div class="monastery-toolbar">
            <label for="filterInput" class="sr-only">Αναζήτηση Μονής ή Σκήτης</label>
            <input type="search" id="filterInput" class="search-input" placeholder="Αναζήτηση Μονής ή Σκήτης (π.χ. Λαύρα, Βατοπέδι, Αγίας Άννας)...">
            <div class="view-toggle-group" role="group" aria-label="Τρόπος προβολής καταλόγου">
                <button type="button" class="icon-btn icon-btn-labeled is-active" id="viewCardsBtn" aria-pressed="true" data-tooltip="Προβολή καρτών" title="Προβολή καρτών">{ico_svg('layout-grid', 18)}<span>Κάρτες</span></button>
                <button type="button" class="icon-btn icon-btn-labeled" id="viewCompactBtn" aria-pressed="false" data-tooltip="Προβολή καταλόγου" title="Προβολή καταλόγου">{ico_svg('list', 18)}<span>Κατάλογος</span></button>
            </div>
        </div>
        <p id="filterCount" class="status-line" aria-live="polite"></p>
        <div class="monastery-grid" id="monasteryGrid">{mon_cards_all}</div>
        <div class="subsection-heading"><h2>Ιερές Σκήτες</h2></div>
        <div class="skete-grid" id="sketeGrid">{sk_cards_all}</div>
    </div></section>'''
    write_page(
        mones_route,
        'Ιερές Μονές και Σκήτες',
        'Πλήρης κατάλογος των 20 κυρίαρχων Ιερών Μονών και 6 Σκητών του Αγίου Όρους με τηλέφωνα, email και αναζήτηση.',
        mones_body,
        group=mones_route,
        extra_scripts=live_scripts(mones_route, with_news=True, with_search=True),
    )

    # kyriarches & skites subpages
    kyr_route = 'mones/kyriarches/index.html'
    write_page(
        kyr_route,
        'Οι 20 Κυρίαρχες Ιερές Μονές',
        'Κατάλογος των 20 κυρίαρχων Ιερών Μονών του Αγίου Όρους κατά Ιερά Τάξη με τηλέφωνα και email.',
        f'<section class="page-section"><div class="wrap">{page_intro("Κατάλογος", "Οι 20 Κυρίαρχες Ιερές Μονές")}<div class="monastery-grid">'
        + ''.join(monastery_card_html(kyr_route, m, f'mones/moni-{i:02d}/index.html', inst_id=f'moni-{i:02d}') for i, m in enumerate(DATA['monasteries'], 1))
        + '</div></div></section>',
        group=mones_route,
        parent=(mones_route, 'Ιερές Μονές και Σκήτες'),
        extra_scripts=live_scripts(kyr_route),
    )
    sk_route = 'mones/skites/index.html'
    write_page(
        sk_route,
        'Ιερές Σκήτες',
        '6 κυριότερες Ιερές Σκήτες (από τις 12 του Αγίου Όρους) με τηλέφωνα και διευθύνσεις email επικοινωνίας.',
        f'<section class="page-section"><div class="wrap">{page_intro("Κατάλογος", "Ιερές Σκήτες")}<div class="skete-grid">'
        + ''.join(monastery_card_html(sk_route, s, f'mones/skiti-{i:02d}/index.html', inst_id=f'skiti-{i:02d}') for i, s in enumerate(DATA['sketes'], 1))
        + '</div></div></section>',
        group=mones_route,
        parent=(mones_route, 'Ιερές Μονές και Σκήτες'),
        extra_scripts=live_scripts(sk_route),
    )

    # 20 individual monastery pages & 6 skete pages
    def clean_inst_detail_html(item, inst_id, kind_label):
        hist = HIST_ITEMS.get(inst_id, {})
        place = PLACES_BY_ID.get(inst_id, {})
        tel_val = item.get('tel') or ''
        email_val = item.get('email') or ''
        tel_row = (
            f'<div class="monastery-contact-row"><span class="moni-contact-label">{ico_svg("phone", 16)} Τηλέφωνο</span> '
            f'<a href="{esc(item["telHref"])}" class="contact-link">{esc(tel_val)}</a></div>'
            if tel_val else ''
        )
        email_row = (
            f'<div class="monastery-contact-row"><span class="moni-contact-label">{ico_svg("mail", 16)} Email</span> '
            f'<a href="mailto:{esc(email_val)}" class="contact-link">{esc(email_val)}</a></div>'
            if email_val else ''
        )
        maps_row = ''
        if place.get('lat') and place.get('lon'):
            maps_url = f'https://www.google.com/maps/search/?api=1&query={place["lat"]},{place["lon"]}'
            maps_row = (
                f'<div class="monastery-contact-row"><span class="moni-contact-label">{ico_svg("map-pin", 16)} Χάρτης</span> '
                f'<a href="{esc(maps_url)}" target="_blank" rel="noopener noreferrer" class="contact-link" aria-label="Άνοιγμα τοποθεσίας στο Google Maps">'
                f'{ico_svg("map-pin", 18)} <span>Προβολή στο Google Maps ↗</span></a></div>'
            )
        history_txt = hist.get('history') or item.get('desc') or ''
        history_html = (
            f'<div class="monastery-history-box">'
            f'<p>{esc(history_txt)}</p>'
            f'<p class="muted-sub" style="margin-top:0.65rem;font-size:0.85rem">Σύνοψη ιστορικών στοιχείων από την Ιερά Επιστασία / Ιερά Κοινότητα Αγίου Όρους.</p>'
            f'</div>'
        )
        return (
            f'<div class="monastery-detail-clean">'
            f'<div class="monastery-contact">{tel_row}{email_row}{maps_row}</div>'
            f'{history_html}'
            f'</div>'
        )

    for i, m in enumerate(DATA['monasteries'], 1):
        r = f'mones/moni-{i:02d}/index.html'
        full_name = f'Ιερά Μονή {m["name"]}'
        body = f'''
        <section class="page-section"><div class="wrap">
            {page_intro(f'Ιερά Μονή · {m["rank"]} στην Ιερά Τάξη', full_name)}
            <div class="detail-wrap">
                {clean_inst_detail_html(m, f'moni-{i:02d}', 'Ιερά Μονή')}
            </div>
        </div></section>'''
        write_page(r, full_name, f'{full_name} — Τηλέφωνο, email, τοποθεσία και σύντομο ιστορικό.', body, group=mones_route, parent=(mones_route, 'Ιερές Μονές και Σκήτες'), extra_scripts=live_scripts(r), minimal_footer=True)

    for i, s in enumerate(DATA['sketes'], 1):
        r = f'mones/skiti-{i:02d}/index.html'
        body = f'''
        <section class="page-section"><div class="wrap">
            {page_intro('Ιερά Σκήτη', s['name'])}
            <div class="detail-wrap">
                {clean_inst_detail_html(s, f'skiti-{i:02d}', 'Ιερά Σκήτη')}
            </div>
        </div></section>'''
        write_page(r, s['name'], f'{s["name"]} — Τηλέφωνο, email, τοποθεσία και σύντομο ιστορικό.', body, group=mones_route, parent=(mones_route, 'Ιερές Μονές και Σκήτες'), extra_scripts=live_scripts(r), minimal_footer=True)

    # 6. ΟΔΟΙΠΟΡΙΚΟ (hub + 4 galleries + video + kanalia)
    od_route = 'odoiporiko/index.html'
    colls = [
        ('nature', 'Καθιδρύματα / Φύση', 'odoiporiko/fysi/index.html', '459 φωτογραφίες από μονές, σκήτες και αγιορείτικη φύση.'),
        ('agiografies', 'Ιερές Εικόνες και Αγιογραφίες', 'odoiporiko/agiografies/index.html', '19 ιερές εικόνες και αγιογραφίες σε πλήρη προβολή χωρίς περικοπή.'),
        ('team', 'Η ομάδα μας', 'odoiporiko/syntrofia/index.html', '92 φωτογραφίες από τα προσκυνήματα της συντροφιάς μας.'),
        ('maps', 'Χάρτες', 'odoiporiko/xartes/index.html', '7 χάρτες της Αθωνικής Πολιτείας και της Ερήμου σε πλήρη προβολή.'),
    ]
    od_cards = hub_cards(
        od_route,
        [('', t, d, slug) for _, t, slug, d in colls]
        + [
            ('', 'Οπτικοακουστικό Αρχείο', '5 YouTube βίντεο/σειρές και 9 τοπικά βίντεο από το Άγιον Όρος.', 'odoiporiko/video/index.html'),
            ('', 'Προτεινόμενα Κανάλια', 'Οικουμενικό Πατριαρχείο και Αγιορείτικες Συνταγές.', 'odoiporiko/kanalia/index.html'),
        ],
    )
    write_page(
        od_route,
        'Αγιορείτικο Οδοιπορικό',
        'Φωτογραφικό και οπτικοακουστικό αρχείο του Αγιορείτικου Προσκυνήματος — Καθιδρύματα, Αγιογραφίες, Χάρτες, Βίντεο και Κανάλια.',
        f'<section class="page-section"><div class="wrap">{page_intro("Ε΄ · Οπτικό Αρχείο", "Αγιορείτικο Οδοιπορικό")}{od_cards}</div></section>',
        group=od_route,
    )

    for k, title, slug, desc in colls:
        items = [dict(it, src=rel(slug, it['src'])) for it in CATEGORIES[k]]
        json_text = json.dumps(items, ensure_ascii=False).replace('<', '\\u003c')
        extra_guide = (
            '<details class="reading-detail" style="margin-bottom:1.25rem"><summary>Οδηγός Βυζαντινής Εικονογραφίας (Εκπαιδευτική Επεξήγηση)</summary>'
            '<p class="reading-passage" lang="el">• <strong>Χρυσό φόντο</strong>: συμβολίζει το άκτιστο φως της Βασιλείας του Θεού.<br>'
            '• <strong>Νίμβος (φωτοστέφανος)</strong>: δηλώνει την αγιότητα και τη μετοχή στη θεία χάρη (στον Χριστό φέρει σταυρό και τις επιγραφές Ο ΩΝ).<br>'
            '• <strong>Επιγραφές</strong>: «ΙΣ ΧΣ» (Ιησούς Χριστός), «ΜΡ ΘΥ» (Μήτηρ Θεού) κατά την παραδοσιακή ορθόδοξη συντομογραφία.<br>'
            '• <strong>Προβολή 100%</strong>: οι ιερές εικόνες προβάλλονται ολόκληρες χωρίς περικοπή ή επεξεργασία (διαθέσιμη μεγέθυνση 2× στη λειτουργία προβολής).</p></details>'
            if k == 'agiografies' else ''
        )
        body = f'''
        <section class="page-section gallery-section" data-category="{k}"><div class="wrap">
            {page_intro('Αγιορείτικο Οδοιπορικό', title, desc)}
            {extra_guide}
            <div class="gallery-toolbar">
                <div>
                    <label class="sr-only" for="gallerySearch">Αναζήτηση στη συλλογή</label>
                    <input id="gallerySearch" class="search-input" type="search" placeholder="Αναζήτηση τίτλου ή αριθμού...">
                </div>
                <p id="galleryCount" class="status-line" aria-live="polite"></p>
            </div>
            <div class="gallery-grid" id="galleryGrid"></div>
            <div class="pager">
                <button type="button" class="icon-btn icon-btn-labeled" id="prevPage" aria-label="Προηγούμενη σελίδα" title="Προηγούμενη">{ico_svg('chevron-left', 18)}<span>Προηγούμενη</span></button>
                <span id="pageCount"></span>
                <button type="button" class="icon-btn icon-btn-labeled" id="nextPage" aria-label="Επόμενη σελίδα" title="Επόμενη"><span>Επόμενη</span>{ico_svg('chevron-right', 18)}</button>
            </div>
            <noscript><p class="detail-note">Απαιτείται ενεργοποιημένη JavaScript για τη σελιδοποιημένη προβολή των εικόνων.</p></noscript>
            <dialog id="galleryDialog" class="dialog-lightbox" aria-label="Προβολή εικόνας">
                <div class="dialog-top">
                    <span id="dialogNumber"></span>
                    <div class="dialog-top-actions">
                        <button type="button" class="icon-btn" id="dialogZoom" aria-pressed="false" aria-label="Μεγέθυνση εικόνας" title="Μεγέθυνση 2×">2×</button>
                        <button type="button" class="icon-btn" id="dialogClose" aria-label="Κλείσιμο προβολής" title="Κλείσιμο" autofocus>{ico_svg('x', 20)}</button>
                    </div>
                </div>
                <div class="dialog-stage"><img id="dialogPhoto" alt=""></div>
                <p id="dialogCaption" class="dialog-caption"></p>
                <div class="hero-cta-row">
                    <button type="button" class="icon-btn icon-btn-labeled" id="dialogPrev" aria-label="Προηγούμενη εικόνα">{ico_svg('chevron-left', 18)}<span>Προηγούμενη</span></button>
                    <button type="button" class="icon-btn icon-btn-labeled" id="dialogNext" aria-label="Επόμενη εικόνα"><span>Επόμενη</span>{ico_svg('chevron-right', 18)}</button>
                    <a class="icon-btn icon-btn-labeled" id="dialogOriginal" target="_blank" rel="noopener noreferrer">{ico_svg('external-link', 18)}<span>Πλήρης εικόνα</span></a>
                </div>
            </dialog>
        </div></section>'''
        write_page(
            slug,
            title,
            desc,
            body,
            group=od_route,
            parent=(od_route, 'Αγιορείτικο Οδοιπορικό'),
            extra_scripts=f'<script id="galleryData" type="application/json">{json_text}</script>',
        )

    # odoiporiko/video/
    v_route = 'odoiporiko/video/index.html'
    v_cards = []
    for yt in YOUTUBE_VIDEOS:
        thumb_img = (
            f'<img class="yt-facade-thumb" src="{esc(yt["thumb"])}" alt="{esc(yt["caption"])}" loading="lazy" referrerpolicy="no-referrer">'
            if yt.get('thumb') else ''
        )
        v_cards.append(
            f'<article class="video-item">'
            f'<div class="video-wrapper video-slot" data-src="{esc(yt["src"])}" data-watch="{esc(yt["watchUrl"])}" data-thumb="{esc(yt["thumb"])}" data-title="{esc(yt["caption"])}">'
            f'{thumb_img}'
            f'<a class="yt-facade-btn" href="{esc(yt["watchUrl"])}" target="_blank" rel="noopener noreferrer"><span class="yt-facade-play">▶</span><span class="yt-facade-label">Άνοιγμα στο YouTube</span></a>'
            f'</div>'
            f'<div class="video-footer"><p class="video-caption">{esc(yt["caption"])}</p>'
            f'<a class="video-ext-link" href="{esc(yt["watchUrl"])}" target="_blank" rel="noopener noreferrer">Παρακολούθηση στο YouTube →</a></div>'
            f'</article>'
        )
    for lv in EXISTING_LOCAL_VIDEOS + NEW_LOCAL_VIDEOS:
        v_cards.append(
            f'<article class="video-item">'
            f'<video controls preload="none" playsinline src="{esc(rel(v_route, lv["src"]))}"></video>'
            f'<div class="video-footer"><p class="video-caption">{esc(lv["name"])}</p></div>'
            f'</article>'
        )
    v_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Αγιορείτικο Οδοιπορικό', 'Οπτικοακουστικό Αρχείο', f'{len(v_cards)} βίντεο και συλλογές από το Άγιον Όρος.')}
        <div class="video-local-notice" id="videoLocalNotice" hidden>
            Η ενσωματωμένη αναπαραγωγή YouTube απαιτεί προβολή μέσω διαδικτύου (<a href="https://fyleas.github.io/odoiporiko/video/" target="_blank" rel="noopener noreferrer">fyleas.github.io</a>) ή τοπικού web server. Πατήστε σε κάθε βίντεο για άνοιγμα στο YouTube.
        </div>
        <div class="video-grid" id="videoGrid">{''.join(v_cards)}</div>
    </div></section>'''
    write_page(v_route, 'Οπτικοακουστικό Αρχείο', 'Βίντεο, ύμνοι και οπτικοακουστικές στιγμές από το Άγιον Όρος.', v_body, group=od_route, parent=(od_route, 'Αγιορείτικο Οδοιπορικό'))

    # odoiporiko/kanalia/
    k_route = 'odoiporiko/kanalia/index.html'
    ch_cards = ''.join(
        f'<article class="hub-card">'
        f'<span class="hub-card-kicker">{esc(c["kind"])}</span>'
        f'<h2><a href="{esc(c["url"])}" target="_blank" rel="noopener noreferrer">{esc(c["name"])}</a></h2>'
        f'<p>Επίσημο προτεινόμενο κανάλι στο YouTube.</p>'
        f'<a class="hub-card-link" href="{esc(c["url"])}" target="_blank" rel="noopener noreferrer">Άνοιγμα στο YouTube →</a>'
        f'</article>'
        for c in DATA['channels']
    )
    write_page(k_route, 'Προτεινόμενα Κανάλια', 'Προτεινόμενα YouTube κανάλια: Οικουμενικό Πατριαρχείο και Αγιορείτικες Συνταγές.', f'<section class="page-section"><div class="wrap">{page_intro("Αγιορείτικο Οδοιπορικό", "Προτεινόμενα Κανάλια")}<div class="hub-grid">{ch_cards}</div></div></section>', group=od_route, parent=(od_route, 'Αγιορείτικο Οδοιπορικό'))

    # 7. ΥΜΝΟΛΟΓΙΑ (ymnologia/index.html)
    ym_route = 'ymnologia/index.html'
    ym_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Η΄ · Ψαλμοί', 'Βυζαντινή Υμνολογία')}
        <div class="reading-card">
            <h2>«Ἐξομολογεῖσθε τῷ Κυρίῳ»</h2>
            <p class="hero-psalm-ref">Ψαλμὸς ρλε΄ (135ος)</p>
            {diamond_svg()}
            <audio controls loop preload="none" src="{esc(rel(ym_route, 'audio/eksomologhste.mp3'))}"></audio>
            <p class="reading-focal-note">Η αναπαραγωγή ξεκινά μόνο κατόπιν επιλογής του επισκέπτη.</p>
            <div class="hero-cta-row" style="margin-top:1rem"></div>
        </div>
    </div></section>'''
    write_page(ym_route, 'Βυζαντινή Υμνολογία', 'Ακρόαση του ψαλμού «Ἐξομολογεῖσθε τῷ Κυρίῳ» (Ψαλμὸς ρλε΄).', ym_body, group=ym_route, include_player=True, extra_scripts=live_scripts(ym_route))

    # 8. ΟΔΗΓΟΣ ΠΡΟΣΚΥΝΗΤΗ + ΣΥΧΝΕΣ ΕΡΩΤΗΣΕΙΣ
    odigos_route = 'odigos/index.html'
    erot_route = 'odigos/erotiseis/index.html'
    odigos_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('ΣΤ΄ · Προετοιμασία & Τυπικό', 'Οδηγός Προσκυνητή')}
        <div class="content-grid">
            <div class="content-text">
                <p>Η πρόσβαση στο Άγιον Όρος επιτρέπεται <strong>μόνο σε άνδρες</strong>, σύμφωνα με το ιστορικό «Άβατον». Για την είσοδο απαιτείται ειδική άδεια, γνωστή ως <strong>«Διαμονητήριο»</strong>.</p>
                <p>Οι επισκέπτες φτάνουν αποκλειστικά δια θαλάσσης, από το λιμάνι της <strong>Ουρανούπολης</strong> ή της <strong>Ιερισσού</strong>.</p>
                <div class="hero-cta-row" style="justify-content:flex-start;margin-top:1.5rem">
                    <a href="{esc(rel(odigos_route, 'proskynima/index.html'))}" class="btn-ecclesiastical">Σχεδιαστής Προσκυνήματος →</a>
                    <a href="{esc(rel(odigos_route, erot_route))}" class="btn-ecclesiastical secondary">Συχνές Ερωτήσεις (FAQ)</a>
                    <a href="{esc(rel(odigos_route, mones_route))}" class="btn-ecclesiastical secondary">Τηλέφωνα &amp; Email Μονών</a>
                    <a href="{esc(rel(odigos_route, 'odoiporiko/xartes/index.html'))}" class="btn-ecclesiastical secondary">Χάρτες Αγίου Όρους</a>
                </div>
            </div>
            <aside class="info-card">
                <h2>Πρακτικές Πληροφορίες</h2>
                <ul class="info-list">
                    <li><span>· Απαιτείται Διαμονητήριο</span></li>
                    <li><span>· Μόνο άνδρες επισκέπτες</span></li>
                    <li><span>· Πρόσβαση μόνο δια θαλάσσης</span></li>
                    <li><span>· Δωρεάν φιλοξενία στα μοναστήρια</span></li>
                    <li><span>· Διάρκεια παραμονής: 3–4 ημέρες</span></li>
                    <li><span>· Κατάλληλη ενδυμασία απαιτείται</span></li>
                </ul>
            </aside>
        </div>
        <div class="planner-card" id="pilgrimOfficeApp" style="margin-top:1.5rem">
            <h2 class="section-title" style="font-size:1.3rem">Ψηφιακό Γραφείο Προσκυνητή (Διαδραστική Προετοιμασία)</h2>
            <p class="live-note">Φόρτωση διαδραστικού οδηγού προετοιμασίας…</p>
        </div>
        <details class="planner-card" id="athosGlossaryBox" style="margin-top:1.25rem">
            <summary style="cursor:pointer;font-weight:700">Αγιορείτικο Λεξικό Βασικών Όρων (Διαμονητήριο, Άβατο, Αρχονταρίκι, Τυπικό…)</summary>
            <div class="hub-grid" style="margin-top:0.85rem">
                <article class="hub-card"><h3>Διαμονητήριο</h3><p class="muted-sub">Η υποχρεωτική γραπτή άδεια εισόδου και διαμονής προσκυνητών στο Άγιον Όρος (συνήθως 4 ημέρες / 3 διανυκτερεύσεις).</p></article>
                <article class="hub-card"><h3>Άβατο</h3><p class="muted-sub">Ο αρχαίος κανονισμός απαγόρευσης εισόδου γυναικών στη χερσόνησο του Άθωνα.</p></article>
                <article class="hub-card"><h3>Αρχονταρίκι</h3><p class="muted-sub">Ο χώρος υποδοχής, κεράσματος και συνεννόησης φιλοξενίας σε κάθε Ιερά Μονή.</p></article>
                <article class="hub-card"><h3>Καθολικό &amp; Τράπεζα</h3><p class="muted-sub">Ο κεντρικός ναός (Καθολικό) και η κοινή τραπεζαρία (Τράπεζα) κάθε Ιερής Μονής.</p></article>
                <article class="hub-card"><h3>Σκήτη, Κελλί &amp; Καλύβα</h3><p class="muted-sub">Μοναστικοί οικισμοί και εξαρτήματα που υπάγονται πνευματικά σε μία από τις 20 κυρίαρχες Μονές.</p></article>
                <article class="hub-card"><h3>Βυζαντινή &amp; Ιβηρίτικη Ώρα</h3><p class="muted-sub">Παραδοσιακές αγιορείτικες ωρομετρήσεις με αφετηρία τη δύση ή την ανατολή του ηλίου.</p></article>
            </div>
        </details>
    </div></section>'''
    write_page(odigos_route, 'Οδηγός Προσκυνητή', 'Πρακτικές πληροφορίες για επίσκεψη στο Άγιον Όρος: Διαμονητήριο, Άβατον, πρόσβαση από Ουρανούπολη και Ιερισσό, φιλοξενία.', odigos_body, group=odigos_route, extra_scripts=f'<script defer src="{esc(rel(odigos_route, "js/athos_guide.js"))}"></script>')

    faq_ld = {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'WebPage',
                'url': canonical_url(erot_route),
                'name': 'Συχνές Ερωτήσεις | Αγιορείτικο Προσκύνημα',
                'inLanguage': 'el',
                'breadcrumb': breadcrumb_ld(erot_route, 'Συχνές Ερωτήσεις', (odigos_route, 'Οδηγός Προσκυνητή')),
            },
            {
                '@type': 'FAQPage',
                'mainEntity': [
                    {'@type': 'Question', 'name': q['q'], 'acceptedAnswer': {'@type': 'Answer', 'text': q['a']}}
                    for q in DATA['faq']
                ],
            },
        ],
    }
    faq_html = ''.join(f'<details><summary>{esc(q["q"])}</summary><p>{esc(q["a"])}</p></details>' for q in DATA['faq'])
    write_page(
        erot_route,
        'Συχνές Ερωτήσεις',
        'Συχνές ερωτήσεις για το Διαμονητήριο, την πρόσβαση και τη φιλοξενία στο Άγιον Όρος.',
        f'<section class="page-section"><div class="wrap">{page_intro("Οδηγός Προσκυνητή", "Συχνές Ερωτήσεις")}<div class="faq-list">{faq_html}</div></div></section>',
        group=odigos_route,
        parent=(odigos_route, 'Οδηγός Προσκυνητή'),
        extra_ld=faq_ld,
    )

    # 9. ΨΗΦΙΑΚΑ ΒΟΗΘΗΜΑΤΑ (voithimata/index.html)
    app = DATA['app']
    voith_route = 'voithimata/index.html'
    write_page(
        voith_route,
        'Ψηφιακά Πνευματικά Βοηθήματα',
        'Λαυριωτικό Εγκόλπιο για Android — Ψηφιακά βοηθήματα προσευχής και ακολουθιών.',
        f'''<section class="page-section"><div class="wrap">
            {page_intro('Ζ΄ · Λειτουργικά Βοηθήματα', 'Ψηφιακά Πνευματικά Βοηθήματα')}
            <div class="reading-card">
                <h2>{esc(app['name'])}</h2>
                <p style="margin:0.85rem 0 1.4rem;color:var(--color-text-muted)">{esc(app['desc'])}</p>
                <a href="{esc(app['url'])}" target="_blank" rel="noopener noreferrer" class="btn-ecclesiastical">{esc(app['cta'])} →</a>
            </div>
        </div></section>''',
        group=voith_route,
    )

    # 10. ΕΠΙΚΟΙΝΩΝΙΑ (epikoinonia/index.html)
    ep_route = 'epikoinonia/index.html'
    write_page(
        ep_route,
        'Επικοινωνία',
        'Στοιχεία επικοινωνίας της προσκυνηματικής συντροφιάς «Αγιορείτικο Προσκύνημα».',
        f'''<section class="page-section"><div class="wrap">
            {page_intro('Η Συντροφιά', 'Επικοινωνία')}
            <div class="reading-card">
                <h2>Πληροφορίες και επικοινωνία</h2>
                <p style="margin:1rem 0"><a href="mailto:fyleas@yahoo.com" class="contact-link">fyleas@yahoo.com</a></p>
                <p class="reading-focal-note" style="margin-bottom:1.25rem">Για αιτήματα φιλοξενίας σε Μονή ή Σκήτη, επικοινωνήστε απευθείας με το αντίστοιχο καθίδρυμα από τον κατάλογο.</p>
                <a href="{esc(rel(ep_route, mones_route))}" class="btn-ecclesiastical secondary">Κατάλογος Ιερών Μονών →</a>
            </div>
        </div></section>''',
        group=ep_route,
    )

    # 10B. ΖΩΝΤΑΝΟ ΠΡΟΣΚΥΝΗΤΑΡΙ (imerologio/, ora-athonos/, kairos/, epikairotita/)
    cal_route = 'imerologio/index.html'
    cal_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Θ΄ · Διπλό Εκκλησιαστικό Ημερολόγιο', 'Μηνιαίο & Ημερήσιο Εορτολόγιο', 'Παλαιό Ιουλιανό (Αγιορείτικο) και Νέο Εκκλησιαστικό ημερολόγιο με σήμανση νηστειών.')}
        {shared_date_bar_html(cal_route)}
        <div class="hero-cta-row" style="margin-bottom:1.25rem">
            <a data-context-sync href="{esc(rel(cal_route, 'imerologio/kyklos/index.html'))}" class="btn-ecclesiastical secondary">Εκκλησιαστικός Κύκλος Έτους</a>
            <a data-context-sync href="{esc(rel(cal_route, 'imerologio/nisteies/index.html'))}" class="btn-ecclesiastical secondary">Νηστειολόγιο</a>
            <a data-context-sync href="{esc(rel(cal_route, 'imerologio/anagnosmata/index.html'))}" class="btn-ecclesiastical secondary">Αναγνώσματα &amp; Πατέρες</a>
            <a data-context-sync href="{esc(rel(cal_route, 'synaxari/index.html'))}" class="btn-ecclesiastical secondary">Συναξάρι</a>
            <a href="{esc(rel(cal_route, 'imerologio/eortes/index.html'))}" class="btn-ecclesiastical secondary">Μεγάλες Εορτές &amp; Πανηγύρεις</a>
        </div>
        <div class="cal-toolbar">
            <div class="cal-controls-group" role="group" aria-label="Επιλογή ημερολογίου">
                <button type="button" class="control-btn" data-cal-mode="old" aria-pressed="true">Παλαιό (Αγιορείτικο)</button>
                <button type="button" class="control-btn" data-cal-mode="new" aria-pressed="false">Νέο (Ελλάδος)</button>
            </div>
            <div class="cal-controls-group">
                <button type="button" class="control-btn" id="calPrevMonth" aria-label="Προηγούμενος μήνας">← Μήνας</button>
                <label class="sr-only" for="calDateInput">Επιλογή ημερομηνίας</label>
                <input type="date" id="calDateInput" class="cal-date-input" min="1925-01-01" max="2099-12-31">
                <button type="button" class="control-btn" id="calNextMonth" aria-label="Επόμενος μήνας">Μήνας →</button>
                <button type="button" class="control-btn" id="calTodayBtn">Σήμερα</button>
            </div>
            <div class="cal-controls-group">
                <label class="sr-only" for="calFastFilter">Φίλτρο νηστείας</label>
                <select id="calFastFilter" class="cal-select">
                    <option value="all">Όλες οι ημέρες</option>
                    <option value="fast-diff">Διαφορές νηστείας Παλαιού–Νέου</option>
                    <option value="feast-diff">Διαφορές εορτών Παλαιού–Νέου</option>
                    <option value="sunday">Κυριακές</option>
                    <option value="fast-strict">Αυστηρή νηστεία (Πορφυρό)</option>
                    <option value="fast-xero">Ξηροφαγία (Γκρι)</option>
                    <option value="fast-wine">Κατάλυση οίνου &amp; ελαίου (Χρυσό)</option>
                    <option value="fast-fish">Κατάλυση ιχθύος (Κυανό)</option>
                    <option value="fast-dairy">Κατάλυση γαλακτοκομικών (Μπεζ)</option>
                    <option value="fast-free">Κατάλυση εις πάντα (Πράσινο)</option>
                </select>
                <button type="button" class="control-btn" id="calShareBtn">Κοινοποίηση</button>
                <button type="button" class="control-btn" id="calPrintBtn">Εκτύπωση</button>
                <button type="button" class="control-btn" id="calIcsBtn">Προσθήκη στο Ημερολόγιο</button>
            </div>
        </div>
        {fast_legend_html()}
        <p class="live-note centered" id="calDiffStats" role="status"></p>
        <h2 class="cal-month-heading" id="calMonthHeading">Φόρτωση μήνα…</h2>
        <div class="cal-weekdays" aria-hidden="true">
            <div>Δε</div><div>Τρ</div><div>Τε</div><div>Πε</div><div>Πα</div><div>Σα</div><div>Κυ</div>
        </div>
        <div class="cal-month-grid" id="monthGrid" role="grid" aria-label="Μηνιαίο ημερολόγιο"></div>
        <div class="hub-card" id="calPersonalOverlay" style="margin-top:0.85rem"></div>
        <p class="live-note centered" id="liveDayStatus" role="status" aria-live="polite" style="margin-top:1rem"></p>
        <div class="dual-cal-grid">
            <article class="live-cal-card priority-old" id="oldDayCard">
                <p class="hero-kicker">Παλαιό · Ιουλιανό (Αγιορείτικο)</p>
                <h3 data-day-date>Φόρτωση…</h3>
                <div class="fast-box" data-day-fast></div>
                <p class="live-card-sub">Εορτές και μνήμες Αγίων</p>
                <ul class="saints-list" data-day-saints></ul>
                <div data-day-readings></div>
                <p class="source-line" data-day-source>Ανάκτηση δεδομένων…</p>
            </article>
            <article class="live-cal-card" id="newDayCard">
                <p class="hero-kicker">Νέο · Εκκλησιαστικό (Ελλάδος)</p>
                <h3 data-day-date>Φόρτωση…</h3>
                <div class="fast-box" data-day-fast></div>
                <p class="live-card-sub">Εορτές και μνήμες Αγίων</p>
                <ul class="saints-list" data-day-saints></ul>
                <div data-day-readings></div>
                <p class="source-line" data-day-source>Ανάκτηση δεδομένων…</p>
            </article>
        </div>
        <p class="live-note centered">Το μηνιαίο πλέγμα νηστειών αντλείται από το OCMA API και τα ημερήσια στοιχεία από Orthocal / OCMA. Οι ονομασίες πηγών που δίνονται στα αγγλικά προβάλλονται αυτούσιες με σήμανση και δεν αντικαθιστούν το επίσημο αγιορείτικο τυπικό.</p>

        <div class="planner-card" id="namedaySearchBox" style="margin-top:1.75rem">
            <h2 class="section-title" style="font-size:1.35rem">Πότε Γιορτάζει; — Αναζήτηση Ελληνικού Εορτολογίου</h2>
            <p class="live-note centered">Αναζήτηση σε 326+ ημέρες Αγίων &amp; κινητών εορτών (Νέο &amp; Παλαιό ημερολόγιο, χωρίς ανάγκη τόνων).</p>
            <div class="bm-form-row" style="margin-top:0.65rem">
                <input type="search" id="namedayQuery" class="search-input" placeholder="π.χ. Αθανάσιος, Νικόλαος, Παΐσιος, Μαρία, Πάσχα...">
            </div>
            <div class="cal-toolbar" style="justify-content:flex-start;margin-top:0.65rem">
                <button type="button" class="control-btn" data-nameday-preset="Αθανάσιος">Αθανάσιος</button>
                <button type="button" class="control-btn" data-nameday-preset="Νικόλαος">Νικόλαος</button>
                <button type="button" class="control-btn" data-nameday-preset="Γεώργιος">Γεώργιος</button>
                <button type="button" class="control-btn" data-nameday-preset="Παναγία">Παναγία / Θεοτόκος</button>
            </div>
            <p class="live-note" id="namedayStatus" role="status"></p>
            <div class="hub-grid" id="namedayResults" style="margin-top:0.75rem"></div>
        </div>

        <div class="personal-app-panel" id="calendarLayersPanel" style="margin-top:1.75rem"></div>

        <div class="personal-app-panel" id="feastOrganizerApp" style="margin-top:1.75rem"></div>

        <div class="planner-card" id="birthdateExplorerBox" style="margin-top:1.75rem">
            <h2 class="section-title" style="font-size:1.35rem">Τι Εορταζόταν την Ημέρα που Γεννήθηκα; (1925–2099)</h2>
            <p class="live-note centered">Υπολογίζεται τοπικά και <strong>δεν αποθηκεύεται</strong> ποτέ η ημερομηνία γέννησής σας (ούτε τοπικά ούτε στο cloud). Προβάλλει την ημέρα της εβδομάδας, το Ιουλιανό (Παλαιό) ημερολόγιο, τη νηστεία, τους Αγίους της ημέρας και τυχόν κινητή περίοδο (Τριώδιο/Πεντηκοστάριο) χωρίς ισχυρισμούς ωροσκοπίου.</p>
            <div class="bm-form-row" style="justify-content:center;margin-top:0.65rem">
                <label class="sr-only" for="birthDateText">Πληκτρολογήστε ημερομηνία (ΗΗ/ΜΜ/ΕΕΕΕ)</label>
                <input type="text" id="birthDateText" class="cal-date-input" placeholder="π.χ. 15/05/1984 ή 15/05/84" maxlength="10" style="max-width:220px">
                <label class="sr-only" for="birthDatePicker">Ή επιλέξτε από ημερολόγιο</label>
                <input type="date" id="birthDatePicker" class="cal-date-input" min="1925-01-01" max="2099-12-31">
                <button type="button" class="btn-ecclesiastical" id="birthExploreBtn">Υπολογισμός Ημέρας</button>
            </div>
            <div id="birthExplorerResult" style="margin-top:0.85rem" aria-live="polite"></div>
        </div>
    </div></section>'''
    write_page(
        cal_route,
        'Εκκλησιαστικό Ημερολόγιο (Παλαιό & Νέο)',
        'Διαδραστικό μηνιαίο και ημερήσιο ορθόδοξο ημερολόγιο με Παλαιό Ιουλιανό (Αγιορείτικο) και Νέο ημερολόγιο, χρωματικό νηστειολόγιο, αναγνώσματα και προσθήκη στο ημερολόγιο κινητού.',
        cal_body,
        group=cal_route,
        extra_scripts=live_scripts(cal_route),
    )

    nist_route = 'imerologio/nisteies/index.html'
    nist_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Εκκλησιαστικό Ημερολόγιο', 'Νηστειολόγιο & Καταλύσεις', 'Οι έξι βαθμίδες νηστείας, οι μεγάλες νηστίσιμες περίοδοι του έτους και η ένδειξη της επιλεγμένης ημέρας.')}
        {shared_date_bar_html(nist_route)}
        {fast_legend_html()}
        <div class="dual-cal-grid">
            <article class="live-cal-card priority-old" id="oldDayCard">
                <p class="hero-kicker">Σήμερα · Παλαιό Ιουλιανό</p>
                <h3 data-day-date>Φόρτωση…</h3>
                <div class="fast-box" data-day-fast></div>
                <p class="live-card-sub">Εορτές ημέρας</p>
                <ul class="saints-list" data-day-saints></ul>
                <p class="source-line" data-day-source></p>
            </article>
            <article class="live-cal-card" id="newDayCard">
                <p class="hero-kicker">Σήμερα · Νέο Εκκλησιαστικό</p>
                <h3 data-day-date>Φόρτωση…</h3>
                <div class="fast-box" data-day-fast></div>
                <p class="live-card-sub">Εορτές ημέρας</p>
                <ul class="saints-list" data-day-saints></ul>
                <p class="source-line" data-day-source></p>
            </article>
        </div>
        <div class="planner-card" id="fastingRecipesBox" style="margin-top:1.5rem">
            <h2 class="section-title" style="font-size:1.3rem">Προτεινόμενες Αγιορείτικες Συνταγές για τη Νηστεία της Ημέρας</h2>
            <p class="live-note" id="fastingRecipesStatus"></p>
            <div class="hub-grid" id="fastingRecipesGrid" style="margin-top:0.75rem"></div>
        </div>
        <div class="content-grid" style="margin-top:1.75rem">
            <div class="content-text">
                <p>Οι ενδείξεις νηστείας παρουσιάζονται ενημερωτικά με βάση τα γενικά δεδομένα των πηγών (Orthocal &amp; OCMA), διακρίνοντας όπου διατίθεται τον γενικό κανόνα από το μοναχικό τυπικό.</p>
                <p>Στο Άγιον Όρος, οι επιμέρους καταλύσεις σε εορτές Αγίων, πανηγύρεις Μονών ή ασθενείς ορίζονται πάντοτε κατά το Τυπικό κάθε Ιεράς Μονής. Για κάθε προσωπικό κανόνα νηστείας απευθυνθείτε στον πνευματικό σας.</p>
            </div>
            <aside class="info-card">
                <h2>Κύριες Περίοδοι Νηστείας (Τρέχον Έτος)</h2>
                <ul class="chronicle-list" id="dynamicFastingPeriods"></ul>
            </aside>
        </div>
    </div></section>'''
    write_page(
        nist_route,
        'Νηστειολόγιο & Καταλύσεις',
        'Ορθόδοξο νηστειολόγιο για Παλαιό και Νέο ημερολόγιο, βαθμίδες καταλύσεων και περίοδοι νηστείας.',
        nist_body,
        group=cal_route,
        parent=(cal_route, 'Εκκλησιαστικό Ημερολόγιο'),
        extra_scripts=live_scripts(nist_route),
    )

    anagn_route = 'imerologio/anagnosmata/index.html'
    anagn_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Εκκλησιαστικό Ημερολόγιο', 'Ημερήσια Αναγνώσματα & Πατερικές Παραπομπές', 'Αποστολικές και Ευαγγελικές περικοπές ημέρας για Παλαιό και Νέο ημερολόγιο με σύνδεση σε 13.550+ πατερικές παραπομπές PTA.')}
        {shared_date_bar_html(anagn_route)}
        <div class="cal-toolbar" style="justify-content:center">
            <button type="button" class="control-btn" id="readPrevBtn">← Προηγούμενη</button>
            <label class="sr-only" for="readDateInput">Ημερομηνία αναγνωσμάτων</label>
            <input type="date" id="readDateInput" class="cal-date-input" min="1925-01-01" max="2099-12-31">
            <button type="button" class="control-btn" id="readNextBtn">Επόμενη →</button>
            <button type="button" class="control-btn" id="readTodayBtn">Σήμερα</button>
            <button type="button" class="control-btn" id="readFontCtrl">Μεγαλύτερη γραμματοσειρά</button>
        </div>
        <p class="live-banner-sub" id="readDayHeader"></p>
        <div class="dual-cal-grid" id="readingsContainer" data-pta-base="{esc(rel(anagn_route, 'data/pta/'))}"></div>
        <p class="live-note centered">Αυτόματη διασύνδεση βιβλικών παραπομπών με το <a href="https://pta.bbaw.de/en/project/data" target="_blank" rel="noopener noreferrer">Πατερικό Αρχείο Κειμένων (PTA, CC BY 4.0)</a>. Επίσημες ελληνικές πηγές αναγνωσμάτων και πρωτότυπου κειμένου: <a href="https://apostoliki-diakonia.gr/eortologio-agion/alfavitiko-eortologio/" target="_blank" rel="noopener noreferrer">Αποστολική Διακονία</a> · <a href="https://onlinechapel.goarch.org/biblegreek/" target="_blank" rel="noopener noreferrer">Πατριαρχικό Κείμενο ΚΔ (GOARCH)</a> · <a href="https://www.ebible.org/find/details.php?id=grcbyz" target="_blank" rel="noopener noreferrer">Πατριαρχική Καινή Διαθήκη 1904 (eBible)</a> · <a href="https://www.saint.gr/" target="_blank" rel="noopener noreferrer">Ορθόδοξος Συναξαριστής</a></p>

        <div class="planner-card" id="reverseReadingsBox" style="margin-top:1.75rem">
            <h2 class="section-title" style="font-size:1.35rem">Πότε Διαβάζεται μια Περικοπή ή Παραβολή; (Αντίστροφη Αναζήτηση)</h2>
            <p class="live-note centered">Βρείτε την ακριβή ημερομηνία ανάγνωσης μεγάλων Κυριακών, παραβολών (Ασώτου, Καλού Σαμαρείτη, Τελώνου &amp; Φαρισαίου, Κρίσεως) και εορτών για οποιοδήποτε έτος (Παλαιό &amp; Νέο).</p>
            <div class="bm-form-row" style="justify-content:center;margin-top:0.65rem">
                <label class="sr-only" for="revReadQuery">Αναζήτηση παραβολής ή περικοπής</label>
                <input type="search" id="revReadQuery" class="search-input" placeholder="π.χ. Ασώτου, Καλός Σαμαρείτης, Ιωάν. 3:16, Βαΐων..." style="max-width:320px">
                <label for="revReadYear" class="muted-sub">Έτος:</label>
                <input type="number" id="revReadYear" class="cal-date-input" min="1925" max="2099" style="width:105px">
            </div>
            <div class="cal-toolbar" style="justify-content:center;margin-top:0.5rem">
                <button type="button" class="control-btn" data-rev-preset="Ασώτου">Παραβολή Ασώτου</button>
                <button type="button" class="control-btn" data-rev-preset="Σαμαρείτ">Καλού Σαμαρείτη</button>
                <button type="button" class="control-btn" data-rev-preset="Ακάθιστος">Χαιρετισμοί / Ακάθιστος</button>
                <button type="button" class="control-btn" data-rev-preset="Πάσχα">Ανάσταση / Ιωάν. α΄</button>
            </div>
            <div class="hub-grid" id="revReadResults" style="margin-top:0.85rem"></div>
        </div>
    </div></section>'''
    write_page(
        anagn_route,
        'Ημερήσια Αναγνώσματα',
        'Αποστολικά και Ευαγγελικά αναγνώσματα ημέρας στο Παλαιό και Νέο εορτολόγιο.',
        anagn_body,
        group=cal_route,
        parent=(cal_route, 'Εκκλησιαστικό Ημερολόγιο'),
        extra_scripts=live_scripts(anagn_route),
    )

    eort_route = 'imerologio/eortes/index.html'
    mon_pan_links = ''.join(
        f'<a href="{esc(rel(eort_route, f"mones/moni-{i:02d}/index.html"))}" class="reading-item">'
        f'<span>{esc(m["rank"])}. Ι.Μ. {esc(m["name"])}</span><span class="reading-item-cta">Στοιχεία Μονής →</span></a>'
        for i, m in enumerate(DATA['monasteries'], 1)
    )
    eort_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Εκκλησιαστικό Ημερολόγιο', 'Μεγάλες Εορτές, Πασχάλιο & Πανηγύρεις', 'Αυτόματος αλγοριθμικός υπολογισμός Πασχαλίου (1925–2099), κινητών εορτών (Τριώδιο, Καθαρά Δευτέρα, Άγιος Γεώργιος, Πεντηκοστή) και σύνδεση με τις 20 Ιερές Μονές.')}
        <h2 class="section-title" style="font-size:1.5rem">Αντίστροφη Μέτρηση Μεγάλων Εορτών</h2>
        <div class="countdown-grid" id="feastsCountdown" data-limit="12"></div>

        <div class="planner-card" id="paschaCalcBox" style="margin-top:2rem">
            <h2 class="section-title" style="font-size:1.4rem">Υπολογιστής Πάσχα &amp; Κινητών Εορτών (1925–2099)</h2>
            <p class="live-note centered">Πότε πέφτει το Πάσχα, η Καθαρά Δευτέρα, το Τριώδιο, η Πεντηκοστή, το Αγίου Πνεύματος, ο Άγιος Γεώργιος και τα αγιορείτικα Χριστούγεννα;</p>
            <div class="cal-toolbar" style="justify-content:center;margin-top:0.75rem">
                <label for="paschaYearIn" class="muted-sub">Έτος:</label>
                <input type="number" id="paschaYearIn" class="cal-date-input" min="1925" max="2099" style="width:110px">
                <button type="button" class="control-btn" data-pascha-yr="2026">2026</button>
                <button type="button" class="control-btn" data-pascha-yr="2027">2027</button>
                <button type="button" class="control-btn" data-pascha-yr="2028">2028</button>
                <button type="button" class="control-btn" data-pascha-yr="2029">2029</button>
                <button type="button" class="control-btn" data-pascha-yr="2030">2030</button>
            </div>
            <p class="live-note centered" id="stGeorgeRuleNote" style="margin-top:0.5rem"></p>
            <div class="hub-grid" id="paschaCalcGrid" style="margin-top:0.85rem"></div>
        </div>

        <div class="subsection-heading"><h2>Πανηγύρεις &amp; Επικοινωνία Ιερών Μονών</h2></div>
        <p class="live-note" style="margin-bottom:1rem">Κάθε Ιερά Μονή του Αγίου Όρους τελεί την ετήσια πανήγυρή της κατά το Παλαιό (Ιουλιανό) ημερολόγιο και το ιδιαίτερο τυπικό της. Επιλέξτε Μονή για να δείτε τα επίσημα στοιχεία επικοινωνίας και να επιβεβαιώσετε τις ημέρες υποδοχής προσκυνητών.</p>
        <div class="reading-list">{mon_pan_links}</div>
    </div></section>'''
    write_page(
        eort_route,
        'Μεγάλες Εορτές & Πανηγύρεις',
        'Αντίστροφη μέτρηση Μεγάλων Εορτών (Πάσχα, Χριστούγεννα, Θεοφάνεια, Κοίμηση) σε Παλαιό και Νέο ημερολόγιο και κατάλογος Μονών.',
        eort_body,
        group=cal_route,
        parent=(cal_route, 'Εκκλησιαστικό Ημερολόγιο'),
        extra_scripts=live_scripts(eort_route),
    )

    ora_route = 'ora-athonos/index.html'
    ora_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Ι΄ · Χρόνος στον Άθωνα', 'Βυζαντινή & Αγιορείτικη Ώρα', 'Αστρονομικός υπολογισμός ανατολής και δύσης στον Άθωνα (40,1583° Β, 24,3267° Α) σε πραγματικό χρόνο.')}
        <p class="live-banner-sub" id="todayBanner"></p>
        <div class="cal-toolbar" style="justify-content:center;margin-bottom:0.85rem">
            <button type="button" class="btn-ecclesiastical" id="kioskToggleBtn">Λειτουργία Πλήρους Οθόνης (Αγιορείτικη Οθόνη / Tablet / Ενορία)</button>
            <button type="button" class="control-btn" id="kioskWakeBtn" hidden>Διατήρηση Οθόνης Ενεργής (Wake Lock)</button>
            <button type="button" class="control-btn" id="kioskExitBtn" hidden>Έξοδος από Οθόνη (Esc)</button>
        </div>
        <div id="kioskPublicBanner" class="hub-card" hidden style="margin-bottom:1rem;text-align:center">
            <div class="kiosk-public-grid">
                <div>
                    <p class="hero-kicker" id="kioskFastBadge">Νηστεία &amp; Συναξάρι (Δημόσια Προβολή)</p>
                    <p class="fast-main" id="kioskSaintsSummary">Φόρτωση εορτών ημέρας…</p>
                    <p class="live-note" id="kioskPublicNotice">Δημόσια λειτουργία προβολής: δεν εμφανίζονται προσωπικές σημειώσεις, GPS ή λογαριασμοί.</p>
                </div>
                <figure class="kiosk-photo-frame" id="kioskPhotoFrame" style="margin:0">
                    <img id="kioskPhotoImg" src="{esc(rel(ora_route, 'photos/hero_icon_cross.jpg'))}" alt="Αγιορείτικο Προσκύνημα — Δημόσιο Αρχείο" loading="lazy">
                    <figcaption class="muted-sub" id="kioskPhotoCaption" style="margin-top:0.35rem">Άγιον Όρος — Προσκυνηματικό Αρχείο</figcaption>
                </figure>
            </div>
        </div>
        <div class="clocks-grid">
            <article class="clock-card">
                <p class="hero-kicker">Κοσμική ώρα</p>
                <h3>Ώρα Ελλάδος (Europe/Athens)</h3>
                <p class="clock-meta" data-civil-date>—</p>
                <div class="clock-value" id="civilClock">--:--:--</div>
                <p class="clock-meta">Σταθερή αναφορά σε Europe/Athens</p>
            </article>
            <article class="clock-card">
                <p class="hero-kicker">Αγιορείτικο σύστημα (Δύση = 12:00)</p>
                <h3>Βυζαντινή ώρα (ενδεικτική)</h3>
                <p class="clock-meta" id="byzDate" data-byz-date>—</p>
                <div class="clock-value" id="byzClock">--:--:--</div>
                <p class="clock-meta" id="byz24h">24ωρη ένδειξη: --:--:--</p>
            </article>
        </div>
        <div class="analog-clock-wrap" aria-label="Αναλογικό ρολόι βυζαντινής ώρας">
            <svg class="analog-clock-svg" viewBox="0 0 100 100" role="img" aria-label="Ενδεικτικό αναλογικό ρολόι βυζαντινής ώρας">
                <circle cx="50" cy="50" r="46" fill="#211913" stroke="#b99a58" stroke-width="2"/>
                <text x="50" y="15" text-anchor="middle" fill="#e0ca92" font-size="7" font-family="serif">12</text>
                <text x="86" y="52" text-anchor="middle" fill="#e0ca92" font-size="7" font-family="serif">3</text>
                <text x="50" y="90" text-anchor="middle" fill="#e0ca92" font-size="7" font-family="serif">6</text>
                <text x="14" y="52" text-anchor="middle" fill="#e0ca92" font-size="7" font-family="serif">9</text>
                <line id="byzHandHour" x1="50" y1="50" x2="50" y2="25" stroke="#e0ca92" stroke-width="3" stroke-linecap="round"/>
                <line id="byzHandMin" x1="50" y1="50" x2="50" y2="16" stroke="#b99a58" stroke-width="2" stroke-linecap="round"/>
                <line id="byzHandSec" x1="50" y1="50" x2="50" y2="13" stroke="#9e3942" stroke-width="1"/>
                <circle cx="50" cy="50" r="2.6" fill="#e0ca92"/>
            </svg>
        </div>
        <div class="solar-strip">
            <span id="solarSunrise">Ανατολή: —</span>
            <span id="solarNoon">Μεσημέρι: —</span>
            <span id="solarSunset">Δύση: —</span>
            <span id="ivirClock">Σύστημα Ιβήρων (από ανατολή): —</span>
        </div>
        <div class="editorial-prose" style="margin-top:1.75rem">
            <p>Στις περισσότερες αγιορείτικες Μονές ισχύει η <strong>βυζαντινή ώρα</strong>: η δύση του ηλίου ορίζεται ως <strong>12:00</strong> και η νέα νυχθημερινή μέτρηση αρχίζει από εκεί. Επειδή η ώρα της δύσης μεταβάλλεται εποχικά, η διαφορά από την κοσμική ώρα δεν είναι σταθερή.</p>
            <p>Η <strong>Ιερά Μονή Ιβήρων</strong> ακολουθεί ιδιαίτερο ωρολογιακό σύστημα, όπου ως αφετηρία (12:00 / 00:00) λαμβάνεται η <strong>ανατολή του ηλίου</strong>.</p>
            <p class="live-note">Ο παρών υπολογισμός εκτελείται τοπικά στον browser μέσω της αστρονομικής βιβλιοθήκης SunCalc 1.9.0 (<a href="https://github.com/mourner/suncalc" target="_blank" rel="noopener noreferrer">github.com/mourner/suncalc</a>). Οι πραγματικές ενδείξεις κάθε Μονής ενδέχεται να διαφέρουν λόγω ορεινού ορίζοντα ή ρύθμισης του πύργου του ρολογιού.</p>
        </div>

        <div class="sim-box" id="byz-simulator">
            <h2 class="section-title" style="font-size:1.35rem">Εκπαιδευτική Προσομοίωση Βυζαντινής Ώρας</h2>
            <p class="live-note centered">Δείτε πώς μεταβάλλεται η αντιστοίχιση κοσμικής και βυζαντινής ώρας μεταξύ χειμώνα και καλοκαιριού ανάλογα με τη δύση του ηλίου στον Άθωνα.</p>
            <div class="cal-toolbar" style="justify-content:center">
                <button type="button" class="control-btn" data-sim-preset="12-21">Χειμερινό Ηλιοστάσιο (21 Δεκ.)</button>
                <button type="button" class="control-btn" data-sim-preset="03-21">Εαρινή Ισημερία (21 Μαρ.)</button>
                <button type="button" class="control-btn" data-sim-preset="06-21">Θερινό Ηλιοστάσιο (21 Ιουν.)</button>
                <button type="button" class="control-btn" data-sim-preset="today">Σήμερα</button>
            </div>
            <div class="cal-toolbar" style="justify-content:center">
                <label class="sr-only" for="simDate">Ημερομηνία προσομοίωσης</label>
                <input type="date" id="simDate" class="cal-date-input" min="1925-01-01" max="2099-12-31">
                <label class="sr-only" for="simTime">Κοσμική ώρα</label>
                <input type="time" id="simTime" class="cal-date-input" value="20:00">
            </div>
            <div id="simOutput" style="text-align:center;margin-top:0.75rem"></div>
        </div>
    </div></section>'''
    write_page(
        ora_route,
        'Βυζαντινή & Αγιορείτικη Ώρα',
        'Ζωντανή βυζαντινή ώρα Αγίου Όρους (δύση = 12:00), ώρα Ελλάδος, ανατολή/δύση ηλίου και σύστημα Ιεράς Μονής Ιβήρων.',
        ora_body,
        group=ora_route,
        extra_scripts=live_scripts(ora_route),
    )

    kairos_route = 'kairos/index.html'
    kairos_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Καιρός Αγίου Όρους', 'Πρόγνωση Καιρού: Καρυές, Δάφνη, Κορυφή Άθωνα', 'Ζωντανή πρόγνωση 7 ημερών για τρία χαρακτηριστικά υψομετρικά σημεία της Αθωνικής Χερσονήσου.')}
        <div class="weather-grid" id="weatherGrid" data-full="true"></div>
        <div class="planner-card" id="kairosPlaceBox" style="margin-top:1.75rem">
            <h2 class="section-title" style="font-size:1.35rem">Πρόγνωση 7 Ημερών ανά Ιερά Μονή, Σκήτη ή Λιμένα (Open-Meteo)</h2>
            <div class="cal-toolbar" style="justify-content:flex-start;margin-top:0.55rem">
                <label for="kairosPlaceSelect" class="sr-only">Επιλογή Μονής ή Σημείου</label>
                <select id="kairosPlaceSelect" class="cal-select"></select>
                <button type="button" class="control-btn" id="kairosPlaceBtn">Ανανέωση πρόγνωσης ↻</button>
            </div>
            <div id="kairosPlaceOut" style="margin-top:0.75rem"></div>
        </div>
        <div class="planner-card" style="margin-top:1.75rem">
            <h2 class="section-title" style="font-size:1.35rem">Θαλάσσια Πρόγνωση Άθωνα (Open-Meteo Marine)</h2>
            <div id="marineWeatherBox" style="margin-top:0.65rem">Ανάκτηση θαλάσσιας πρόγνωσης…</div>
            <p class="live-note" style="margin-top:0.65rem">Η απόφαση εκτέλεσης δρομολογίων ανήκει αποκλειστικά στις λιμενικές αρχές και τις <a href="https://www.agioreitikes-grammes.com/" target="_blank" rel="noopener noreferrer">Αγιορείτικες Γραμμές</a>.</p>
        </div>
        <div class="planner-card" id="kairosPilgrimBridge" style="margin-top:1.75rem">
            <h2 class="section-title" style="font-size:1.35rem">Συνδυασμός Καιρού &amp; Προγραμματισμένου Προσκυνήματος</h2>
            <p class="live-note" id="kairosBridgeStatus">Έλεγχος προγραμματισμένων επισκέψεων επόμενων 7 ημερών…</p>
            <div class="hub-grid" id="kairosBridgeGrid" style="margin-top:0.75rem"></div>
        </div>
        <p class="live-note centered" style="margin-top:1.5rem">Πρόγνωση καιρού από το <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a> (CC BY 4.0, μη εμπορική χρήση). Δεν αποτελεί επίσημο δελτίο θαλασσίων πλόων Ουρανούπολης–Δάφνης ούτε μετεωρολογικό σταθμό Μονής.</p>
    </div></section>'''
    write_page(
        kairos_route,
        'Καιρός στο Άγιον Όρος',
        'Πρόγνωση καιρού 7 ημερών για Καρυές, Δάφνη και Κορυφή του Άθωνα μέσω Open-Meteo.',
        kairos_body,
        group=kairos_route,
        extra_scripts=live_scripts(kairos_route),
    )

    epik_route = 'epikairotita/index.html'
    epik_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Ι΄ · Ενημέρωση & Ακρόαση', 'Εκκλησιαστικά Νέα, Αναγνώσματα & Μεταδόσεις', 'Καθημερινή συγκέντρωση τίτλων και συνδέσμων από επίσημες ροές RSS (Οικουμενικό Πατριαρχείο, Πεμπτουσία, Ι.Μ. Βατοπαιδίου, Διακόνημα, Ορθοδοξία News), μαζί με βυζαντινή υμνολογία.')}

        <div class="planner-card" id="newsReaderApp" style="margin-bottom:1.75rem">
            <h2 class="section-title" style="font-size:1.35rem">Αναγνώστης Εκκλησιαστικής Επικαιρότητας</h2>
            <div class="cal-toolbar" style="justify-content:flex-start;margin-top:0.65rem">
                <button type="button" class="control-btn" data-news-topic="all" aria-pressed="true">Όλα</button>
                <button type="button" class="control-btn" data-news-topic="Αγιορείτικα" aria-pressed="false">Αγιορείτικα</button>
                <button type="button" class="control-btn" data-news-topic="Μονές" aria-pressed="false">Ιερές Μονές</button>
                <button type="button" class="control-btn" data-news-topic="Πνευματικά" aria-pressed="false">Πνευματικά</button>
                <button type="button" class="control-btn" data-news-topic="Εκδηλώσεις" aria-pressed="false">Εκδηλώσεις</button>
                <button type="button" class="control-btn" data-news-topic="Επικαιρότητα" aria-pressed="false">Επικαιρότητα</button>
                <label class="news-source-chk"><input type="checkbox" id="newsUnreadOnly"><span>Μόνο αδιάβαστα</span></label>
            </div>
            <div class="cal-toolbar" id="newsSourceToggles" style="justify-content:flex-start;margin-top:0.4rem"></div>
            <p class="live-note" id="newsReaderStatus" role="status" style="margin-top:0.5rem"></p>
            <div class="hub-grid" id="newsReaderList" style="margin-top:0.85rem"></div>
        </div>

        <div class="hub-grid">
            <article class="hub-card">
                <span class="hub-card-kicker">Πνευματικά Αναγνώσματα</span>
                <h2><a href="https://www.pemptousia.gr/" target="_blank" rel="noopener noreferrer">Πεμπτουσία</a></h2>
                <p>Πνευματικά κείμενα, ομιλίες, αγιολογία και αγιορείτικη παράδοση.</p>
                <a class="hub-card-link" href="https://www.pemptousia.gr/" target="_blank" rel="noopener noreferrer">Επίσκεψη →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Εκκλησιαστική Επικαιρότητα</span>
                <h2><a href="https://www.orthodoxianewsagency.gr/" target="_blank" rel="noopener noreferrer">Πρακτορείο Ορθοδοξία</a></h2>
                <p>Εκκλησιαστική και αγιορείτικη ειδησεογραφία και ανακοινώσεις.</p>
                <a class="hub-card-link" href="https://www.orthodoxianewsagency.gr/" target="_blank" rel="noopener noreferrer">Επίσκεψη →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Επίσημο Εορτολόγιο &amp; Βίοι</span>
                <h2><a href="https://www.saint.gr/" target="_blank" rel="noopener noreferrer">Ορθόδοξος Συναξαριστής</a></h2>
                <p>Ελληνικό εορτολόγιο και βίοι Αγίων ανά ημέρα.</p>
                <a class="hub-card-link" href="https://www.saint.gr/" target="_blank" rel="noopener noreferrer">Επίσκεψη →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Αναγνώσματα &amp; Τυπικό</span>
                <h2><a href="https://apostoliki-diakonia.gr/eortologio-agion/alfavitiko-eortologio/" target="_blank" rel="noopener noreferrer">Αποστολική Διακονία</a></h2>
                <p>Εορτολόγιο Αγίων και λειτουργικές παραπομπές της Εκκλησίας της Ελλάδος.</p>
                <a class="hub-card-link" href="https://apostoliki-diakonia.gr/eortologio-agion/alfavitiko-eortologio/" target="_blank" rel="noopener noreferrer">Επίσκεψη →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Βυζαντινή Μουσική (Επιτόπια)</span>
                <h2><a href="{esc(rel(epik_route, 'ymnologia/index.html'))}">Ἐξομολογεῖσθε τῷ Κυρίῳ</a></h2>
                <p>Ηχογράφηση Ψαλμού ρλε΄ — ξεκινά μόνο κατόπιν δικής σας επιλογής.</p>
                <a class="hub-card-link" href="{esc(rel(epik_route, 'ymnologia/index.html'))}">Ακρόαση →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Εκκλησιαστικό Ραδιόφωνο</span>
                <h2><a href="https://www.pemptousia.gr/pemptousia-fm/" target="_blank" rel="noopener noreferrer">Πεμπτουσία FM</a></h2>
                <p>Διαδικτυακό ραδιόφωνο με πνευματικές ομιλίες και μεταδόσεις (άνοιγμα στην επίσημη σελίδα).</p>
                <a class="hub-card-link" href="https://www.pemptousia.gr/pemptousia-fm/" target="_blank" rel="noopener noreferrer">Ακρόαση →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Ονομαστικές Εορτές</span>
                <h2><a href="https://apostoliki-diakonia.gr/eortologio-agion/alfavitiko-eortologio/" target="_blank" rel="noopener noreferrer">Εορτολόγιο &amp; Ονόματα</a></h2>
                <p>Διασταύρωση ονομαστικών εορτών (<a href="https://www.greeknamedays.gr/" target="_blank" rel="noopener noreferrer">Ελληνικό Εορτολόγιο Ονομάτων</a> &amp; Αποστολική Διακονία).</p>
                <a class="hub-card-link" href="{esc(rel(epik_route, 'synaxari/index.html'))}">Συναξάρι Ημέρας →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Αγιορείτικες &amp; Εκκλησιαστικές Πύλες</span>
                <h2><a href="https://www.vatopedi.gr/" target="_blank" rel="noopener noreferrer">Ι.Μ. Βατοπαιδίου</a> · <a href="https://www.diakonima.gr/" target="_blank" rel="noopener noreferrer">Διακόνημα</a></h2>
                <p>Πρωτογενής αγιορείτικη ενημέρωση, <a href="https://www.romfea.gr/" target="_blank" rel="noopener noreferrer">Ρομφαία</a> και <a href="https://ecclesiaradio.gr/" target="_blank" rel="noopener noreferrer">Ραδιόφωνο Εκκλησίας</a> (επίσημοι σύνδεσμοι).</p>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Οπτικοακουστικό Αρχείο</span>
                <h2><a href="{esc(rel(epik_route, 'odoiporiko/video/index.html'))}">Βίντεο &amp; Αγιορείτικες Συνταγές</a></h2>
                <p>Αγιορείτικες συλλογές, ύμνοι, Οικουμενικό Πατριαρχείο και κανάλι Αγιορείτικων Συνταγών.</p>
                <a class="hub-card-link" href="{esc(rel(epik_route, 'odoiporiko/kanalia/index.html'))}">Προτεινόμενα Κανάλια →</a>
            </article>
        </div>
        <p class="live-note centered" style="margin-top:1.5rem">Για σεβασμό των πνευματικών δικαιωμάτων και των κανόνων CORS, οι εξωτερικοί ιστότοποι ανοίγουν απευθείας στις επίσημες διευθύνσεις τους χωρίς αυτόματη αντιγραφή πλήρων άρθρων ή μη ελεγμένους CORS proxies.</p>
    </div></section>'''
    write_page(
        epik_route,
        'Εκκλησιαστικά Νέα & Μεταδόσεις',
        'Εκκλησιαστικές πηγές (Πεμπτουσία, Ι.Μ. Βατοπαιδίου, Διακόνημα, Πρακτορείο Ορθοδοξία, Συναξαριστής) και βυζαντινή ακρόαση.',
        epik_body,
        group=epik_route,
        include_player=True,
        extra_scripts=live_scripts(epik_route, with_news=True),
    )

    syn_route = 'synaxari/index.html'
    syn_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Πνευματικό Αναγνωστήριο', 'Συναξάρι & Ελληνικό Αγιολόγιο Ημέρας', 'Ενσωμάτωση του επίσημου widget του Μεγάλου Συναξαριστή (Νέο Ημερολόγιο) σε απομονωμένο πλαίσιο ασφαλείας κατόπιν επιλογής, μαζί με τις επίσημες αγιορείτικες πηγές.')}
        {shared_date_bar_html(syn_route)}
        <div class="cal-toolbar" style="justify-content:center">
            <label class="sr-only" for="synDateInput">Ημερομηνία Ελλάδος</label>
            <input type="date" id="synDateInput" class="cal-date-input" min="1925-01-01" max="2099-12-31">
            <button type="button" class="control-btn" id="synTodayBtn">Σήμερα</button>
            <button type="button" class="btn-ecclesiastical" id="synShowBtn">Προβολή Αγιολογίου</button>
        </div>
        <p class="live-note centered" id="synStatus" role="status">Δεν έχει πραγματοποιηθεί εξωτερική φόρτωση. Πατήστε «Προβολή Αγιολογίου» για φόρτωση του Μεγάλου Συναξαριστή.</p>
        <div id="synContainer"></div>
        <p class="live-note centered">Πηγή: <a href="https://www.synaxarion.gr/" target="_blank" rel="noopener noreferrer">Μέγας Συναξαριστής</a> (<a href="https://www.synaxarion.gr/gr/sxsaintsapp.aspx" target="_blank" rel="noopener noreferrer">επίσημο εργαλείο ενσωμάτωσης</a>). Προβάλλεται σε απομονωμένο <code>sandbox</code> iframe χωρίς πρόσβαση στο παρόν έγγραφο. Για το Παλαιό (Ιουλιανό) εορτολόγιο μεταβείτε στο <a href="{esc(rel(syn_route, 'imerologio/index.html'))}">Διπλό Ημερολόγιο</a>.</p>

        <div class="subsection-heading"><h2>Πνευματικός Άτλαντας Αγίου Όρους (Τεκμηριωμένες Συσχετίσεις)</h2></div>
        <p class="live-note" style="margin-bottom:0.85rem">Αγιορείτες Άγιοι, Ιερές Μονές όπου ασκήτευσαν και απευθείας σύνδεση με το ημερολόγιο μνήμης τους.</p>
        <div class="hub-grid" id="atlasEntities"></div>
        <div class="subsection-heading"><h2>Αγιορείτικες &amp; Επίσημες Πηγές Βίων Αγίων</h2></div>
        <div class="hub-grid">
            <article class="hub-card">
                <span class="hub-card-kicker">Ιερά Κοινότης Αγίου Όρους</span>
                <h3><a href="https://www.mountathos.org/el-GR/Athonikos-Leimon.aspx" target="_blank" rel="noopener noreferrer">Αθωνικός Λειμών</a></h3>
                <p>Αγιορείτικα συναξάρια, βίοι Αγίων, υμνογραφία, ευχές και ακολουθίες από την Αθωνική Ψηφιακή Κιβωτό.</p>
                <a class="hub-card-link" href="https://www.mountathos.org/el-GR/Athonikos-Leimon.aspx" target="_blank" rel="noopener noreferrer">Μετάβαση →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Επίσημο Πορτάλ</span>
                <h3><a href="https://www.saint.gr/" target="_blank" rel="noopener noreferrer">Ορθόδοξος Συναξαριστής</a></h3>
                <p>Αλφαβητικό και ημερολογιακό ελληνικό εορτολόγιο Αγίων και βίων.</p>
                <a class="hub-card-link" href="https://www.saint.gr/" target="_blank" rel="noopener noreferrer">Μετάβαση →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Αρχιεπισκοπή Αμερικής</span>
                <h3><a href="https://www.goarch.org/chapel" target="_blank" rel="noopener noreferrer">Ψηφιακό Παρεκκλήσιο</a></h3>
                <p>Ημερήσια αγιολογικά και λειτουργικά αναγνώσματα.</p>
                <a class="hub-card-link" href="https://www.goarch.org/chapel" target="_blank" rel="noopener noreferrer">Μετάβαση →</a>
            </article>
        </div>
    </div></section>'''
    write_page(
        syn_route,
        'Συναξάρι & Ελληνικό Αγιολόγιο',
        'Συναξάρι ημέρας και βίοι Αγίων (Μέγας Συναξαριστής σε ασφαλές sandbox, Αθωνικός Λειμών, Ορθόδοξος Συναξαριστής).',
        syn_body,
        group=cal_route,
        parent=(cal_route, 'Εκκλησιαστικό Ημερολόγιο'),
        extra_scripts=live_scripts(syn_route),
    )

    per_route = 'perihgiseis/index.html'
    per_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Ψηφιακό Άγιον Όρος', 'Αθωνική Ψηφιακή Κιβωτός & Εικονικές Περιηγήσεις', 'Σύνδεση με το επίσημο ψηφιακό αρχείο της Ιεράς Κοινότητας (~2,2 εκατ. τεκμήρια), τις διαδραστικές περιηγήσεις Μονών, τα Αθωνικά Μονοπάτια και τους χάρτες μας.')}
        <div class="hub-grid">
            <article class="hub-card">
                <span class="hub-card-kicker">Ιερά Κοινότης</span>
                <h2><a href="https://www.mountathos.org/el-GR/Proskinitaria/Psifiaka-Proskynitaria.aspx" target="_blank" rel="noopener noreferrer">Ψηφιακά Προσκυνητάρια</a></h2>
                <p>Εικονικές περιηγήσεις σε Πρωτάτο, Βατοπέδι, Διονυσίου, Παντοκράτορος, Καρακάλλου, Αγίου Παύλου, Ξενοφώντος, χειρόγραφα κ.ά.</p>
                <a class="hub-card-link" href="https://www.mountathos.org/el-GR/Proskinitaria/Psifiaka-Proskynitaria.aspx" target="_blank" rel="noopener noreferrer">Επίσκεψη →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Γεωχωρική Εφαρμογή</span>
                <h2><a href="https://proskynitaria1.mountathos.org/AO3D_devel/el/" target="_blank" rel="noopener noreferrer">Διαδραστικά Αθωνικά Μονοπάτια</a></h2>
                <p>Επίσημη τρισδιάστατη απεικόνιση μονοπατιών και διαδρομών (Ιερά Κοινότης).</p>
                <a class="hub-card-link" href="https://proskynitaria1.mountathos.org/AO3D_devel/el/" target="_blank" rel="noopener noreferrer">Άνοιγμα →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Ψηφιακές Συλλογές</span>
                <h2><a href="https://www.mountathos.org/el-GR/sylloges.aspx" target="_blank" rel="noopener noreferrer">Αθωνική Ψηφιακή Κιβωτός</a></h2>
                <p>Χειρόγραφα, ιστορικά έγγραφα, παλαιά βιβλία, αγιογραφίες και κειμήλια.</p>
                <a class="hub-card-link" href="https://www.mountathos.org/el-GR/sylloges.aspx" target="_blank" rel="noopener noreferrer">Άνοιγμα →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Τοπικό Αρχείο μας</span>
                <h2><a href="{esc(rel(per_route, 'odoiporiko/xartes/index.html'))}">7 Χάρτες Αγίου Όρους</a></h2>
                <p>Πλήρης προβολή των ιστορικών και γεωγραφικών χαρτών της χερσονήσου και της Ερήμου.</p>
                <a class="hub-card-link" href="{esc(rel(per_route, 'odoiporiko/xartes/index.html'))}">Προβολή →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Τοπικό Αρχείο μας</span>
                <h2><a href="{esc(rel(per_route, 'odoiporiko/fysi/index.html'))}">459 Φωτογραφίες Μονών &amp; Φύσης</a></h2>
                <p>Φωτογραφικό αρχείο προσκυνηματικών διαδρομών της συντροφιάς μας.</p>
                <a class="hub-card-link" href="{esc(rel(per_route, 'odoiporiko/fysi/index.html'))}">Προβολή →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Επικοινωνία</span>
                <h2><a href="{esc(rel(per_route, 'mones/index.html'))}">20 Μονές &amp; 6 Σκήτες</a></h2>
                <p>Τηλέφωνα, email και σύνδεση κάθε καθιδρύματος με τον Οδηγό Προσκυνητή.</p>
                <a class="hub-card-link" href="{esc(rel(per_route, 'mones/index.html'))}">Κατάλογος →</a>
            </article>
        </div>
    </div></section>'''
    write_page(
        per_route,
        'Ψηφιακή Κιβωτός & Εικονικές Περιηγήσεις',
        'Σύνδεση με την Αθωνική Ψηφιακή Κιβωτό, τον Αθωνικό Λειμώνα, τα Ψηφιακά Προσκυνητάρια, τα Αθωνικά Μονοπάτια και τους χάρτες μας.',
        per_body,
        group='odoiporiko/index.html',
        parent=('odoiporiko/index.html', 'Αγιορείτικο Οδοιπορικό'),
    )

    kyk_route = 'imerologio/kyklos/index.html'
    kyk_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Εκκλησιαστικό Ημερολόγιο', 'Ο Εκκλησιαστικός Κύκλος του Έτους', 'Δυναμική απεικόνιση όλων των περιόδων του ορθόδοξου λειτουργικού έτους (1925–2099) βάσει Πασχαλίου και Ιουλιανού/Νέου ημερολογίου.')}
        <div class="cal-toolbar" style="justify-content:center">
            <label for="cycleYearInput" class="muted-sub">Έτος:</label>
            <input type="number" id="cycleYearInput" class="cal-date-input" min="1925" max="2099" style="width:110px">
            <label for="cycleCalSelect" class="sr-only">Ημερολόγιο</label>
            <select id="cycleCalSelect" class="cal-select">
                <option value="old" selected>Παλαιό · Ιουλιανό (Αγιορείτικο)</option>
                <option value="new">Νέο · Εκκλησιαστικό (Ελλάδος)</option>
                <option value="both">Και τα δύο (Παλαιό &amp; Νέο μαζί)</option>
            </select>
        </div>
        <div class="hub-grid" id="cycleGrid" data-cal-href="{esc(rel(kyk_route, cal_route))}"></div>

        <div class="sim-box">
            <h2 class="section-title" style="font-size:1.35rem">Μετατροπέας Παλαιάς ↔ Νέας Ημερομηνίας (1925–2099)</h2>
            <div class="dual-cal-grid" style="margin-top:0.85rem">
                <div class="clock-card">
                    <label for="convCivilInput" class="muted-sub">Από Νέα (πολιτική) ημερομηνία:</label>
                    <div style="margin-top:0.45rem"><input type="date" id="convCivilInput" class="cal-date-input" min="1925-01-01" max="2099-12-31"></div>
                    <p class="fast-main" id="convOldOut" style="margin-top:0.65rem"></p>
                </div>
                <div class="clock-card">
                    <label for="convOldInput" class="muted-sub">Από Παλαιά (Ιουλιανή) ημερομηνία:</label>
                    <div style="margin-top:0.45rem"><input type="date" id="convOldInput" class="cal-date-input" min="1925-01-01" max="2099-12-31"></div>
                    <p class="fast-main" id="convCivilOut" style="margin-top:0.65rem"></p>
                </div>
            </div>
        </div>
    </div></section>'''
    write_page(
        kyk_route,
        'Εκκλησιαστικός Κύκλος του Έτους',
        'Ορθόδοξος εκκλησιαστικός κύκλος έτους (Τριώδιο, Μεγάλη Τεσσαρακοστή, Πεντηκοστάριο, νηστείες) και μετατροπέας Παλαιού/Νέου ημερολογίου.',
        kyk_body,
        group=cal_route,
        parent=(cal_route, 'Εκκλησιαστικό Ημερολόγιο'),
        extra_scripts=live_scripts(kyk_route),
    )

    pr_route = 'proskynima/index.html'
    mon_checks_html = ''.join(
        f'<label><input type="checkbox" data-plan-id="moni-{i:02d}" data-plan-moni="{esc(m["name"])}"><span>{esc(m["rank"])}. {esc(m["name"])} · <a href="{esc(rel(pr_route, f"mones/moni-{i:02d}/index.html"))}">Στοιχεία</a></span></label>'
        for i, m in enumerate(DATA['monasteries'], 1)
    )
    sk_checks_html = ''.join(
        f'<label><input type="checkbox" data-plan-id="skiti-{i:02d}" data-plan-moni="{esc(s["name"])}"><span>{esc(s["name"])} · <a href="{esc(rel(pr_route, f"mones/skiti-{i:02d}/index.html"))}">Στοιχεία</a></span></label>'
        for i, s in enumerate(DATA['sketes'], 1)
    )
    pr_body = f'''
    <section class="page-section"><div class="wrap" id="pilgrimPlanner">
        {page_intro('Οδηγός Προσκυνητή', 'Προσωπικός Σχεδιαστής Προσκυνήματος & Μετακινήσεων', 'Οργανώστε τις ημερομηνίες, τις Μονές και τα πρακτικά βήματα προετοιμασίας (απαιτείται σύνδεση με Google· τα στοιχεία μένουν τοπικά στη συσκευή σας, εκτός αν ενεργοποιήσετε προαιρετικά τον συγχρονισμό cloud, ενώ οι ιδιωτικές σημειώσεις μένουν αυστηρά τοπικές).')}
        <div class="planner-card">
            <div class="bm-form-row">
                <div><label for="planArrival" class="muted-sub">Άφιξη</label><br><input type="date" id="planArrival" min="1925-01-01" max="2099-12-31"></div>
                <div><label for="planDeparture" class="muted-sub">Αναχώρηση</label><br><input type="date" id="planDeparture" min="1925-01-01" max="2099-12-31"></div>
            </div>
            <p class="fast-main" id="planSummary" style="margin-top:0.85rem" role="status"></p>
            <div class="hero-cta-row" style="justify-content:flex-start;margin-top:0.85rem">
                <button type="button" class="control-btn" id="planPrintBtn">Εκτύπωση σχεδίου</button>
                <button type="button" class="control-btn" id="planIcsBtn">Προσθήκη στο Ημερολόγιο Κινητού</button>
                <button type="button" class="control-btn" id="planResetBtn">Επαναφορά προεπιλογών</button>
                <button type="button" class="control-btn" id="planClearBtn">Καθαρισμός τοπικών στοιχείων</button>
            </div>
            <div style="margin-top:1rem;padding-top:0.85rem;border-top:1px solid var(--color-border)">
                <h3 class="subsection-heading" style="margin-top:0">Μοιραστείτε το Πρόγραμμα με τη Συντροφιά σας</h3>
                <p class="live-note">Μοιράζεται μόνο τις δημόσιες Μονές και τις ημερομηνίες — ποτέ ονόματα, προσωπικές σημειώσεις, κρατήσεις ή GPS.</p>
                <label class="news-source-chk" style="margin-top:0.4rem"><input type="checkbox" id="planShareExcludeChecks"><span>Εξαίρεση λίστας προετοιμασίας (μόνο Μονές &amp; ημερομηνίες)</span></label>
                <div class="hero-cta-row" style="justify-content:flex-start;margin-top:0.55rem">
                    <button type="button" class="icon-btn icon-btn-labeled" id="planShareCopyBtn">{ico_svg('copy', 18)}<span>Αντιγραφή Περίληψης</span></button>
                    <button type="button" class="icon-btn icon-btn-labeled" id="planShareQrBtn">{ico_svg('share-2', 18)}<span>Σύνδεσμος &amp; QR Συντροφιάς</span></button>
                </div>
                <p class="live-note" id="planShareStatus" role="status" style="margin-top:0.45rem"></p>
                <div id="planSharePreview" style="margin-top:0.6rem"></div>
            </div>
        </div>

        <div class="planner-card">
            <h2 class="section-title" style="font-size:1.3rem">Η Ημέρα που θα Επισκεφθώ τον Άθωνα</h2>
            <p class="live-note centered">Αυτόματη αντιστοίχιση πολιτικής–παλαιάς ημερομηνίας, ωρών ανατολής/δύσης, νηστείας και εορτών (Orthocal Παλαιό · σελιδοποίηση ανά 14 ημέρες).</p>
            <div class="cal-toolbar" id="planPager" style="justify-content:center;margin-top:0.5rem"></div>
            <div class="hub-grid" id="planDailyPreview" style="margin-top:0.85rem"></div>
        </div>

        <div class="planner-card" id="offlinePackBox">
            <h2 class="section-title" style="font-size:1.3rem">Προετοιμασία Προσκυνήματος Εκτός Σύνδεσης</h2>
            <p class="live-note" id="offlinePackStatus" role="status"></p>
            <div class="hero-cta-row" style="justify-content:flex-start;margin-top:0.75rem">
                <button type="button" class="btn-ecclesiastical" id="offlinePackSaveBtn">Αποθήκευση για το προσκύνημά μου</button>
                <button type="button" class="control-btn" id="offlinePackClearBtn">Καθαρισμός offline πακέτου</button>
            </div>
            <div id="offlineFieldCard" style="margin-top:1rem"></div>
        </div>

        <div class="planner-card">
            <h2 class="section-title" style="font-size:1.3rem">Μονές που Ακολουθώ</h2>
            <div class="hub-grid" id="followedMonasteriesBox" style="margin-top:0.75rem"></div>
        </div>

        <div class="planner-card">
            <h2 class="section-title" style="font-size:1.3rem">Λίστα Προετοιμασίας</h2>
            <div class="planner-checks">
                <label><input type="checkbox" data-plan-check="diamonitirio"><span>Αίτηση Διαμονητηρίου (Γραφείο Προσκυνητών)</span></label>
                <label><input type="checkbox" data-plan-check="id"><span>Έγκυρη Ταυτότητα ή Διαβατήριο</span></label>
                <label><input type="checkbox" data-plan-check="ferry"><span>Έλεγχος &amp; κράτηση πλοίου (Ουρανούπολη / Ιερισσός)</span></label>
                <label><input type="checkbox" data-plan-check="hosts"><span>Τηλεφωνική επιβεβαίωση φιλοξενίας στα αρχονταρίκια</span></label>
                <label><input type="checkbox" data-plan-check="attire"><span>Κατάλληλη σεμνή ενδυμασία προσκυνητή</span></label>
                <label><input type="checkbox" data-plan-check="weather"><span>Έλεγχος καιρού &amp; θαλασσίων συνθηκών</span></label>
            </div>
        </div>

        <div class="planner-card">
            <h2 class="section-title" style="font-size:1.3rem">Επιλογή Ιερών Μονών &amp; Σκητών</h2>
            <div class="planner-moni-grid">{mon_checks_html}{sk_checks_html}</div>
        </div>

        <div class="hub-grid" style="margin-top:1.5rem">
            <article class="hub-card">
                <span class="hub-card-kicker">Επίσημες Οδηγίες</span>
                <h3><a href="https://www.agioritikiestia.gr/index.php/el/grafeio-proskinitwn" target="_blank" rel="noopener noreferrer">Γραφείο Προσκυνητών (Αγιορειτική Εστία)</a></h3>
                <p>Πληροφορίες για την έκδοση Διαμονητηρίου. (<a href="https://www.athoszone.com/odigies-gia-proskynites/" target="_blank" rel="noopener noreferrer">Οδηγίες προσκυνητών</a>)</p>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Ακτοπλοΐα</span>
                <h3><a href="https://www.agioreitikes-grammes.com/" target="_blank" rel="noopener noreferrer">Αγιορείτικες Γραμμές</a></h3>
                <p>Επίσημα δρομολόγια από Ουρανούπολη (δυτική ακτή / Δάφνη) και Ιερισσό (ανατολική ακτή) (επιβεβαιώνετε πάντα αυθημερόν). <a href="{esc(rel(pr_route, 'kairos/index.html'))}">Πρόγνωση καιρού →</a></p>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Πεζοπορικές Διαδρομές &amp; GPX</span>
                <h3><a href="https://www.athosfriends.org/following_the_footpaths/" target="_blank" rel="noopener noreferrer">Φίλοι του Αγίου Όρους (FoMA)</a></h3>
                <p>Περιγραφές μονοπατιών και αρχεία GPX (<a href="https://filathonites.org/path-information/" target="_blank" rel="noopener noreferrer">Filathonites</a>). Η βατότητα ελέγχεται επιτόπου.</p>
            </article>
        </div>

        <div id="thematicPilgrimagesApp" class="personal-app-panel"></div>

        <div id="pilgrimageReadinessApp" class="personal-app-panel"></div>
    </div></section>'''
    write_page(
        pr_route,
        'Προσωπικός Σχεδιαστής Προσκυνήματος',
        'Προσωπικός σχεδιαστής επίσκεψης στο Άγιον Όρος (με σύνδεση Google, τοπική αποθήκευση & προαιρετικό συγχρονισμό cloud): ημερομηνίες, Μονές, checklist Διαμονητηρίου, ακτοπλοΐα και μονοπάτια.',
        pr_body,
        group=odigos_route,
        parent=(odigos_route, 'Οδηγός Προσκυνητή'),
        extra_scripts=live_scripts(pr_route, with_news=True, with_search=True),
    )

    ana_route = 'analogio/index.html'
    ana_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Ψηφιακό Αναλόγιο', 'Ιερές Ακολουθίες & Λειτουργική Βιβλιοθήκη', 'Οργανωμένη πρόσβαση στις κύριες Ιερές Ακολουθίες, τα ημερήσια αναγνώσματα και την παραδοσιακή βυζαντινή υμνολογία.')}
        {shared_date_bar_html(ana_route)}
        <div class="planner-card" id="analogionDynamicApp" style="margin-bottom:1.5rem">
            <h2 class="section-title" style="font-size:1.3rem">Ημερήσιο Ψηφιακό Αναλόγιο &amp; Τρόπος Ανάγνωσης</h2>
            <p class="live-note">Φόρτωση εορτών, αναγνωσμάτων και ρυθμίσεων ανάγνωσης…</p>
        </div>
        <div class="hub-grid">
            <article class="hub-card">
                <span class="hub-card-kicker">Εσπερινός · Όρθρος · Θ. Λειτουργία</span>
                <h2><a href="https://www.goarch.org/chapel/dcs" target="_blank" rel="noopener noreferrer">Ψηφιακό Αναλόγιο (Αρχιεπισκοπή Αμερικής)</a></h2>
                <p>Λειτουργικά κείμενα, ακολουθίες ανά ημέρα, παρτιτούρες και ηχογραφήσεις. (Νέο ημερολόγιο.)</p>
                <a class="hub-card-link" href="https://dcs.goarch.org/goa/dcs/blank.html" target="_blank" rel="noopener noreferrer">Άνοιγμα Ψηφιακού Αναλογίου →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Αθωνική Κιβωτός</span>
                <h2><a href="https://www.mountathos.org/el-GR/Athonikos-Leimon.aspx" target="_blank" rel="noopener noreferrer">Υμνολογικά &amp; Παρακλήσεις</a></h2>
                <p>Ευχές, παρακλητικοί κανόνες, Χαιρετισμοί, απολυτίκια και συναξάρια από το επίσημο έργο της Ιεράς Κοινότητας.</p>
                <a class="hub-card-link" href="https://www.mountathos.org/el-GR/Athonikos-Leimon.aspx" target="_blank" rel="noopener noreferrer">Επίσκεψη →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Βυζαντινή Μουσική</span>
                <h2><a href="https://analogion.com/site/html/Library.html" target="_blank" rel="noopener noreferrer">Βιβλιοθήκη Βυζαντινής Μουσικής (Analogion)</a></h2>
                <p>Βιβλιογραφική συλλογή βυζαντινών μουσικών κειμένων και ηχογραφήσεων.</p>
                <a class="hub-card-link" href="https://analogion.com/site/html/Library.html" target="_blank" rel="noopener noreferrer">Άνοιγμα →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Επιτόπια Ακρόαση</span>
                <h2><a href="{esc(rel(ana_route, 'ymnologia/index.html'))}">Ἐξομολογεῖσθε τῷ Κυρίῳ</a></h2>
                <p>Ψαλμὸς ρλε΄ (135ος) στον ιστότοπό μας, κατόπιν επιλογής ακροατή.</p>
                <a class="hub-card-link" href="{esc(rel(ana_route, 'ymnologia/index.html'))}">Ακρόαση →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Περικοπές Ημέρας</span>
                <h2><a href="{esc(rel(ana_route, 'imerologio/anagnosmata/index.html'))}">Απόστολος &amp; Ευαγγέλιο</a></h2>
                <p>Ημερήσια αναγνώσματα σε Παλαιό και Νέο ημερολόγιο.</p>
                <a class="hub-card-link" href="{esc(rel(ana_route, 'imerologio/anagnosmata/index.html'))}">Προβολή →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Καινή Διαθήκη 1904</span>
                <h2><a href="https://www.ebible.org/find/details.php?id=grcbyz" target="_blank" rel="noopener noreferrer">Πατριαρχικό Κείμενο Καινής Διαθήκης</a></h2>
                <p>Ψηφιακή έκδοση 1904 δημόσιου κτήματος (<a href="https://github.com/byztxt/greektext-antoniades" target="_blank" rel="noopener noreferrer">GitHub corpus</a>).</p>
                <a class="hub-card-link" href="https://www.ebible.org/find/details.php?id=grcbyz" target="_blank" rel="noopener noreferrer">Ανάγνωση →</a>
            </article>
        </div>
    </div></section>'''
    write_page(
        ana_route,
        'Ψηφιακό Αναλόγιο',
        'Ψηφιακό αναλόγιο για Εσπερινό, Όρθρο, Θεία Λειτουργία, Digital Chant Stand, Αθωνικό Λειμώνα και Πατριαρχική Καινή Διαθήκη.',
        ana_body,
        group=ana_route,
        include_player=True,
        extra_scripts=live_scripts(ana_route),
    )

    agn_route = 'anagnostirio/index.html'
    agn_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Προσωπικός Χώρος', 'Προσωπικό Πνευματικό Αναγνωστήριο', 'Αποθηκεύστε αγαπημένους Αγίους, περικοπές, Μονές ή το σημείο ανάγνωσής σας (απαιτείται σύνδεση με Google· μένουν τοπικά στη συσκευή σας εκτός αν ενεργοποιήσετε προαιρετικά τον συγχρονισμό cloud, ενώ οι προσωπικές σημειώσεις μένουν αυστηρά τοπικές).')}
        <div class="bm-form">
            <h2 class="section-title" style="font-size:1.3rem">Η Προσωπική μου Βιβλιοθήκη</h2>
            <div class="bm-form-row">
                <input type="text" id="bmTitle" placeholder="Τίτλος (π.χ. Άγιος Αθανάσιος Αθωνίτης / Κατά Ιωάννην α΄)">
                <select id="bmCategory">
                    <option value="Άγιος / Συναξάρι">Άγιος / Συναξάρι</option>
                    <option value="Ανάγνωσμα">Ανάγνωσμα</option>
                    <option value="Πατερικό κείμενο">Πατερικό κείμενο</option>
                    <option value="Μονή / Σκήτη">Μονή / Σκήτη</option>
                    <option value="Ύμνος / Ψαλμός">Ύμνος / Ψαλμός</option>
                    <option value="Επικαιρότητα">Επικαιρότητα</option>
                    <option value="Αρχείο / Φωτογραφία">Αρχείο / Φωτογραφία</option>
                    <option value="Βιβλιογραφία">Βιβλιογραφία</option>
                    <option value="Σημείωση">Σημείωση</option>
                </select>
                <input type="url" id="bmUrl" placeholder="Προαιρετικός σύνδεσμος (https://... ή σχετική διαδρομή)">
                <input type="text" id="bmNote" placeholder="Προαιρετική σημείωση ή στίχος...">
                <button type="button" class="btn-ecclesiastical" id="bmAddBtn">Αποθήκευση στον λογαριασμό μου</button>
            </div>
            <div class="hero-cta-row" style="justify-content:flex-start;margin-top:0.85rem">
                <label class="sr-only" for="bmFilterCat">Φίλτρο κατηγορίας</label>
                <select id="bmFilterCat" class="cal-select">
                    <option value="all">Όλες οι κατηγορίες</option>
                    <option value="Ανάγνωσμα">Αναγνώσματα</option>
                    <option value="Πατερικό κείμενο">Πατερικά κείμενα</option>
                    <option value="Άγιος / Συναξάρι">Άγιοι / Συναξάρι</option>
                    <option value="Μονή / Σκήτη">Μονές / Σκήτες</option>
                    <option value="Ύμνος / Ψαλμός">Ύμνοι / Ψαλμοί</option>
                    <option value="Επικαιρότητα">Επικαιρότητα</option>
                    <option value="Βιβλιογραφία">Βιβλιογραφία</option>
                    <option value="Σημείωση">Σημειώσεις</option>
                </select>
                <button type="button" class="control-btn" id="bmClearBtn">Καθαρισμός τοπικών στοιχείων</button>
            </div>
            <p class="live-note" id="bmStatus" role="status" style="margin-top:0.55rem"></p>
        </div>
        <div class="hub-grid" id="bmList" style="margin-top:1.25rem"></div>

        <div class="planner-card" id="readingPathsBox" style="margin-top:1.75rem">
            <h2 class="section-title" style="font-size:1.35rem">Εκκλησιαστικές Διαδρομές Μελέτης (7, 15 &amp; 30 Ημερών)</h2>
            <p class="live-note centered">Προαιρετικά προγράμματα μελέτης (χωρίς βαθμολογίες ή πιεστικούς δείκτες). Απαιτείται σύνδεση με Google· η πρόοδος μένει τοπικά στη συσκευή σας, εκτός αν ενεργοποιήσετε προαιρετικά τον συγχρονισμό cloud.</p>
            <div class="cal-toolbar" style="justify-content:center;margin-top:0.75rem">
                <button type="button" class="control-btn" data-study-path="7d" aria-pressed="true">7 Ημέρες · Αγιορείτες Άγιοι</button>
                <button type="button" class="control-btn" data-study-path="15d" aria-pressed="false">15 Ημέρες · Ευαγγέλιο 1904</button>
                <button type="button" class="control-btn" data-study-path="30d" aria-pressed="false">30 Ημέρες · Ιερές Μονές &amp; Πατέρες</button>
            </div>
            <p class="live-note centered" id="readingPathStatus" role="status" style="margin-top:0.45rem"></p>
            <div class="hub-grid" id="readingPathSteps" style="margin-top:0.85rem"></div>
        </div>
    </div></section>'''
    write_page(
        agn_route,
        'Προσωπικό Πνευματικό Αναγνωστήριο',
        'Προσωπικό αναγνωστήριο (με σύνδεση Google, τοπική αποθήκευση & προαιρετικό συγχρονισμό ανάμεσα στις συσκευές σας, αυστηρά τοπικές σημειώσεις).',
        agn_body,
        group=agn_route,
        extra_scripts=live_scripts(agn_route),
    )

    viv_route = 'vivliothiki/index.html'
    viv_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Ψηφιακή Βιβλιοθήκη', 'Ελληνικά & Διεθνή Αθωνικά Αρχεία, Χειρόγραφα & Βιβλιογραφία', 'Αξιόπιστοι ψηφιακοί κατάλογοι πολιτιστικής τεκμηρίωσης για το Άγιον Όρος και ζωντανή επιστημονική αναζήτηση Crossref.')}

        <div class="bm-form" id="bibSearchBox" style="margin-bottom:1.5rem">
            <h2 class="section-title" style="font-size:1.3rem">Ζωντανή Αναζήτηση Βιβλιογραφίας</h2>
            <p class="live-note centered">Ανάκτηση ανοικτών βιβλιογραφικών μεταδεδομένων (τίτλος, συγγραφείς, έτος, DOI) — δεν συνιστά θεολογική έγκριση περιεχομένου.</p>
            <div class="bm-form-row">
                <input type="search" id="bibQuery" value="Άγιον Όρος" placeholder="Όρος αναζήτησης (π.χ. Άγιον Όρος, Μεγίστη Λαύρα, Βατοπέδι)...">
                <button type="button" class="btn-ecclesiastical" id="bibSearchBtn">Αναζήτηση Βιβλιογραφίας</button>
            </div>
            <div class="cal-toolbar" style="justify-content:flex-start;margin-top:0.65rem">
                <button type="button" class="control-btn" data-bib-preset="Άγιον Όρος" data-bib-api="Mount Athos">Άγιον Όρος</button>
                <button type="button" class="control-btn" data-bib-preset="Μεγίστη Λαύρα" data-bib-api="Great Lavra Athos">Μεγίστη Λαύρα</button>
                <button type="button" class="control-btn" data-bib-preset="Βατοπέδι" data-bib-api="Vatopedi Athos">Βατοπέδι</button>
                <button type="button" class="control-btn" data-bib-preset="Αθωνικά Χειρόγραφα" data-bib-api="Byzantine manuscripts Athos">Αθωνικά Χειρόγραφα</button>
            </div>
            <p class="live-note" id="bibStatus" role="status"></p>
            <div class="hub-grid" id="bibResults" style="margin-top:0.75rem"></div>
        </div>

        <div class="hub-grid">
            <article class="hub-card">
                <span class="hub-card-kicker">Εθνικό Κέντρο Τεκμηρίωσης</span>
                <h2><a href="https://www.searchculture.gr/aggregator/portal/thematicCollections/agio_oros?language=el" target="_blank" rel="noopener noreferrer">Η Αθέατη Πολιτεία</a></h2>
                <p>Θεματική ψηφιακή έκθεση του ΕΚΤ με ιστορικές φωτογραφίες, σχέδια και χειρόγραφα του Αγίου Όρους.</p>
                <a class="hub-card-link" href="https://www.searchculture.gr/aggregator/portal/thematicCollections/agio_oros?language=el" target="_blank" rel="noopener noreferrer">Επίσκεψη →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Εθνική Τεκμηρίωση</span>
                <h2><a href="https://www.openarchives.gr/" target="_blank" rel="noopener noreferrer">Ανοικτά Ελληνικά Αρχεία</a></h2>
                <p>Επιστημονικές δημοσιεύσεις, ιστορικές και αρχαιολογικές μελέτες για τον Άθωνα.</p>
                <a class="hub-card-link" href="https://www.openarchives.gr/" target="_blank" rel="noopener noreferrer">Αναζήτηση →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Πανεπιστήμιο Πρίνστον</span>
                <h2><a href="https://athoslegacy.project.princeton.edu/32-2/princeton-university-library/" target="_blank" rel="noopener noreferrer">Αθωνικό Αρχείο Πρίνστον</a></h2>
                <p>Ιστορικό φωτογραφικό υλικό, χάρτες και αρχειακές συλλογές σχετικές με το Άγιον Όρος.</p>
                <a class="hub-card-link" href="https://athoslegacy.project.princeton.edu/32-2/princeton-university-library/" target="_blank" rel="noopener noreferrer">Άνοιγμα →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Εθνική Βιβλιοθήκη</span>
                <h2><a href="https://digitalcollections.nlg.gr/nlg-repo/dl/el/open-data.html" target="_blank" rel="noopener noreferrer">Εθνική Βιβλιοθήκη της Ελλάδος</a></h2>
                <p>Ψηφιακές συλλογές χειρογράφων, παλαιών εντύπων και ανοιχτά δεδομένα.</p>
                <a class="hub-card-link" href="https://digitalcollections.nlg.gr/nlg-repo/dl/el/open-data.html" target="_blank" rel="noopener noreferrer">Μετάβαση →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Βιβλιοθήκη του Κογκρέσου · Χειρόγραφα Άθωνα</span>
                <h2><a href="https://www.loc.gov/collections/manuscripts-from-the-monasteries-of-mount-athos/" target="_blank" rel="noopener noreferrer">Επιλεγμένα Τεκμήρια Χειρογράφων</a></h2>
                <p><a href="https://www.loc.gov/item/00271051499-ma/" target="_blank" rel="noopener noreferrer">Λαύρας Ω.141 (1328)</a> · <a href="https://www.loc.gov/item/00271050495-ma/" target="_blank" rel="noopener noreferrer">Ιβήρων 354</a> · <a href="https://www.loc.gov/item/00271052017-ma/" target="_blank" rel="noopener noreferrer">Βατοπαιδίου 600</a> · <a href="https://www.loc.gov/item/00271051360-ma/" target="_blank" rel="noopener noreferrer">Λαύρας Γ.72</a>.</p>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Εκδηλώσεις · Αγιορειτική Εστία</span>
                <h2><a href="https://www.agioritikiestia.gr/el/9ergastirio" target="_blank" rel="noopener noreferrer">9ο Διεθνές Επιστημονικό Εργαστήριο</a></h2>
                <p>4–6 Δεκεμβρίου 2026, Μουσείο Βυζαντινού Πολιτισμού Θεσσαλονίκης. (<a href="https://www.agioritikiestia.gr/el/nea" target="_blank" rel="noopener noreferrer">Όλα τα νέα →</a>)</p>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Τοπικό Αρχείο μας</span>
                <h2><a href="{esc(rel(viv_route, 'perihgiseis/index.html'))}">Κιβωτός &amp; 577 Τεκμήρια Αρχείου (Φωτογραφίες, Αγιογραφίες &amp; Χάρτες)</a></h2>
                <p>Σύνδεση με τις ψηφιακές περιηγήσεις της Ιεράς Κοινότητας και το οδοιπορικό της συντροφιάς μας.</p>
                <a class="hub-card-link" href="{esc(rel(viv_route, 'odoiporiko/index.html'))}">Εξερεύνηση →</a>
            </article>
        </div>
    </div></section>'''
    write_page(
        viv_route,
        'Ψηφιακή Βιβλιοθήκη & Πολιτιστικά Αρχεία',
        'Σύνδεση με SearchCulture Η Αθέατη Πολιτεία, Crossref βιβλιογραφία, Library of Congress χειρόγραφα, OpenArchives, Princeton Legacy και Εθνική Βιβλιοθήκη.',
        viv_body,
        group=viv_route,
        extra_scripts=live_scripts(viv_route),
    )

    pig_route = 'piges/index.html'
    pig_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Διαφάνεια & Ακρίβεια', 'Κέντρο Αξιοπιστίας Πηγών & Δεδομένων', 'Κάθε εξωτερικό δεδομένο συνοδεύεται από την πηγή του, το ημερολόγιο που ακολουθεί και τους πραγματικούς περιορισμούς του.')}
        <div class="reading-card" style="max-width:900px;text-align:left">
            <ul class="chronicle-list">
                <li><span>Εορτολόγιο, Αναγνώσματα &amp; Νηστεία</span><span class="chronicle-value">Τοπικό Ελληνικό Εορτολόγιο (ODbL-1.0), Orthocal &amp; OCMA (Παλαιό/Νέο)</span></li>
                <li><span>Πατερικές Παραπομπές (Καινή Διαθήκη)</span><span class="chronicle-value">Πατερικό Αρχείο Κειμένων (BBAW, CC BY 4.0 · 13.550+ παραπομπές)</span></li>
                <li><span>Ελληνικός Συναξαριστής Ημέρας</span><span class="chronicle-value">Μέγας Συναξαριστής (synaxarion.gr · απομονωμένο πλαίσιο)</span></li>
                <li><span>Βυζαντινή &amp; Αγιορείτικη Ώρα</span><span class="chronicle-value">Αστρονομικοί υπολογισμοί SunCalc (40.1583°Β, 24.3267°Α)</span></li>
                <li><span>Καιρός &amp; Θάλασσα Άθωνα</span><span class="chronicle-value">Μετεωρολογική &amp; Θαλάσσια Πρόγνωση Open-Meteo (CC BY 4.0)</span></li>
                <li><span>Ακαδημαϊκή Βιβλιογραφία</span><span class="chronicle-value">Βιβλιογραφικό Αρχείο Crossref (ανοικτά μεταδεδομένα DOI)</span></li>
                <li><span>Αγιορείτικα Τεκμήρια &amp; Προσκυνητάρια</span><span class="chronicle-value">Αθωνική Ψηφιακή Κιβωτός &amp; Αθωνικός Λειμών</span></li>
                <li><span>Λειτουργικά &amp; Πατριαρχικό Κείμενο</span><span class="chronicle-value">Ψηφιακό Αναλόγιο (Αρχιεπισκοπή Αμερικής) &amp; Πατριαρχική Έκδοση 1904</span></li>
            </ul>
            <p class="fast-main" style="margin-top:1.1rem">Κανόνας Ελληνορθόδοξης Παράδοσης:</p>
            <p class="live-note">Η ιστοσελίδα ακολουθεί πιστά την Ελληνορθόδοξη και Αγιορείτικη εκκλησιαστική παράδοση (Οικουμενικό Πατριαρχείο, Εκκλησία της Ελλάδος, Ιερά Κοινότης Αγίου Όρους), χρησιμοποιώντας το Πατριαρχικό Κείμενο Καινής Διαθήκης του 1904 και έγκριτες ελληνικές πηγές (Αποστολική Διακονία, Μέγας Συναξαριστής, Ψηφιακό Αναλόγιο GOARCH, Αθωνική Κιβωτός). Αποκλείονται κριτικές/ετερόδοξες εκδόσεις Γραφής και σχισματικές ομάδες.</p>
            <p class="fast-main" style="margin-top:1.1rem">Ανοικτά αρχεία δεδομένων (Read-Only):</p>
            <p class="live-note"><a href="{esc(rel(pig_route, 'data/monasteries.json'))}">data/monasteries.json</a> · <a href="{esc(rel(pig_route, 'data/sources.json'))}">data/sources.json</a> · <a href="{esc(rel(pig_route, 'data/relationships.json'))}">data/relationships.json</a> · <a href="{esc(rel(pig_route, 'aporrito/index.html'))}">Πολιτική Απορρήτου</a></p>
            <p class="live-note" style="margin-top:0.75rem">Τα δυναμικά δεδομένα δεν αντικαθιστούν το ιδιαίτερο Τυπικό κάθε Ιεράς Μονής ούτε την πνευματική καθοδήγηση. Εάν εντοπίσετε απόκλιση ή πρόβλημα φόρτωσης, ειδοποιήστε μας στο <a href="mailto:fyleas@yahoo.com">fyleas@yahoo.com</a>.</p>
        </div>
        <div class="planner-card" id="pigesHealthBox" style="max-width:900px;margin:1.5rem auto 0">
            <h2 class="section-title" style="font-size:1.3rem">Ζωντανή Κατάσταση Πηγών &amp; Ενημέρωσης (Read-Only)</h2>
            <p class="live-note" id="pigesFreshnessSummary" role="status">Έλεγχος τοπικών snapshot &amp; διεπαφών…</p>
            <div class="hub-grid" id="pigesHealthGrid" style="margin-top:0.75rem"></div>
        </div>
    </div></section>'''
    write_page(
        pig_route,
        'Κέντρο Αξιοπιστίας Πηγών',
        'Κατάλογος πηγών, ημερολογιακών παραδόσεων, αδειών, ανοικτών αρχείων δεδομένων και περιορισμών όλων των ζωντανών λειτουργιών.',
        pig_body,
        group=pig_route,
        extra_scripts=live_scripts(pig_route, with_news=True),
    )

    # 11. ΕΝΙΑΙΑ ΑΝΑΖΗΤΗΣΗ & ΠΕΡΙΕΧΟΜΕΝΑ (anazitisi/index.html)
    an_route = 'anazitisi/index.html'
    an_body = f'''
    <section class="page-section"><div class="wrap" id="unifiedSearchApp">
        {page_intro('Ενιαία Αναζήτηση', 'Αναζήτηση σε Όλο το Άγιον Όρος', 'Αναζητήστε Ιερές Μονές, Σκήτες, Άγιους & Εορτές, 577 τεκμήρια αρχείου (φωτογραφίες, αγιογραφίες & χάρτες), πνευματικούς λόγους, ειδήσεις και — προαιρετικά — επιστημονικούς καταλόγους.')}
        <div class="bm-form" style="max-width:920px;margin:0 auto 1.25rem">
            <div class="bm-form-row">
                <label for="unifiedSearchInput" class="sr-only">Ενιαία αναζήτηση</label>
                <input id="unifiedSearchInput" class="search-input" type="search" placeholder="π.χ. Άγιος Αθανάσιος, Μεγίστη Λαύρα, Βατοπέδι, χάρτες, βίντεο...">
                <button type="button" class="control-btn" id="unifiedExtBtn">Επέκταση σε Crossref &amp; OpenAlex</button>
            </div>
            <div class="cal-toolbar" style="justify-content:flex-start;margin-top:0.65rem">
                <button type="button" class="control-btn" data-search-cat="all" aria-pressed="true">Όλα</button>
                <button type="button" class="control-btn" data-search-cat="monasteries" aria-pressed="false">Μονές &amp; Σκήτες</button>
                <button type="button" class="control-btn" data-search-cat="feasts" aria-pressed="false">Άγιοι &amp; Εορτές</button>
                <button type="button" class="control-btn" data-search-cat="photos" aria-pressed="false">Φωτογραφίες &amp; Χάρτες</button>
                <button type="button" class="control-btn" data-search-cat="spiritual" aria-pressed="false">Λόγοι &amp; Βίντεο</button>
                <button type="button" class="control-btn" data-search-cat="glossary" aria-pressed="false">Λεξικό Άθωνα</button>
                <button type="button" class="control-btn" data-search-cat="news" aria-pressed="false">Επικαιρότητα</button>
                <button type="button" class="control-btn" data-search-cat="external" aria-pressed="false">Εξωτερικοί Κατάλογοι</button>
                <label class="news-source-chk"><input type="checkbox" id="unifiedExtCheck"><span>Συμπερίληψη εξωτερικής βιβλιογραφίας</span></label>
            </div>
            <div id="searchSmartPrompts" class="cal-toolbar" style="justify-content:flex-start;margin-top:0.5rem" aria-label="Έξυπνα παραδείγματα αναζήτησης"></div>
        </div>
        <p id="unifiedSearchStatus" class="status-line" style="max-width:920px;margin:0 auto 1.25rem" aria-live="polite"></p>
        <div id="unifiedSearchResults"></div>
    </div></section>'''
    write_page(
        an_route,
        'Ενιαία Αναζήτηση και Περιεχόμενα',
        'Ενιαία μηχανή αναζήτησης του Αγιορείτικου Προσκυνήματος (Μονές, Σκήτες, Εορτές, 577 τεκμήρια αρχείου: φωτογραφίες, αγιογραφίες & χάρτες, Νέα, Βιβλιογραφία).',
        an_body,
        group=an_route,
        extra_scripts=live_scripts(an_route, with_news=True, with_search=True),
    )

    # 11B. ΚΑΡΤΕΣ ΕΥΧΩΝ & ΚΟΙΝΟΠΟΙΗΣΗΣ (kartes/index.html)
    kart_route = 'kartes/index.html'
    kart_body = f'''
    <section class="page-section"><div class="wrap" id="cardGenApp">
        {page_intro('Κοινή Διάδοση & Ευχές', 'Δημιουργία Καρτών Εορτών & Ευχών', 'Δημιουργήστε επιτόπου κάρτες PNG (1080×1350 ή 1200×630) για Facebook, Viber & WhatsApp με αγιορείτικη αισθητική.')}
        <div class="content-grid">
            <div class="bm-form">
                <h2 class="section-title" style="font-size:1.25rem">Στοιχεία Κάρτας</h2>
                <div class="cal-toolbar" style="justify-content:flex-start;margin:0.5rem 0">
                    <button type="button" class="control-btn" data-card-preset data-card-title="Άγιος Νικόλαος ο Θαυματουργός" data-card-date="6 Δεκεμβρίου" data-card-wish="Χρόνια πολλά και ευλογημένα! Είθε ο Άγιος Νικόλαος να σκεπάζει εσάς και την οικογένειά σας.">Άγ. Νικόλαος</button>
                    <button type="button" class="control-btn" data-card-preset data-card-title="Καλή &amp; Ευλογημένη Σαρακοστή" data-card-date="Αγιορείτικο Τυπικό" data-card-wish="Καλό στάδιο και πνευματική καρποφορία.">Σαρακοστή</button>
                    <button type="button" class="control-btn" data-card-preset data-card-title="Χριστός Ανέστη!" data-card-date="Άγιον Πάσχα" data-card-wish="Αληθώς ανέστη ο Κύριος! Φως Χριστού φαίνει πάσι.">Πάσχα</button>
                </div>
                <div class="bm-form-row">
                    <input type="text" id="cgTitle" value="Άγιος Νικόλαος ο Θαυματουργός" placeholder="Τίτλος εορτής ή Αγίου">
                    <input type="text" id="cgDate" value="" placeholder="Ημερομηνία">
                    <input type="text" id="cgWish" value="Χρόνια πολλά και ευλογημένα!" placeholder="Ευχή ή σύντομο ρητό">
                    <select id="cgStyle" class="cal-select">
                        <option value="dark">Κατανυκτικό (Σκούρο &amp; Χρυσό)</option>
                        <option value="parchment">Περγαμηνή (Κρεμ &amp; Πορφυρό)</option>
                    </select>
                    <select id="cgFormat" class="cal-select">
                        <option value="1080x1350">Κάθετη Κάρτα (1080×1350 · Viber/WhatsApp/Stories)</option>
                        <option value="1200x630">Οριζόντια Κάρτα (1200×630 · Facebook)</option>
                    </select>
                </div>
                <div class="hero-cta-row" style="justify-content:flex-start;margin-top:0.85rem">
                    <button type="button" class="btn-ecclesiastical" id="cgDownloadBtn">Λήψη Εικόνας PNG</button>
                    <button type="button" class="control-btn" id="cgShareBtn">Κοινοποίηση / Αντιγραφή Ευχής</button>
                </div>
                <p class="live-note" id="cgStatus" role="status" style="margin-top:0.5rem"></p>
            </div>
            <div class="info-card" style="text-align:center">
                <canvas id="shareCardCanvas" width="1080" height="1350" class="card-preview-canvas" aria-label="Προεπισκόπηση κάρτας ευχών"></canvas>
            </div>
        </div>
    </div></section>'''
    write_page(kart_route, 'Κάρτες Ευχών & Εορτών', 'Δημιουργία αγιορείτικων καρτών ευχών και ονομαστικών εορτών σε PNG για Facebook, Viber και WhatsApp.', kart_body, group=kart_route, extra_scripts=live_scripts(kart_route))

    # 11C. ΔΩΡΕΑΝ WIDGETS ΓΙΑ ΙΣΤΟΣΕΛΙΔΕΣ & ΕΝΟΡΙΕΣ (widgets/index.html)
    wid_route = 'widgets/index.html'
    wid_body = f'''
    <section class="page-section"><div class="wrap" id="widgetGenApp">
        {page_intro('Εργαλεία Διάδοσης', 'Δωρεάν Αγιορείτικα Widgets για Ιστοσελίδες', 'Ενορίες, εκκλησιαστικοί σύλλογοι και ορθόδοξα ιστολόγια μπορούν να ενσωματώσουν δωρεάν το ζωντανό Βυζαντινό Ρολόι και το Διπλό Εορτολόγιο χωρίς διαφημίσεις ή παρακολούθηση χρηστών.')}
        <div class="content-grid">
            <div class="bm-form">
                <h2 class="section-title" style="font-size:1.25rem">Παραμετροποίηση Widget</h2>
                <div class="bm-form-row">
                    <label for="wgKind" class="sr-only">Είδος widget</label>
                    <select id="wgKind" class="cal-select">
                        <option value="clock">Βυζαντινή &amp; Αγιορείτικη Ώρα (SunCalc)</option>
                        <option value="day">Διπλό Ημερολόγιο &amp; Εορτολόγιο Ημέρας</option>
                    </select>
                    <label for="wgTheme" class="sr-only">Εμφάνιση</label>
                    <select id="wgTheme" class="cal-select">
                        <option value="dark">Κατανυκτικό (Σκούρο &amp; Χρυσό)</option>
                        <option value="light">Περγαμηνή (Ανοικτόχρωμο)</option>
                    </select>
                    <label for="wgCal" class="sr-only">Ημερολόγιο</label>
                    <select id="wgCal" class="cal-select">
                        <option value="both">Παλαιό &amp; Νέο μαζί</option>
                        <option value="old">Μόνο Παλαιό (Αγιορείτικο)</option>
                        <option value="new">Μόνο Νέο (Ελλάδος)</option>
                    </select>
                </div>
                <label for="wgCodeOut" class="muted-sub" style="display:block;margin-top:0.85rem">Κώδικας HTML (iframe):</label>
                <textarea id="wgCodeOut" rows="4" readonly class="search-input" style="width:100%;font-family:monospace;font-size:0.84rem;margin-top:0.35rem"></textarea>
                <div class="hero-cta-row" style="justify-content:flex-start;margin-top:0.65rem">
                    <button type="button" class="btn-ecclesiastical" id="wgCopyBtn">Αντιγραφή Κώδικα iframe</button>
                </div>
                <p class="live-note" id="wgStatus" role="status" style="margin-top:0.45rem"></p>
                <p class="muted-sub" style="margin-top:0.65rem">Δωρεάν χρήση με τη διακριτική παραπομπή στο Αγιορείτικο Προσκύνημα (fyleas.github.io). Μηδενικά cookies, χωρίς αυτόματη αναπαραγωγή ήχου.</p>
            </div>
            <div class="info-card">
                <h3>Ζωντανή Προεπισκόπηση</h3>
                <iframe id="wgPreviewFrame" title="Προεπισκόπηση Widget" width="100%" height="190" loading="lazy" style="border:1px solid #d4b36c;border-radius:8px;margin-top:0.65rem"></iframe>
            </div>
        </div>
    </div></section>'''
    write_page(wid_route, 'Δωρεάν Αγιορείτικα Widgets', 'Ενσωματώστε δωρεάν το Βυζαντινό Ρολόι και το Διπλό Ορθόδοξο Εορτολόγιο στην ιστοσελίδα ή την ενορία σας.', wid_body, group=wid_route, extra_scripts=live_scripts(wid_route))

    # 11D. ΑΓΙΟΡΕΙΤΙΚΕΣ ΝΗΣΤΗΣΙΜΕΣ ΣΥΝΤΑΓΕΣ & ΕΒΔΟΜΑΔΙΑΙΟΣ ΣΧΕΔΙΑΣΤΗΣ (syntages/index.html)
    syn_rec_route = 'syntages/index.html'
    recipes_data = [
        ('ladera,aladora', 'Φασολάδα Αλάδωτη Μεγάλης Τεσσαρακοστής', 'Αλάδωτο · ξηροφαγία · ~55′', 'Κλασική μοναστηριακή σούπα με κρεμμύδι, σέλινο, καρότο, ντομάτα και ρίγανη χωρίς ελαιόλαδο για Τετάρτες, Παρασκευές και αυστηρές ημέρες νηστείας.', 'Φασόλια μέτρια, κρεμμύδι ψιλοκομμένο, σέλινο, καρότο, ντομάτα, δάφνη, αλάτι, πιπέρι.'),
        ('ladera', 'Μοναστηριακά Ρεβίθια Φούρνου (Γάστρα)', 'Κατάλυση οίνου & ελαίου · ~90′', 'Αργοψημένα ρεβίθια από το βράδυ στη γάστρα με ελαιόλαδο, δενδρολίβανο, λεμόνι και κρεμμύδια για Σαββατοκύριακα νηστείας.', 'Ρεβίθια, ελαιόλαδο, 2 κρεμμύδια, λεμόνι, δάφνη, δενδρολίβανο.'),
        ('ladera,aladora', 'Ταχινόσουπα Αγιορείτικη', 'Αλάδωτο · Τονωτικό · ~25′', 'Παραδοσιακό αγιορείτικο δυναμωτικό πιάτο με κριθαράκι ή ρύζι και ταχίνι με άφθονο λεμόνι.', 'Ταχίνι, λεμόνι, κριθαράκι ή ρύζι, αλάτι.'),
        ('fish', 'Μπακαλιάρος Πλακί Αγιορείτικος (Ευαγγελισμός / Βαΐων)', 'Κατάλυση ιχθύος · ~60′', 'Ψάρι στον φούρνο με πατάτες, σκόρδο, μαϊντανό, ντομάτα και παρθένο ελαιόλαδο για τις ημέρες κατάλυσης ιχθύος.', 'Μπακαλιάρος, πατάτες, ντομάτες, σκόρδο, μαϊντανός, ελαιόλαδο.'),
        ('fish', 'Αγιορείτικη Ψαρόσουπα Μοναστηριακή', 'Κατάλυση ιχθύος · ~50′', 'Ζεστή ψαρόσουπα με πετρόψαρα ή σκορπίνα, σέλινο, καρότα, πατάτες και λεμονάτο ζωμό με ελαιόλαδο.', 'Φρέσκα ψάρια, πατάτες, καρότα, σέλινο, λεμόνι, ελαιόλαδο.'),
        ('sweets,aladora', 'Χαλβάς Αγιορείτικος με Ταχίνι & Μέλι', 'Νηστίσιμα γλυκά · ~30′', 'Απλό νηστίσιμο γλύκισμα τράπεζας χωρίς βούτυρο ή γαλακτοκομικά, με σιμιγδάλι, ταχίνι, καρύδια και μέλι/πετιμέζι.', 'Χοντρό σιμιγδάλι, ταχίνι, μέλι ή πετιμέζι, καρύδια, κανέλα.'),
        ('ladera,aladora', 'Φακές Μοναστηριακές Αλάδωτες', 'Αλάδωτο · ξηροφαγία · ~40′', 'Παραδοσιακές φακές σούπα με κρεμμύδι, ντομάτα, δάφνη και ρίγανη χωρίς λάδι.', 'Φακές, κρεμμύδι ξερό, ντομάτα τριμμένη, δάφνη, ρίγανη.'),
        ('ladera', 'Ρύζι με Μανιτάρια Αγιορείτικο (Μανιταροπίλαφο)', 'Κατάλυση οίνου & ελαίου · ~30′', 'Αρωματικό πιλάφι με φρέσκα μανιτάρια, κρεμμύδι, παρθένο ελαιόλαδο και θυμάρι.', 'Ρύζι, φρέσκα μανιτάρια, κρεμμύδι, ελαιόλαδο, αλάτι.'),
        ('ladera', 'Πατάτες Λεμονάτες Φούρνου', 'Κατάλυση οίνου & ελαίου · ~50′', 'Απλό, χορταστικό μοναστηριακό φαγητό φούρνου με λεμόνι, ρίγανη και ελαιόλαδο.', 'Πατάτες, λεμόνια, ελαιόλαδο, ρίγανη, αλάτι.'),
        ('ladera', 'Σπανακόρυζο Μοναστηριακό', 'Κατάλυση οίνου & ελαίου · ~35′', 'Φρέσκο σπανάκι με ρύζι, κρεμμυδάκι, άνηθο, λεμόνι και ελαιόλαδο.', 'Φρέσκο σπανάκι, ρύζι, κρεμμύδι, ελαιόλαδο, λεμόνι.'),
        ('ladera,shellfish', 'Καλαμάρι / Χταπόδι με Ρύζι και Ντομάτα (Αλάδωτο)', 'Αλάδωτο / Μαλάκια · ~45′', 'Θαλασσινό (μαλάκιο χωρίς αίμα κατά την εορταστική κατάλυση) σιγομαγειρεμένο με ντομάτα και ρύζι.', 'Καλαμάρια ή χταπόδι, ρύζι, ντομάτα, δάφνη.'),
        ('ladera,aladora', 'Απλή Ωμή Σαλάτα Εποχής & Ελιές (Ξηροφαγία)', 'Αλάδωτο · ξηροφαγία · ~20′', 'Άψητα πράσινα λαχανικά εποχής, ντομάτα, ελιές και κρίθινο παξιμάδι για ημέρες αυστηρής ξηροφαγίας.', 'Λαχανικά εποχής, ντομάτα, ελιές, κρίθινο παξιμάδι.'),
    ]
    rec_cards_html = ''.join(
        f'<article class="hub-card recipe-card" data-recipe-tags="{esc(tags)}" data-save-id="rec-{idx}" data-save-title="{esc(title)}">'
        f'<span class="hub-card-kicker">{esc(badge)}</span>'
        f'<h3>{esc(title)}</h3>'
        f'<p>{esc(desc)}</p>'
        f'<p class="muted-sub"><strong>Υλικά:</strong> {esc(ingr)}</p>'
        f'<div class="icon-toolbar" style="margin-top:0.55rem"></div>'
        f'<p class="moni-action-status" data-action-status aria-live="polite"></p>'
        f'</article>'
        for idx, (tags, title, badge, desc, ingr) in enumerate(recipes_data, 1)
    )
    syn_rec_body = f'''
    <section class="page-section"><div class="wrap" id="recipesApp">
        {page_intro('Μοναστηριακή Τράπεζα', 'Αγιορείτικες Νηστίσιμες Συνταγές & Σχεδιαστής Γευμάτων', 'Πραγματική σύνδεση με το ημερήσιο νηστειολόγιο (Orthocal / OCMA), φίλτρα υλικών/χρόνου/μερίδων, εβδομαδιαίο πρόγραμμα & αυτόματη λίστα αγορών.')}
        {shared_date_bar_html(syn_rec_route)}
        <p class="live-note centered" id="recipeTodayStatus" role="status"></p>
        <div class="cal-toolbar" style="justify-content:center;margin:0.85rem 0 1.25rem">
            <button type="button" class="control-btn" data-recipe-cat="all" aria-pressed="true">Όλες οι συνταγές</button>
            <button type="button" class="control-btn" data-recipe-cat="aladora" aria-pressed="false">Αλάδωτες (Ξηροφαγία)</button>
            <button type="button" class="control-btn" data-recipe-cat="ladera" aria-pressed="false">Όσπρια &amp; Λαδερά</button>
            <button type="button" class="control-btn" data-recipe-cat="fish" aria-pressed="false">Ψάρια (Κατάλυση Ιχθύος)</button>
            <button type="button" class="control-btn" data-recipe-cat="sweets" aria-pressed="false">Νηστίσιμα Γλυκά</button>
            <a href="{esc(rel(syn_rec_route, 'imerologio/nisteies/index.html'))}" class="btn-ecclesiastical secondary">Δείτε το Νηστειολόγιο →</a>
        </div>
        <div class="planner-card" id="mealPlannerHost" style="margin-bottom:1.35rem"></div>
        <div class="hub-grid">{rec_cards_html}</div>
        <div id="ingredientFinderApp" class="personal-app-panel"></div>
        <div class="planner-card" style="margin-top:1.75rem">
            <h2 class="section-title" style="font-size:1.3rem">Επίσημο Οπτικοακουστικό Κανάλι Μαγειρικής</h2>
            <p class="live-note">Δείτε περισσότερες παραδοσιακές συνταγές στο προτεινόμενο κανάλι YouTube <a href="https://www.youtube.com/channel/UCY6oQxh7578n48t-5lR2e1w" target="_blank" rel="noopener noreferrer">Αγιορείτικες Συνταγές →</a> (εξωτερικός σύνδεσμος).</p>
        </div>
    </div></section>'''
    write_page(syn_rec_route, 'Αγιορείτικες Νηστίσιμες Συνταγές & Σχεδιαστής Γευμάτων', 'Έξυπνος σχεδιαστής νηστίσιμων γευμάτων συνδεδεμένος με το Ορθόδοξο νηστειολόγιο (Orthocal/OCMA), φίλτρα υλικών και λίστα αγορών.', syn_rec_body, group=syn_rec_route, extra_scripts=live_scripts(syn_rec_route))

    # 11E. ENGLISH COMPANION PAGES (/en/, /en/monasteries/, /en/pilgrim-guide/, /en/byzantine-time/)
    en_home_route = 'en/index.html'
    en_home_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('English Overview', 'Agioritiko Proskynima — Mount Athos Companion', 'Practical guide to the 20 Sovereign Monasteries of Mount Athos, Old & New Orthodox calendar comparison, Diamonitirion pilgrim permit instructions, and live Byzantine Time.')}
        <div class="hub-grid">
            <article class="hub-card">
                <span class="hub-card-kicker">Directory</span>
                <h2><a href="{esc(rel(en_home_route, 'en/monasteries/index.html'))}">20 Sovereign Monasteries &amp; 6 Major Sketes</a></h2>
                <p>Verified contact directory for the 20 Sovereign Monasteries (telephones and official email addresses) ranked by Sacred Order for hospitality reservations (with 6 Major Sketes in the full Greek directory).</p>
                <a class="hub-card-link" href="{esc(rel(en_home_route, 'en/monasteries/index.html'))}">View 20 Monasteries →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Pilgrimage Preparation</span>
                <h2><a href="{esc(rel(en_home_route, 'en/pilgrim-guide/index.html'))}">Mount Athos Pilgrim Permit (Diamonitirion)</a></h2>
                <p>General vs. Special Diamonitirion, permit pickup at Ouranoupoli or Ierissos, ferry routes, hospitality customs, and Avaton regulations.</p>
                <a class="hub-card-link" href="{esc(rel(en_home_route, 'en/pilgrim-guide/index.html'))}">Read Guide →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Athonite Clock</span>
                <h2><a href="{esc(rel(en_home_route, 'en/byzantine-time/index.html'))}">Byzantine Time &amp; Iviron Solar System</a></h2>
                <p>Live local sunset calculation on Mount Athos (40.16°N, 24.33°E) explaining Byzantine sunset-based timekeeping.</p>
                <a class="hub-card-link" href="{esc(rel(en_home_route, 'en/byzantine-time/index.html'))}">Open Live Clock →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Calendar &amp; Paschalion</span>
                <h2><a href="{esc(rel(en_home_route, 'en/calendar/index.html'))}">Paschalion Calculator &amp; Julian Calendar Guide</a></h2>
                <p>Compute Orthodox Pascha &amp; movable feasts (1925–2099), compare Mount Athos Old Julian vs. New Church dates, and open the full Greek calendar.</p>
                <a class="hub-card-link" href="{esc(rel(en_home_route, 'en/calendar/index.html'))}">Open Paschalion Calculator →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Privacy &amp; Data</span>
                <h2><a href="{esc(rel(en_home_route, 'en/privacy/index.html'))}">Privacy Policy &amp; Optional Sync</a></h2>
                <p>No tracking analytics, local-first storage by default, explicit consent for optional Firebase Spark sync, and full deletion.</p>
                <a class="hub-card-link" href="{esc(rel(en_home_route, 'en/privacy/index.html'))}">Read Policy →</a>
            </article>
            <article class="hub-card">
                <span class="hub-card-kicker">Main Greek Portal</span>
                <h2><a href="{esc(rel(en_home_route, 'index.html'))}">Ελληνική Έκδοση (Κύρια Σελίδα)</a></h2>
                <p>Full Greek daily Synaxarion, 13,550+ Patristic Text Archive citations, Fasting Calendar, Greeting Cards, and Photo Archive.</p>
                <a class="hub-card-link" href="{esc(rel(en_home_route, 'index.html'))}">Switch to Greek →</a>
            </article>
        </div>
    </div></section>'''
    write_page(en_home_route, 'Mount Athos Pilgrimage Guide & Directory', 'Verified English guide to Mount Athos monasteries, Diamonitirion pilgrim permit, Byzantine timekeeping, and fasting calendars.', en_home_body, group=en_home_route, lang='en')

    en_mon_route = 'en/monasteries/index.html'
    en_mon_cards_list = []
    for i, m in enumerate(DATA['monasteries'], 1):
        t_row = (
            f'<a href="{esc(m["telHref"])}" class="moni-phone-link" aria-label="Telephone {esc(m["name"])}: {esc(m["tel"])}">'
            f'{ico_svg("phone", 16)}<span>{esc(m["tel"])}</span></a>'
            if m.get('tel') else ''
        )
        e_row = (
            f'<a href="mailto:{esc(m["email"])}" class="icon-btn" data-tooltip="Send hospitality email" title="{esc(m["email"])}" aria-label="Email {esc(m["name"])}: {esc(m["email"])}">{ico_svg("mail", 18)}</a>'
            if m.get('email') else ''
        )
        en_mon_cards_list.append(
            f'<article class="monastery-card"><span class="monastery-rank">{esc(m["rank"])}</span>'
            f'<h3><a href="{esc(rel(en_mon_route, f"mones/moni-{i:02d}/index.html"))}">{esc(m["name"])}</a></h3>'
            f'<p>{esc(m["desc"])}</p><div class="monastery-contact"><div class="moni-contact-strip">{t_row}{e_row}</div></div></article>'
        )
    en_mon_cards = ''.join(en_mon_cards_list)
    en_mon_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('English Directory', 'The 20 Sovereign Monasteries of Mount Athos', 'Ranked according to Athonite Sacred Order (Taxis), with verified guestmaster telephones and email addresses.')}
        <p class="live-note centered" style="margin-bottom:1.25rem"><a href="{esc(rel(en_mon_route, 'mones/index.html'))}">View the full Greek directory (20 Sovereign Monasteries &amp; 6 Major Sketes) →</a></p>
        <div class="monastery-grid">{en_mon_cards}</div>
    </div></section>'''
    write_page(en_mon_route, '20 Sovereign Monasteries of Mount Athos — Contact Directory', 'Telephones and official emails of all 20 Sovereign Monasteries of Mount Athos ranked by Sacred Order.', en_mon_body, group=en_home_route, parent=(en_home_route, 'English Overview'), lang='en')

    en_guide_route = 'en/pilgrim-guide/index.html'
    en_guide_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Pilgrimage Info', 'Visiting Mount Athos: Diamonitirion & Hospitality', 'Essential steps before visiting the Holy Mountain of Athos.')}
        <div class="reading-card" style="text-align:left;max-width:860px">
            <ul class="chronicle-list">
                <li><span>1. General vs. Special Diamonitirion</span><span class="chronicle-value">General Diamonitirion (4-day general stay via the Pilgrims Office) vs. Special Diamonitirion (arranged directly with a host monastery/skete before application and valid only for that host)</span></li>
                <li><span>2. Permit Pickup</span><span class="chronicle-value">Collect in person at the Ouranoupoli Pilgrims Office (west-coast / Dafni boats) or the Ierissos Pilgrims Office (east-coast boats)</span></li>
                <li><span>3. Monastery Confirmation</span><span class="chronicle-value">Confirm hospitality by phone or email with each monastery guesthouse (Archontariki) before arrival (and before applying for a Special Diamonitirion)</span></li>
                <li><span>4. Sea Access Only</span><span class="chronicle-value">Ferry departures from Ouranoupoli (west coast / Dafni) and Ierissos (east coast)</span></li>
                <li><span>5. Tradition &amp; Calendar</span><span class="chronicle-value">Julian (Old) Calendar &amp; Byzantine Timekeeping (Sunset = 12:00)</span></li>
            </ul>
            <div class="hero-cta-row" style="justify-content:flex-start;margin-top:1.25rem">
                <a href="{esc(rel(en_guide_route, 'en/monasteries/index.html'))}" class="btn-ecclesiastical">20 Monasteries Directory</a>
                <a href="{esc(rel(en_guide_route, 'odigos/index.html'))}" class="btn-ecclesiastical secondary">Greek Pilgrim Guide (Οδηγός Προσκυνητή)</a>
            </div>
        </div>
    </div></section>'''
    write_page(en_guide_route, 'Mount Athos Pilgrim Guide (Diamonitirion)', 'General vs. Special Diamonitirion permit, pickup in Ouranoupoli or Ierissos, ferry routes, and monastery hospitality confirmation.', en_guide_body, group=en_home_route, parent=(en_home_route, 'English Overview'), lang='en')

    en_time_route = 'en/byzantine-time/index.html'
    en_time_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Athonite Timekeeping', 'Live Byzantine Time on Mount Athos', 'Local solar sunset calculation at Mount Athos (40.1583°N, 24.3267°E) via SunCalc.')}
        <div class="clocks-grid">
            <article class="clock-card">
                <p class="hero-kicker">Civil Time</p>
                <h3>Greece Time (Europe/Athens)</h3>
                <div class="clock-value" id="civilClock">--:--:--</div>
            </article>
            <article class="clock-card">
                <p class="hero-kicker">Athonite System (Sunset = 12:00)</p>
                <h3>Byzantine Time (Approx.)</h3>
                <div class="clock-value" id="byzClock">--:--:--</div>
                <p class="clock-meta" id="byz24h"></p>
            </article>
        </div>
        <div class="solar-strip">
            <span id="solarSunrise">Sunrise: —</span>
            <span id="solarSunset">Sunset: —</span>
            <span id="ivirClock">Iviron System: —</span>
            <a href="{esc(rel(en_time_route, 'ora-athonos/index.html'))}">Ελληνική σελίδα &amp; προσομοιωτής →</a>
        </div>
    </div></section>'''
    write_page(en_time_route, 'Live Byzantine Time Calculator — Mount Athos', 'Live Byzantine (sunset-based) clock and Iviron sunrise clock computed astronomically for Mount Athos.', en_time_body, group=en_home_route, parent=(en_home_route, 'English Overview'), extra_scripts=live_scripts(en_time_route), lang='en')

    en_cal_route = 'en/calendar/index.html'
    en_cal_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Orthodox Liturgical Calendar', 'Paschalion Calculator & Julian Calendar Guide', 'Compute Orthodox Pascha and movable feasts (1925–2099), view the St. George movable-feast rule, and open the full Greek dual calendar & daily readings.')}
        <div class="planner-card" id="paschaCalcBox">
            <h2 class="section-title" style="font-size:1.35rem">Orthodox Pascha &amp; Movable Feasts Calculator (1925–2099)</h2>
            <div class="cal-toolbar" style="justify-content:center;margin-top:0.75rem">
                <label for="paschaYearIn" class="muted-sub">Year:</label>
                <input type="number" id="paschaYearIn" class="cal-date-input" min="1925" max="2099" style="width:110px">
                <button type="button" class="control-btn" data-pascha-yr="2026">2026</button>
                <button type="button" class="control-btn" data-pascha-yr="2027">2027</button>
                <button type="button" class="control-btn" data-pascha-yr="2028">2028</button>
            </div>
            <p class="live-note centered" id="stGeorgeRuleNote" style="margin-top:0.5rem"></p>
            <div class="hub-grid" id="paschaCalcGrid" style="margin-top:0.85rem"></div>
            <div class="hero-cta-row" style="justify-content:flex-start;margin-top:1rem">
                <a href="{esc(rel(en_cal_route, 'imerologio/index.html'))}" class="btn-ecclesiastical">Full Dual Calendar (Greek) →</a>
                <a href="{esc(rel(en_cal_route, 'imerologio/anagnosmata/index.html'))}" class="btn-ecclesiastical secondary">Daily Readings &amp; Patristic Citations (Greek)</a>
            </div>
        </div>
    </div></section>'''
    write_page(en_cal_route, 'Paschalion Calculator & Julian Calendar Guide', 'Compute Orthodox Pascha and movable feast dates (1925–2099) and access the Mount Athos Old Julian and New Church dual calendar.', en_cal_body, group=en_home_route, parent=(en_home_route, 'English Overview'), extra_scripts=live_scripts(en_cal_route), lang='en')

    en_priv_route = 'en/privacy/index.html'
    en_priv_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Data Protection & Transparency', 'Privacy Policy — Agioritiko Proskynima', 'Local-first static website with optional Google/Firebase Spark sync, zero advertising, and zero behavioral analytics.')}
        <div class="reading-card" style="max-width:900px;text-align:left">
            <ul class="chronicle-list">
                <li><span>Data Controller</span><span class="chronicle-value">Agioritiko Proskynima (<a href="mailto:fyleas@yahoo.com">fyleas@yahoo.com</a>)</span></li>
                <li><span>Analytics &amp; Ad Trackers</span><span class="chronicle-value">None (0 analytics scripts, 0 ad networks, 0 third-party ad cookies)</span></li>
                <li><span>Default Guest Mode</span><span class="chronicle-value">Everything stays locally in your browser storage; public content works without registration</span></li>
                <li><span>Strictly Local-Only Data</span><span class="chronicle-value">Family feasts, private map &amp; calendar event notes, bookmark notes, raw GPS coordinates &amp; GPX tracks, study planner, pantry ingredients, feast preparation checklists, pilgrimage readiness notes, parish <code>.ics</code> schedules, and offline pack metadata never upload</span></li>
                <li><span>Optional Cloud Sync</span><span class="chronicle-value">Only signed-in Google users who explicitly enable sync consent (GDPR Art. 6(1)(a) &amp; 9(2)(a)) sync the 7 fixed documents (<code>preferences</code>, <code>bookmarks</code>, <code>follows</code>, <code>collections</code>, <code>reading</code>, <code>trips</code>, <code>calendar</code>) in Cloud Firestore (<code>fyleas4</code>), without private notes or GPS history</span></li>
                <li><span>Your Rights</span><span class="chronicle-value">Selective category sync, instant local &amp; cloud wipe, and instant account deletion</span></li>
            </ul>
            <div class="hero-cta-row" style="justify-content:flex-start;margin-top:1.15rem">
                <a href="{esc(rel(en_priv_route, 'proskynitari/index.html#privacy'))}" class="btn-ecclesiastical">Manage Data &amp; Privacy →</a>
                <a href="{esc(rel(en_priv_route, 'aporrito/index.html'))}" class="btn-ecclesiastical secondary">Πολιτική Απορρήτου (Ελληνικά)</a>
            </div>
        </div>
    </div></section>'''
    write_page(en_priv_route, 'Privacy Policy & Data Controls', 'Privacy policy detailing local-first browser storage, zero tracking analytics, and optional opt-in Firebase Spark sync.', en_priv_body, group=en_home_route, parent=(en_home_route, 'English Overview'), lang='en')

    priv_route = 'aporrito/index.html'
    priv_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Διαφάνεια & Προστασία Δεδομένων', 'Πολιτική Απορρήτου & Όροι Χρήσης Δεδομένων', 'Πλήρης ανάλυση τοπικής αποθήκευσης, προαιρετικού συγχρονισμού Google Firebase Spark, νομικών βάσεων GDPR (Άρθρα 6 & 9) και δικαιωμάτων ελέγχου & διαγραφής.')}
        <div class="reading-card" style="max-width:920px;text-align:left">
            <h2 class="section-title" style="font-size:1.3rem">1. Υπεύθυνος Επεξεργασίας &amp; Αρχή Ελαχιστοποίησης</h2>
            <p class="live-note">Υπεύθυνος επεξεργασίας είναι η προσκυνηματική συντροφιά <strong>«Αγιορείτικο Προσκύνημα»</strong> (<a href="mailto:fyleas@yahoo.com">fyleas@yahoo.com</a>). Ο ιστότοπος λειτουργεί πρωτίστως ως στατική εφαρμογή (GitHub Pages) χωρίς διαφημίσεις, χωρίς εμπορικά trackers και χωρίς υποχρεωτική εγγραφή. Όλο το δημόσιο εκκλησιαστικό και αγιορείτικο υλικό είναι προσβάσιμο χωρίς λογαριασμό.</p>
            <h2 class="section-title" style="font-size:1.3rem;margin-top:1.25rem">2. Τι παραμένει ΑΥΣΤΗΡΑ τοπικά στον browser σας</h2>
            <ul class="chronicle-list" style="margin-top:0.5rem">
                <li><span>Εορτές οικείων &amp; Ιδιωτικές σημειώσεις</span><span class="chronicle-value">Οι εορτές οικείων, οι ιδιωτικές σημειώσεις χάρτη, ημερολογίου/εκδηλώσεων και σελιδοδεικτών αποθηκεύονται μόνο στο browser storage σας — ΔΕΝ αποστέλλονται ποτέ στο Firebase</span></li>
                <li><span>Συντεταγμένες GPS &amp; Διαδρομές GPX</span><span class="chronicle-value">Χρησιμοποιούνται τοπικά για απόσταση/πυξίδα και οι διαδρομές GPX παραμένουν στη συσκευή σας χωρίς αποστολή σε διακομιστή</span></li>
                <li><span>Μελέτη, Τροφοθήκη &amp; Λίστες Προετοιμασίας</span><span class="chronicle-value">Το πρόγραμμα μελέτης, τα υλικά τροφοθήκης, οι λίστες προετοιμασίας εορτών και οι σημειώσεις ετοιμότητας προσκυνήματος τηρούνται αυστηρά τοπικά</span></li>
                <li><span>Ενοριακά <code>.ics</code> &amp; Πακέτο Offline</span><span class="chronicle-value">Τα τοπικά προγράμματα ενοριών (<code>.ics</code>), τα μεταδεδομένα πακέτου Offline (IndexedDB &amp; Service Worker) και ο έλεγχος ημερομηνιών (1925–2099) παραμένουν τοπικά με άμεση εκκαθάριση</span></li>
            </ul>
            <h2 class="section-title" style="font-size:1.3rem;margin-top:1.25rem">3. Προαιρετικός Συγχρονισμός &amp; Νομική Βάση (GDPR Άρθρα 6 &amp; 9)</h2>
            <p class="live-note">Δεδομένου ότι οι επιλογές εορτολογίου, μονών, ημερολογιακών υπενθυμίσεων ή πνευματικής ανάγνωσης δύνανται να αποκαλύπτουν θρησκευτικές πεποιθήσεις (ειδική κατηγορία δεδομένων κατά το Άρθρο 9 παρ. 1 GDPR), ο συγχρονισμός στο cloud <strong>δεν ενεργοποιείται ποτέ από προεπιλογή</strong>. Πραγματοποιείται <strong>αποκλειστικά</strong> για συνδεδεμένους χρήστες Google που ενεργοποιούν ρητά τη συγκατάθεση συγχρονισμού (Άρθρο 6 παρ. 1 στοιχ. α΄ και Άρθρο 9 παρ. 2 στοιχ. α΄ GDPR) και αφορά μόνο τα 7 σταθερά έγγραφα (<code>preferences</code>, <code>bookmarks</code>, <code>follows</code>, <code>collections</code>, <code>reading</code>, <code>trips</code>, <code>calendar</code>) στο Cloud Firestore (<code>fyleas4</code>), χωρίς ιδιωτικές σημειώσεις ή ιστορικό GPS, στο <a href="{esc(rel(priv_route, 'proskynitari/index.html#privacy'))}">Προσκυνητάρι μου</a>.</p>
            <h2 class="section-title" style="font-size:1.3rem;margin-top:1.25rem">4. Εκτελούντες Επεξεργασία, Διαβιβάσεις &amp; Εξωτερικά Αιτήματα</h2>
            <p class="live-note">Κατά τη σύνδεση/συγχρονισμό χρησιμοποιούνται οι υπηρεσίες <strong>Google Firebase Authentication &amp; Cloud Firestore (Spark, project fyleas4)</strong> υπό τους όρους τυποποιημένων συμβατικών ρητρών (SCCs) της Google. Τα προαιρετικά δημόσια αιτήματα πρόγνωσης/βιβλιογραφίας/ναών (Open-Meteo, Overpass OSM, Orthocal, OCMA, Crossref, OpenAlex) εκτελούνται απευθείας από τον browser χωρίς αναγνωριστικά χρήστη ή προσωπικές σημειώσεις.</p>
            <h2 class="section-title" style="font-size:1.3rem;margin-top:1.25rem">5. Χρόνος Διατήρησης &amp; Δικαιώματά σας</h2>
            <p class="live-note">Τα τοπικά δεδομένα παραμένουν μέχρι να τα διαγράψετε από τον browser ή το Προσκυνητάρι. Τα δεδομένα cloud (εφόσον συγχρονίστηκαν) διατηρούνται έως ότου χρησιμοποιήσετε το κουμπί <strong>«Διαγραφή Cloud Δεδομένων»</strong> ή <strong>«Οριστική Διαγραφή Λογαριασμού»</strong> (με επαναπιστοποίηση Google και επαλήθευση διαγραφής από το Firestore).</p>
            <div class="hero-cta-row" style="justify-content:flex-start;margin-top:1.25rem">
                <a href="{esc(rel(priv_route, 'proskynitari/index.html#privacy'))}" class="btn-ecclesiastical">Διαχείριση Δεδομένων &amp; Διαγραφή →</a>
                <a href="{esc(rel(priv_route, 'piges/index.html'))}" class="btn-ecclesiastical secondary">Πηγές Αξιοπιστίας</a>
                <a href="{esc(rel(priv_route, 'en/privacy/index.html'))}" class="btn-ecclesiastical secondary" lang="en">English Privacy Summary</a>
            </div>
        </div>
    </div></section>'''
    write_page(priv_route, 'Πολιτική Απορρήτου & Δεδομένων', 'Πολιτική απορρήτου GDPR, τοπική αποθήκευση, προαιρετικός συγχρονισμός Google Firebase Spark, ιδιωτικότητα και οριστική διαγραφή.', priv_body, group=priv_route)

    # 11F. ΤΟ ΠΡΟΣΚΥΝΗΤΑΡΙ ΜΟΥ — ΠΡΟΣΩΠΙΚΟΣ ΧΩΡΟΣ & ΠΡΟΑΙΡΕΤΙΚΟΣ ΣΥΓΧΡΟΝΙΣΜΟΣ FIREBASE (proskynitari/index.html)
    wsp_route = 'proskynitari/index.html'
    wsp_body = f'''
    <section class="page-section"><div class="wrap" id="workspaceApp">
        {page_intro('Προσωπικός Χώρος', 'Το Προσκυνητάρι μου', 'Προσωπικό ψηφιακό προσκυνητάρι: οι προσωπικές λειτουργίες απαιτούν σύνδεση (Google ή Email & Κωδικό) και παραμένουν τοπικά στη συσκευή σας, εκτός αν ενεργοποιήσετε προαιρετικά τον συγχρονισμό cloud (το Βυζαντινό Σημειωματάριο και οι ιδιωτικές σημειώσεις μένουν πάντα αυστηρά τοπικές).')}

        <div class="planner-card" id="wsAuthCard">
            <h2 class="section-title" style="font-size:1.3rem">Λογαριασμός (Google / Email), Απομόνωση Δεδομένων &amp; Αυτόματος Συγχρονισμός</h2>
            <p class="fast-main" id="wsAuthStatus" role="status">Λειτουργία επισκέπτη (Τοπική αποθήκευση στον browser σας).</p>
            <p class="live-note" id="wsSyncStatus" role="status" style="margin-top:0.35rem">Τοπικά μόνο.</p>
            <div class="live-note" id="wsMergePreview" hidden style="margin-top:0.45rem;color:var(--color-gold)"></div>
            <div class="hub-card" id="wsGuestMigrationBox" hidden style="margin-top:0.65rem"></div>
            <div class="cal-toolbar" style="justify-content:flex-start;margin-top:0.75rem">
                <button type="button" class="btn-ecclesiastical" id="wsLoginBtn">Σύνδεση / Εγγραφή (Google ή Email)</button>
                <button type="button" class="control-btn" id="wsLogoutBtn" hidden>Αποσύνδεση</button>
                <button type="button" class="control-btn" id="wsSyncNowBtn">Συγχρονισμός Τώρα</button>
                <label class="news-source-chk"><input type="checkbox" id="wsSyncConsent"><span>Επιτρέπω αυτόματο συγχρονισμό των επιλεγμένων κατηγοριών μου στο Cloud Firestore (ανά λογαριασμό)</span></label>
                <label class="news-source-chk"><input type="checkbox" id="wsSharedDevice"><span>Κοινόχρηστη συσκευή (αποσύνδεση &amp; εκκαθάριση συνεδρίας κατά την έξοδο)</span></label>
            </div>
            <p class="live-note" style="margin-top:0.45rem"><a href="{esc(rel(wsp_route, 'aporrito/index.html'))}">Διαβάστε αναλυτικά την Πολιτική Απορρήτου &amp; Δεδομένων (GDPR) →</a></p>
        </div>

        <div id="byzantineNotebookApp" class="byzantine-notebook-panel" style="margin-top:1.5rem"></div>

        <div class="hub-grid" id="wsOverviewGrid" style="margin-top:1.35rem"></div>

        <div class="planner-card" id="wsProfileApp" style="margin-top:1.5rem">
            <h2 class="section-title" style="font-size:1.3rem">Οι Προσωπικές μου Επιλογές (Όνομα, Πόλη, Ονομαστική Εορτή &amp; Οδοιπορικό)</h2>
            <p class="live-note">Πλήρως προαιρετικά στοιχεία για προσωποποιημένο εορτολόγιο, τοπική ώρα και καιρό — αρκεί μόνο η πόλη, χωρίς οδό/αριθμό. Από προεπιλογή μένουν τοπικά.</p>
            <div class="bm-form-row" style="margin-top:0.65rem">
                <div><label for="wsProfFirstName" class="muted-sub">Μικρό όνομα (προαιρετικό):</label><br><input type="text" id="wsProfFirstName" placeholder="π.χ. Γεώργιος, Δημήτρης" maxlength="32"></div>
                <div><label for="wsProfCityPreset" class="muted-sub">Πόλη αναφοράς:</label><br>
                    <select id="wsProfCityPreset" class="cal-select">
                        <option value="">Προεπιλογή (Άγιον Όρος)</option>
                        <option value="thessaloniki">Θεσσαλονίκη</option>
                        <option value="athens">Αθήνα</option>
                        <option value="ouranoupoli">Ουρανούπολη</option>
                        <option value="karyes">Καρυές (Άγιον Όρος)</option>
                        <option value="dublin">Δουβλίνο (Ιρλανδία)</option>
                        <option value="london">Λονδίνο</option>
                        <option value="munich">Μόναχο</option>
                        <option value="newyork">Νέα Υόρκη</option>
                    </select>
                </div>
                <button type="button" class="btn-ecclesiastical" id="wsProfSaveBtn">Αποθήκευση Προφίλ</button>
            </div>
            <p class="live-note" id="wsProfCityStatus" style="margin-top:0.45rem"></p>
            <div class="bm-form-row" style="margin-top:0.5rem">
                <input type="search" id="wsCityQuery" class="search-input" placeholder="Αναζήτηση άλλης πόλης (Open-Meteo Geocoding, π.χ. Πάτρα, Paris)..." style="max-width:340px">
                <button type="button" class="control-btn" id="wsCitySearchBtn">Αναζήτηση Πόλης</button>
            </div>
            <div class="hero-cta-row" id="wsCityResults" style="justify-content:flex-start;margin-top:0.4rem"></div>
            <p class="muted-sub" style="margin-top:0.75rem">Τα ενδιαφέροντά μου:</p>
            <div class="cal-toolbar" style="justify-content:flex-start;margin-top:0.35rem">
                <label class="news-source-chk"><input type="checkbox" data-ws-interest="eortologio"><span>Εορτολόγιο</span></label>
                <label class="news-source-chk"><input type="checkbox" data-ws-interest="agion-oros"><span>Άγιον Όρος</span></label>
                <label class="news-source-chk"><input type="checkbox" data-ws-interest="byzantine-music"><span>Βυζαντινή μουσική</span></label>
                <label class="news-source-chk"><input type="checkbox" data-ws-interest="patristics"><span>Πατερικά κείμενα</span></label>
                <label class="news-source-chk"><input type="checkbox" data-ws-interest="prayers"><span>Προσευχές</span></label>
                <label class="news-source-chk"><input type="checkbox" data-ws-interest="recipes"><span>Νηστίσιμες συνταγές</span></label>
            </div>
            <div id="wsProfNamedayBox" style="margin-top:0.75rem"></div>
            <p class="fast-main" id="wsProfVisitSummary" style="margin-top:0.85rem"></p>
            <hr style="border:none;border-top:1px solid var(--color-border);margin:0.85rem 0">
            <h3 class="subsection-heading" style="margin-top:0">Εορτές Οικείων &amp; Φίλων (Αυστηρά Τοπικά στον Browser)</h3>
            <p class="live-note">Δεν αποστέλλονται ποτέ στο Firebase cloud — τηρούνται μόνο τοπικά με δυνατότητα προσθήκης στο ημερολόγιο κινητού.</p>
            <div class="bm-form-row" style="margin-top:0.5rem">
                <input type="text" id="wsFamFeastLabel" placeholder="Ονομασία / Υπενθύμιση (π.χ. Εορτή πατέρα)" maxlength="60">
                <input type="text" id="wsFamFeastMmdd" placeholder="ΜΜ-ΗΗ (π.χ. 10-26)" maxlength="5">
                <select id="wsFamFeastCal" class="cal-select">
                    <option value="new">Νέο</option>
                    <option value="old">Παλαιό</option>
                </select>
                <button type="button" class="control-btn" id="wsAddFamilyFeastBtn">Προσθήκη (Τοπικά)</button>
                <button type="button" class="control-btn" id="wsFamilyFeastsIcsBtn">Προσθήκη στο Ημερολόγιο Κινητού</button>
            </div>
            <div class="hub-grid" id="wsFamilyFeastsList" style="margin-top:0.65rem"></div>
        </div>

        <div class="planner-card" id="wsDailyEditionCard" style="margin-top:1.5rem">
            <h2 class="section-title" style="font-size:1.35rem">Η Ημέρα μου (Ενοποιημένη Καθημερινή Έκδοση)</h2>
            <p class="live-note">Συγκεντρώνει τη σημερινή (ή επιλεγμένη) ημερομηνία, Αγίους, νηστεία, συνταγές ημέρας, προσωπικές εορτές/καταχωρίσεις, ενοριακές ακολουθίες `.ics` και ουρά ανάγνωσης χωρίς μεταφορά ιδιωτικών σημειώσεων εκτός συσκευής.</p>
            <div class="cal-toolbar" style="justify-content:flex-start;margin-top:0.65rem">
                <span class="muted-sub">Ουρά μελέτης:</span>
                <button type="button" class="control-btn" data-daily-queue="5" aria-pressed="true">5 λεπτά (ενδ.)</button>
                <button type="button" class="control-btn" data-daily-queue="10" aria-pressed="false">10 λεπτά (ενδ.)</button>
                <button type="button" class="control-btn" data-daily-queue="15" aria-pressed="false">15 λεπτά (ενδ.)</button>
                <button type="button" class="control-btn" id="dailyPrintPublicBtn">Εκτύπωση / Κοινοποίηση Δημόσιας</button>
                <button type="button" class="control-btn" id="dailyPrintPrivateBtn">Εκτύπωση με Προσωπικά</button>
            </div>
            <p class="live-note" id="dailyEditionStatus" role="status" style="margin-top:0.45rem"></p>
            <div class="hub-grid" id="dailyEditionGrid" style="margin-top:0.75rem"></div>
        </div>

        <div class="planner-card" id="dayBuilder" style="margin-top:1.5rem">
            <h2 class="section-title" style="font-size:1.35rem">Σχεδιαστής Προσωπικής Ημέρας</h2>
            <p class="live-note">Πόσο χρόνο διαθέτετε; Η εφαρμογή οργανώνει ενδεικτική διαδρομή βάσει ευθειών αποστάσεων, εορτών και φωτός ημέρας (όχι επιβεβαιωμένο πρόγραμμα μετακίνησης).</p>
            <div class="cal-toolbar" style="justify-content:flex-start;margin-top:0.55rem" id="dayToolbar"></div>
            <p class="live-note" id="dayStatus" role="status" style="margin-top:0.45rem"></p>
            <div id="dayTimeline" class="hub-grid" style="margin-top:0.75rem"></div>
            <div class="cal-toolbar" style="justify-content:flex-start;margin-top:0.75rem" id="dayActions" hidden></div>
        </div>

        <div class="planner-card" style="margin-top:1.5rem">
            <h2 class="section-title" style="font-size:1.3rem">Η Προσωπική μου Εβδομάδα (Επόμενες 7 Ημέρες)</h2>
            <p class="live-note">Συγκεντρωτική προβολή των επόμενων 7 ημερών: προσωπικό ημερολόγιο, ονομαστικές εορτές, γεύματα, αναγνώσματα &amp; ενορίες — χωρίς καμία επιπλέον καταγραφή ή διαφήμιση.</p>
            <div id="wsWeekTimeline" style="margin-top:0.75rem"></div>
        </div>

        <div class="planner-card" id="wsPersonalCalApp" style="margin-top:1.5rem">
            <h2 class="section-title" style="font-size:1.3rem">Το Ημερολόγιό μου (Πλήρες Προσωπικό Ημερολόγιο)</h2>
            <p class="live-note" id="wsCalStatus" role="status">Καταχωρίστε προσωπικά ραντεβού, εορτές, προσκυνήματα, επετείους &amp; επαναλαμβανόμενα γεγονότα. Οι πολιτικές ημερομηνίες δεν μετατοπίζονται από το Παλαιό/Νέο εορτολόγιο.</p>
            <div class="cal-toolbar" style="justify-content:space-between;margin-top:0.75rem">
                <div class="cal-controls-group">
                    <button type="button" class="control-btn" data-ws-cal-view="month" aria-pressed="true">Μήνας</button>
                    <button type="button" class="control-btn" data-ws-cal-view="week" aria-pressed="false">Εβδομάδα</button>
                    <button type="button" class="control-btn" data-ws-cal-view="agenda" aria-pressed="false">Ατζέντα</button>
                </div>
                <div class="cal-controls-group">
                    <button type="button" class="control-btn" id="wsCalPrevBtn">←</button>
                    <button type="button" class="control-btn" id="wsCalTodayBtn">Σήμερα</button>
                    <button type="button" class="control-btn" id="wsCalNextBtn">→</button>
                </div>
                <div class="cal-controls-group">
                    <select id="wsCalCatFilter" class="cal-select" aria-label="Φίλτρο κατηγορίας">
                        <option value="all">Όλες οι κατηγορίες</option>
                        <option value="appointment">Προσωπικό ραντεβού</option>
                        <option value="pilgrimage">Προγραμματισμένο προσκύνημα</option>
                        <option value="reminder">Προσωπική υπενθύμιση</option>
                        <option value="anniversary">Προσωπική επέτειος</option>
                        <option value="feast">Ονομαστική / Τοπική εορτή</option>
                        <option value="custom">Άλλη καταχώριση</option>
                    </select>
                    <input type="search" id="wsCalSearch" class="search-input" placeholder="Αναζήτηση γεγονότος…" style="max-width:210px">
                    <button type="button" class="control-btn" id="wsCalIcsBtn">Προσθήκη στο Ημερολόγιο Κινητού</button>
                    <button type="button" class="control-btn" id="wsCalPrintBtn">Εκτύπωση</button>
                </div>
            </div>
            <h3 class="cal-month-heading" id="wsCalMonthTitle" style="margin-top:0.75rem">—</h3>
            <div id="wsCalViewHost" style="margin-top:0.5rem"></div>

            <div class="bm-form" id="wsCalFormCard" style="margin-top:1.1rem">
                <h3 class="subsection-heading" style="margin-top:0">Νέα προσωπική καταχώριση / Επεξεργασία</h3>
                <div class="bm-form-row">
                    <input type="text" id="wsEvTitle" placeholder="Τίτλος (π.χ. Ονομαστική εορτή, Προσωπικό ραντεβού…)" maxlength="90">
                    <div><label for="wsEvDate" class="muted-sub">Έναρξη</label><br><input type="date" id="wsEvDate" min="1925-01-01" max="2099-12-31"></div>
                    <div><label for="wsEvEndDate" class="muted-sub">Λήξη (προαιρ.)</label><br><input type="date" id="wsEvEndDate" min="1925-01-01" max="2099-12-31"></div>
                </div>
                <div class="bm-form-row" style="margin-top:0.5rem">
                    <label class="news-source-chk"><input type="checkbox" id="wsEvAllDay" checked><span>Ολοήμερο γεγονός</span></label>
                    <div id="wsEvTimeRow" hidden style="display:flex;gap:0.45rem;align-items:center">
                        <label for="wsEvStartTime" class="muted-sub">Από</label><input type="time" id="wsEvStartTime" value="09:00">
                        <label for="wsEvEndTime" class="muted-sub">Έως</label><input type="time" id="wsEvEndTime" value="10:00">
                    </div>
                    <select id="wsEvCategory" class="cal-select" aria-label="Κατηγορία">
                        <option value="appointment">Προσωπικό ραντεβού</option>
                        <option value="pilgrimage">Προγραμματισμένο προσκύνημα</option>
                        <option value="reminder">Προσωπική υπενθύμιση</option>
                        <option value="anniversary">Προσωπική επέτειος</option>
                        <option value="feast">Ονομαστική / Τοπική εορτή</option>
                        <option value="custom">Άλλη καταχώριση</option>
                    </select>
                    <select id="wsEvRecurrence" class="cal-select" aria-label="Επανάληψη">
                        <option value="none">Χωρίς επανάληψη</option>
                        <option value="weekly">Εβδομαδιαία</option>
                        <option value="monthly">Μηνιαία (έως τελευταίο βήμα μήνα)</option>
                        <option value="yearly">Ετήσια (29 Φεβ. → 28 Φεβ. σε μη δίσεκτο)</option>
                    </select>
                    <select id="wsEvColor" class="cal-select" aria-label="Χρώμα">
                        <option value="#b99a58">Χρυσό (Προεπιλογή)</option>
                        <option value="#9e3942">Βυσσινί</option>
                        <option value="#3a7d5c">Πράσινο</option>
                        <option value="#3b6ea5">Μπλε</option>
                        <option value="#7d5ba6">Μωβ</option>
                    </select>
                </div>
                <div class="bm-form-row" style="margin-top:0.5rem">
                    <input type="text" id="wsEvLocalNote" placeholder="Προσωπική σημείωση (μένει ΜΟΝΟ τοπικά στον browser σας — δεν ανεβαίνει στο cloud)" maxlength="500">
                    <div id="wsEvEditScopeRow" hidden>
                        <select id="wsEvEditScope" class="cal-select">
                            <option value="series">Ενημέρωση ολόκληρης της σειράς</option>
                            <option value="occurrence">Ενημέρωση ΜΟΝΟ αυτής της ημέρας</option>
                        </select>
                    </div>
                    <button type="button" class="btn-ecclesiastical" id="wsEvSaveBtn">Προσθήκη στο ημερολόγιο</button>
                    <button type="button" class="control-btn" id="wsEvCancelEditBtn" hidden>Ακύρωση</button>
                </div>
            </div>
        </div>

        <div class="planner-card" style="margin-top:1.5rem">
            <h2 class="section-title" style="font-size:1.3rem">Οι Προσωπικές μου Εορτές &amp; Υπενθυμίσεις</h2>
            <p class="live-note" id="wsFeastsSummary" role="status"></p>
            <div class="cal-toolbar" style="justify-content:flex-start;margin-top:0.55rem">
                <button type="button" class="control-btn" data-feast-preset="Άγιος Νικόλαος" data-feast-mmdd="12-06" data-feast-cal="new">+ Άγ. Νικόλαος (6 Δεκ.)</button>
                <button type="button" class="control-btn" data-feast-preset="Άγιος Σπυρίδων" data-feast-mmdd="12-12" data-feast-cal="new">+ Άγ. Σπυρίδων (12 Δεκ.)</button>
                <button type="button" class="control-btn" data-feast-preset="Όσιος Αθανάσιος Αθωνίτης" data-feast-mmdd="07-05" data-feast-cal="old">+ Άγ. Αθανάσιος Αθωνίτης (5 Ιουλ. Ιουλ.)</button>
                <button type="button" class="control-btn" data-feast-preset="Όσιος Παΐσιος Αγιορείτης" data-feast-mmdd="07-12" data-feast-cal="new">+ Όσ. Παΐσιος (12 Ιουλ.)</button>
                <button type="button" class="control-btn" data-feast-preset="Κοίμηση της Θεοτόκου" data-feast-mmdd="08-15" data-feast-cal="new">+ Κοίμηση Θεοτόκου (15 Αυγ.)</button>
            </div>
            <div class="bm-form-row" style="margin-top:0.65rem">
                <input type="text" id="wsFeastTitle" placeholder="Εορτή ή Άγιος">
                <input type="text" id="wsFeastMmdd" placeholder="ΜΜ-ΗΗ (π.χ. 12-06)" maxlength="5">
                <select id="wsFeastCal" class="cal-select">
                    <option value="new">Νέο Ημερολόγιο</option>
                    <option value="old">Παλαιό Ιουλιανό</option>
                </select>
                <button type="button" class="btn-ecclesiastical" id="wsAddFeastBtn">Προσθήκη Εορτής</button>
            </div>
            <div class="hero-cta-row" style="justify-content:flex-start;margin-top:0.65rem">
                <button type="button" class="control-btn" id="wsFeastsIcsBtn">Προσθήκη Εορτών στο Ημερολόγιο</button>
                <button type="button" class="control-btn" id="wsAnnualIcsBtn">Ετήσιο Εορτολόγιο για Κινητό</button>
                <button type="button" class="control-btn" id="wsFeastsCopyBtn">Αντιγραφή προσωπικής λίστας</button>
            </div>
            <div class="hub-grid" id="wsFeastsList" style="margin-top:0.85rem"></div>
        </div>

        <div class="planner-card" style="margin-top:1.5rem">
            <h2 class="section-title" style="font-size:1.3rem">Προσωπικές Πνευματικές Συλλογές (Φάκελοι)</h2>
            <p class="live-note">Οργανώστε τα αποθηκευμένα αναγνώσματα και μοιραστείτε αν θέλετε μόνο δημόσιους συνδέσμους (χωρίς προσωπικές σημειώσεις).</p>
            <div class="bm-form-row" style="margin-top:0.65rem">
                <input type="text" id="wsNewColName" placeholder="Νέα συλλογή (π.χ. Προσευχές, Μεγίστη Λαύρα)...">
                <button type="button" class="btn-ecclesiastical" id="wsAddColBtn">Δημιουργία Φακέλου</button>
            </div>
            <div class="hub-grid" id="wsCollectionsList" style="margin-top:0.85rem"></div>
        </div>

        <div class="planner-card" style="margin-top:1.5rem">
            <h2 class="section-title" style="font-size:1.3rem">Οι Μονές που Ακολουθώ</h2>
            <p class="live-note"><a href="{esc(rel(wsp_route, 'mones/index.html'))}">Διαχείριση από τον Κατάλογο Μονών →</a></p>
            <div class="hub-grid" id="followedMonasteriesBox" style="margin-top:0.75rem"></div>
        </div>

        <div class="planner-card" style="margin-top:1.5rem">
            <h2 class="section-title" style="font-size:1.3rem">Συνέχιση Ανάγνωσης &amp; Ακρόασης (Προαιρετικά)</h2>
            <label class="news-source-chk" style="margin-top:0.45rem"><input type="checkbox" id="wsTrackCheckpoints"><span>Να θυμάται η συσκευή μου το τελευταίο Ευαγγελικό ανάγνωσμα ή λεπτό ψαλμωδίας (τοπικά / συγχρονίσιμο)</span></label>
            <div class="hub-grid" id="wsResumeBox" style="margin-top:0.75rem"></div>
        </div>

        <div class="planner-card" style="margin-top:1.5rem">
            <h2 class="section-title" style="font-size:1.3rem">Διαμόρφωση Αρχικής Σελίδας, Εμφάνιση &amp; Κατηγορίες Συγχρονισμού</h2>
            <div class="bm-form-row" style="margin-top:0.65rem">
                <div><label for="wsPrefCal" class="muted-sub">Προτιμώμενο Ημερολόγιο:</label><br>
                    <select id="wsPrefCal" class="cal-select">
                        <option value="old">Παλαιό · Ιουλιανό (Αγιορείτικο)</option>
                        <option value="new">Νέο · Εκκλησιαστικό (Ελλάδος)</option>
                        <option value="both">Και τα δύο ισότιμα</option>
                    </select>
                </div>
                <div><label for="wsPrefTheme" class="muted-sub">Θέμα Εμφάνισης:</label><br>
                    <select id="wsPrefTheme" class="cal-select">
                        <option value="byzantine-dark">Βυζαντινό Σκούρο (Προεπιλογή)</option>
                        <option value="parchment-light">Φωτεινή Περγαμηνή</option>
                        <option value="high-contrast">Υψηλή Αντίθεση</option>
                    </select>
                </div>
                <div><label for="wsPrefFont" class="muted-sub">Μέγεθος Γραμματοσειράς:</label><br>
                    <select id="wsPrefFont" class="cal-select">
                        <option value="normal">Κανονικό (προεπιλογή)</option>
                        <option value="large">Μεγάλο ευανάγνωστο</option>
                        <option value="xlarge">Πολύ μεγάλο (Προσβασιμότητα)</option>
                    </select>
                </div>
                <div><label for="wsPrefTz" class="muted-sub">Ζώνη Ώρας:</label><br>
                    <select id="wsPrefTz" class="cal-select">
                        <option value="Europe/Athens">Άθωνας / Ελλάδος (Europe/Athens)</option>
                        <option value="local">Τοπική συσκευής</option>
                    </select>
                </div>
                <div><label for="wsPrefLang" class="muted-sub">Γλώσσα:</label><br>
                    <select id="wsPrefLang" class="cal-select">
                        <option value="el">Ελληνικά</option>
                        <option value="en">English (βασικές σελίδες /en/)</option>
                    </select>
                </div>
            </div>
            <p class="muted-sub" style="margin-top:0.9rem">Επιλογή, απόκρυψη &amp; σειρά ενοτήτων αρχικής σελίδας (αποθηκεύονται αυτόματα):</p>
            <div id="wsHomeCustomizer" style="display:flex;flex-direction:column;gap:0.4rem;margin-top:0.45rem"></div>
            <p class="muted-sub" style="margin-top:0.75rem">Προεπισκόπηση προσωπικής διάταξης:</p>
            <div class="ws-order-preview" id="wsHomePreview"></div>
            <p class="muted-sub" style="margin-top:0.85rem">Κατηγορίες προς αυτόματο συγχρονισμό (όταν είστε συνδεδεμένος με Google &amp; συγκατάθεση):</p>
            <div class="cal-toolbar" style="justify-content:flex-start;margin-top:0.35rem">
                <label class="news-source-chk"><input type="checkbox" data-ws-sync-cat="preferences" checked><span>Προτιμήσεις &amp; Διάταξη</span></label>
                <label class="news-source-chk"><input type="checkbox" data-ws-sync-cat="bookmarks" checked><span>Βιβλιοθήκη (χωρίς σημειώσεις)</span></label>
                <label class="news-source-chk"><input type="checkbox" data-ws-sync-cat="follows" checked><span>Μονές &amp; Εορτές</span></label>
                <label class="news-source-chk"><input type="checkbox" data-ws-sync-cat="collections" checked><span>Φάκελοι Συλλογών</span></label>
                <label class="news-source-chk"><input type="checkbox" data-ws-sync-cat="calendar"><span>Προσωπικό Ημερολόγιο (χωρίς τοπικές σημειώσεις)</span></label>
                <label class="news-source-chk"><input type="checkbox" data-ws-sync-cat="profile"><span>Προφίλ (Όνομα, Πόλη &amp; Ονομαστική Εορτή)</span></label>
                <label class="news-source-chk"><input type="checkbox" data-ws-sync-cat="reading"><span>Θέση Ανάγνωσης</span></label>
                <label class="news-source-chk"><input type="checkbox" data-ws-sync-cat="trips"><span>Ημερομηνίες Προσκυνήματος</span></label>
            </div>
            <div class="hero-cta-row" style="justify-content:flex-start;margin-top:0.85rem">
                <label class="news-source-chk" style="width:100%"><input type="checkbox" id="wsSimpleMode"><span>Απλή Προβολή (Μεγαλύτερα γράμματα, λιγότερα μενού &amp; άμεσες συντομεύσεις στην αρχική)</span></label>
                <button type="button" class="btn-ecclesiastical" id="wsSavePrefsBtn">Αποθήκευση Προτιμήσεων</button>
                <button type="button" class="control-btn" id="wsResetPrefsBtn">Επαναφορά προεπιλογών (μόνο ρυθμίσεις)</button>
            </div>
            <div id="pwaInstallBox" style="margin-top:1.1rem;padding-top:0.85rem;border-top:1px solid var(--color-border)"></div>
        </div>

        <div id="studyPlannerApp" class="personal-app-panel" style="margin-top:1.5rem"></div>

        <div class="planner-card" id="dateFinderApp" style="margin-top:1.5rem">
            <h2 class="section-title" style="font-size:1.35rem">Εντοπιστής Κατάλληλων Ημερομηνιών Προσκυνήματος</h2>
            <p class="live-note">Συνδυάζει το ελεύθερο διάστημά σας, το προσωπικό σας ημερολόγιο, τις εορτές (Παλαιό/Νέο) και τις πανηγύρεις Μονών.</p>
            <div class="cal-toolbar" style="justify-content:flex-start;margin-top:0.55rem" id="dfToolbar"></div>
            <p class="live-note" id="dfStatus" role="status" style="margin-top:0.45rem"></p>
            <div class="hub-grid" id="dfResults" style="margin-top:0.75rem"></div>
        </div>

        <div class="planner-card" id="privacy" style="margin-top:1.5rem">
            <h2 class="section-title" style="font-size:1.3rem">Ιδιωτικότητα &amp; Διαχείριση Λογαριασμού</h2>
            <p class="live-note">Οι προσωπικές σας σημειώσεις τηρούνται μόνο τοπικά στον browser σας. Όλο το περιεχόμενο του ιστοτόπου παραμένει δημόσιο χωρίς εγγραφή. Υπεύθυνος επεξεργασίας: Προσκυνηματική Συντροφιά «Αγιορείτικο Προσκύνημα» (<a href="mailto:fyleas@yahoo.com">fyleas@yahoo.com</a>) · Εκτελών (προαιρετικά μόνο κατόπιν σύνδεσης): Google Firebase Auth &amp; Cloud Firestore Spark (`fyleas4`). Δείτε την <a href="{esc(rel(wsp_route, 'aporrito/index.html'))}">Πολιτική Απορρήτου</a>. Έχετε δικαίωμα διόρθωσης και οριστικής διαγραφής ανά πάσα στιγμή.</p>
            <div class="hero-cta-row" style="justify-content:flex-start;margin-top:0.85rem">
                <button type="button" class="control-btn" id="wsDeleteCloudBtn" hidden>Διαγραφή Cloud Δεδομένων</button>
                <button type="button" class="control-btn" id="wsDeleteAccountBtn" hidden>Οριστική Διαγραφή Λογαριασμού</button>
            </div>
        </div>
    </div></section>'''
    write_page(wsp_route, 'Το Προσκυνητάρι μου (Προσωπικός Χώρος)', 'Προσωπικό ψηφιακό προσκυνητάρι: αγαπημένες εορτές, συλλογές, παρακολούθηση Μονών, προτιμήσεις και προαιρετικός συγχρονισμός Firebase.', wsp_body, group=wsp_route, extra_scripts=live_scripts(wsp_route, with_news=True, with_search=True))

    # 11G. ΤΟΠΟΘΕΣΙΑ, ΧΑΡΤΗΣ, ΝΑΟΙ ΚΟΝΤΑ ΜΟΥ, ΠΥΞΙΔΑ & GPX (topothesia/index.html)
    top_route = 'topothesia/index.html'
    top_body = f'''
    <section class="page-section"><div class="wrap" id="locationApp">
        {page_intro('Γεωγραφία & Περιήγηση', 'Τοποθεσία, Διαδραστικός Χάρτης & Ναοί Κοντά μου', 'Προαιρετική αναγνώριση περιοχής (χωρίς αποστολή GPS στον server), διαδραστικός χάρτης Άθωνα, αναζήτηση Ορθοδόξων Ναών (Overpass OSM), ψηφιακή πυξίδα & GPX.')}

        <div class="planner-card">
            <h2 class="section-title" style="font-size:1.3rem">Επιλογή Περιοχής ή Προαιρετικό GPS Συσκευής</h2>
            <p class="live-note" id="locStatus" role="status"></p>
            <div class="cal-toolbar" style="justify-content:flex-start;margin-top:0.65rem">
                <label for="locRegionSelect" class="sr-only">Περιοχή αναφοράς</label>
                <select id="locRegionSelect" class="cal-select">
                    <option value="karyes">Καρυές (Άγιον Όρος)</option>
                    <option value="dafni">Λιμένας Δάφνης</option>
                    <option value="ouranoupoli">Ουρανούπολη</option>
                    <option value="thessaloniki">Θεσσαλονίκη</option>
                    <option value="athens">Αθήνα</option>
                </select>
                <button type="button" class="btn-ecclesiastical" id="locGpsBtn">Χρήση της τοποθεσίας μου (GPS)</button>
                <button type="button" class="control-btn" id="locWeatherBtn">Τοπικός Καιρός (Open-Meteo)</button>
                <button type="button" class="control-btn" id="wakeLockBtn">Διατήρηση οθόνης ενεργής</button>
            </div>
            <p class="live-note" id="locWeatherOut" role="status" style="margin-top:0.45rem"></p>
            <div class="hub-card" id="locContextBox" style="margin-top:0.75rem"></div>
            <div class="hub-card" id="locPlanBox" style="margin-top:0.75rem"></div>
        </div>

        <div class="planner-card" style="margin-top:1.5rem">
            <h2 class="section-title" style="font-size:1.3rem">Διαδραστικός Χάρτης Αγίου Όρους &amp; Προσωπικές Σημάνσεις</h2>
            <p class="live-note">Μονές Άθωνα (Πορφυρό), Θέλω να επισκεφθώ (Χρυσό), Έχω επισκεφθεί (Πράσινο) — απαιτείται σύνδεση με Google· μένουν τοπικά στη συσκευή σας (και οι ιδιωτικές σημειώσεις χάρτη παραμένουν αυστηρά τοπικές ακόμα και με συγχρονισμό cloud). <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">&copy; OpenStreetMap</a>.</p>
            <div class="map-compass-stage" id="mapCompassStage" style="margin-top:0.75rem">
                <div class="map-rotator" id="mapRotator">
                    <div id="athosLeafletMap" class="leaflet-map-box" role="region" aria-label="Διαδραστικός χάρτης Αγίου Όρους"></div>
                </div>
                <div class="map-hud-corner" id="mapCompassHud">
                    <div class="map-hud-buttons">
                        <button type="button" class="control-btn map-hud-btn" id="mapCompassToggleBtn" aria-expanded="false" aria-controls="mapCompassMiniCard">Πυξίδα</button>
                        <button type="button" class="control-btn map-hud-btn" id="compassResetNorthBtn" title="Επαναφορά χάρτη στον Βορρά (0°)" aria-label="Επαναφορά χάρτη στον Βορρά">Β ↑ 0°</button>
                    </div>
                    <div class="map-compass-mini" id="mapCompassMiniCard" hidden>
                        <svg viewBox="0 0 100 100" width="76" height="76" aria-hidden="true">
                            <circle cx="50" cy="50" r="44" fill="#17130f" stroke="#d4b36c" stroke-width="2"/>
                            <g id="hudCompassRing" style="transform-origin:50px 50px">
                                <text x="50" y="15" text-anchor="middle" fill="#e56b6f" font-size="11" font-weight="700">Β</text>
                                <text x="86" y="54" text-anchor="middle" fill="#c6b79c" font-size="9">Α</text>
                                <text x="50" y="91" text-anchor="middle" fill="#c6b79c" font-size="9">Ν</text>
                                <text x="14" y="54" text-anchor="middle" fill="#c6b79c" font-size="9">Δ</text>
                                <polygon points="50,20 54,48 50,43 46,48" fill="#b93842"/>
                                <polygon points="50,80 54,52 50,57 46,52" fill="#8b7d65"/>
                            </g>
                            <g id="hudCompassDestArrow" style="transform-origin:50px 50px">
                                <polygon points="50,22 55,46 50,41 45,46" fill="#d4b36c"/>
                            </g>
                            <circle cx="50" cy="50" r="3.5" fill="#f2e8d4"/>
                        </svg>
                        <div class="map-compass-mini-meta">
                            <strong id="hudCompassHeading">0° Βόρεια</strong>
                            <span id="hudCompassDest">Επιλέξτε προορισμό</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div class="content-grid" style="margin-top:1.5rem">
            <div class="planner-card" id="compassPanelCard">
                <h2 class="section-title" style="font-size:1.25rem">Ψηφιακή Πυξίδα, GPS &amp; Προσανατολισμός Χάρτη</h2>
                <div class="bm-form-row" style="margin-top:0.5rem">
                    <label for="compassTargetSel" class="sr-only">Προορισμός πυξίδας</label>
                    <select id="compassTargetSel" class="cal-select"></select>
                    <button type="button" class="control-btn" id="compassSensorBtn">Ενεργοποίηση Αισθητήρων</button>
                </div>
                <div class="cal-toolbar" style="justify-content:flex-start;margin-top:0.45rem">
                    <button type="button" class="control-btn mini-save-btn" id="compassPickMapBtn" aria-pressed="false">Επιλογή σημείου στον χάρτη</button>
                    <button type="button" class="control-btn mini-save-btn" id="compassRotateMapBtn" aria-pressed="false">Περιστροφή χάρτη: Ανενεργή</button>
                    <button type="button" class="control-btn mini-save-btn" id="compassResetNorthMainBtn">Επαναφορά στον Βορρά</button>
                </div>
                <div class="compass-panel-layout">
                    <div class="compass-rose" aria-hidden="true">
                        <svg id="compassRoseSvg" viewBox="0 0 120 120" width="136" height="136">
                            <circle cx="60" cy="60" r="54" fill="#17130f" stroke="#d4b36c" stroke-width="2"/>
                            <circle cx="60" cy="60" r="42" fill="none" stroke="rgba(212,179,108,0.22)" stroke-width="1"/>
                            <polygon points="60,3 64,11 56,11" fill="#e0ca92"/>
                            <g id="compassDialRing" style="transform-origin:60px 60px">
                                <text x="60" y="21" text-anchor="middle" fill="#e56b6f" font-size="11" font-weight="700">Β</text>
                                <text x="87" y="32" text-anchor="middle" fill="#c6b79c" font-size="7.5">ΒΑ</text>
                                <text x="102" y="63" text-anchor="middle" fill="#e0ca92" font-size="10">Α</text>
                                <text x="87" y="92" text-anchor="middle" fill="#c6b79c" font-size="7.5">ΝΑ</text>
                                <text x="60" y="105" text-anchor="middle" fill="#e0ca92" font-size="10">Ν</text>
                                <text x="33" y="92" text-anchor="middle" fill="#c6b79c" font-size="7.5">ΝΔ</text>
                                <text x="18" y="63" text-anchor="middle" fill="#e0ca92" font-size="10">Δ</text>
                                <text x="33" y="32" text-anchor="middle" fill="#c6b79c" font-size="7.5">ΒΔ</text>
                                <polygon points="60,26 64,58 60,52 56,58" fill="#b93842"/>
                                <polygon points="60,94 64,62 60,68 56,62" fill="#8b7d65"/>
                            </g>
                            <g id="compassMoveArrow" style="transform-origin:60px 60px" hidden>
                                <line x1="60" y1="60" x2="60" y2="27" stroke="#60a5fa" stroke-width="2" stroke-dasharray="3,2"/>
                                <polygon points="60,22 63.5,30 56.5,30" fill="#60a5fa"/>
                            </g>
                            <g id="compassNeedle" style="transform-origin:60px 60px">
                                <polygon points="60,24 65,60 60,53 55,60" fill="#d4b36c"/>
                            </g>
                            <circle cx="60" cy="60" r="4.5" fill="#f2e8d4" stroke="#17130f" stroke-width="1"/>
                        </svg>
                    </div>
                    <div class="compass-readout-col">
                        <div class="compass-degree-badge" id="compassDegreeBadge" aria-live="polite">0° Βόρεια</div>
                        <p class="live-note" id="compassOutput" role="status"></p>
                        <div class="compass-meta-grid">
                            <div class="compass-meta-item"><span class="compass-meta-k">Αναφορά Βορρά</span><strong id="compassNorthType">Χειροκίνητη / Προεπιλογή</strong></div>
                            <div class="compass-meta-item"><span class="compass-meta-k">Ακρίβεια &amp; Βαθμονόμηση</span><strong id="compassAccuracyNote">Αναμονή αισθητήρα</strong></div>
                            <div class="compass-meta-item"><span class="compass-meta-k">Κατεύθυνση Κίνησης (GPS)</span><strong id="compassMovementNote">Αναμονή κίνησης GPS</strong></div>
                        </div>
                    </div>
                </div>
                <div class="compass-slider-row">
                    <label for="compassManualRange" class="muted-sub">Χειροκίνητη προσομοίωση προσανατολισμού (Υπολογιστής · 0°–359°):</label>
                    <input type="range" id="compassManualRange" min="0" max="359" value="0" aria-label="Χειροκίνητος προσανατολισμός σε μοίρες">
                </div>
            </div>

            <div class="planner-card">
                <h2 class="section-title" style="font-size:1.25rem">Επιτόπια Πεζοπορία &amp; Αρχείο GPX (Τοπικά)</h2>
                <p class="live-note">Ανοίξτε τοπικό αρχείο `.gpx` (π.χ. από τους Φίλους του Αγίου Όρους) χωρίς αποστολή σε server.</p>
                <div class="cal-toolbar" style="justify-content:flex-start;margin-top:0.5rem">
                    <button type="button" class="control-btn" id="walkStartBtn">Έναρξη Περιήγησης GPS</button>
                    <button type="button" class="control-btn" id="walkStopBtn" disabled>Διακοπή Περιήγησης</button>
                    <input type="file" id="gpxFileIn" accept=".gpx,application/gpx+xml" aria-label="Επιλογή αρχείου GPX">
                </div>
                <p class="live-note" id="gpxStats" role="status" style="margin-top:0.45rem"></p>
                <svg id="gpxElevationSvg" viewBox="0 0 300 80" width="100%" height="80" hidden style="background:#17130f;border:1px solid #4c3c27;border-radius:4px;margin-top:0.45rem"></svg>
                <p class="muted-sub" style="margin-top:0.5rem">Επιβεβαιωμένα μονοπάτια: <a href="https://www.athosfriends.org/following_the_footpaths/" target="_blank" rel="noopener noreferrer">FoMA ↗</a> · <a href="https://filathonites.org/path-information/" target="_blank" rel="noopener noreferrer">Filathonites ↗</a></p>
            </div>
        </div>

        <div class="planner-card" id="opportunityFinder" style="margin-top:1.5rem">
            <h2 class="section-title" style="font-size:1.3rem">Ανιχνευτής Προσκυνηματικών Ευκαιριών</h2>
            <p class="live-note">Τι μπορώ να επισκεφθώ σήμερα, κοντά μου; Συνδυασμός τοποθεσίας, εορτολογίου και διαθέσιμου χρόνου (ευθείες αποστάσεις, ενδεικτικά).</p>
            <div class="cal-toolbar" style="justify-content:flex-start;margin-top:0.55rem" id="oppToolbar"></div>
            <p class="live-note" id="oppStatus" role="status" style="margin-top:0.45rem"></p>
            <div class="hub-grid" id="oppResults" style="margin-top:0.75rem"></div>
        </div>

        <div class="planner-card" style="margin-top:1.5rem">
            <h2 class="section-title" style="font-size:1.3rem">«Ορθόδοξοι Ναοί Κοντά μου» (Overpass OSM &amp; Κατάλογοι)</h2>
            <div class="cal-toolbar" style="justify-content:flex-start;margin-top:0.55rem">
                <label for="churchRadius" class="muted-sub">Ακτίνα:</label>
                <select id="churchRadius" class="cal-select">
                    <option value="5000">5 χλμ</option>
                    <option value="10000" selected>10 χλμ</option>
                    <option value="20000">20 χλμ</option>
                </select>
                <button type="button" class="btn-ecclesiastical" id="churchSearchBtn">Αναζήτηση Ορθοδόξων Ναών</button>
            </div>
            <p class="live-note" id="churchStatus" role="status" style="margin-top:0.45rem"></p>
            <div class="hub-grid" id="churchResults" style="margin-top:0.75rem"></div>
            <p class="muted-sub" style="margin-top:0.75rem">Επίσημοι &amp; διεθνείς κατάλογοι: <a href="https://www.assemblyofbishops.org/directories/parishes" target="_blank" rel="noopener noreferrer">Assembly of Orthodox Bishops (USA) ↗</a> · <a href="https://orthodox-world.org/en" target="_blank" rel="noopener noreferrer">Orthodox World ↗</a> · <a href="https://orthodoxdirectory.com/" target="_blank" rel="noopener noreferrer">Orthodox Directory ↗</a></p>
        </div>

        <div class="planner-card" style="margin-top:1.5rem">
            <h2 class="section-title" style="font-size:1.3rem">Κοντινές Ιερές Μονές, Σκήτες &amp; Προσωπικός Χάρτης</h2>
            <p class="live-note">Οι αποστάσεις υπολογίζονται σε ευθεία γραμμή — πατήστε «Θέλω» ή «Επισκέφθηκα» για να χρωματίσετε τον προσωπικό σας χάρτη.</p>
            <div class="hub-grid" id="locNearbyGrid" style="margin-top:0.75rem"></div>
        </div>

        <div class="planner-card" id="geoGuide" style="margin-top:1.5rem">
            <h2 class="section-title" style="font-size:1.3rem">Γεωγραφικός Ξεναγός — Τι Βρίσκεται Γύρω μου</h2>
            <p class="live-note">Αυτόματη ξενάγηση βάσει θέσης: ιστορία, Άγιοι, εορτές και φως ημέρας. Οι αποστάσεις και χρόνοι είναι ενδεικτικοί (ευθεία γραμμή).</p>
            <div class="cal-toolbar" style="justify-content:flex-start;margin-top:0.55rem">
                <button type="button" class="btn-ecclesiastical" id="geoGuideBtn">Ανακαλύψτε Γύρω μου</button>
                <button type="button" class="control-btn" id="geoGuideTtsBtn" hidden>Ανάγνωση Ξενάγησης 🔊</button>
                <button type="button" class="control-btn" id="geoGuideNextBtn" hidden>Επόμενο Σημείο →</button>
            </div>
            <div class="hub-grid" id="geoGuideContent" style="margin-top:0.75rem"></div>
        </div>

        <div class="planner-card" style="margin-top:1.5rem">
            <h2 class="section-title" style="font-size:1.3rem">Ιστορικά Λήμματα Γύρω από την Περιοχή (Wikipedia Geosearch)</h2>
            <button type="button" class="control-btn" id="wikiGeoBtn" style="margin-top:0.5rem">Αναζήτηση Λημμάτων στην Wikipedia (10 χλμ)</button>
            <div class="hub-grid" id="wikiGeoResults" style="margin-top:0.75rem"></div>
        </div>

        <div class="planner-card qr-box" style="margin-top:1.5rem" data-qr-host data-qr-url="https://fyleas.github.io/topothesia/" data-qr-slug="topothesia">
            <h2 class="section-title" style="font-size:1.25rem">Εκτυπώσιμος Κωδικός QR Σελίδας</h2>
        </div>
    </div></section>'''
    write_page(top_route, 'Τοποθεσία, Χάρτης & Ορθόδοξοι Ναοί', 'Προαιρετική τοποθεσία GPS, διαδραστικός χάρτης Άθωνα, αναζήτηση Ορθοδόξων Ναών κοντά σας, ψηφιακή πυξίδα, GPX και QR.', top_body, group=top_route, extra_scripts=live_scripts(top_route))

    # 11H. ΠΟΥ ΕΧΕΙ ΑΚΟΛΟΥΘΙΑ ΣΗΜΕΡΑ, ΕΝΟΡΙΑΚΑ ΠΡΟΓΡΑΜΜΑΤΑ & ΖΩΝΤΑΝΕΣ ΜΕΤΑΔΟΣΕΙΣ (akolouthies/index.html)
    par_route = 'akolouthies/index.html'
    par_body = f'''
    <section class="page-section"><div class="wrap" id="parishApp">
        {page_intro('Καθημερινή Λειτουργική Ζωή', 'Πού έχει Θεία Λειτουργία & Ακολουθίες Σήμερα', 'Δημόσια προγράμματα ενοριών (.ics / RRULE), κοντινοί Ορθόδοξοι ναοί, δωρεάν εργαλείο ενορίας με QR & επίσημος οδηγός ραδιοφωνικών/τηλεοπτικών μεταδόσεων.')}
        {shared_date_bar_html(par_route)}
        <div class="planner-card" style="margin-bottom:1.5rem">
            <h2 class="section-title" style="font-size:1.3rem">Εκκλησιαστικές Ακολουθίες &amp; Εισαγωγή Δημόσιου Προγράμματος (.ics)</h2>
            <p class="live-note" id="parishScheduleCount" role="status"></p>
            <div class="cal-toolbar" style="justify-content:flex-start;margin-top:0.65rem">
                <label class="muted-sub">Περιοχή:
                    <select id="parishAreaSel" class="cal-select">
                        <option value="thessaloniki">Θεσσαλονίκη</option>
                        <option value="athens">Αθήνα</option>
                        <option value="volos">Νέα Ιωνία Βόλου</option>
                        <option value="ouranoupoli">Ουρανούπολη</option>
                    </select>
                </label>
                <button type="button" class="control-btn" data-parish-range="today" aria-pressed="true">Σήμερα</button>
                <button type="button" class="control-btn" data-parish-range="tomorrow" aria-pressed="false">Αύριο</button>
                <button type="button" class="control-btn" data-parish-range="week" aria-pressed="false">7 Ημέρες</button>
                <button type="button" class="control-btn" data-parish-type="all" aria-pressed="true">Όλες</button>
                <button type="button" class="control-btn" data-parish-type="liturgy" aria-pressed="false">Θεία Λειτουργία</button>
                <button type="button" class="control-btn" data-parish-type="vespers" aria-pressed="false">Εσπερινός</button>
                <button type="button" class="control-btn" data-parish-type="vigil" aria-pressed="false">Αγρυπνία</button>
                <button type="button" class="control-btn" id="parishGpsBtn">{ico_svg('locate-fixed', 16)} Η θέση μου (GPS)</button>
                <label class="muted-sub">Ώρες: <input type="time" id="parishTimeFrom" value="00:00"> – <input type="time" id="parishTimeTo" value="23:59"></label>
                <label class="news-source-chk"><input type="checkbox" id="parishFeastMatchOnly"><span>Σχετικές με σημερινή / προσωπική εορτή</span></label>
            </div>
            <div class="bm-form-row" style="margin-top:0.75rem">
                <input type="text" id="parishIcsName" placeholder="Όνομα ενορίας (προαιρετικό, π.χ. Ι.Ν. Ευαγγελιστρίας)">
                <input type="file" id="parishIcsFile" accept=".ics,text/calendar">
                <button type="button" class="control-btn" id="parishClearFeedsBtn">Καθαρισμός τοπικών .ics</button>
            </div>
            <p class="live-note" id="parishIcsStatus" role="status" style="margin-top:0.4rem"></p>
            <div class="hub-grid" id="parishScheduleList" style="margin-top:0.85rem"></div>
        </div>

        <div class="planner-card" style="margin-bottom:1.5rem">
            <h2 class="section-title" style="font-size:1.3rem">Κοντινοί Ορθόδοξοι Ναοί (OpenStreetMap) &amp; Επαληθευμένες Πηγές Ενοριών</h2>
            <p class="live-note">Εμφανίζει πραγματικούς ναούς κοντά σας (χωρίς συλλογή ιστορικού θέσης) και επίσημες ενοριακές πηγές που δημοσιεύουν προγράμματα ακολουθιών.</p>
            <div class="hero-cta-row" style="justify-content:flex-start;margin-top:0.55rem">
                <button type="button" class="btn-ecclesiastical" id="parishOsmSearchBtn">Αναζήτηση Ναών (OSM · 10 χλμ)</button>
            </div>
            <p class="live-note" id="parishOsmStatus" role="status" style="margin-top:0.45rem"></p>
            <div class="hub-grid" id="parishOsmResults" style="margin-top:0.75rem"></div>
            <div class="hub-grid" style="margin-top:1rem">
                <article class="hub-card"><span class="hub-card-kicker">Πραγματικό Πρόγραμμα Ενορίας</span><h3><a href="https://inev.gr/diaconia/programma-akolouthion/" target="_blank" rel="noopener noreferrer">Ι.Ν. Ευαγγελιστρίας Ν. Ιωνίας Βόλου ↗</a></h3><p>Εβδομαδιαίο δημοσιευμένο πρόγραμμα ιερών ακολουθιών.</p></article>
                <article class="hub-card"><span class="hub-card-kicker">Ιερά Μητρόπολη</span><h3><a href="https://imkby.gr/" target="_blank" rel="noopener noreferrer">Ι.Μ. Καισαριανής, Βύρωνος &amp; Υμηττού ↗</a></h3><p>Εβδομαδιαίο μητροπολιτικό πρόγραμμα ακολουθιών και πανηγύρεων.</p></article>
                <article class="hub-card"><span class="hub-card-kicker">Μηνιαίο Πρόγραμμα</span><h3><a href="https://www.inmm.gr/index.php/el/leitourgiki-zoi/ieres-akolouthies" target="_blank" rel="noopener noreferrer">Ι.Ν. Μεταμορφώσεως Μοσχάτου ↗</a></h3><p>Δημοσιευμένα μηνιαία προγράμματα ακολουθιών.</p></article>
                <article class="hub-card"><span class="hub-card-kicker">iCalendar Διασποράς</span><h3><a href="https://stjohngoc.org/schedule/" target="_blank" rel="noopener noreferrer">St. John Greek Orthodox Church (iCal) ↗</a></h3><p>Ενορία εξωτερικού με δημόσια συνδρομή ημερολογίου iCalendar.</p></article>
                <article class="hub-card"><span class="hub-card-kicker">Ελληνική Πλατφόρμα</span><h3><a href="https://www.enoriadrasis.gr/" target="_blank" rel="noopener noreferrer">Ενορία Δράσης ↗</a></h3><p>Γεωγραφική αναζήτηση εκκλησιαστικών ακολουθιών &amp; δραστηριοτήτων.</p></article>
                <article class="hub-card"><span class="hub-card-kicker">Αναζήτηση Ναών (Διεθνώς)</span><h3><a href="https://orthodoxatlas.org/" target="_blank" rel="noopener noreferrer">Orthodox Atlas ↗</a></h3><p>Γενικός κατάλογος ναών (ελέγχετε πάντα τη δικαιοδοσία: Οικουμενικό Πατριαρχείο / Εκκλησία της Ελλάδος).</p></article>
            </div>
        </div>

        <div class="planner-card" style="margin-bottom:1.5rem">
            <h2 class="section-title" style="font-size:1.3rem">Δωρεάν Ψηφιακές Υπηρεσίες για Ενορίες (Εκτυπώσιμο Πρόγραμμα, .ics &amp; QR)</h2>
            <p class="live-note">Δημιουργήστε εκτυπώσιμο εβδομαδιαίο πρόγραμμα, αρχείο `.ics` και κωδικό QR για τον πίνακα ανακοινώσεων του ναού. Οι επίσημες συνεργαζόμενες ενορίες εγκρίνονται μόνο με διαχειριστική επιβεβαίωση.</p>
            <form id="parishCreatorForm" class="bm-form-row" style="margin-top:0.65rem">
                <input type="text" id="pfParishName" placeholder="Ονομασία Ιερού Ναού / Ενορίας *" required maxlength="80">
                <input type="text" id="pfServiceTitle" placeholder="Ακολουθία (π.χ. Όρθρος &amp; Θεία Λειτουργία)" maxlength="80">
                <select id="pfDayCode" class="cal-select">
                    <option value="SU">Κάθε Κυριακή</option>
                    <option value="SA">Κάθε Σάββατο</option>
                    <option value="WE">Κάθε Τετάρτη</option>
                    <option value="FR">Κάθε Παρασκευή</option>
                </select>
                <input type="time" id="pfStartTime" value="07:30" aria-label="Ώρα έναρξης">
                <input type="time" id="pfEndTime" value="10:15" aria-label="Ώρα λήξης">
                <button type="submit" class="btn-ecclesiastical">Δημιουργία .ics &amp; QR</button>
                <button type="button" class="control-btn" onclick="window.print()">Εκτύπωση</button>
            </form>
            <p class="live-note" id="parishBuilderStatus" role="status" style="margin-top:0.45rem"></p>
            <div id="parishQrOut" class="qr-card-inner" style="margin-top:0.65rem"></div>
        </div>

        <div class="planner-card" id="broadcastGuideHost">
            <h2 class="section-title" style="font-size:1.3rem">Οδηγός Επίσημων Ορθόδοξων Μεταδόσεων (Ραδιόφωνο &amp; Τηλεόραση)</h2>
            <p class="live-note">Άμεση μετάβαση στους επίσημους σταθμούς. Χωρίς αυθαίρετη αναμετάδοση, χωρίς YouTube API και χωρίς ψεύτικες ενδείξεις «LIVE».</p>
            <div class="cal-toolbar" style="justify-content:flex-start;margin-top:0.6rem">
                <button type="button" class="control-btn" data-broadcast-cat="all" aria-pressed="true">Όλα</button>
                <button type="button" class="control-btn" data-broadcast-cat="radio" aria-pressed="false">Ραδιόφωνο</button>
                <button type="button" class="control-btn" data-broadcast-cat="tv" aria-pressed="false">Τηλεόραση / Διαδίκτυο</button>
            </div>
            <div class="hub-grid" style="margin-top:0.85rem">
                <article class="hub-card" data-broadcast-item="radio"><span class="hub-card-kicker">Επίσημο Ραδιόφωνο</span><h3><a href="https://ecclesiaradio.gr/" target="_blank" rel="noopener noreferrer">Ραδιοφωνικός Σταθμός Εκκλησίας της Ελλάδος ↗</a></h3><p>Ζωντανή ακρόαση και <a href="https://ecclesiaradio.gr/?page_id=2759" target="_blank" rel="noopener noreferrer">εβδομαδιαίο πρόγραμμα ↗</a>.</p><div class="icon-toolbar"><button type="button" class="icon-btn icon-btn-labeled" data-broadcast-remind="Ραδιόφωνο Εκκλησίας (Θεία Λειτουργία)">{ico_svg('calendar-plus', 18)}<span>Υπενθύμιση στο Ημερολόγιο</span></button></div><p class="moni-action-status" data-action-status></p></article>
                <article class="hub-card" data-broadcast-item="radio"><span class="hub-card-kicker">Ορθόδοξο Ραδιόφωνο</span><h3><a href="https://www.orp.gr/wordpress/?page_id=30838" target="_blank" rel="noopener noreferrer">Ορθόδοξη Πορεία (ORP) ↗</a></h3><p>Επίσημη μετάδοση και πρόγραμμα ορθόδοξων εκπομπών.</p><div class="icon-toolbar"><button type="button" class="icon-btn icon-btn-labeled" data-broadcast-remind="Ορθόδοξη Πορεία FM">{ico_svg('calendar-plus', 18)}<span>Υπενθύμιση στο Ημερολόγιο</span></button></div><p class="moni-action-status" data-action-status></p></article>
                <article class="hub-card" data-broadcast-item="radio"><span class="hub-card-kicker">Αθωνικός Πολιτισμός</span><h3><a href="https://www.pemptousia.fm/" target="_blank" rel="noopener noreferrer">Πεμπτουσία FM ↗</a></h3><p>Μουσικές, πατερικές και λειτουργικές εκπομπές (ανοίγει στον επίσημο σταθμό).</p><div class="icon-toolbar"><button type="button" class="icon-btn icon-btn-labeled" data-broadcast-remind="Πεμπτουσία FM">{ico_svg('calendar-plus', 18)}<span>Υπενθύμιση στο Ημερολόγιο</span></button></div><p class="moni-action-status" data-action-status></p></article>
                <article class="hub-card" data-broadcast-item="tv"><span class="hub-card-kicker">Διαδικτυακή Τηλεόραση</span><h3><a href="https://www.pemptousia.gr/" target="_blank" rel="noopener noreferrer">Pemptousia TV ↗</a></h3><p>Αγιορείτικες ομιλίες, ντοκιμαντέρ και μεταδόσεις στην επίσημη πλατφόρμα.</p><div class="icon-toolbar"><button type="button" class="icon-btn icon-btn-labeled" data-broadcast-remind="Pemptousia TV">{ico_svg('calendar-plus', 18)}<span>Υπενθύμιση στο Ημερολόγιο</span></button></div><p class="moni-action-status" data-action-status></p></article>
            </div>
        </div>
    </div></section>'''
    write_page(par_route, 'Ακολουθίες Σήμερα, Ενορίες & Ορθόδοξες Μεταδόσεις', 'Αναζήτηση εκκλησιαστικών ακολουθιών (.ics), κοντινοί Ορθόδοξοι ναοί, δωρεάν εργαλείο ενορίας με QR και επίσημος οδηγός ραδιοτηλεοπτικών μεταδόσεων.', par_body, group=par_route, extra_scripts=live_scripts(par_route, with_growth_next=True))

    # 11I. ΔΙΑΔΡΑΣΤΙΚΟ ΕΥΑΓΓΕΛΙΟ — ΚΛΙΚ ΣΕ ΚΑΘΕ ΛΕΞΗ (evangelio/index.html)
    evg_route = 'evangelio/index.html'
    evg_body = f'''
    <section class="page-section"><div class="wrap" id="gospelInteractiveApp">
        {page_intro('Διαδραστική Μελέτη', 'Διαδραστικό Ευαγγέλιο (Κλικ σε κάθε λέξη)', 'Εκκλησιαστικό Πατριαρχικό Κείμενο 1904: πατήστε οποιαδήποτε λέξη για να δείτε λήμμα, γραμματική ανάλυση, σημασία και παράλληλα χωρία.')}
        <div class="planner-card">
            <div class="cal-toolbar" style="justify-content:space-between">
                <label class="muted-sub">Επιλογή Περικοπής ή Ιερού Ευαγγελίου:
                    <select id="gospelPassageSel" class="cal-select">
                        <optgroup label="Επιλεγμένες Περικοπές Μελέτης">
                            <option value="john1">Κατὰ Ἰωάννην Α΄, 1, 3α (Επιλεγμένο απόσπασμα Προλόγου)</option>
                            <option value="beatitudes">Κατὰ Ματθαῖον Ε΄, 3–4 (Πρώτοι δύο Μακαρισμοί)</option>
                        </optgroup>
                        <optgroup label="Ολόκληρο το Ευαγγέλιο (Πατριαρχικό Κείμενο 1904)">
                            <option value="book:matt">Κατὰ Ματθαῖον (Κεφ. Α΄–ΚΗ΄ · Πλήρες Κείμενο)</option>
                            <option value="book:mark">Κατὰ Μᾶρκον (Κεφ. Α΄–ΙΣΤ΄ · Πλήρες Κείμενο)</option>
                            <option value="book:luke">Κατὰ Λουκᾶν (Κεφ. Α΄–ΚΔ΄ · Πλήρες Κείμενο)</option>
                            <option value="book:john">Κατὰ Ἰωάννην (Κεφ. Α΄–ΚΑ΄ · Πλήρες Κείμενο)</option>
                        </optgroup>
                    </select>
                </label>
                <a class="control-btn" href="{esc(rel(evg_route, 'imerologio/anagnosmata/index.html'))}">Ημερήσια Αναγνώσματα &amp; Πατέρες →</a>
            </div>
            <div id="gospelChapterWrap" class="cal-toolbar" hidden style="justify-content:flex-start;margin-top:0.65rem"></div>
            <h2 id="gospelPassageHeader" class="subsection-heading" style="margin-top:0.85rem">Κατὰ Ἰωάννην Α΄, 1, 3α (Επιλεγμένο απόσπασμα Προλόγου)</h2>
            <div id="gospelTokensHost" class="gospel-passage-flow" role="group" aria-label="Διαδραστικές λέξεις Ευαγγελίου"></div>
            <p class="muted-sub">Πατήστε οποιαδήποτε λέξη παραπάνω (ή επιλέξτε με Tab + Enter) για ανάλυση.</p>
        </div>

        <div class="hub-card" id="gospelWordInspector" style="margin-top:1.25rem"></div>

        <div class="planner-card" style="margin-top:1.35rem">
            <h2 class="section-title" style="font-size:1.25rem">Το Προσωπικό μου Λεξιλόγιο Ευαγγελίου</h2>
            <p class="live-note">Απαιτείται σύνδεση με Google· αποθηκεύεται τοπικά στη συσκευή σας (με προαιρετικό συγχρονισμό cloud μέσω Βιβλιοθήκης, ενώ οι προσωπικές σημειώσεις μένουν αυστηρά τοπικές).</p>
            <div id="gospelVocabList" style="margin-top:0.65rem"></div>
            <hr style="border:none;border-top:1px solid var(--color-border);margin:0.85rem 0">
            <p class="muted-sub">Επίσημες Ελληνορθόδοξες &amp; φιλολογικές πηγές: <a href="https://onlinechapel.goarch.org/biblegreek/" target="_blank" rel="noopener noreferrer">Πατριαρχικό Κείμενο 1904 (GOARCH / Οικ. Πατριαρχείο) ↗</a> · <a href="https://apostoliki-diakonia.gr/" target="_blank" rel="noopener noreferrer">Αποστολική Διακονία ↗</a> · <a href="https://pta.bbaw.de/en/project/data" target="_blank" rel="noopener noreferrer">Πατερικό Αρχείο (PTA) ↗</a> · <a href="https://greekwordnet.chs.harvard.edu/api" target="_blank" rel="noopener noreferrer">Ancient Greek WordNet ↗</a> · <a href="https://scaife.perseus.org/" target="_blank" rel="noopener noreferrer">Λεξικό LSJ (Perseids/Perseus) ↗</a>.</p>
        </div>
    </div></section>'''
    write_page(evg_route, 'Διαδραστικό Ευαγγέλιο (Γραμματική & Λεξικό)', 'Διαδραστική μελέτη του Πατριαρχικού Κειμένου 1904 ανά λέξη: λήμμα, γραμματική μορφή, λεξικογραφικές σημασίες και προσωπικό λεξιλόγιο.', evg_body, group=evg_route, extra_scripts=live_scripts(evg_route, with_growth_next=True))

    # 12. SITEMAP.XML (Clean Search-Console compliant XML; preserves unchanged lastmod for reproducible builds)
    from datetime import datetime, timezone
    today_iso = datetime.now(timezone.utc).strftime('%Y-%m-%d')
    rfc_date = datetime.now(timezone.utc).strftime('%a, %d %b %Y %H:%M:%S +0000')
    existing_sitemap_dates = {}
    sitemap_path = ROOT / 'sitemap.xml'
    if sitemap_path.exists():
        try:
            sm_prev = sitemap_path.read_text(encoding='utf-8')
            for m in re.finditer(r'<loc>(.*?)</loc>\s*<lastmod>(.*?)</lastmod>', sm_prev):
                existing_sitemap_dates[m.group(1)] = m.group(2)
        except Exception:
            pass
    urls_xml = []
    daily_routes = {'index.html', 'imerologio/index.html', 'imerologio/anagnosmata/index.html', 'imerologio/nisteies/index.html', 'synaxari/index.html', 'kairos/index.html', 'epikairotita/index.html'}
    featured_imgs = {
        'index.html': ('photos/hero_icon_cross.jpg', 'Σταυρός κορυφής Άθωνα — Αγιορείτικο Προσκύνημα'),
        'odoiporiko/fysi/index.html': ('photos/hero_icon_cross.jpg', 'Καθιδρύματα και φύση του Αγίου Όρους'),
        'odoiporiko/agiografies/index.html': ('photos/hero_icon_cross.jpg', 'Ιερές Εικόνες και Αγιογραφίες Άθωνα'),
    }
    for r, t, _ in CREATED:
        prio = '1.0' if r == 'index.html' else ('0.8' if r.count('/') == 1 else '0.6')
        freq = 'daily' if r in daily_routes else 'weekly'
        loc_url = esc(canonical_url(r))
        lastmod = today_iso if (r in CHANGED_ROUTES or loc_url not in existing_sitemap_dates) else existing_sitemap_dates[loc_url]
        lines_u = [
            '  <url>',
            f'    <loc>{loc_url}</loc>',
            f'    <lastmod>{lastmod}</lastmod>',
            f'    <changefreq>{freq}</changefreq>',
            f'    <priority>{prio}</priority>',
        ]
        if r in HREFLANG_PAIRS:
            other = HREFLANG_PAIRS[r]
            el_r = other if r.startswith('en/') else r
            en_r = r if r.startswith('en/') else other
            lines_u.append(f'    <xhtml:link rel="alternate" hreflang="el" href="{esc(canonical_url(el_r))}"/>')
            lines_u.append(f'    <xhtml:link rel="alternate" hreflang="en" href="{esc(canonical_url(en_r))}"/>')
            lines_u.append(f'    <xhtml:link rel="alternate" hreflang="x-default" href="{esc(canonical_url(el_r))}"/>')
        if r in featured_imgs:
            img_rel, img_title = featured_imgs[r]
            lines_u.append(f'    <image:image><image:loc>{SITE_URL}{img_rel}</image:loc><image:title>{esc(img_title)}</image:title></image:image>')
        lines_u.append('  </url>')
        urls_xml.append('\n'.join(lines_u))
    sitemap = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n'
        '        xmlns:xhtml="http://www.w3.org/1999/xhtml"\n'
        '        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n'
        + '\n'.join(urls_xml)
        + '\n</urlset>\n'
    )
    write_if_changed(sitemap_path, sitemap)

    # 12B. FEED.XML (RSS 2.0 Discovery Feed; preserves pubDate/lastBuildDate unless feed entries change)
    feed_routes = [
        'index.html', 'imerologio/index.html', 'imerologio/eortes/index.html',
        'imerologio/anagnosmata/index.html', 'imerologio/nisteies/index.html',
        'mones/index.html', 'odigos/index.html', 'proskynima/index.html',
        'topothesia/index.html', 'akolouthies/index.html', 'evangelio/index.html',
        'kairos/index.html', 'ora-athonos/index.html',
        'kartes/index.html', 'syntages/index.html', 'widgets/index.html', 'proskynitari/index.html', 'aporrito/index.html'
    ]
    feed_path = ROOT / 'feed.xml'
    existing_feed_dates = {}
    existing_feed_build = rfc_date
    if feed_path.exists():
        try:
            fd_prev = feed_path.read_text(encoding='utf-8')
            m_bd = re.search(r'<lastBuildDate>(.*?)</lastBuildDate>', fd_prev)
            if m_bd:
                existing_feed_build = m_bd.group(1)
            for m in re.finditer(r'<link>(.*?)</link>[\s\S]*?<pubDate>(.*?)</pubDate>', fd_prev):
                existing_feed_dates[m.group(1)] = m.group(2)
        except Exception:
            pass
    created_map = {r: (t, d) for r, t, d in CREATED}
    rss_items = []
    any_feed_changed = False
    for fr in feed_routes:
        if fr not in created_map:
            continue
        ft, fd = created_map[fr]
        furl = canonical_url(fr)
        efurl = esc(furl)
        route_dirty = (fr in CHANGED_ROUTES) or (efurl not in existing_feed_dates)
        if route_dirty:
            any_feed_changed = True
        pub_dt = rfc_date if route_dirty else existing_feed_dates[efurl]
        rss_items.append(
            f'  <item>\n'
            f'    <title>{esc(ft)}</title>\n'
            f'    <link>{efurl}</link>\n'
            f'    <guid isPermaLink="true">{efurl}</guid>\n'
            f'    <pubDate>{pub_dt}</pubDate>\n'
            f'    <description>{esc(fd)}</description>\n'
            f'  </item>'
        )
    build_dt = rfc_date if any_feed_changed else existing_feed_build
    rss_xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n'
        '<channel>\n'
        '  <title>Αγιορείτικο Προσκύνημα — Άγιον Όρος</title>\n'
        f'  <link>{SITE_URL}</link>\n'
        '  <description>Διπλό αγιορείτικο εορτολόγιο, ημερήσια αναγνώσματα, 20 Ιερές Μονές, βυζαντινή ώρα, καιρός, χάρτης, συνταγές και οδηγός προσκυνητή.</description>\n'
        '  <language>el</language>\n'
        f'  <lastBuildDate>{build_dt}</lastBuildDate>\n'
        f'  <atom:link href="{SITE_URL}feed.xml" rel="self" type="application/rss+xml"/>\n'
        + '\n'.join(rss_items)
        + '\n</channel>\n</rss>\n'
    )
    write_if_changed(feed_path, rss_xml)

    # 12C. CUSTOM 404.HTML (Not included in sitemap; guides lost visitors back cleanly)
    not_found_html = f'''<!DOCTYPE html>
<html lang="el">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <title>Η σελίδα δεν βρέθηκε | Αγιορείτικο Προσκύνημα</title>
    <meta name="robots" content="noindex, follow">
    <link rel="icon" href="/favicon.ico?v=2" sizes="any">
    <link rel="stylesheet" href="/css/style.css">
</head>
<body>
    <main class="page-section"><div class="wrap" style="max-width:720px;margin:2rem auto;text-align:center">
        <p class="hero-kicker">Σφάλμα 404</p>
        <h1 class="section-title">Η σελίδα δεν βρέθηκε</h1>
        <p class="editorial-prose">Ο σύνδεσμος που ακολουθήσατε ενδέχεται να έχει μετακινηθεί. Χρησιμοποιήστε την αναζήτηση ή επιλέξτε μία από τις κύριες ενότητες παρακάτω.</p>
        <form action="/anazitisi/index.html" method="get" class="bm-form-row" style="justify-content:center;margin:1.25rem 0">
            <label for="errSearchInput" class="sr-only">Αναζήτηση</label>
            <input type="search" id="errSearchInput" name="q" class="search-input" placeholder="Αναζήτηση σε Μονές, Αγίους, Εορτές...">
            <button type="submit" class="btn-ecclesiastical">Αναζήτηση</button>
        </form>
        <div class="hero-cta-row">
            <a href="/" class="btn-ecclesiastical secondary">Αρχική Σελίδα</a>
            <a href="/imerologio/" class="btn-ecclesiastical secondary">Ημερολόγιο &amp; Εορτές</a>
            <a href="/mones/" class="btn-ecclesiastical secondary">Ιερές Μονές</a>
            <a href="/odigos/" class="btn-ecclesiastical secondary">Οδηγός Προσκυνητή</a>
        </div>
    </div></main>
</body>
</html>'''
    (ROOT / '404.html').write_text(not_found_html, encoding='utf-8')

    # 13. ROBOTS.TXT (Disallow /temp/ + allow search/AI crawlers)
    robots = '''# Search Engines & AI Crawlers Welcome
User-agent: *
Allow: /
Disallow: /temp/
Disallow: /scripts/

User-agent: Googlebot
Allow: /
Disallow: /temp/

User-agent: Bingbot
Allow: /
Disallow: /temp/

User-agent: Google-Extended
Allow: /
Disallow: /temp/

User-agent: OAI-SearchBot
Allow: /
Disallow: /temp/

User-agent: ChatGPT-User
Allow: /
Disallow: /temp/

User-agent: GPTBot
Allow: /
Disallow: /temp/

User-agent: ClaudeBot
Allow: /
Disallow: /temp/

User-agent: Claude-User
Allow: /
Disallow: /temp/

User-agent: anthropic-ai
Allow: /
Disallow: /temp/

User-agent: PerplexityBot
Allow: /
Disallow: /temp/

User-agent: Applebot-Extended
Allow: /
Disallow: /temp/

Sitemap: https://fyleas.github.io/sitemap.xml
# LLM Discovery: https://fyleas.github.io/llms.txt
# Full LLM Context: https://fyleas.github.io/llms-full.txt
'''
    (ROOT / 'robots.txt').write_text(robots, encoding='utf-8')

    # 14. LLMS.TXT
    llms_txt = '''# Αγιορείτικο Προσκύνημα — Προσκυνηματική Συντροφιά

> Ελληνόφωνος πολυσέλιδος ιστότοπος αφιερωμένος στην ορθόδοξη προσκυνηματική συντροφιά «Αγιορείτικο Προσκύνημα» και στο Άγιον Όρος («Περιβόλι της Παναγίας»). Περιλαμβάνει 78 σελίδες με ιστορικές πληροφορίες, κατάλογο επικοινωνίας των 20 Ιερών Μονών και 6 Σκητών, πνευματικούς λόγους, 577 τεκμήρια αρχείου (φωτογραφίες, αγιογραφίες & χάρτες), βίντεο, βυζαντινή υμνολογία και οδηγό προσκυνητή.

- Canonical URL: https://fyleas.github.io/
- Γλώσσα / Language: Ελληνικά (`el`)
- Επικοινωνία: fyleas@yahoo.com
- Πλήρες αρχείο για AI / Full LLM context: https://fyleas.github.io/llms-full.txt

## Κύριες Σελίδες (Main Routes)

- [Αρχική](https://fyleas.github.io/) (με ζωντανό ρολόι βυζαντινής ώρας, διπλό ημερολόγιο Παλαιό/Νέο, αντίστροφη μέτρηση εορτών & καιρό Άθωνα)
- [Εκκλησιαστικό Ημερολόγιο](https://fyleas.github.io/imerologio/) ([Κύκλος Έτους](https://fyleas.github.io/imerologio/kyklos/), [Νηστειολόγιο](https://fyleas.github.io/imerologio/nisteies/), [Αναγνώσματα](https://fyleas.github.io/imerologio/anagnosmata/), [Μεγάλες Εορτές](https://fyleas.github.io/imerologio/eortes/))
- [Συναξάρι & Ελληνικό Αγιολόγιο](https://fyleas.github.io/synaxari/)
- [Ψηφιακό Αναλόγιο](https://fyleas.github.io/analogio/) & [Προσωπικό Αναγνωστήριο](https://fyleas.github.io/anagnostirio/)
- [Προσωπικός Σχεδιαστής Προσκυνήματος](https://fyleas.github.io/proskynima/)
- [Ψηφιακή Κιβωτός & Εικονικές Περιηγήσεις](https://fyleas.github.io/perihgiseis/) & [Ψηφιακή Βιβλιοθήκη](https://fyleas.github.io/vivliothiki/)
- [Κέντρο Αξιοπιστίας Πηγών](https://fyleas.github.io/piges/)
- [Βυζαντινή & Αγιορείτικη Ώρα](https://fyleas.github.io/ora-athonos/) (Ανατολή, Δύση, Σύστημα Ιβήρων)
- [Καιρός στο Άγιον Όρος](https://fyleas.github.io/kairos/) (Καρυές, Δάφνη, Κορυφή Άθωνα)
- [Εκκλησιαστικά Νέα & Μεταδόσεις](https://fyleas.github.io/epikairotita/)
- [Η Προσκυνηματική μας Συντροφιά](https://fyleas.github.io/syntrofia/)
- [Το Περιβόλι της Παναγίας (Άγιον Όρος)](https://fyleas.github.io/agion-oros/)
- [Ιερές Μονές και Σκήτες](https://fyleas.github.io/mones/) (20 Κυρίαρχες Μονές + 6 Σκήτες + 26 σελίδες καθιδρυμάτων)
- [Πνευματικός Λόγος](https://fyleas.github.io/pneumatikos-logos/) (Αποφθέγματα, Προσευχές, Αναρτήσεις)
- [Αγιορείτικο Οδοιπορικό](https://fyleas.github.io/odoiporiko/)
  - [Καθιδρύματα / Φύση (459)](https://fyleas.github.io/odoiporiko/fysi/)
  - [Ιερές Εικόνες και Αγιογραφίες (19)](https://fyleas.github.io/odoiporiko/agiografies/)
  - [Η ομάδα μας (92)](https://fyleas.github.io/odoiporiko/syntrofia/)
  - [Χάρτες (7)](https://fyleas.github.io/odoiporiko/xartes/)
  - [Οπτικοακουστικό Αρχείο (14)](https://fyleas.github.io/odoiporiko/video/)
  - [Προτεινόμενα Κανάλια](https://fyleas.github.io/odoiporiko/kanalia/)
- [Βυζαντινή Υμνολογία](https://fyleas.github.io/ymnologia/)
- [Οδηγός Προσκυνητή](https://fyleas.github.io/odigos/) & [Συχνές Ερωτήσεις](https://fyleas.github.io/odigos/erotiseis/)
- [Ψηφιακά Πνευματικά Βοηθήματα](https://fyleas.github.io/voithimata/)
- [Αναζήτηση και Περιεχόμενα](https://fyleas.github.io/anazitisi/)
- [Επικοινωνία](https://fyleas.github.io/epikoinonia/)
'''
    (ROOT / 'llms.txt').write_text(llms_txt, encoding='utf-8')

    # 15. OPEN READ-ONLY JSON INTEROPERABILITY ENDPOINTS
    mon_export = {
        'schemaVersion': '1.0',
        'generatedAt': '2026-11-29',
        'monasteries': [
            {
                'id': f'moni-{i:02d}',
                'rank': m['rank'],
                'name': m['name'],
                'desc': m['desc'],
                'url': canonical_url(f'mones/moni-{i:02d}/index.html'),
                'telephone': m.get('telHref', '').replace('tel:', '') or None,
                'email': m.get('email') or None,
            }
            for i, m in enumerate(DATA['monasteries'], 1)
        ],
        'sketes': [
            {
                'id': f'skiti-{i:02d}',
                'name': s['name'],
                'desc': s['desc'],
                'url': canonical_url(f'mones/skiti-{i:02d}/index.html'),
                'telephone': s.get('telHref', '').replace('tel:', '') or None,
                'email': s.get('email') or None,
            }
            for i, s in enumerate(DATA['sketes'], 1)
        ],
    }
    (ROOT / 'data' / 'monasteries.json').write_text(json.dumps(mon_export, ensure_ascii=False, indent=2), encoding='utf-8')

    rel_export = json.loads((ROOT / 'data' / 'relationships.json').read_text(encoding='utf-8'))
    (ROOT / 'data' / 'relationships.json').write_text(json.dumps(rel_export, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    (ROOT / 'data' / 'relationships.js').write_text(
        f'window.ATHOS_RELATIONSHIPS = {json.dumps(rel_export, ensure_ascii=False, separators=(",", ":"))};\n',
        encoding='utf-8',
    )

    trails_export = json.loads((ROOT / 'data' / 'trails.json').read_text(encoding='utf-8'))
    (ROOT / 'data' / 'trails.json').write_text(json.dumps(trails_export, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    (ROOT / 'data' / 'trails.js').write_text(
        f'window.ATHOS_TRAILS = {json.dumps(trails_export, ensure_ascii=False, separators=(",", ":"))};\n',
        encoding='utf-8',
    )

    src_export = {
        'schemaVersion': '1.0',
        'providers': [
            {'id': 'eortologio-gr', 'name': 'Τοπικό Ελληνικό Εορτολόγιο', 'accessType': 'Τοπικό στατικό αρχείο JS/JSON', 'license': 'ODbL-1.0', 'tradition': 'Αγιολόγιο & κινητές εορτές στα ελληνικά'},
            {'id': 'orthocal', 'name': 'Orthocal', 'accessType': 'REST JSON (CORS *)', 'license': 'Open API', 'tradition': 'Greek liturgical (beta, GOA/Antiochian)'},
            {'id': 'ocma', 'name': 'OCMA API', 'accessType': 'Static Annual JSON (CORS *)', 'license': 'Open Data', 'tradition': 'Old & New fasting tables (1924-2099)'},
            {'id': 'pta', 'name': 'Patristic Text Archive (BBAW)', 'accessType': 'Sharded Static JSON (from PTA LOD CSV)', 'license': 'CC BY 4.0', 'tradition': 'Patristic & early Christian biblical references'},
            {'id': 'synaxarion', 'name': 'Μέγας Συναξαριστής', 'accessType': 'Sandboxed official widget (isolated iframe)', 'license': 'Official embed', 'tradition': 'Greek New Calendar hagiography'},
            {'id': 'open-meteo', 'name': 'Open-Meteo Forecast & Marine', 'accessType': 'REST JSON (CORS *)', 'license': 'CC BY 4.0', 'tradition': 'Weather & offshore wave model'},
            {'id': 'crossref', 'name': 'Crossref REST API', 'accessType': 'REST JSON (CORS *)', 'license': 'Public metadata', 'tradition': 'Academic bibliographic records'},
        ],
    }
    (ROOT / 'data' / 'sources.json').write_text(json.dumps(src_export, ensure_ascii=False, indent=2), encoding='utf-8')

    # 16. UNIFIED SEARCH INDEX (data/search-index.json + data/search-index.js)
    coll_routes = {
        'nature': ('odoiporiko/fysi/index.html', 'Καθιδρύματα / Φύση'),
        'agiografies': ('odoiporiko/agiografies/index.html', 'Ιερές Εικόνες & Αγιογραφίες'),
        'team': ('odoiporiko/syntrofia/index.html', 'Η ομάδα μας'),
        'maps': ('odoiporiko/xartes/index.html', 'Χάρτες Αγίου Όρους'),
    }
    search_index = {
        'generatedAt': '2026-11-29',
        'monasteries': [
            {'id': f'moni-{i:02d}', 'rank': m['rank'], 'name': m['name'], 'title': m['name'], 'desc': m['desc'], 'tel': m.get('tel') or '', 'telephone': m.get('telHref', '').replace('tel:', ''), 'email': m.get('email') or '', 'url': f'mones/moni-{i:02d}/index.html', 'cat': f'Ιερά Μονή · {m["rank"]}', 'libType': 'Μονή / Σκήτη'}
            for i, m in enumerate(DATA['monasteries'], 1)
        ] + [
            {'id': f'skiti-{i:02d}', 'name': s['name'], 'title': s['name'], 'desc': s['desc'], 'tel': s.get('tel') or '', 'telephone': s.get('telHref', '').replace('tel:', ''), 'email': s.get('email') or '', 'url': f'mones/skiti-{i:02d}/index.html', 'cat': 'Ιερά Σκήτη', 'libType': 'Μονή / Σκήτη'}
            for i, s in enumerate(DATA['sketes'], 1)
        ],
        'spiritual': [
            {'id': f'post-{idx}', 'title': p['title'], 'desc': f"Πνευματικός Λόγος ({p['category']})", 'url': p['url'], 'external': True, 'cat': 'Πνευματικός Λόγος', 'libType': 'Σημείωση'}
            for idx, p in enumerate(DATA['posts'], 1)
        ] + [
            {'id': f'yt-{idx}', 'title': yt['caption'], 'desc': 'Οπτικοακουστικό αρχείο YouTube', 'url': yt['watchUrl'], 'external': True, 'cat': 'Βίντεο', 'libType': 'Σημείωση'}
            for idx, yt in enumerate(YOUTUBE_VIDEOS, 1)
        ] + [
            {'id': f'lv-{idx}', 'title': lv['name'], 'desc': 'Επιτόπιο βίντεο Άθωνα', 'url': 'odoiporiko/video/index.html', 'cat': 'Βίντεο', 'libType': 'Αρχείο / Φωτογραφία'}
            for idx, lv in enumerate(EXISTING_LOCAL_VIDEOS + NEW_LOCAL_VIDEOS, 1)
        ],
        'photos': [
            {'id': f'ph-{ck}-{idx}', 'title': it.get('title') or f'{cname} #{idx}', 'desc': f'{cname} · Προβολή συλλογής', 'url': cr, 'cat': cname, 'libType': 'Αρχείο / Φωτογραφία'}
            for ck, (cr, cname) in coll_routes.items()
            for idx, it in enumerate(CATEGORIES.get(ck, []), 1)
        ],
        'pages': [
            {'id': f'pg-{idx}', 'title': t, 'desc': d, 'url': r, 'cat': 'Ενότητα'}
            for idx, (r, t, d) in enumerate(CREATED, 1)
        ],
    }
    (ROOT / 'data' / 'search-index.json').write_text(json.dumps(search_index, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    (ROOT / 'data' / 'search-index.js').write_text(f'window.ATHOS_SEARCH_INDEX = {json.dumps(search_index, ensure_ascii=False, separators=(",", ":"))};\n', encoding='utf-8')

    print(f'Generated {len(CREATED)} pages + JSON interoperability feeds successfully!')


if __name__ == '__main__':
    build()
