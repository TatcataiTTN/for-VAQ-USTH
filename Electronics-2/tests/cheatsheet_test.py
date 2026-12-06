"""Cheat sheet page (vi and en): exactly two A4 sheets, nothing overflows, every tile has a figure or table or formulas, the print PDF has exactly 2 pages,
single-sheet printing shows one sheet, no console errors.  Usage: python3 tests/cheatsheet_test.py [baseURL]   (default: the file:// URL of this folder; a http.server also works)"""
import sys, os, re
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
BASE = sys.argv[1] if len(sys.argv) > 1 else 'file://' + ROOT + '/'
bad = []
with sync_playwright() as pw:
    br = pw.chromium.launch(channel='chrome')
    for lang in ('vi', 'en'):
        pg = br.new_context(viewport={'width': 1200, 'height': 1000}).new_page(); errs = []
        pg.on('pageerror', lambda e, E=errs: E.append(str(e))); pg.on('console', lambda m, E=errs: E.append(m.text) if m.type == 'error' else None)
        pg.goto(f'{BASE}{lang}/cheatsheet/index.html', wait_until='load'); pg.wait_for_timeout(700)
        n = pg.evaluate("() => document.querySelectorAll('.sheet').length")
        if n != 2: bad.append((lang, 'sheets', n))
        info = pg.evaluate("""() => [...document.querySelectorAll('.sheet')].map(s => ({over: s.getAttribute('data-overflow'), fs: parseFloat(getComputedStyle(s).getPropertyValue('--fs')), fk: parseFloat(s.getAttribute('data-fk') || 0)}))""")
        for i, d in enumerate(info, 1):
            if d['over']: bad.append((lang, f'sheet {i} overflows'))
            if d['fs'] < 6.5: bad.append((lang, f'sheet {i} type size', d['fs']))
            if d['fk'] and d['fk'] < 0.55: bad.append((lang, f'sheet {i} figures shrunk to', d['fk']))
        empty = pg.evaluate("() => [...document.querySelectorAll('.tile')].filter(t => !t.querySelector('.fx')).map(t => t.dataset.tile)")
        if empty: bad.append((lang, 'tiles without formulas', empty))
        svgs = pg.evaluate("() => [...document.querySelectorAll('.tile svg')].filter(s => { const r = s.getBoundingClientRect(); return r.width < 40 || r.height < 20 }).length")
        if svgs: bad.append((lang, 'tiny figures', svgs))
        if pg.evaluate("() => document.querySelectorAll('.tile svg').length") < 14: bad.append((lang, 'fewer than 14 figures'))
        clipped = pg.evaluate("""() => [...document.querySelectorAll('.tile')].filter(t => t.scrollWidth > t.clientWidth + 1).map(t => t.dataset.tile)""")
        if clipped: bad.append((lang, 'tiles wider than their box', clipped))
        pg.emulate_media(media='print'); pdf = pg.pdf(prefer_css_page_size=True, print_background=True)
        pages = len(re.findall(rb'/Type\s*/Page\b', pdf))
        if pages != 2: bad.append((lang, 'pdf pages', pages))
        pg.emulate_media(media='screen'); pg.evaluate("() => document.body.setAttribute('data-only', '2')"); pg.emulate_media(media='print')
        vis = pg.evaluate("() => [...document.querySelectorAll('.sheet-wrap')].filter(w => getComputedStyle(w).display !== 'none').map(w => w.dataset.sheet)")
        if vis != ['2']: bad.append((lang, 'single-sheet print', vis))
        if errs: bad.append((lang, 'console errors', errs[:3]))
        print(lang, 'sheets', n, 'sizes', info, 'pdf pages', pages)
print('FAILS:', bad if bad else 'none'); sys.exit(1 if bad else 0)
