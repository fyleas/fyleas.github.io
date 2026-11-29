import csv
import io
import json
import re
import urllib.request
from collections import defaultdict
from pathlib import Path

BASE = 'https://raw.githubusercontent.com/PatristicTextArchive/pta_metadata/main/LOD/'
OUT_DIR = Path(__file__).resolve().parent.parent / 'data' / 'pta'

NT_BOOKS = {
    'Mt', 'Mk', 'Lk', 'Jn', 'Ac', 'Rm', '1Co', '2Co', 'Ga', 'Eph',
    'Php', 'Col', '1Th', '2Th', '1Tm', '2Tm', 'Tt', 'Phm', 'Heb',
    'Jm', '1Pe', '2Pe', '1Jn', '2Jn', '3Jn', 'Jud', 'Rv',
}

REF_RE = re.compile(r'^([1-3]?[A-Za-z]+):(\d+):(\d+)')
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
}


def fetch_csv(filename):
    with urllib.request.urlopen(BASE + filename, timeout=25) as r:
        return list(csv.DictReader(io.StringIO(r.read().decode('utf-8'))))


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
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
        book, ch_s, vs_s = m.group(1), m.group(2), m.group(3)
        if book not in NT_BOOKS:
            continue
        q_url = (row.get('Quotation-URL') or '').strip()
        wm = WORK_URN_RE.search(q_url)
        work_key = wm.group(1) if wm else ''
        meta = work_meta.get(work_key, {})
        ch, vs = int(ch_s), int(vs_s)
        dedup_key = (book, ch, vs, work_key, q_url)
        if dedup_key in seen:
            continue
        seen.add(dedup_key)
        raw_author = meta.get('author') or ''
        author_el = AUTHOR_GR.get(raw_author, raw_author or 'Αρχαίος χριστιανικός συγγραφέας')
        by_book[book].append({
            'c': ch,
            'v': vs,
            'a': author_el,
            'w': meta.get('title') or work_key or 'Πατερικό κείμενο',
            'ed': (row.get('Edition') or '').strip(),
            'u': q_url,
        })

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
    print(f'Indexed {total} NT patristic citations across {len(by_book)} books into data/pta/')


if __name__ == '__main__':
    main()
