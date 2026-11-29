"""Build a review-only static prototype from the local production source.
Run: python temp/redesign/tools/build_multipage.py
Requires beautifulsoup4 (already installed on the reviewed workstation).
Never writes outside temp/redesign/multipage.
"""
from pathlib import Path
from bs4 import BeautifulSoup
import re, json, html, os, hashlib
from urllib.parse import urlsplit, unquote
ROOT=Path(__file__).resolve().parents[3]
OUT=Path(__file__).resolve().parents[1]/'multipage'
SOURCE=(ROOT/'index.html').read_text(encoding='utf-8-sig')
S=BeautifulSoup(SOURCE,'html.parser')
DATA=(ROOT/'js/media_data.js').read_text(encoding='utf-8-sig')
categories=json.loads(re.search(r'window\.MEDIA_CATEGORIES\s*=\s*(\{.*?\});\s*window\.NEW_LOCAL_VIDEOS',DATA,re.S).group(1))
sections={x['id']:x for x in S.select('main > section[id]')}
paths={'top':'index.html','about':'syntrofia/index.html','posts':'pneumatikos-logos/index.html','athos':'agion-oros/index.html','monasteries':'mones/index.html','spiritual':'odoiporiko/index.html','apps':'voithimata/index.html','access':'odigos/index.html'}
nav=[('Η Συντροφιά',paths['about']),('Πνευματικός Λόγος',paths['posts']),('Άγιον Όρος',paths['athos']),('Ιερές Μονές',paths['monasteries']),('Οδοιπορικό',paths['spiritual']),('Οδηγός',paths['access']),('Βοηθήματα',paths['apps'])]
created=[]
sprite='<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true">'+''.join(str(x) for x in S.select('symbol'))+'</svg>'
def esc(x):return html.escape(str(x),quote=True)
def rel(fromfile,to):return os.path.relpath(to,fromfile.parent).replace(os.sep,'/')
def url(page,route):return rel(OUT/page,OUT/route)
def asset(page,path):return rel(OUT/page,ROOT/path)
def a(page,route,label,cls=''):return f'<a class="{cls}" href="{esc(url(page,route))}">{esc(label)}</a>'
def ornament():return '<svg class="mp-ornament" viewBox="0 0 300 24" aria-hidden="true"><g fill="none" stroke="currentColor"><path d="M0 12H105Q125 -6 145 12Q125 30 105 12M300 12H195Q175 -6 155 12Q175 30 195 12M150 2V22M140 9H160"/></g></svg>'
def intro(label,title,desc=''):return f'<header class="mp-intro"><p class="mp-kicker">{esc(label)}</p><h1>{esc(title)}</h1>{ornament()}'+(f'<p class="mp-lead">{esc(desc)}</p>' if desc else '')+'</header>'
def copy_for(page,node):
    cp=BeautifulSoup(str(node),'html.parser')
    for el in cp.find_all(True):
        for attr in ('src','href','poster'):
            value=el.get(attr)
            if not isinstance(value,str) or not value:continue
            if value.startswith('#'):
                key=value[1:]
                if key in paths:el[attr]=url(page,paths[key])+('' if key=='top' else '#'+key)
            elif not urlsplit(value).scheme and not value.startswith('//'):
                el[attr]=asset(page,value.lstrip('/'))
    return cp
def section(page,key):return str(copy_for(page,sections[key]))
def cards(page,items):
    return '<div class="mp-card-grid">'+''.join(f'<article class="mp-card"><p class="mp-kicker">{esc(k)}</p><h2>{a(page,p,t)}</h2><p>{esc(d)}</p>{a(page,p,"Περισσότερα","mp-link")}</article>' for k,t,d,p in items)+'</div>'
def page(route,title,body,group='',parent=None,js=''):
    p=OUT/route;p.parent.mkdir(parents=True,exist_ok=True)
    links=''.join(f'<a href="{esc(url(route,target))}"'+(' aria-current="page"' if route==target or group==target else '')+f'>{esc(label)}</a>' for label,target in nav)
    crumb=a(route,'index.html','Αρχική')+(f' <span aria-hidden="true">/</span> {a(route,parent[0],parent[1])}' if parent else '')+f' <span aria-hidden="true">/</span> <span>{esc(title)}</span>'
    footer=copy_for(route,S.select_one('footer'))
    content=f'''<!doctype html>
<html lang="el"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#17130f"><title>{esc(title)} | Αγιορείτικο Προσκύνημα (μακέτα)</title>
<link rel="icon" href="{asset(route,'favicon.ico')}"><link rel="apple-touch-icon" href="{asset(route,'apple-touch-icon.png')}"><link rel="stylesheet" href="{asset(route,'css/style.css')}"><link rel="stylesheet" href="{url(route,'multipage.css')}">
<script>try{{if(localStorage.getItem('athos-preview-theme')==='parchment')document.documentElement.dataset.theme='parchment'}}catch(e){{}}</script></head>
<body class="mp">{sprite}<a class="mp-skip" href="#main">Μετάβαση στο περιεχόμενο</a><nav class="mp-nav" aria-label="Κύρια πλοήγηση"><div class="mp-wrap mp-nav-inner"><a class="mp-brand" href="{url(route,'index.html')}"><img src="{asset(route,'photos/hero_icon_cross.jpg')}" alt="" width="42" height="42"><span>Αγιορείτικο Προσκύνημα</span></a><button type="button" class="mp-control mp-menu" aria-expanded="true" aria-controls="mp-links">Μενού</button><div class="mp-links" id="mp-links">{links}</div><button type="button" class="mp-control mp-theme">Περγαμηνή</button></div></nav>
<main id="main">{'' if route=='index.html' else '<div class="mp-wrap mp-crumb">'+crumb+'</div>'}{body}</main>
{footer}<p class="mp-review">Δοκιμαστική πολυσέλιδη μακέτα · Το παραγωγικό περιεχόμενο παραμένει στο αρχικό repository.</p>
<script src="{url(route,'multipage.js')}" defer></script>{js}</body></html>'''
    p.write_text(content,encoding='utf-8');created.append(route)
def wrap(body):return '<div class="mp-wrap mp-section">'+body+'</div>'
home='index.html'
hero=f'''<header class="mp-hero"><div class="mp-wrap mp-hero-grid"><figure class="mp-emblem"><img src="{asset(home,'photos/hero_icon_cross.jpg')}" alt="Η αυθεντική χαρακτική του Αγιορείτικου Προσκυνήματος"></figure><div class="mp-hero-copy"><p class="mp-kicker">Προσκυνηματική Συντροφιά</p><h1>Αγιορείτικο Προσκύνημα</h1><p class="mp-lead">Στο Περιβόλι της Παναγίας</p>{ornament()}<p class="mp-verse">«Ἐξομολογεῖσθε τῷ Κυρίῳ»</p><p class="mp-small">Ψαλμὸς ρλε΄ (135ος)</p><div class="mp-actions">{a(home,paths['about'],'Η Συντροφιά μας','mp-btn')}{a(home,paths['spiritual'],'Αγιορείτικο Οδοιπορικό','mp-btn secondary')}</div></div></div></header>'''
home_cards=[('Α΄','Η Συντροφιά','Η ταυτότητα και ο σκοπός της προσκυνηματικής συντροφιάς.',paths['about']),('Β΄','Πνευματικός Λόγος','Οι υπάρχουσες πνευματικές αναρτήσεις και τα αποφθέγματα.',paths['posts']),('Γ΄','Το Περιβόλι της Παναγίας','Ιστορία και γεωγραφία του Αγίου Όρους.',paths['athos']),('Δ΄','Ιερές Μονές και Σκήτες','Ο κατάλογος των 20 κυρίαρχων Μονών και των 6 καταγεγραμμένων Σκητών.',paths['monasteries']),('Ε΄','Αγιορείτικο Οδοιπορικό','Φωτογραφίες, αγιογραφίες, χάρτες και βίντεο.',paths['spiritual']),('ΣΤ΄','Οδηγός Προσκυνητή','Πρακτικές πληροφορίες προετοιμασίας και φιλοξενίας.',paths['access']),('Ζ΄','Ψηφιακά βοηθήματα','Το Λαυριωτικό Εγκόλπιο και οι υπάρχοντες σύνδεσμοι.',paths['apps']),('Η΄','Βυζαντινή Υμνολογία','Ακρόαση του υπάρχοντος ψαλμού.', 'ymnologia/index.html')]
quote=S.select_one('main > section.quote-section')
page(home,'Αρχική',hero+wrap('<h2>Γνωρίστε το Αγιορείτικο Προσκύνημα</h2>'+ornament()+cards(home,home_cards))+str(copy_for(home,quote)))
for key,title,desc in [('about','Η Προσκυνηματική μας Συντροφιά',''),('athos','Το Άγιον Όρος',''),('access','Οδηγός Προσκυνητή',''),('apps','Ψηφιακά Πνευματικά Βοηθήματα','')]:
    route=paths[key];body=wrap(intro('Αγιορείτικο Προσκύνημα',title,desc))+section(route,key)
    if key=='access':body+=wrap('<h2>Σχετικές ενότητες</h2>'+cards(route,[('','Ιερές Μονές','Υπάρχοντα στοιχεία φιλοξενίας.',paths['monasteries']),('','Χάρτες','Οι επτά καταγεγραμμένοι χάρτες.','odoiporiko/xartes/index.html')]))
    page(route,title,body)
# Monastery and skete pages: exact existing card content, no invented details.
route=paths['monasteries']
allcards=sections['monasteries'].select('.monastery-card')
records=[]
for idx,node in enumerate(allcards):
    kind='moni' if idx<20 else 'skiti';num=idx+1 if idx<20 else idx-19
    title=node.select_one('h3').get_text(' ',strip=True)
    detail=f'mones/{kind}-{num:02d}/index.html'
    records.append((node,title,detail,kind,num))
    page(detail,title,wrap(intro('Ιερά Μονή' if kind=='moni' else 'Ιερά Σκήτη',title)+f'<div class="mp-detail">{copy_for(detail,node)}</div><p class="mp-note">Τα παραπάνω στοιχεία προέρχονται αυτούσια από τον υπάρχοντα κατάλογο. Επιβεβαιώστε τις πληροφορίες φιλοξενίας πριν από την επίσκεψη.</p><div class="mp-actions">{a(detail,route,"Πλήρης κατάλογος","mp-btn secondary")}{a(detail,paths["access"],"Οδηγός Προσκυνητή","mp-btn secondary")}</div>'),group=route,parent=(route,'Ιερές Μονές και Σκήτες'))
cp=copy_for(route,sections['monasteries'])
for node,rec in zip(cp.select('.monastery-card'),records):
    link=cp.new_tag('a',href=url(route,rec[2]),attrs={'class':'mp-link mp-detail-link'});link.string='Πληροφορίες καθιδρύματος';node.append(link)
    node['data-filter-item']=''
filterbar='<div class="mp-wrap"><label class="mp-label" for="mp-search">Αναζήτηση Μονής ή Σκήτης</label><input id="mp-search" class="mp-input" type="search" placeholder="π.χ. Λαύρα"><p id="mp-count" class="mp-small" aria-live="polite"></p></div>'
page(route,'Ιερές Μονές και Σκήτες',wrap(intro('Αγιορείτικα καθιδρύματα','Ιερές Μονές και Σκήτες')+'<div class="mp-actions">'+a(route,'mones/kyriarches/index.html','20 κυρίαρχες Μονές','mp-btn secondary')+a(route,'mones/skites/index.html','Ιερές Σκήτες','mp-btn secondary')+'</div>')+filterbar+str(cp))
def detail_card(r,n,d):
    cp=copy_for(r,n)
    node=cp.select_one('.monastery-card')
    link=cp.new_tag('a',href=url(r,d),attrs={'class':'mp-link mp-detail-link'});link.string='Πληροφορίες καθιδρύματος';node.append(link)
    return str(cp)
for kind,title,sub in [('moni','Οι 20 κυρίαρχες Ιερές Μονές','kyriarches'),('skiti','Ιερές Σκήτες','skites')]:
    r=f'mones/{sub}/index.html';body=wrap(intro('Κατάλογος',title)+'<div class="monastery-grid">'+''.join(detail_card(r,n,d) for n,t,d,k,num in records if k==kind)+'</div>')
    page(r,title,body,group=route,parent=(route,'Ιερές Μονές και Σκήτες'))
# Posts: full original archive plus derived, reversible categories.
route=paths['posts']
posts=sections['posts'].select('.post-card, .reading-item')
groups={'apofθεgmata':[],'prosefxes':[],'loipa':[]}
for n in posts:
    t=n.select_one('h3, span').get_text(' ',strip=True)
    key='apofθεgmata' if 'αποφθέγματα' in t.lower() else 'prosefxes' if any(x in t.lower() for x in ['κύριε','ελπίς']) else 'loipa'
    groups[key].append(n)
postgroups=[('apofθεgmata','Αθωνικά αποφθέγματα','apof thegmata'.replace(' ','')),('prosefxes','Προσευχές και επικλήσεις','prosefxes'),('loipa','Πνευματικές αναρτήσεις','anartiseis')]
page(route,'Πνευματικός Λόγος',wrap(intro('Πνευματικό αναγνωστήριο','Πνευματικός Λόγος')+cards(route,[('',title,f'{len(groups[k])} υπάρχουσες αναρτήσεις.',f'pneumatikos-logos/{slug}/index.html') for k,title,slug in postgroups]))+section(route,'posts'))
for k,title,slug in postgroups:
    r=f'pneumatikos-logos/{slug}/index.html'
    page(r,title,wrap(intro('Πνευματικός Λόγος',title)+'<div class="mp-reading-list">'+''.join(str(copy_for(r,n)) for n in groups[k])+'</div>'),group=route,parent=(route,'Πνευματικός Λόγος'))
# Archive and collection pages
route=paths['spiritual']
collections=[('nature','Καθιδρύματα και Φύση','fysi'),('agiografies','Ιερές Εικόνες και Αγιογραφίες','agiografies'),('team','Η Προσκυνηματική Συντροφιά','syntrofia'),('maps','Χάρτες','xartes')]
page(route,'Αγιορείτικο Οδοιπορικό',wrap(intro('Οπτικό αρχείο','Αγιορείτικο Οδοιπορικό')+str(copy_for(route,sections['spiritual'].select_one('noscript'))) + cards(route,[('',t,f'{len(categories[k])} καταγεγραμμένες εικόνες.',f'odoiporiko/{slug}/index.html') for k,t,slug in collections]+[('','Οπτικοακουστικό Αρχείο','Βίντεο και συλλογές βίντεο.','odoiporiko/video/index.html'),('','Προτεινόμενα κανάλια','Οι υπάρχοντες σύνδεσμοι.','odoiporiko/kanalia/index.html')])))
for k,t,slug in collections:
    r=f'odoiporiko/{slug}/index.html'
    # Page-specific data keeps file:// support and does not download all images.
    data=[dict(x,src=asset(r,x['src'])) for x in categories[k]]
    script_json=json.dumps(data,ensure_ascii=False).replace('<','\\u003c')
    body=wrap(intro('Αγιορείτικο Οδοιπορικό',t)+f'<div class="mp-gallery" data-category="{k}"><label class="mp-label" for="gallery-search">Αναζήτηση στη συλλογή</label><input id="gallery-search" class="mp-input" type="search" placeholder="Τίτλος ή αριθμός"><p class="mp-small" id="gallery-count" aria-live="polite"></p><div class="mp-gallery-grid" id="gallery-grid"></div><div class="mp-pager"><button class="mp-control" id="prev-page">Προηγούμενη</button><span id="page-count"></span><button class="mp-control" id="next-page">Επόμενη</button></div></div><noscript>Απαιτείται JavaScript για τη σελιδοποιημένη συλλογή. <a href="{asset(r,"index.html")}#spiritual">Υπάρχον αρχείο</a></noscript><dialog id="mp-lightbox" class="mp-lightbox" aria-label="Προβολή εικόνας"><div class="mp-dialog-top"><span id="mp-photo-number"></span><button class="mp-control" id="mp-close" autofocus>Κλείσιμο</button></div><img id="mp-photo" alt=""><p id="mp-caption"></p><div class="mp-actions"><button class="mp-control" id="mp-prev">Προηγούμενη</button><button class="mp-control" id="mp-next">Επόμενη</button><a class="mp-control" id="mp-original" target="_blank" rel="noopener noreferrer">Πλήρης εικόνα</a></div></dialog>')
    page(r,t,body,group=route,parent=(route,'Αγιορείτικο Οδοιπορικό'),js=f'<script id="mp-gallery-data" type="application/json">{script_json}</script>')
r='odoiporiko/kanalia/index.html'
page(r,'Προτεινόμενα Κανάλια',wrap(intro('Οπτικοακουστικό αρχείο','Προτεινόμενα Κανάλια')+str(copy_for(r,sections['spiritual'].select_one('.channels-wrap')))),group=route,parent=(route,'Αγιορείτικο Οδοιπορικό'))
# Extract current literal lists, preserving exact source URLs and labels.
script=(ROOT/'js/app.js').read_text(encoding='utf-8-sig') if (ROOT/'js/app.js').exists() else next(x.get_text() for x in S.find_all('script') if 'YOUTUBE_VIDEOS' in x.get_text())
def js_records(name):
    raw=re.search(r'const\s+'+name+r'\s*=\s*\[(.*?)\];',script,re.S).group(1)
    return [dict(re.findall(r"(\w+)\s*:\s*'([^']*)'",x)) for x in re.findall(r'\{(.*?)\}',raw,re.S)]
yt=js_records('YOUTUBE_VIDEOS')
local=js_records('EXISTING_LOCAL_VIDEOS')+json.loads(re.search(r'window\.NEW_LOCAL_VIDEOS\s*=\s*(\[.*?\]);',DATA,re.S).group(1))
r='odoiporiko/video/index.html'
vc=[]
for x in yt:
    vc.append(f'<article class="mp-card mp-video"><h2>{esc(x["caption"])}</h2><div class="mp-video-slot" data-src="{esc(x["src"])}" data-title="{esc(x["caption"])}"><button class="mp-btn mp-load-video">Αναπαραγωγή βίντεο</button></div><p><a href="{esc(x["watchUrl"])}" target="_blank" rel="noopener noreferrer">Άνοιγμα στο YouTube</a></p></article>')
for x in local:
    vc.append(f'<article class="mp-card mp-video"><h2>{esc(x["name"])}</h2><video controls preload="none" playsinline src="{esc(asset(r,x["src"]))}"></video></article>')
page(r,'Οπτικοακουστικό Αρχείο',wrap(intro('Αγιορείτικο Οδοιπορικό','Οπτικοακουστικό Αρχείο',f'{len(yt)+len(local)} υπάρχουσες εγγραφές βίντεο και συλλογών.')+'<p class="mp-note">Υπάρχουσα δημοσιευμένη συλλογή: <a href="https://fyleas.github.io/#spiritual">Αγιορείτικο Προσκύνημα</a>.</p><div class="mp-card-grid">'+''.join(vc)+'</div>'),group=route,parent=(route,'Αγιορείτικο Οδοιπορικό'))
r='ymnologia/index.html'
page(r,'Βυζαντινή Υμνολογία',wrap(intro('Ψαλμοί','Βυζαντινή Υμνολογία')+f'<div class="mp-reading"><h2>«Ἐξομολογεῖσθε τῷ Κυρίῳ»</h2><p>Ψαλμὸς ρλε΄ (135ος)</p>{ornament()}<audio controls loop preload="none" src="{asset(r,"audio/eksomologhste.mp3")}"></audio><p class="mp-note">Η αναπαραγωγή ξεκινά μόνο κατόπιν επιλογής.</p></div>'))
# Visible FAQ from the current source metadata, preserving existing words.
faq=[]
for tag in S.find_all('script',type='application/ld+json'):
    try:
        g=json.loads(tag.string or tag.get_text())
        for item in g.get('@graph',[g]):
            if item.get('@type')=='FAQPage':faq.extend(item.get('mainEntity',[]))
    except (ValueError,TypeError):pass
r='odigos/erotiseis/index.html'
if faq:
    page(r,'Συχνές ερωτήσεις',wrap(intro('Οδηγός Προσκυνητή','Συχνές ερωτήσεις')+'<div class="mp-faq">'+''.join(f'<details><summary>{esc(x["name"])}</summary><p>{esc(x["acceptedAnswer"]["text"])}</p></details>' for x in faq)+'</div><p class="mp-note">Οι απαντήσεις προέρχονται από τα υπάρχοντα μεταδεδομένα του repository, χωρίς νέα εξωτερική επαλήθευση.</p>'),group=paths['access'],parent=(paths['access'],'Οδηγός Προσκυνητή'))
    p=OUT/paths['access'];d=BeautifulSoup(p.read_text(encoding='utf-8'),'html.parser');link=d.new_tag('a',href=url(paths['access'],r),attrs={'class':'mp-btn secondary'});link.string='Συχνές ερωτήσεις';d.select_one('main').append(link);p.write_text(str(d),encoding='utf-8')
r='epikoinonia/index.html'
page(r,'Επικοινωνία',wrap(intro('Η Συντροφιά','Επικοινωνία')+'<div class="mp-reading"><h2>Πληροφορίες και επικοινωνία</h2><p><a href="mailto:fyleas@yahoo.com">fyleas@yahoo.com</a></p><p class="mp-note">Για πληροφορίες φιλοξενίας, επικοινωνήστε απευθείας με το αντίστοιχο καθίδρυμα από τον κατάλογο.</p>'+a(r,paths['monasteries'],'Κατάλογος Ιερών Μονών','mp-btn secondary')+'</div>'))
r='anazitisi/index.html'
entries=[]
for route in created:
    doc=BeautifulSoup((OUT/route).read_text(encoding='utf-8'),'html.parser')
    h=doc.select_one('h1')
    entries.append((route,h.get_text(' ',strip=True) if h else route,doc.select_one('main').get_text(' ',strip=True)[:1400]))
page(r,'Αναζήτηση και περιεχόμενα',wrap(intro('Πλοήγηση','Αναζήτηση και περιεχόμενα','Αναζητήστε ενότητες, Μονές και Σκήτες ή πνευματικό περιεχόμενο.')+'<label for="mp-search" class="mp-label">Αναζήτηση</label><input id="mp-search" class="mp-input" type="search" placeholder="π.χ. Λαύρα"><p id="mp-count" class="mp-small" aria-live="polite"></p><div class="mp-reading-list">'+''.join(f'<article class="mp-search-item" data-filter-item data-search="{esc(t+" "+desc)}">{a(r,route,t,"mp-link")}</article>' for route,t,desc in entries)+'</div>'))
# Link auxiliary sections across the whole site; no dead-end pages.
for route in created:
    p=OUT/route;d=BeautifulSoup(p.read_text(encoding='utf-8'),'html.parser')
    n=d.select_one('.mp-links')
    for target,label in [('ymnologia/index.html','Ψαλμοί'),('anazitisi/index.html','Αναζήτηση'),('epikoinonia/index.html','Επικοινωνία')]:
        link=d.new_tag('a',href=url(route,target));link.string=label
        if route==target:link['aria-current']='page'
        n.append(link)
    p.write_text(str(d),encoding='utf-8')
# Validate local links, source counts and media files. Preview dependencies may target original tree.
missing=[]
for r in created:
    p=OUT/r;doc=BeautifulSoup(p.read_text(encoding='utf-8'),'html.parser')
    for tag in doc.select('[href], [src]'):
        v=tag.get('href') or tag.get('src') or ''
        if not v or v.startswith('#') or urlsplit(v).scheme or v.startswith('//'):continue
        target=p.parent/unquote(urlsplit(v).path)
        if not target.exists():missing.append([r,v])
for k,items in categories.items():
    for x in items:
        if not (ROOT/x['src']).is_file():missing.append([k,x['src']])
for x in local:
    if not (ROOT/x['src']).is_file():missing.append(['video',x['src']])
report={'source_sha256':hashlib.sha256(SOURCE.encode()).hexdigest(),'pages':len(created),'routes':created,'images':{k:len(v) for k,v in categories.items()},'monasteries':sum(x[3]=='moni' for x in records),'sketes':sum(x[3]=='skiti' for x in records),'posts':len(posts),'post_groups':{k:len(v) for k,v in groups.items()},'faq':len(faq),'youtube':len(yt),'local_video':len(local),'missing_local_links_or_assets':missing}
(OUT/'BUILD_REPORT.json').write_text(json.dumps(report,indent=2,ensure_ascii=False),encoding='utf-8')
print(json.dumps({k:v for k,v in report.items() if k!='routes'},ensure_ascii=True))
if missing:raise SystemExit(1)
