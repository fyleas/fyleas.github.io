from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
import json
root = Path(__file__).resolve().parents[3]
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/temp/redesign/live/index.html'
result = {}
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='msedge', headless=True)
        page = browser.new_page(viewport={'width': 1280,'height':900})
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(url)
        page.wait_for_function("document.querySelector('#civil-clock').textContent !== '--:--:--' && document.querySelector('#byz-clock').textContent !== '--:--:--'")
        page.wait_for_function("!document.querySelector('#status').textContent.includes('Ανάκτηση')",timeout=30000)
        result['today'] = page.locator('#date').input_value()
        result['initial_sources'] = [page.locator('#'+k+' .source').inner_text() for k in ['old','new']]
        result['initial_saints'] = [page.locator('#'+k+' .saints li').count() for k in ['old','new']]
        page.locator('#date').fill('2026-11-29')
        page.locator('#date').dispatch_event('change')
        page.wait_for_function("!document.querySelector('#status').textContent.includes('Ανάκτηση')",timeout=30000)
        result['selected_date'] = page.locator('#date').input_value()
        result['old_date'] = page.locator('#old .day').inner_text()
        result['new_date'] = page.locator('#new .day').inner_text()
        result['selected_sources'] = [page.locator('#'+k+' .source').inner_text() for k in ['old','new']]
        result['selected_saints'] = [page.locator('#'+k+' .saints li').count() for k in ['old','new']]
        result['weather'] = page.locator('#weather').inner_text()
        page.screenshot(path=str(root/'temp/redesign/live/desktop.png'),full_page=True)
        page.locator('#theme').click()
        page.set_viewport_size({'width':375,'height':812})
        page.screenshot(path=str(root/'temp/redesign/live/mobile.png'),full_page=True)
        result['mobile_overflow'] = page.evaluate('document.documentElement.scrollWidth > innerWidth')
        result['page_errors'] = errors
        browser.close()
finally:
    server.shutdown()
    server.server_close()
(root/'temp/redesign/live/TEST_REPORT.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(result,ensure_ascii=True))
