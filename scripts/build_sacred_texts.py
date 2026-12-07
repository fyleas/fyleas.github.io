"""Build sharded local Orthodox Scripture, Psalter (LXX), and Akathist JSON texts under data/texts/.

Sources (all public domain / authentic Church texts):
- New Testament (27 books): Patriarchal Text 1904 (byztxt/greektext-antoniades) / Byzantine Greek NT (ebible grcbyz_usfm.zip)
- Old Testament & Psalter (LXX): Septuaginta (ebible grclxx_usfm.zip)
- Modern Greek translation: Neophytos Vamvas translation (GreVamvas.json, 1850, Public Domain) with accurate LXX psalm mapping
- Akathist Hymn (Χαιρετισμοί της Θεοτόκου): Traditional ecclesiastical text + modern Greek rendering
"""
from pathlib import Path
import io
import json
import re
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / 'data' / 'texts'

NT_BOOKS = [
    ('matt', 'Κατά Ματθαίον', '46-MATgrcbyz.usfm', 'Matthew'),
    ('mark', 'Κατά Μάρκον', '47-MRKgrcbyz.usfm', 'Mark'),
    ('luke', 'Κατά Λουκάν', '48-LUKgrcbyz.usfm', 'Luke'),
    ('john', 'Κατά Ιωάννην', '49-JHNgrcbyz.usfm', 'John'),
    ('acts', 'Πράξεις Αποστόλων', '50-ACTgrcbyz.usfm', 'Acts'),
    ('rom', 'Προς Ρωμαίους', '51-ROMgrcbyz.usfm', 'Romans'),
    ('1cor', 'Προς Κορινθίους Α΄', '52-1COgrcbyz.usfm', 'I Corinthians'),
    ('2cor', 'Προς Κορινθίους Β΄', '53-2COgrcbyz.usfm', 'II Corinthians'),
    ('gal', 'Προς Γαλάτας', '54-GALgrcbyz.usfm', 'Galatians'),
    ('eph', 'Προς Εφεσίους', '55-EPHgrcbyz.usfm', 'Ephesians'),
    ('phil', 'Προς Φιλιππησίους', '56-PHPgrcbyz.usfm', 'Philippians'),
    ('col', 'Προς Κολοσσαείς', '57-COLgrcbyz.usfm', 'Colossians'),
    ('1thess', 'Προς Θεσσαλονικείς Α΄', '58-1THgrcbyz.usfm', 'I Thessalonians'),
    ('2thess', 'Προς Θεσσαλονικείς Β΄', '59-2THgrcbyz.usfm', 'II Thessalonians'),
    ('1tim', 'Προς Τιμόθεον Α΄', '60-1TIgrcbyz.usfm', 'I Timothy'),
    ('2tim', 'Προς Τιμόθεον Β΄', '61-2TIgrcbyz.usfm', 'II Timothy'),
    ('titus', 'Προς Τίτον', '62-TITgrcbyz.usfm', 'Titus'),
    ('phlm', 'Προς Φιλήμονα', '63-PHMgrcbyz.usfm', 'Philemon'),
    ('heb', 'Προς Εβραίους', '64-HEBgrcbyz.usfm', 'Hebrews'),
    ('jas', 'Ιακώβου', '65-JASgrcbyz.usfm', 'James'),
    ('1pet', 'Πέτρου Α΄', '66-1PEgrcbyz.usfm', 'I Peter'),
    ('2pet', 'Πέτρου Β΄', '67-2PEgrcbyz.usfm', 'II Peter'),
    ('1john', 'Ιωάννου Α΄', '68-1JNgrcbyz.usfm', 'I John'),
    ('2john', 'Ιωάννου Β΄', '69-2JNgrcbyz.usfm', 'II John'),
    ('3john', 'Ιωάννου Γ΄', '70-3JNgrcbyz.usfm', 'III John'),
    ('jude', 'Ιούδα', '71-JUDgrcbyz.usfm', 'Jude'),
    ('rev', 'Αποκάλυψις Ιωάννου', '72-REVgrcbyz.usfm', 'Revelation'),
]

OT_BOOKS = [
    ('gen', 'Γένεσις', '02-GENgrclxx.usfm', 'Genesis'),
    ('exo', 'Έξοδος', '03-EXOgrclxx.usfm', 'Exodus'),
    ('lev', 'Λευιτικόν', '04-LEVgrclxx.usfm', 'Leviticus'),
    ('num', 'Αριθμοί', '05-NUMgrclxx.usfm', 'Numbers'),
    ('deu', 'Δευτερονόμιον', '06-DEUgrclxx.usfm', 'Deuteronomy'),
    ('jos', 'Ιησούς του Ναυή', '07-JOSgrclxx.usfm', 'Joshua'),
    ('jdg', 'Κριταί', '08-JDGgrclxx.usfm', 'Judges'),
    ('rut', 'Ρουθ', '09-RUTgrclxx.usfm', 'Ruth'),
    ('1sam', 'Βασιλειών Α΄ (Σαμουήλ Α΄)', '10-1SAgrclxx.usfm', 'I Samuel'),
    ('2sam', 'Βασιλειών Β΄ (Σαμουήλ Β΄)', '11-2SAgrclxx.usfm', 'II Samuel'),
    ('1ki', 'Βασιλειών Γ΄ (Βασιλέων Α΄)', '12-1KIgrclxx.usfm', 'I Kings'),
    ('2ki', 'Βασιλειών Δ΄ (Βασιλέων Β΄)', '13-2KIgrclxx.usfm', 'II Kings'),
    ('1ch', 'Παραλειπομένων Α΄', '14-1CHgrclxx.usfm', 'I Chronicles'),
    ('2ch', 'Παραλειπομένων Β΄', '15-2CHgrclxx.usfm', 'II Chronicles'),
    ('1es', 'Έσδρας Α΄ (Ο΄)', '54-1ESgrclxx.usfm', None),
    ('2es', 'Έσδρας Β΄ (Ο΄)', '58-2ESgrclxx.usfm', 'Ezra'),
    ('neh', 'Νεεμίας', '17-NEHgrclxx.usfm', 'Nehemiah'),
    ('tob', 'Τωβίτ (Ο΄)', '41-TOBgrclxx.usfm', None),
    ('jdt', 'Ιουδίθ (Ο΄)', '42-JDTgrclxx.usfm', None),
    ('esg', 'Εσθήρ (Ο΄)', '43-ESGgrclxx.usfm', 'Esther'),
    ('1ma', 'Μακκαβαίων Α΄ (Ο΄)', '52-1MAgrclxx.usfm', None),
    ('2ma', 'Μακκαβαίων Β΄ (Ο΄)', '53-2MAgrclxx.usfm', None),
    ('3ma', 'Μακκαβαίων Γ΄ (Ο΄)', '57-3MAgrclxx.usfm', None),
    ('job', 'Ιώβ', '19-JOBgrclxx.usfm', 'Job'),
    ('pro', 'Παροιμίαι Σολομώντος', '21-PROgrclxx.usfm', 'Proverbs'),
    ('ecc', 'Εκκλησιαστής', '22-ECCgrclxx.usfm', 'Ecclesiastes'),
    ('sng', 'Άσμα Ασμάτων', '23-SNGgrclxx.usfm', 'Song of Solomon'),
    ('wis', 'Σοφία Σολομώντος (Ο΄)', '45-WISgrclxx.usfm', None),
    ('sir', 'Σοφία Σειράχ (Ο΄)', '46-SIRgrclxx.usfm', None),
    ('hos', 'Ωσηέ', '29-HOSgrclxx.usfm', 'Hosea'),
    ('amo', 'Αμώς', '31-AMOgrclxx.usfm', 'Amos'),
    ('mic', 'Μιχαίας', '34-MICgrclxx.usfm', 'Micah'),
    ('jol', 'Ιωήλ', '30-JOLgrclxx.usfm', 'Joel'),
    ('oba', 'Οβδιού', '32-OBAgrclxx.usfm', 'Obadiah'),
    ('jon', 'Ιωνάς', '33-JONgrclxx.usfm', 'Jonah'),
    ('nam', 'Ναούμ', '35-NAMgrclxx.usfm', 'Nahum'),
    ('hab', 'Αββακούμ', '36-HABgrclxx.usfm', 'Habakkuk'),
    ('zep', 'Σοφονίας', '37-ZEPgrclxx.usfm', 'Zephaniah'),
    ('hag', 'Αγγαίος', '38-HAGgrclxx.usfm', 'Haggai'),
    ('zec', 'Ζαχαρίας', '39-ZECgrclxx.usfm', 'Zechariah'),
    ('mal', 'Μαλαχίας', '40-MALgrclxx.usfm', 'Malachi'),
    ('isa', 'Ησαΐας', '24-ISAgrclxx.usfm', 'Isaiah'),
    ('jer', 'Ιερεμίας', '25-JERgrclxx.usfm', 'Jeremiah'),
    ('bar', 'Βαρούχ (Ο΄)', '47-BARgrclxx.usfm', None),
    ('lam', 'Θρήνοι Ιερεμίου', '26-LAMgrclxx.usfm', 'Lamentations'),
    ('lje', 'Επιστολή Ιερεμίου (Ο΄)', '48-LJEgrclxx.usfm', None),
    ('ezk', 'Ιεζεκιήλ', '27-EZKgrclxx.usfm', 'Ezekiel'),
    ('dag', 'Δανιήλ (Ο΄)', '66-DAGgrclxx.usfm', 'Daniel'),
]

KATHISMATA = [
    (1, 'Α΄ Κάθισμα', 1, 8),
    (2, 'Β΄ Κάθισμα', 9, 16),
    (3, 'Γ΄ Κάθισμα', 17, 23),
    (4, 'Δ΄ Κάθισμα', 24, 31),
    (5, 'Ε΄ Κάθισμα', 32, 36),
    (6, 'ΣΤ΄ Κάθισμα', 37, 45),
    (7, 'Ζ΄ Κάθισμα', 46, 54),
    (8, 'Η΄ Κάθισμα', 55, 63),
    (9, 'Θ΄ Κάθισμα', 64, 69),
    (10, 'Ι΄ Κάθισμα', 70, 76),
    (11, 'ΙΑ΄ Κάθισμα', 77, 84),
    (12, 'ΙΒ΄ Κάθισμα', 85, 90),
    (13, 'ΙΓ΄ Κάθισμα', 91, 100),
    (14, 'ΙΔ΄ Κάθισμα', 101, 104),
    (15, 'ΙΕ΄ Κάθισμα', 105, 108),
    (16, 'ΙΣΤ΄ Κάθισμα', 109, 117),
    (17, 'ΙΖ΄ Κάθισμα (Άμωμος)', 118, 118),
    (18, 'ΙΗ΄ Κάθισμα', 119, 133),
    (19, 'ΙΘ΄ Κάθισμα', 134, 142),
    (20, 'Κ΄ Κάθισμα', 143, 150),
]


def download_bytes(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=35) as r:
        return r.read()


def clean_usfm_body(txt):
    # Extract plain text from \w word|strong="..."\w* and strip other USFM markers/footnotes
    s = re.sub(r'\\f\s+.*?\\f\*', ' ', txt)
    s = re.sub(r'\\x\s+.*?\\x\*', ' ', s)
    s = re.sub(r'\\w\s+([^|\\]+)\|[^\\]*\\w\*', r'\1', s)
    s = re.sub(r'\\[a-z0-9]+\*?\s*', ' ', s)
    s = re.sub(r'[{}]', '', s)
    return re.sub(r'\s+', ' ', s).strip()


def parse_usfm_plain(usfm_text):
    """Parse USFM into { '1': { '1': 'text', ... }, ... }."""
    chapters = {}
    cur_ch = 0
    for raw in usfm_text.splitlines():
        line = raw.strip()
        if not line:
            continue
        if line.startswith(r'\c '):
            parts = line.split()
            if len(parts) >= 2 and parts[1].isdigit():
                cur_ch = int(parts[1])
                chapters.setdefault(str(cur_ch), {})
            continue
        if cur_ch <= 0:
            continue
        m_v = re.match(r'^\\v\s+(\d+(?:-\d+)?)\s+(.*)$', line)
        if m_v:
            v_key = m_v.group(1)
            txt = clean_usfm_body(m_v.group(2))
            if txt:
                chapters[str(cur_ch)][v_key] = txt
        elif chapters.get(str(cur_ch)) and not line.startswith(('\\id', '\\ide', '\\h', '\\toc', '\\mt', '\\s', '\\r', '\\ms', '\\d')):
            # Continuation line for last verse
            ch_map = chapters[str(cur_ch)]
            last_k = list(ch_map.keys())[-1]
            cont = clean_usfm_body(line)
            if cont:
                ch_map[last_k] = (ch_map[last_k] + ' ' + cont).strip()
    return {k: v for k, v in chapters.items() if v}


def lxx_psalm_to_vamvas(psalm_num, vam_chaps):
    """Map Orthodox Septuagint (LXX) psalm numbering accurately to Masoretic Vamvas numbering."""
    def get_verses(mas_ch, start_v=1, end_v=999):
        ch = vam_chaps.get(str(mas_ch), {})
        return {
            str(vn): txt for vn, txt in sorted(((int(k), v) for k, v in ch.items() if k.isdigit()), key=lambda x: x[0])
            if start_v <= vn <= end_v
        }

    if 1 <= psalm_num <= 8:
        return get_verses(psalm_num)
    if psalm_num == 9:
        v9 = get_verses(9)
        v10 = get_verses(10)
        offset = max((int(k) for k in v9), default=20)
        merged = dict(v9)
        for k, t in v10.items():
            merged[str(int(k) + offset)] = t
        return merged
    if 10 <= psalm_num <= 112:
        return get_verses(psalm_num + 1)
    if psalm_num == 113:
        v1 = get_verses(114)
        v2 = get_verses(115)
        offset = max((int(k) for k in v1), default=8)
        merged = dict(v1)
        for k, t in v2.items():
            merged[str(int(k) + offset)] = t
        return merged
    if psalm_num == 114:
        return get_verses(116, 1, 9)
    if psalm_num == 115:
        v = get_verses(116, 10, 19)
        return {str(int(k) - 9): txt for k, txt in v.items()}
    if 116 <= psalm_num <= 145:
        return get_verses(psalm_num + 1)
    if psalm_num == 146:
        return get_verses(147, 1, 11)
    if psalm_num == 147:
        v = get_verses(147, 12, 20)
        return {str(int(k) - 11): txt for k, txt in v.items()}
    if 148 <= psalm_num <= 150:
        return get_verses(psalm_num)
    return {}


def parse_akathist_from_wikisource():
    import urllib.parse
    url = 'https://el.wikisource.org/w/api.php?action=parse&page=' + urllib.parse.quote('Ακάθιστος ύμνος') + '&prop=wikitext&format=json'
    wt = download_bytes(url).decode('utf-8')
    data = json.loads(wt)
    text = data['parse']['wikitext']['*']
    m = re.search(r'<poem>(.*?)</poem>', text, re.S)
    poem = m.group(1) if m else text
    poem = poem.replace("'''", '').replace('χωρεῑται', 'χωρεῖται').replace('ἠμῶν', 'ἡμῶν').replace('τὴν ἀπάτης', 'τῆς ἀπάτης').replace('σωτήριας', 'σωτηρίας').replace('ἔκπλυνων', 'ἐκπλύνων').strip()

    # Split into prooimia and 24 Oikoi (Α-Ω)
    oikos_blocks = re.split(r'\n\n(?=[ἌΒΓΔἜΖἬΘἼΚΛΜΝΞὍΠΡΣΤὝΦΧΨὮ][α-ωά-ώἀ-ῶ]+)', '\n\n' + poem)
    prooimion = ''
    oikoi = []
    letters = list('ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ')
    idx_l = 0
    for blk in oikos_blocks:
        b = blk.strip()
        if not b:
            continue
        if 'Κοντάκιον' in b or 'Τῇ ὑπερμάχῳ' in b:
            prooimion += ('\n\n' if prooimion else '') + re.sub(r'\n?ΟΙ ΟΙΚΟΙ[\s\S]*$', '', b).strip()
        elif idx_l < len(letters):
            oikoi.append({
                'letter': letters[idx_l],
                'stasi': (idx_l // 6) + 1,
                'text': b,
            })
            idx_l += 1

    staseis = [
        {'id': 'prooimion', 'title': 'Κοντάκιον & Προοίμιον (Τῇ ὑπερμάχῳ)', 'text': prooimion},
        {'id': 'stasi-1', 'title': 'Στάσις Α΄ (Οίκοι Α΄–Ζ΄)', 'items': [o for o in oikoi if o['stasi'] == 1]},
        {'id': 'stasi-2', 'title': 'Στάσις Β΄ (Οίκοι Η΄–Μ΄)', 'items': [o for o in oikoi if o['stasi'] == 2]},
        {'id': 'stasi-3', 'title': 'Στάσις Γ΄ (Οίκοι Ν΄–Σ΄)', 'items': [o for o in oikoi if o['stasi'] == 3]},
        {'id': 'stasi-4', 'title': 'Στάσις Δ΄ (Οίκοι Τ΄–Ω΄)', 'items': [o for o in oikoi if o['stasi'] == 4]},
    ]
    return {
        'title': 'Ακάθιστος Ύμνος (Χαιρετισμοί της Υπεραγίας Θεοτόκου)',
        'note': 'Αυθεντικό λειτουργικό κείμενο της Ορθοδόξου Εκκλησίας (Προοίμια «Τὸ προσταχθέν...», «Τῇ ὑπερμάχῳ...» και οι 24 κατ’ αλφάβητον Οίκοι Α΄–Ω΄).',
        'staseis': staseis,
    }


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    (OUT_DIR / 'nt').mkdir(parents=True, exist_ok=True)
    (OUT_DIR / 'ot').mkdir(parents=True, exist_ok=True)

    print('Downloading BYZ NT...')
    z_byz = zipfile.ZipFile(io.BytesIO(download_bytes('https://ebible.org/Scriptures/grcbyz_usfm.zip')))
    print('Downloading LXX OT...')
    z_lxx = zipfile.ZipFile(io.BytesIO(download_bytes('https://ebible.org/Scriptures/grclxx_usfm.zip')))
    print('Downloading Vamvas translation...')
    vam_raw = json.loads(download_bytes('https://raw.githubusercontent.com/scrollmapper/bible_databases/master/formats/json/GreVamvas.json').decode('utf-8'))

    vam_map = {}
    for b in vam_raw.get('books', []):
        ch_dict = {}
        for ch in b.get('chapters', []):
            cnum = str(ch.get('chapter'))
            v_dict = {}
            for v in ch.get('verses', []):
                v_dict[str(v.get('verse'))] = str(v.get('text') or '').strip()
            ch_dict[cnum] = v_dict
        vam_map[b.get('name')] = ch_dict

    def merge_book(usfm_bytes, vam_name):
        orig = parse_usfm_plain(usfm_bytes.decode('utf-8'))
        tr = vam_map.get(vam_name) or {} if vam_name else {}
        merged = {}
        for ch_k, verses in orig.items():
            tr_ch = tr.get(ch_k, {})
            merged[ch_k] = {}
            for v_k, o_txt in verses.items():
                t_txt = tr_ch.get(v_k, '')
                merged[ch_k][v_k] = [o_txt, t_txt]
        return merged

    catalog = {'nt': [], 'ot': [], 'psalter': {'kathismata': KATHISMATA, 'count': 0}, 'akathist': {}}

    # New Testament (27 books)
    for slug, gr_title, usfm_name, vam_name in NT_BOOKS:
        ch_data = merge_book(z_byz.read(usfm_name), vam_name)
        payload = {
            'id': slug,
            'title': gr_title,
            'testament': 'nt',
            'origSource': 'Εκκλησιαστικό Πατριαρχικό / Βυζαντινό Κείμενο',
            'transSource': 'Νεοελληνική Απόδοση (Ν. Βάμβας)',
            'chapters': ch_data,
        }
        (OUT_DIR / 'nt' / f'{slug}.json').write_text(json.dumps(payload, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        catalog['nt'].append({'id': slug, 'title': gr_title, 'chapters': len(ch_data), 'hasTranslation': True})

    # Old Testament (48 books excluding Psalter)
    for slug, gr_title, usfm_name, vam_name in OT_BOOKS:
        ch_data = merge_book(z_lxx.read(usfm_name), vam_name)
        payload = {
            'id': slug,
            'title': gr_title,
            'testament': 'ot',
            'origSource': 'Παλαιά Διαθήκη κατά τους Εβδομήκοντα (Ο΄)',
            'transSource': 'Νεοελληνική Απόδοση (Ν. Βάμβας)' if vam_name else 'Πρωτότυπο Ελληνικό Κείμενο Ο΄',
            'chapters': ch_data,
        }
        (OUT_DIR / 'ot' / f'{slug}.json').write_text(json.dumps(payload, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        catalog['ot'].append({'id': slug, 'title': gr_title, 'chapters': len(ch_data), 'hasTranslation': bool(vam_name)})

    # Psalter of David (LXX + aligned Vamvas)
    psa_orig = parse_usfm_plain(z_lxx.read('20-PSAgrclxx.usfm').decode('utf-8'))
    vam_psa = vam_map.get('Psalms', {})
    psa_merged = {}
    for ch_k, verses in psa_orig.items():
        if not ch_k.isdigit():
            continue
        pnum = int(ch_k)
        tr_ch = lxx_psalm_to_vamvas(pnum, vam_psa) if 1 <= pnum <= 150 else {}
        psa_merged[ch_k] = {}
        for v_k, o_txt in verses.items():
            psa_merged[ch_k][v_k] = [o_txt, tr_ch.get(v_k, '')]

    psalter_payload = {
        'id': 'psalter',
        'title': 'Ψαλτήριον του Δαυίδ (Ο΄)',
        'origSource': 'Ψαλτήριον κατά τους Εβδομήκοντα (Ο΄)',
        'transSource': 'Νεοελληνική Απόδοση (Ν. Βάμβας)',
        'kathismata': KATHISMATA,
        'chapters': psa_merged,
    }
    (OUT_DIR / 'psalter.json').write_text(json.dumps(psalter_payload, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    catalog['psalter']['count'] = len(psa_merged)

    # Akathist Hymn
    akathist = parse_akathist_from_wikisource()
    (OUT_DIR / 'akathist.json').write_text(json.dumps(akathist, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    catalog['akathist'] = {'title': akathist['title'], 'staseisCount': len(akathist['staseis'])}

    (OUT_DIR / 'catalog.json').write_text(json.dumps(catalog, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f"Done! NT={len(catalog['nt'])}, OT={len(catalog['ot'])}, Psalms={len(psa_merged)}, Akathist staseis={len(akathist['staseis'])}")


if __name__ == '__main__':
    main()
