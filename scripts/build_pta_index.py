"""Compile sharded static Patristic Text Archive (PTA) Bible reference JSON files.

Reads LOD metadata (`pta_works.csv` and `pta_biblereferences.csv`) from BBAW PTA
(CC BY 4.0) and emits one compact JSON shard per normalized Bible book under `data/pta/`,
covering both Old and New Testament books with verse ranges and Greek author labels.
"""
import csv
import io
import json
import re
import urllib.request
from collections import defaultdict
from pathlib import Path

BASE = 'https://raw.githubusercontent.com/PatristicTextArchive/pta_metadata/main/LOD/'
OUT_DIR = Path(__file__).resolve().parent.parent / 'data' / 'pta'

# Map PTA LOD book prefixes to canonical USFM codes used across the site
PTA_BOOK_NORMALIZE = {
    'Gn': 'Gen', 'Ex': 'Exod', 'Lv': 'Lev', 'Num': 'Num', 'Dt': 'Deut',
    'Jos': 'Josh', 'Judg': 'Judg', '1Sa': '1Sam', '2Sa': '2Sam',
    '1Ko': '1Kgs', '2Ko': '2Kgs', '1Chr': '1Chr', '2Chr': '2Chr',
    'Esr': 'Ezra', '3Esr': '1Esd', 'Est': 'Esth', 'Job': 'Job', 'Ps': 'Ps',
    'Prov': 'Prov', 'Eccl': 'Eccl', 'Song': 'Song', 'Wis': 'Wis', 'Sir': 'Sir',
    'Is': 'Isa', 'Jr': 'Jer', 'Bar': 'Bar', 'Hes': 'Ezek', 'Dn': 'Dan',
    'Hos': 'Hos', 'Joel': 'Joel', 'Am': 'Amos', 'Jon': 'Jonah', 'Mi': 'Mic',
    'Nah': 'Nah', 'Hab': 'Hab', 'Zeph': 'Zeph', 'Hag': 'Hag', 'Sach': 'Zech',
    'Mal': 'Mal', 'Tob': 'Tob', '1Mak': '1Macc', '2Mak': '2Macc',
    'Mt': 'Mt', 'Mk': 'Mk', 'Lk': 'Lk', 'Jn': 'Jn', 'Act': 'Ac',
    'Rom': 'Rm', '1Cor': '1Co', '2Cor': '2Co', 'Gal': 'Ga', 'Eph': 'Eph',
    'Phil': 'Php', 'Col': 'Col', '1Th': '1Th', '2Th': '2Th',
    '1Tim': '1Tm', '2Tim': '2Tm', 'Tt': 'Tt', 'Phm': 'Phm', 'Heb': 'Heb',
    'Jak': 'Jm', '1P': '1Pe', '2P': '2Pe', '1Jn': '1Jn', 'Rev': 'Rv',
}

REF_RE = re.compile(r'^([1-3]?[A-Za-z]+):(\d+):(\d+)(?:-[1-3]?[A-Za-z]+:(\d+):(\d+))?$')
WORK_URN_RE = re.compile(r'(urn:cts:pta:[^.:\s]+\.[^.:\s]+)')

AUTHOR_GR = {
    'Severian of Gabala': 'Σεβηριανός Γαβάλων',
    'Eusebius of Caesarea': 'Ευσέβιος Καισαρείας',
    'Origen': 'Ωριγένης',
    'Athanasius of Alexandria': 'Άγιος Αθανάσιος Αλεξανδρείας',
    'Catenae': 'Ερμηνευτικές Εκλογές (Κατένες)',
    'Theodoret of Cyrrhus': 'Θεοδώρητος Κύρου',
    'Ps.-Athanasius of Alexandria': 'Ψευδο-Αθανάσιος Αλεξανδρείας',
    'Hesychius of Jerusalem': 'Ησύχιος Ιεροσολύμων',
    'Anonymus (Pseudo-John Chrysostom)': 'Ψευδο-Χρυσόστομος',
    'Anonymus (Author of Vita Cononis)': 'Ανώνυμος (Βίος Αγ. Κόνωνος)',
    'Eusebius (“Alexandrinus”)': 'Ευσέβιος Αλεξανδρινός',
    'Amphilochius of Iconium': 'Άγιος Αμφιλόχιος Ικονίου',
    'Anonymus (Pseudo-John Chrysostom / Pseudo-Basil of Caesarea)': 'Ψευδο-Χρυσόστομος / Ψευδο-Βασίλειος',
    'John Chrysostom': 'Άγιος Ιωάννης ο Χρυσόστομος',
    'Basil of Caesarea': 'Μέγας Βασίλειος',
    'Gregory of Nyssa': 'Άγιος Γρηγόριος Νύσσης',
    'Gregory of Nazianzus': 'Άγιος Γρηγόριος ο Θεολόγος',
    'Cyril of Alexandria': 'Άγιος Κύριλλος Αλεξανδρείας',
    'Cyril of Jerusalem': 'Άγιος Κύριλλος Ιεροσολύμων',
    'Epiphanius of Salamis': 'Άγιος Επιφάνιος Κύπρου',
    'Didymus the Blind': 'Δίδυμος ο Τυφλός',
    'Pseudo-Macarius': 'Ψευδο-Μακάριος',
    'Nilus of Ancyra': 'Άγιος Νείλος Αγκύρας',
    'Hippolytus of Rome': 'Ιππόλυτος Ρώμης',
    'Irenaeus of Lyons': 'Άγιος Ειρηναίος Λουγδούνου',
    'Clement of Alexandria': 'Κλήμης Αλεξανδρεύς',
}


def fetch_csv(filename):
    with urllib.request.urlopen(BASE + filename, timeout=25) as r:
        return list(csv.DictReader(io.StringIO(r.read().decode('utf-8-sig'))))


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    # Remove any old unmapped shards before writing clean normalized set
    for old_f in OUT_DIR.glob('*.json'):
        old_f.unlink()

    works_rows = fetch_csv('pta_works.csv')
    work_meta = {}
    for w in works_rows:
        m = WORK_URN_RE.search(w.get('URN', ''))
        if m:
            work_meta[m.group(1)] = {
                'author': (w.get('Author') or '').strip(),
                'title': (w.get('Title') or '').strip(),
            }

    refs_rows = fetch_csv('pta_biblereferences.csv')
    by_book = defaultdict(list)
    seen = set()

    for row in refs_rows:
        ref_raw = (row.get('Reference') or '').strip()
        m = REF_RE.match(ref_raw)
        if not m:
            continue
        raw_book, ch1_s, v1_s, ch2_s, v2_s = m.groups()
        book = PTA_BOOK_NORMALIZE.get(raw_book)
        if not book:
            continue
        ch1, v1 = int(ch1_s), int(v1_s)
        ch2 = int(ch2_s) if ch2_s else ch1
        v2 = int(v2_s) if (v2_s and ch2 == ch1) else v1
        q_url = (row.get('Quotation-URL') or '').strip()
        if not q_url.startswith('https://pta.bbaw.de/'):
            continue
        wm = WORK_URN_RE.search(q_url)
        work_key = wm.group(1) if wm else ''
        meta = work_meta.get(work_key, {})
        dedup_key = (book, ch1, v1, v2, work_key, q_url)
        if dedup_key in seen:
            continue
        seen.add(dedup_key)
        raw_author = meta.get('author') or ''
        author_el = AUTHOR_GR.get(raw_author, raw_author or 'Αρχαίος χριστιανικός συγγραφέας')
        rec = {
            'c': ch1,
            'v': v1,
            'a': author_el,
            'w': meta.get('title') or work_key or 'Πατερικό κείμενο',
            'ed': (row.get('Edition') or '').strip(),
            'u': q_url,
        }
        if v2 > v1:
            rec['e'] = v2
        by_book[book].append(rec)

    summary = {
        'source': 'Patristic Text Archive (Berlin-Brandenburg Academy of Sciences and Humanities)',
        'sourceUrl': 'https://pta.bbaw.de/en/project/data',
        'license': 'CC BY 4.0',
        'books': {},
    }
    total = 0
    for book, entries in sorted(by_book.items()):
        entries.sort(key=lambda x: (x['c'], x['v'], x['a'], x['w']))
        (OUT_DIR / f'{book}.json').write_text(
            json.dumps(entries, ensure_ascii=False, separators=(',', ':')),
            encoding='utf-8',
        )
        summary['books'][book] = len(entries)
        total += len(entries)

    (OUT_DIR / 'meta.json').write_text(
        json.dumps(summary, ensure_ascii=False, indent=2),
        encoding='utf-8',
    )
    print(f'Indexed {total} patristic citations across {len(by_book)} books into data/pta/')


if __name__ == '__main__':
    main()
