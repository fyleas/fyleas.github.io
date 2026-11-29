from pathlib import Path
import json, threading, functools, http.server, re
from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[3]
OUT=Path(__file__).resolve().parents[1]/'multipage'
report=json.loads((OUT/'BUILD_REPORT.json').read_text(encoding='utf-8'))
source=BeautifulSoup((ROOT/'index.html').read_text(encoding='utf-8-sig'),'html.parser')
def publiclinks(doc):
    return {a.get('href') for a in doc.select('main a[href], footer a[href]') if a.get('href','').startswith(('https:','http:','mailto:','tel:'))}
original=publiclinks(source)
new=set()
duplicates=[]
for route in report['routes']:
    doc=BeautifulSoup((OUT/route).read_text(encoding='utf-8'),'html.parser')
    new.update(publiclinks(doc))
    ids=[x['id'] for x in doc.select('[id]')]
    duplicates.extend((route,x) for x in set(ids) if ids.count(x)>1)
assert not original-new, original-new
assert not duplicates, duplicates
assert report['posts']==14 and report['monasteries']==20 and report['sketes']==6
assert sum(report['images'].values())==577
assert report['youtube']+report['local_video']==14
assert not report['missing_local_links_or_assets']
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/temp/redesign/multipage/'
shots=OUT.parent/'preview'/'screenshots';shots.mkdir(parents=True,exist_ok=True)
errors=[];overflows=[];visited=[]
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='msedge',headless=True)
        context=browser.new_context(viewport={'width':1440,'height':1000})
        context.route('**/*',lambda route:route.continue_() if route.request.url.startswith(base.split('/temp/')[0]) else route.abort())
        p=context.new_page()
        p.on('pageerror',lambda e:errors.append(str(e)))
        for route in report['routes']:
            response=p.goto(base+route,wait_until='domcontentloaded')
            assert response.status==200,route
            p.locator('h1').wait_for()
            visited.append(route)
        for width in [320,375,540,768,960,1024,1280,1440]:
            p.set_viewport_size({'width':width,'height':900})
            for route in ['index.html','mones/index.html','odoiporiko/fysi/index.html','pneumatikos-logos/index.html','odigos/index.html']:
                p.goto(base+route,wait_until='domcontentloaded')
                p.locator('h1').wait_for()
                if p.evaluate('document.documentElement.scrollWidth>innerWidth+2'):overflows.append([width,route])
        p.set_viewport_size({'width':1440,'height':1000})
        p.goto(base+'index.html');p.screenshot(path=str(shots/'01-home-dark.png'),full_page=True)
        p.locator('.mp-theme').click();p.screenshot(path=str(shots/'02-home-parchment.png'),full_page=True)
        p.locator('.mp-scale').click();assert p.evaluate('document.documentElement.style.fontSize')=='115%'
        p.locator('.mp-scale').click();p.locator('.mp-scale').click()
        p.goto(base+'mones/index.html');p.locator('#mp-search').fill('λαυρα')
        assert p.locator('[data-filter-item]:visible').count()>=1
        p.locator('#mp-search').fill('zzzz');assert p.locator('[data-filter-item]:visible').count()==0
        p.locator('#mp-search').fill('');p.screenshot(path=str(shots/'03-monasteries.png'),full_page=False)
        p.goto(base+'odoiporiko/fysi/index.html')
        assert p.locator('.mp-photo-card').count()==24
        p.locator('#next-page').click();assert '2 /' in p.locator('#page-count').inner_text()
        p.locator('.mp-photo-card').first.click();assert p.locator('#mp-lightbox').evaluate('(d)=>d.open')
        p.keyboard.press('ArrowRight');p.keyboard.press('Escape');assert not p.locator('#mp-lightbox').evaluate('(d)=>d.open')
        p.locator('#gallery-search').fill('459');assert p.locator('.mp-photo-card').count()==1
        p.goto(base+'odoiporiko/agiografies/index.html');assert p.locator('.mp-photo-card').count()==19
        p.screenshot(path=str(shots/'04-icons.png'),full_page=False)
        p.goto(base+'anazitisi/index.html');p.locator('#mp-search').fill('λαυρα');assert p.locator('[data-filter-item]:visible').count()>0
        p.goto(base+'odoiporiko/video/index.html');assert p.locator('iframe').count()==0 and p.locator('video').count()==9
        p.locator('.mp-load-video').first.click();assert p.locator('iframe').count()==1
        p.locator('.mp-load-video').first.click();assert p.locator('iframe').count()==1
        p.set_viewport_size({'width':375,'height':812});p.goto(base+'index.html')
        p.locator('.mp-menu').click();assert p.locator('.mp-links').is_visible();p.keyboard.press('Escape');assert not p.locator('.mp-links').is_visible()
        p.screenshot(path=str(shots/'05-mobile.png'),full_page=True)
        context.unroute('**/*')
        p.goto((OUT/'index.html').as_uri());assert p.locator('h1').is_visible()
        p.goto((OUT/'odoiporiko/fysi/index.html').as_uri());assert p.locator('.mp-photo-card').count()==24
        browser.close()
finally:server.shutdown()
result={'browser':'Microsoft Edge / Chromium (headless)','pages_visited':len(visited),'source_public_links_preserved':len(original),'page_errors':errors,'horizontal_overflows':overflows,'external_network':'blocked; external media playback not verified','screenshots':[p.name for p in shots.glob('*.png')]}
(OUT/'BROWSER_REPORT.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(result,ensure_ascii=True))
assert not errors and not overflows
