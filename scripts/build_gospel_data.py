"""Build sharded 1904 Patriarchal Greek Gospel JSON files (Matthew, Mark, Luke, John).

Combines:
- Polytonic 1904 Patriarchal text with Strong's tags from eBible.org (grcbyz_usfm.zip, Public Domain)
- Robinson/Byzantine morphological parsing tags from byztxt/greektext-antoniades (Public Domain)
"""
from pathlib import Path
import io
import json
import re
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / 'data' / 'gospel1904'

BOOKS = [
    ('matt', 'Κατὰ Ματθαῖον', '46-MATgrcbyz.usfm', 'MT.UAN'),
    ('mark', 'Κατὰ Μάρκον', '47-MRKgrcbyz.usfm', 'MR.UAN'),
    ('luke', 'Κατὰ Λουκᾶν', '48-LUKgrcbyz.usfm', 'LU.UAN'),
    ('john', 'Κατὰ Ἰωάννην', '49-JHNgrcbyz.usfm', 'JOH.UAN'),
]

MORPH_RE = re.compile(r'([A-Za-z*]+)\s+((?:\d+\s+)+)\{([^}]+)\}')
TOKEN_RE = re.compile(r'\\w\s+([^|\\]+)\|strong="G(\d+)"\\w\*([^\s\\]*)|([^\s\\]+)')


def download_bytes(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()


def parse_uan_morphology(uan_text):
    """Map (chapter, verse) -> list of (strong_int, morph_tag) without splitting across line breaks."""
    verse_chunks = {}
    cur_key = None
    for raw_line in uan_text.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        m_cv = re.match(r'^(\d+):(\d+)\s+(.*)$', line)
        if m_cv:
            cur_key = (int(m_cv.group(1)), int(m_cv.group(2)))
            verse_chunks.setdefault(cur_key, []).append(m_cv.group(3))
        elif cur_key:
            verse_chunks[cur_key].append(line)

    verse_tokens = {}
    for k, parts in verse_chunks.items():
        joined = ' '.join(parts)
        toks = []
        for m in MORPH_RE.finditer(joined):
            nums = [int(n) for n in m.group(2).split()]
            strong = nums[0] if nums else 0
            morph = m.group(3).strip()
            toks.append((strong, morph))
        verse_tokens[k] = toks
    return verse_tokens


def parse_usfm_book(usfm_text, uan_tokens):
    """Parse USFM book into { chapter_num: { verse_num: [[surface, strong_code, morph], ...] } }."""
    chapters = {}
    cur_ch = 0
    for raw_line in usfm_text.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        if line.startswith(r'\c '):
            try:
                cur_ch = int(line.split()[1])
                chapters.setdefault(str(cur_ch), {})
            except Exception:
                pass
            continue
        if not line.startswith(r'\v ') or cur_ch <= 0:
            continue
        m_v = re.match(r'^\\v\s+(\d+)\s+(.*)$', line)
        if not m_v:
            continue
        v_num = int(m_v.group(1))
        # Strip inline USFM structural markers other than \w...\w*
        body = re.sub(r'\\(?!w\b|w\*)[a-z0-9]+\*?\s*', ' ', m_v.group(2))
        uan_list = uan_tokens.get((cur_ch, v_num), [])
        u_idx = 0
        toks = []
        for m in TOKEN_RE.finditer(body):
            if m.group(1) is not None:
                word = m.group(1).strip()
                strong_num = int(m.group(2))
                punct = re.sub(r'[\\{}*]', '', m.group(3) or '').strip()
                surface = word + punct
            else:
                surface = (m.group(4) or '').strip()
                if not surface or re.fullmatch(r'[\W_]+', surface):
                    continue
                strong_num = 0
            morph = ''
            if strong_num:
                for probe in range(u_idx, min(len(uan_list), u_idx + 4)):
                    if uan_list[probe][0] == strong_num:
                        morph = uan_list[probe][1]
                        u_idx = probe + 1
                        break
                if not morph and u_idx < len(uan_list):
                    morph = uan_list[u_idx][1]
                    u_idx += 1
            elif u_idx < len(uan_list):
                strong_num, morph = uan_list[u_idx]
                u_idx += 1
            toks.append([surface, f'G{strong_num}' if strong_num else '', morph])
        if toks:
            chapters[str(cur_ch)][str(v_num)] = toks
    return chapters


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    zip_bytes = download_bytes('https://ebible.org/Scriptures/grcbyz_usfm.zip')
    zf = zipfile.ZipFile(io.BytesIO(zip_bytes))
    summary = []
    for slug, gr_title, usfm_name, uan_name in BOOKS:
        usfm_txt = zf.read(usfm_name).decode('utf-8')
        uan_txt = download_bytes(
            f'https://raw.githubusercontent.com/byztxt/greektext-antoniades/master/parsed/{uan_name}'
        ).decode('utf-8')
        uan_tokens = parse_uan_morphology(uan_txt)
        chapters = parse_usfm_book(usfm_txt, uan_tokens)
        payload = {
            'id': slug,
            'title': gr_title,
            'edition': 'Πατριαρχικό Κείμενο Καινής Διαθήκης 1904 (Αντωνιάδη)',
            'chapters': chapters,
        }
        out_file = OUT_DIR / f'{slug}.json'
        out_file.write_text(json.dumps(payload, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        v_count = sum(len(v) for v in chapters.values())
        summary.append(f'{slug}: {len(chapters)} chapters, {v_count} verses, {out_file.stat().st_size // 1024} KB')
    print('\n'.join(summary))


if __name__ == '__main__':
    main()
