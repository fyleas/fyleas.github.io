"""Read-only proof of concept: match daily readings to explicit PTA Bible references.
Writes a review-only report under temp/redesign/live. No deployment.
Conservative matching: same-chapter simple ranges only; unsupported references are skipped.
"""
import csv, io, json, re, hashlib
from pathlib import Path
from urllib.parse import urlsplit
import requests
BASE='https://raw.githubusercontent.com/PatristicTextArchive/pta_metadata/main/LOD/pta_biblereferences.csv'
BOOKS={'Matthew':'Mt','Mark':'Mk','Luke':'Lk','John':'Jn','Acts':'Acts','Rom':'Rm','Romans':'Rm','Eph':'Eph','Ephesians':'Eph','Gal':'Gal','Phil':'Phil','Col':'Col'}
session=requests.Session()
def get(url):
    r=session.get(url,timeout=15);r.raise_for_status();return r
def parse_pta(s):
    m=re.fullmatch(r'([A-Za-z0-9]+):(\d+):(\d+)(?:-([A-Za-z0-9]+):(\d+):(\d+))?',s)
    if not m:return None
    b,c,v,b2,c2,v2=m.groups()
    if b2 and (b!=b2 or c!=c2):return None
    return b,int(c),int(v),int(v2 or v)
def parse_reading(s):
    m=re.fullmatch(r'([A-Za-z]+) (\d+)\.(\d+)(?:-(\d+))?',s)
    if not m:return None
    b,c,v,v2=m.groups()
    if b not in BOOKS:return None
    return BOOKS[b],int(c),int(v),int(v2 or v)
r=get(BASE);rows=list(csv.DictReader(io.StringIO(r.content.decode('utf-8-sig'))))
index={}
for x in rows:
    a=parse_pta(x['Reference'])
    u=urlsplit(x['Quotation-URL'])
    if a and u.scheme=='https' and u.hostname=='pta.bbaw.de' and x['Edition']=='NA':
        index.setdefault(a[:2],[]).append((a,x))
report={'index_source':BASE,'index_sha256':hashlib.sha256(r.content).hexdigest(),'total_rows':len(rows),'supported_na_rows':sum(map(len,index.values())),'date':'2026-11-29','calendars':{},'limitations':'Simple single-chapter matches only; limited verified book-code mapping; references are not necessarily exegesis. No text reproduced; editorial and rights checks required.'}
for cal in ['gregorian','julian']:
    d=get('https://orthocal.info/api/greek/'+cal+'/2026/11/29/').json()
    entries=[]
    for rd in d.get('readings',[]):
        a=parse_reading(rd.get('display',''))
        item={'service':rd.get('source'),'reading':rd.get('display'),'supported':bool(a),'matches':[]}
        if a:
            hits={}
            for b,x in index.get(a[:2],[]):
                if a[2]<=b[3] and b[2]<=a[3]:
                    hits[(x['Quotation-URL'],x['Reference'])]={'url':x['Quotation-URL'],'reference':x['Reference'],'edition':x['Edition']}
            item['matches']=list(hits.values())
        entries.append(item)
    report['calendars'][cal]=entries
out=Path(__file__).resolve().parents[1]/'live'/'PATristic_LINK_PROBE.json'
out.write_text(json.dumps(report,indent=2,ensure_ascii=False),encoding='utf-8')
print('Source rows:',len(rows),'supported NA rows:',report['supported_na_rows'])
for cal,entries in report['calendars'].items():
    for item in entries:print(cal,item['service'],item['reading'],len(item['matches']),'matches', 'supported' if item['supported'] else 'unsupported')
print('Report:',out)
