"""Aggregate verified Greek Orthodox & Athonite RSS feeds into static JSON/JS.

Respects copyright and avoids client-side CORS failures by storing only headline,
publication date, source attribution, concise snippet, topic tags, and canonical link.
"""
import email.utils
import html
import json
import re
import unicodedata
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_JSON = ROOT / 'data' / 'news.json'
OUT_JS = ROOT / 'data' / 'news.js'

FEEDS = [
    {
        'id': 'ecpatr',
        'name': 'Οικουμενικό Πατριαρχείο',
        'url': 'https://ec-patr.org/feed/',
        'defaultTopic': 'Επικαιρότητα',
        'needsReview': False,
    },
    {
        'id': 'pemptousia',
        'name': 'Πεμπτουσία',
        'url': 'https://www.pemptousia.gr/feed/',
        'defaultTopic': 'Πνευματικά',
        'needsReview': False,
    },
    {
        'id': 'vatopedi',
        'name': 'Ιερά Μεγίστη Μονή Βατοπαιδίου',
        'url': 'https://www.vatopedi.gr/feed/',
        'defaultTopic': 'Μονές',
        'monasteryId': 'moni-02',
        'needsReview': False,
    },
    {
        'id': 'diakonima',
        'name': 'Διακόνημα',
        'url': 'https://www.diakonima.gr/feed/',
        'defaultTopic': 'Αγιορείτικα',
        'needsReview': False,
    },
    {
        'id': 'orthodoxia',
        'name': 'Πρακτορείο Ορθοδοξία',
        'url': 'https://www.orthodoxianewsagency.gr/feed/',
        'defaultTopic': 'Επικαιρότητα',
        'needsReview': False,
    },
    {
        'id': 'romfea',
        'name': 'Ρομφαία',
        'url': 'https://www.romfea.gr/?format=feed&type=rss',
        'defaultTopic': 'Επικαιρότητα',
        'needsReview': True,
    },
]

MONASTERY_KEYWORDS = [
    ('moni-01', ('μεγιστη λαυρα', 'μεγιστης λαυρας', 'λαυρα')),
    ('moni-02', ('βατοπαιδ', 'βατοπεδ')),
    ('moni-03', ('ιβηρων', 'πορταιτισσ')),
    ('moni-04', ('χιλανδαρ',)),
    ('moni-05', ('διονυσιου',)),
    ('moni-06', ('κουτλουμουσ',)),
    ('moni-07', ('παντοκρατορ',)),
    ('moni-08', ('ξηροποταμ',)),
    ('moni-09', ('ζωγραφου',)),
    ('moni-10', ('δοχειαρι',)),
    ('moni-11', ('καρακαλλ',)),
    ('moni-12', ('φιλοθεου',)),
    ('moni-13', ('σιμωνοπετρ', 'σιμωνος πετρ')),
    ('moni-14', ('αγιου παυλου',)),
    ('moni-15', ('σταυρονικητα',)),
    ('moni-16', ('ξενοφωντ',)),
    ('moni-17', ('γρηγοριου',)),
    ('moni-18', ('εσφιγμεν',)),
    ('moni-19', ('παντελεημον', 'ρωσικου')),
    ('moni-20', ('κωνσταμονιτ',)),
]

TAG_RE = re.compile(r'<[^>]+>')
SHORTCODE_RE = re.compile(
    r'\[/?(?:caption|gallery|embed|video|audio|playlist|vc_[^\]]*|wp_[^\]]*|su_[^\]]*)(?:\s+[^\]]*)?\]',
    re.IGNORECASE,
)
WS_RE = re.compile(r'\s+')


def normalize_el(text):
    s = unicodedata.normalize('NFD', (text or '').lower())
    s = ''.join(ch for ch in s if unicodedata.category(ch) != 'Mn')
    return re.sub(r'[^a-zα-ω0-9]+', ' ', s).strip()


def clean_text(raw, limit=200):
    s = SHORTCODE_RE.sub(' ', raw or '')
    s = html.unescape(TAG_RE.sub(' ', s))
    s = SHORTCODE_RE.sub(' ', s)
    s = WS_RE.sub(' ', s).strip()
    if len(s) > limit:
        s = s[:limit].rsplit(' ', 1)[0] + '…'
    return s


def parse_pub_date(raw):
    if not raw:
        return ''
    try:
        dt = email.utils.parsedate_to_datetime(raw.strip())
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    except Exception:
        m = re.match(r'^(\d{4}-\d{2}-\d{2})', raw.strip())
        return f'{m.group(1)}T00:00:00Z' if m else ''


def classify_topic(title_norm, categories_norm, default_topic):
    blob = f'{title_norm} {categories_norm}'
    if any(k in blob for k in ('αγιον ορος', 'αγιο ορος', 'αγιορειτ', 'καρυες', 'αθω')):
        return 'Αγιορείτικα'
    if any(k in blob for k in ('μονη ', 'μονης', 'βατοπαιδ', 'λαυρα', 'ιβηρων', 'σκητη', 'πανηγυρ')):
        return 'Μονές'
    if any(k in blob for k in ('εκδηλωσ', 'συνεδρι', 'εργαστηρι', 'ομιλι', 'εορτ')):
        return 'Εκδηλώσεις'
    if any(k in blob for k in ('γεροντ', 'οσι', 'ευαγγελι', 'προσευχ', 'νηστει', 'ψυχ', 'λογος')):
        return 'Πνευματικά'
    return default_topic


def detect_monastery(title_norm, feed_monastery):
    if feed_monastery:
        return feed_monastery
    for mid, kws in MONASTERY_KEYWORDS:
        if any(k in title_norm for k in kws):
            return mid
    return ''


def fetch_feed(feed):
    req = urllib.request.Request(feed['url'], headers={'User-Agent': 'Mozilla/5.0 (compatible; AgioritikoProskynima/1.0)'})
    with urllib.request.urlopen(req, timeout=15) as r:
        xml_bytes = r.read()
    root = ET.fromstring(xml_bytes)
    items = []
    # Support RSS 2.0 (<item>) and Atom (<entry>)
    entries = root.findall('.//item')
    if not entries:
        entries = root.findall('.//{http://www.w3.org/2005/Atom}entry')
    for el in entries[:15]:
        title = clean_text(el.findtext('title') or el.findtext('{http://www.w3.org/2005/Atom}title'), 160)
        link = (el.findtext('link') or '').strip()
        if not link:
            link_el = el.find('{http://www.w3.org/2005/Atom}link')
            if link_el is not None:
                link = (link_el.get('href') or '').strip()
        if not title or not link.startswith('https://'):
            continue
        pub_raw = el.findtext('pubDate') or el.findtext('{http://purl.org/dc/elements/1.1/}date') or el.findtext('{http://www.w3.org/2005/Atom}updated') or ''
        desc = clean_text(el.findtext('description') or el.findtext('{http://www.w3.org/2005/Atom}summary'), 180)
        cats = ' '.join((c.text or '') for c in el.findall('category'))
        t_norm = normalize_el(title)
        c_norm = normalize_el(cats)
        items.append({
            'id': f"{feed['id']}:{link.rstrip('/').split('/')[-1][:36]}",
            'title': title,
            'url': link.split('#')[0],
            'sourceId': feed['id'],
            'sourceName': feed['name'],
            'needsReview': bool(feed.get('needsReview')),
            'publishedAt': parse_pub_date(pub_raw),
            'topic': classify_topic(t_norm, c_norm, feed['defaultTopic']),
            'monasteryId': detect_monastery(t_norm, feed.get('monasteryId', '')),
            'excerpt': desc,
            '_norm': t_norm,
        })
    return items


def main():
    raw_items = []
    source_stats = []
    for f in FEEDS:
        try:
            got = fetch_feed(f)
            raw_items.extend(got)
            source_stats.append({'id': f['id'], 'name': f['name'], 'count': len(got), 'ok': True, 'needsReview': f['needsReview']})
        except Exception as e:
            source_stats.append({'id': f['id'], 'name': f['name'], 'count': 0, 'ok': False, 'error': str(e), 'needsReview': f['needsReview']})

    # Sort newest first before deduplicating so earliest/primary source is kept cleanly
    raw_items.sort(key=lambda x: x['publishedAt'], reverse=True)
    deduped = []
    seen_urls = set()
    seen_titles = []
    for it in raw_items:
        url_key = it['url'].rstrip('/').lower()
        if url_key in seen_urls:
            continue
        words = set(it['_norm'].split())
        is_dup = False
        if len(words) >= 4:
            for prev_words in seen_titles:
                overlap = len(words & prev_words) / min(len(words), len(prev_words))
                if overlap >= 0.72:
                    is_dup = True
                    break
        if is_dup:
            continue
        seen_urls.add(url_key)
        seen_titles.append(words)
        clean_item = {k: v for k, v in it.items() if k != '_norm'}
        deduped.append(clean_item)

    payload = {
        'generatedAt': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
        'note': 'Αυτόματη συγκέντρωση τίτλων και συνδέσμων από επίσημες ροές RSS (χωρίς αναδημοσίευση πλήρων άρθρων).',
        'sources': source_stats,
        'items': deduped[:60],
    }
    OUT_JSON.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding='utf-8')
    OUT_JS.write_text(f'window.ATHOS_NEWS = {json.dumps(payload, ensure_ascii=False, separators=(",", ":"))};\n', encoding='utf-8')
    print(f'Aggregated {len(deduped[:60])} unique news items from {sum(1 for s in source_stats if s["ok"])}/{len(FEEDS)} sources.')


if __name__ == '__main__':
    main()
