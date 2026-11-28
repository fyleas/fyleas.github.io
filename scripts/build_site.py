"""Deterministic production static site generator for fyleas.github.io.
Builds all 49 canonical HTML pages plus sitemap.xml, robots.txt, llms.txt, llms-full.txt
from data/site_data.json and js/media_data.js. Never modifies or deploys temp/.
"""
from pathlib import Path
import json, html, os, re

ROOT = Path(__file__).resolve().parents[1]
DATA = json.loads((ROOT / 'data' / 'site_data.json').read_text(encoding='utf-8'))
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
        'thumb': '',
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
    ('Η Συντροφιά', 'syntrofia/index.html'),
    ('Πνευματικός Λόγος', 'pneumatikos-logos/index.html'),
    ('Άγιον Όρος', 'agion-oros/index.html'),
    ('Ιερές Μονές', 'mones/index.html'),
    ('Οδοιπορικό', 'odoiporiko/index.html'),
    ('Οδηγός', 'odigos/index.html'),
    ('Ψαλμοί', 'ymnologia/index.html'),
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
    '</svg>'
)

CREATED = []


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
        <button type="button" id="chantCollapseBtn" class="chant-collapse-btn" aria-expanded="true" aria-label="Σύμπτυξη player">−</button>
    </div>'''


def breadcrumb_ld(route, title, parent=None):
    elems = [{'@type': 'ListItem', 'position': 1, 'name': 'Αρχική', 'item': SITE_URL}]
    pos = 2
    if parent:
        elems.append({'@type': 'ListItem', 'position': pos, 'name': parent[1], 'item': canonical_url(parent[0])})
        pos += 1
    elems.append({'@type': 'ListItem', 'position': pos, 'name': title, 'item': canonical_url(route)})
    return {'@type': 'BreadcrumbList', 'itemListElement': elems}


def write_page(route, title, description, body_html, group='', parent=None, extra_ld=None, include_player=False, extra_scripts=''):
    out_path = ROOT / route
    out_path.parent.mkdir(parents=True, exist_ok=True)
    canon = canonical_url(route)
    full_title = (
        'Αγιορείτικο Προσκύνημα | Προσκυνηματική Συντροφιά στο Άγιον Όρος'
        if route == 'index.html'
        else f'{title} | Αγιορείτικο Προσκύνημα'
    )

    nav_links = []
    for label, target in NAV_ITEMS:
        curr = ' aria-current="page"' if (route == target or group == target) else ''
        nav_links.append(f'<li><a href="{esc(rel(route, target))}"{curr}>{esc(label)}</a></li>')

    crumb_html = ''
    if route != 'index.html':
        parts = [f'<a href="{esc(rel(route, "index.html"))}">Αρχική</a>']
        if parent:
            parts.append(f'<a href="{esc(rel(route, parent[0]))}">{esc(parent[1])}</a>')
        parts.append(f'<span>{esc(title)}</span>')
        crumb_html = '<nav class="breadcrumb" aria-label="Ιεραρχία σελίδας">' + ' <span aria-hidden="true">/</span> '.join(parts) + '</nav>'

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
                    'inLanguage': 'el',
                    'isPartOf': {'@id': SITE_URL + '#website'},
                    'breadcrumb': breadcrumb_ld(route, title, parent),
                }
            ],
        }
        ld_json = json.dumps(ld_obj, ensure_ascii=False)

    player_html = chant_player_html(route) if include_player else ''

    html_doc = f'''<!DOCTYPE html>
<html lang="el">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{esc(full_title)}</title>
    <meta name="description" content="{esc(description)}">
    <meta name="keywords" content="{esc(KEYWORDS)}">
    <meta name="author" content="Αγιορείτικο Προσκύνημα — Προσκυνηματική Συντροφιά">
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
    <meta name="geo.region" content="GR-69">
    <meta name="geo.placename" content="Άγιον Όρος (Άθως), Ελλάδα">
    <meta name="geo.position" content="40.1583;24.3267">
    <meta name="ICBM" content="40.1583, 24.3267">
    <link rel="canonical" href="{esc(canon)}">
    <link rel="alternate" type="text/plain" title="LLM Summary (llms.txt)" href="{SITE_URL}llms.txt">
    <link rel="alternate" type="text/plain" title="LLM Full Context (llms-full.txt)" href="{SITE_URL}llms-full.txt">
    <meta name="theme-color" content="#17130f">
    <meta name="referrer" content="strict-origin-when-cross-origin">
    <meta property="og:type" content="website">
    <meta property="og:locale" content="el_GR">
    <meta property="og:site_name" content="Αγιορείτικο Προσκύνημα">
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
    <script type="application/ld+json">{ld_json}</script>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Noto+Serif:ital,wght@0,400;0,600;0,700;1,400&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="{esc(rel(route, 'css/style.css'))}">
    <script>
        (function () {{
            try {{
                if (localStorage.getItem('athos-theme') === 'parchment') {{
                    document.documentElement.setAttribute('data-theme', 'parchment');
                }}
            }} catch (e) {{}}
        }})();
    </script>
</head>
<body>
    <a class="skip-link" href="#main">Μετάβαση στο περιεχόμενο</a>
    {SPRITE}
    <nav class="main-nav" id="mainNav" aria-label="Κύρια πλοήγηση">
        <div class="nav-inner">
            <a href="{esc(rel(route, 'index.html'))}" class="nav-logo nav-brand-wrap">
                <img src="{esc(rel(route, 'photos/hero_icon_cross.jpg'))}" alt="" width="38" height="38" class="nav-logo-img">
                <span>Αγιορείτικο Προσκύνημα</span>
            </a>
            <ul class="nav-links" id="navLinks">
                {''.join(nav_links)}
            </ul>
            <div class="nav-controls">
                <button type="button" class="control-btn" id="textScaleBtn" aria-label="Μέγεθος κειμένου">Α</button>
                <button type="button" class="control-btn" id="themeToggle" aria-pressed="false" aria-label="Εναλλαγή θέματος εμφάνισης">
                    <span class="theme-label" id="themeLabel">Περγαμηνή</span>
                </button>
                <button type="button" class="control-btn nav-toggle" id="navToggle" aria-expanded="false" aria-controls="navLinks" aria-label="Άνοιγμα μενού">Μενού</button>
            </div>
        </div>
    </nav>
    <main id="main">
        {crumb_html}
        {body_html}
    </main>
    <footer class="main-footer">
        <div class="wrap footer-content">
            <img src="{esc(rel(route, 'photos/hero_icon_cross.jpg'))}" alt="" width="64" height="64" loading="lazy" class="footer-emblem">
            <p class="footer-text">Αγιορείτικο Προσκύνημα — Προσκυνηματική Συντροφιά</p>
            <div class="footer-contact">
                <p>Για πληροφορίες και επικοινωνία: <a href="mailto:fyleas@yahoo.com">fyleas@yahoo.com</a></p>
            </div>
            <div class="footer-links">
                <a href="{esc(rel(route, 'index.html'))}">Αρχική</a>
                <a href="{esc(rel(route, 'mones/index.html'))}">Ιερές Μονές</a>
                <a href="{esc(rel(route, 'odoiporiko/index.html'))}">Οδοιπορικό</a>
                <a href="{esc(rel(route, 'odigos/index.html'))}">Οδηγός Προσκυνητή</a>
                <a href="{esc(rel(route, 'voithimata/index.html'))}">Βοηθήματα</a>
                <a href="{esc(rel(route, 'anazitisi/index.html'))}">Αναζήτηση</a>
                <a href="{esc(rel(route, 'epikoinonia/index.html'))}">Επικοινωνία</a>
            </div>
        </div>
    </footer>
    {player_html}
    {extra_scripts}
    <script defer src="{esc(rel(route, 'js/site.js'))}"></script>
</body>
</html>'''
    out_path.write_text(html_doc, encoding='utf-8')
    CREATED.append((route, title, description))


def monastery_card_html(route, item, detail_route=None, show_detail_link=True):
    rank_html = f'<span class="monastery-rank">{esc(item["rank"])}</span>' if item.get('rank') else ''
    tel_html = (
        f'<div class="monastery-contact-row"><span>Τηλ.</span> '
        f'<a href="{esc(item["telHref"])}" class="contact-link">{esc(item["tel"])}</a></div>'
        if item.get('tel')
        else ''
    )
    email_html = (
        f'<div class="monastery-contact-row"><span>Email</span> '
        f'<a href="mailto:{esc(item["email"])}" class="contact-link">{esc(item["email"])}</a></div>'
        if item.get('email')
        else ''
    )
    det_html = (
        f'<a href="{esc(rel(route, detail_route))}" class="detail-link">Σελίδα καθιδρύματος →</a>'
        if (show_detail_link and detail_route)
        else ''
    )
    search_attr = esc(f"{item['name']} {item['desc']} {item.get('tel') or ''} {item.get('email') or ''}")
    return (
        f'<article class="monastery-card" data-filter-item data-search="{search_attr}">'
        f'{rank_html}'
        f'<h3>{esc(item["name"])}</h3>'
        f'<p>{esc(item["desc"])}</p>'
        f'<div class="monastery-contact">{tel_html}{email_html}</div>'
        f'{det_html}'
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

    hero_html = f'''
    <header class="hero" id="top">
        <div class="hero-inner">
            <figure class="hero-engraving">
                <img src="photos/hero_icon_cross.jpg" alt="Αυθεντική ασπρόμαυρη χαρακτική του Σταυρού στην κορυφή του Άθωνα — Αγιορείτικο Προσκύνημα" width="1074" height="1082" fetchpriority="high" class="hero-icon-img">
            </figure>
            <p class="hero-kicker">Προσκυνηματική Συντροφιά</p>
            <h1 class="hero-title">Αγιορείτικο Προσκύνημα</h1>
            {divider_svg()}
            <p class="hero-psalm-verse">«Ἐξομολογεῖσθε τῷ Κυρίῳ»</p>
            <p class="hero-psalm-ref">Ψαλμὸς ρλε΄ (135ος)</p>
            <div class="hero-cta-row">
                <a href="syntrofia/index.html" class="btn-ecclesiastical">Η Συντροφιά μας</a>
                <a href="odoiporiko/index.html" class="btn-ecclesiastical secondary">Αγιορείτικο Οδοιπορικό</a>
            </div>
        </div>
    </header>'''

    home_hub = [
        ('Α΄', 'Η Συντροφιά', 'Η ταυτότητα και ο σκοπός της προσκυνηματικής μας συντροφιάς.', 'syntrofia/index.html', 'about'),
        ('Β΄', 'Πνευματικός Λόγος', '14 πνευματικές αναρτήσεις, αθωνικά αποφθέγματα και προσευχές.', 'pneumatikos-logos/index.html', 'posts'),
        ('Γ΄', 'Το Περιβόλι της Παναγίας', 'Ιστορία, γεωγραφία και στατιστικά στοιχεία του Αγίου Όρους.', 'agion-oros/index.html', 'athos'),
        ('Δ΄', 'Ιερές Μονές και Σκήτες', 'Πλήρης κατάλογος των 20 κυρίαρχων Μονών και των 6 Σκητών με τηλέφωνα και email.', 'mones/index.html', 'monasteries'),
        ('Ε΄', 'Αγιορείτικο Οδοιπορικό', '577 φωτογραφίες, αγιογραφίες, χάρτες, 14 βίντεο και προτεινόμενα κανάλια.', 'odoiporiko/index.html', 'spiritual'),
        ('ΣΤ΄', 'Οδηγός Προσκυνητή', 'Διαμονητήριο, πρόσβαση, φιλοξενία και συχνές ερωτήσεις.', 'odigos/index.html', 'access'),
        ('Ζ΄', 'Ψηφιακά βοηθήματα', 'Το Λαυριωτικό Εγκόλπιο για Android και λειτουργικοί σύνδεσμοι.', 'voithimata/index.html', 'apps'),
        ('Η΄', 'Βυζαντινή Υμνολογία', 'Ακρόαση του ψαλμού «Ἐξομολογεῖσθε τῷ Κυρίῳ».', 'ymnologia/index.html', 'ymnologia'),
    ]

    closing_quote = '''
    <section class="quote-section">
        <div class="wrap">
            <blockquote class="main-quote">
                <p>«Ευλογημένη η στιγμή<br>
                    που ο Πανάγαθος Θεός<br>
                    οδήγησε τα βήματά μας<br>
                    στο ‘Περιβόλι της Παναγιάς’»</p>
            </blockquote>
        </div>
    </section>'''

    home_body = (
        hero_html
        + '<section class="page-section"><div class="wrap">'
        + '<h2 class="section-title">Γνωρίστε το Αγιορείτικο Προσκύνημα</h2>'
        + diamond_svg()
        + hub_cards('index.html', home_hub)
        + '</div></section>'
        + closing_quote
    )
    write_page(
        'index.html',
        'Αρχική',
        'Αγιορείτικο Προσκύνημα — Ορθόδοξη προσκυνηματική συντροφιά στο Άγιον Όρος. Κατάλογος 20 Ιερών Μονών και 6 Σκητών, αγιογραφίες, φωτογραφίες, χάρτες, βίντεο και οδηγός προσκυνητή.',
        home_body,
        extra_ld=home_ld,
        include_player=True,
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
        {page_intro('Γ΄ · Ιστορία & Παράδοση', 'Το Περιβόλι της Παναγίας')}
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
    </div></section>'''
    write_page(
        'agion-oros/index.html',
        'Το Περιβόλι της Παναγίας',
        'Ιστορία, γεωγραφία και βασικά στοιχεία του Αγίου Όρους — Μονή Μεγίστης Λαύρας (963 μ.Χ.), 20 κυρίαρχες μονές και ~2.000 μοναχοί.',
        agion_oros_body,
        group='agion-oros/index.html',
    )

    # 4. ΠΝΕΥΜΑΤΙΚΟΣ ΛΟΓΟΣ (main + 3 category pages)
    post_cats = [
        ('apofthegmata', 'Αθωνικά αποφθέγματα', 'pneumatikos-logos/apofthegmata/index.html'),
        ('prosefxes', 'Προσευχές και επικλήσεις', 'pneumatikos-logos/prosefxes/index.html'),
        ('anartiseis', 'Πνευματικές αναρτήσεις', 'pneumatikos-logos/anartiseis/index.html'),
    ]
    all_posts_html = ''.join(
        f'<a href="{esc(p["url"])}" target="_blank" rel="noopener noreferrer" class="reading-item">'
        f'<span>{esc(p["title"])}</span><span class="reading-item-cta">YouTube →</span></a>'
        for p in DATA['posts']
    )
    pl_cards = hub_cards(
        'pneumatikos-logos/index.html',
        [
            ('', title, f'{sum(1 for p in DATA["posts"] if p["category"] == k)} υπάρχουσες αναρτήσεις.', slug)
            for k, title, slug in post_cats
        ],
    )
    pl_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Β΄ · Πατερικός & Αθωνικός Λόγος', 'Πνευματικός Λόγος')}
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
        items_html = ''.join(
            f'<a href="{esc(p["url"])}" target="_blank" rel="noopener noreferrer" class="reading-item">'
            f'<span>{esc(p["title"])}</span><span class="reading-item-cta">YouTube →</span></a>'
            for p in DATA['posts']
            if p['category'] == k
        )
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
        monastery_card_html(mones_route, m, f'mones/moni-{i:02d}/index.html')
        for i, m in enumerate(DATA['monasteries'], 1)
    )
    sk_cards_all = ''.join(
        monastery_card_html(mones_route, s, f'mones/skiti-{i:02d}/index.html')
        for i, s in enumerate(DATA['sketes'], 1)
    )
    mones_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Δ΄ · Ιερά Τάξις & Επικοινωνία', 'Ιερές Μονές και Σκήτες', 'Οι 20 κυρίαρχες Ιερές Μονές κατά Ιερά Τάξη και οι 6 Ιερές Σκήτες του Αγίου Όρους.')}
        <div class="hero-cta-row">
            <a href="{esc(rel(mones_route, 'mones/kyriarches/index.html'))}" class="btn-ecclesiastical secondary">20 Κυρίαρχες Μονές</a>
            <a href="{esc(rel(mones_route, 'mones/skites/index.html'))}" class="btn-ecclesiastical secondary">6 Ιερές Σκήτες</a>
        </div>
        <div class="monastery-toolbar">
            <label for="filterInput" class="sr-only">Αναζήτηση Μονής ή Σκήτης</label>
            <input type="search" id="filterInput" class="search-input" placeholder="Αναζήτηση Μονής ή Σκήτης (π.χ. Λαύρα, Βατοπέδι, Αγίας Άννας)...">
            <div class="view-toggle-group" role="group" aria-label="Τρόπος προβολής καταλόγου">
                <button type="button" class="control-btn" id="viewCardsBtn" aria-pressed="true">Κάρτες</button>
                <button type="button" class="control-btn" id="viewCompactBtn" aria-pressed="false">Συμπαγής Κατάλογος</button>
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
    )

    # kyriarches & skites subpages
    kyr_route = 'mones/kyriarches/index.html'
    write_page(
        kyr_route,
        'Οι 20 Κυρίαρχες Ιερές Μονές',
        'Κατάλογος των 20 κυρίαρχων Ιερών Μονών του Αγίου Όρους κατά Ιερά Τάξη με τηλέφωνα και email.',
        f'<section class="page-section"><div class="wrap">{page_intro("Κατάλογος", "Οι 20 Κυρίαρχες Ιερές Μονές")}<div class="monastery-grid">'
        + ''.join(monastery_card_html(kyr_route, m, f'mones/moni-{i:02d}/index.html') for i, m in enumerate(DATA['monasteries'], 1))
        + '</div></div></section>',
        group=mones_route,
        parent=(mones_route, 'Ιερές Μονές και Σκήτες'),
    )
    sk_route = 'mones/skites/index.html'
    write_page(
        sk_route,
        'Ιερές Σκήτες',
        'Οι 6 Ιερές Σκήτες του Αγίου Όρους με τηλέφωνα και διευθύνσεις email επικοινωνίας.',
        f'<section class="page-section"><div class="wrap">{page_intro("Κατάλογος", "Ιερές Σκήτες")}<div class="skete-grid">'
        + ''.join(monastery_card_html(sk_route, s, f'mones/skiti-{i:02d}/index.html') for i, s in enumerate(DATA['sketes'], 1))
        + '</div></div></section>',
        group=mones_route,
        parent=(mones_route, 'Ιερές Μονές και Σκήτες'),
    )

    # 20 individual monastery pages & 6 skete pages
    for i, m in enumerate(DATA['monasteries'], 1):
        r = f'mones/moni-{i:02d}/index.html'
        full_name = f'Ιερά Μονή {m["name"]}' if not m['name'].startswith('Αγίου') else f'Ιερά Μονή {m["name"]}'
        body = f'''
        <section class="page-section"><div class="wrap">
            {page_intro(f'Ιερά Μονή · {m["rank"]} στην Ιερά Τάξη', full_name)}
            <div class="detail-wrap">
                {monastery_card_html(r, m, show_detail_link=False)}
                <p class="detail-note">Τα στοιχεία επικοινωνίας προέρχονται από τον κατάλογο της ιστοσελίδας. Επιβεβαιώστε τηλεφωνικά ή με email τη δυνατότητα φιλοξενίας αφού εκδώσετε το Διαμονητήριό σας.</p>
                <div class="hero-cta-row" style="margin-top:1.5rem">
                    <a href="{esc(rel(r, mones_route))}" class="btn-ecclesiastical secondary">Πλήρης κατάλογος Μονών</a>
                    <a href="{esc(rel(r, 'odigos/index.html'))}" class="btn-ecclesiastical secondary">Οδηγός Προσκυνητή</a>
                </div>
            </div>
        </div></section>'''
        write_page(r, full_name, f'{full_name} — {m["desc"]}. Τηλέφωνο και email επικοινωνίας.', body, group=mones_route, parent=(mones_route, 'Ιερές Μονές και Σκήτες'))

    for i, s in enumerate(DATA['sketes'], 1):
        r = f'mones/skiti-{i:02d}/index.html'
        body = f'''
        <section class="page-section"><div class="wrap">
            {page_intro('Ιερά Σκήτη', s['name'])}
            <div class="detail-wrap">
                {monastery_card_html(r, s, show_detail_link=False)}
                <p class="detail-note">Τα στοιχεία επικοινωνίας προέρχονται από τον κατάλογο της ιστοσελίδας. Επιβεβαιώστε έγκαιρα τη δυνατότητα φιλοξενίας πριν από το προσκύνημα.</p>
                <div class="hero-cta-row" style="margin-top:1.5rem">
                    <a href="{esc(rel(r, mones_route))}" class="btn-ecclesiastical secondary">Πλήρης κατάλογος</a>
                    <a href="{esc(rel(r, 'odigos/index.html'))}" class="btn-ecclesiastical secondary">Οδηγός Προσκυνητή</a>
                </div>
            </div>
        </div></section>'''
        write_page(r, s['name'], f'{s["name"]} — {s["desc"]}. Στοιχεία επικοινωνίας.', body, group=mones_route, parent=(mones_route, 'Ιερές Μονές και Σκήτες'))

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
        body = f'''
        <section class="page-section gallery-section" data-category="{k}"><div class="wrap">
            {page_intro('Αγιορείτικο Οδοιπορικό', title, desc)}
            <div class="gallery-toolbar">
                <div>
                    <label class="sr-only" for="gallerySearch">Αναζήτηση στη συλλογή</label>
                    <input id="gallerySearch" class="search-input" type="search" placeholder="Αναζήτηση τίτλου ή αριθμού...">
                </div>
                <p id="galleryCount" class="status-line" aria-live="polite"></p>
            </div>
            <div class="gallery-grid" id="galleryGrid"></div>
            <div class="pager">
                <button type="button" class="control-btn" id="prevPage">← Προηγούμενη</button>
                <span id="pageCount"></span>
                <button type="button" class="control-btn" id="nextPage">Επόμενη →</button>
            </div>
            <noscript><p class="detail-note">Απαιτείται ενεργοποιημένη JavaScript για τη σελιδοποιημένη προβολή των εικόνων.</p></noscript>
            <dialog id="galleryDialog" class="dialog-lightbox" aria-label="Προβολή εικόνας">
                <div class="dialog-top">
                    <span id="dialogNumber"></span>
                    <div class="dialog-top-actions">
                        <button type="button" class="control-btn" id="dialogZoom" aria-pressed="false" aria-label="Μεγέθυνση εικόνας">2×</button>
                        <button type="button" class="control-btn" id="dialogClose" autofocus>Κλείσιμο ✕</button>
                    </div>
                </div>
                <div class="dialog-stage"><img id="dialogPhoto" alt=""></div>
                <p id="dialogCaption" class="dialog-caption"></p>
                <div class="hero-cta-row">
                    <button type="button" class="control-btn" id="dialogPrev">← Προηγούμενη</button>
                    <button type="button" class="control-btn" id="dialogNext">Επόμενη →</button>
                    <a class="control-btn" id="dialogOriginal" target="_blank" rel="noopener noreferrer">Πλήρης εικόνα</a>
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
        v_cards.append(
            f'<article class="video-item">'
            f'<div class="video-wrapper video-slot" data-src="{esc(yt["src"])}" data-watch="{esc(yt["watchUrl"])}" data-thumb="{esc(yt["thumb"])}" data-title="{esc(yt["caption"])}">'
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
        </div>
    </div></section>'''
    write_page(ym_route, 'Βυζαντινή Υμνολογία', 'Ακρόαση του ψαλμού «Ἐξομολογεῖσθε τῷ Κυρίῳ» (Ψαλμὸς ρλε΄).', ym_body, group=ym_route, include_player=True)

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
                    <a href="{esc(rel(odigos_route, erot_route))}" class="btn-ecclesiastical">Συχνές Ερωτήσεις (FAQ)</a>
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
    </div></section>'''
    write_page(odigos_route, 'Οδηγός Προσκυνητή', 'Πρακτικές πληροφορίες για επίσκεψη στο Άγιον Όρος: Διαμονητήριο, Άβατον, πρόσβαση από Ουρανούπολη και Ιερισσό, φιλοξενία.', odigos_body, group=odigos_route)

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

    # 11. ΑΝΑΖΗΤΗΣΗ & ΠΕΡΙΕΧΟΜΕΝΑ (anazitisi/index.html)
    an_route = 'anazitisi/index.html'
    search_items = []
    for r, t, d in CREATED:
        search_items.append(
            f'<a href="{esc(rel(an_route, r))}" class="reading-item" data-filter-item data-search="{esc(t + " " + d)}">'
            f'<span>{esc(t)}</span><span class="reading-item-cta">Μετάβαση →</span></a>'
        )
    # Also include all 20 monasteries + 6 sketes in search text
    an_body = f'''
    <section class="page-section"><div class="wrap">
        {page_intro('Πλοήγηση', 'Αναζήτηση και Περιεχόμενα', 'Αναζητήστε ενότητες, Ιερές Μονές, Σκήτες, συλλογές ή πνευματικό περιεχόμενο.')}
        <div class="monastery-toolbar" style="max-width:820px;margin:0 auto 1rem">
            <label for="filterInput" class="sr-only">Αναζήτηση σελίδας</label>
            <input id="filterInput" class="search-input" type="search" placeholder="π.χ. Λαύρα, αγιογραφίες, διαμονητήριο, χάρτες...">
        </div>
        <p id="filterCount" class="status-line" style="max-width:820px;margin:0 auto 1rem" aria-live="polite"></p>
        <div class="reading-list">{''.join(search_items)}</div>
    </div></section>'''
    write_page(an_route, 'Αναζήτηση και Περιεχόμενα', 'Ευρετήριο και τοπική αναζήτηση όλων των σελίδων του Αγιορείτικου Προσκυνήματος.', an_body, group=an_route)

    # 12. SITEMAP.XML
    urls_xml = []
    for r, t, _ in CREATED:
        prio = '1.0' if r == 'index.html' else ('0.8' if r.count('/') == 1 else '0.6')
        urls_xml.append(
            f'  <url>\n    <loc>{esc(canonical_url(r))}</loc>\n    <lastmod>2026-11-29</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>{prio}</priority>\n  </url>'
        )
    for extra in ['llms.txt', 'llms-full.txt']:
        urls_xml.append(
            f'  <url>\n    <loc>{SITE_URL}{extra}</loc>\n    <lastmod>2026-11-29</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.5</priority>\n  </url>'
        )
    sitemap = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + '\n'.join(urls_xml)
        + '\n</urlset>\n'
    )
    (ROOT / 'sitemap.xml').write_text(sitemap, encoding='utf-8')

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

> Ελληνόφωνος πολυσέλιδος ιστότοπος αφιερωμένος στην ορθόδοξη προσκυνηματική συντροφιά «Αγιορείτικο Προσκύνημα» και στο Άγιον Όρος («Περιβόλι της Παναγίας»). Περιλαμβάνει 49 σελίδες με ιστορικές πληροφορίες, κατάλογο επικοινωνίας των 20 Ιερών Μονών και 6 Σκητών, πνευματικούς λόγους, 577+ φωτογραφίες, αγιογραφίες, χάρτες, βίντεο, βυζαντινή υμνολογία και οδηγό προσκυνητή.

- Canonical URL: https://fyleas.github.io/
- Γλώσσα / Language: Ελληνικά (`el`)
- Επικοινωνία: fyleas@yahoo.com
- Πλήρες αρχείο για AI / Full LLM context: https://fyleas.github.io/llms-full.txt

## Κύριες Σελίδες (Main Routes)

- [Αρχική](https://fyleas.github.io/)
- [Η Προσκυνηματική μας Συντροφιά](https://fyleas.github.io/syntrofia/)
- [Πνευματικός Λόγος](https://fyleas.github.io/pneumatikos-logos/) (Αποφθέγματα, Προσευχές, Αναρτήσεις)
- [Το Περιβόλι της Παναγίας (Άγιον Όρος)](https://fyleas.github.io/agion-oros/)
- [Ιερές Μονές και Σκήτες](https://fyleas.github.io/mones/) (20 Κυρίαρχες Μονές + 6 Σκήτες + 26 σελίδες καθιδρυμάτων)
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

    print(f'Generated {len(CREATED)} pages successfully!')


if __name__ == '__main__':
    build()
