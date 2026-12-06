"""Verify every row of the cheat sheet (build/cheatsheet/items.py).
  test   the printed formula is EVALUATED at a test point and compared with an independent recomputation; a printed rounded constant (≈) is checked;
         then the same test is run on a deliberately wrong value (+x %) and must FAIL (so no test is vacuous)
  fn     exhaustive/exact check of that row;  check   the numeric check of the Concept finder;  ev   a regex that must occur in the book text
Also: every concept with formulas appears on the sheet, concept ids resolve, every card has bilingual text, tiers are 1..4, a row never repeats."""
import os, sys, re, math, json, inspect, traceback
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'build', 'cheatsheet')); sys.path.insert(0, os.path.join(ROOT, 'build', 'concepts'))
import importlib; import render, items, lib, checks
for i in range(1, 11): importlib.import_module(f'm{i:02d}')
BOOKS = os.path.join(ROOT, '..', 'pdf_ocr_fixed', 'text')
bad = []; stat = dict(test=0, fn=0, check=0, definition=0, ev=0, mutated=0, rounded=0)
def close(a, b, rel): return abs(a - b) <= max(1e-12, rel * max(abs(a), abs(b)))
text_cache = {}
def book(name):
    if name not in text_cache: text_cache[name] = open(os.path.join(BOOKS, name), encoding='utf-8', errors='ignore').read()
    return text_cache[name]
check_cache = {}
ids = {c['id']: c for c in lib.CONCEPTS}; seen = set(); used = set()
def run_test(card, row, t):
    parts = render.parts(row['src']); idx = t['part'] if len(parts) > t['part'] else 0
    expr = t['expr'] or parts[idx]; v = t['vars']() if callable(t['vars']) else dict(t['vars'])
    val = render.evaluate(expr, v); ref = t['ref'](v) if callable(t['ref']) else t['ref']
    if not close(val, ref, t['rel']): bad.append((card['id'], row['src'], 'formula', val, 'reference', ref))
    r = render.rounded_of(parts[idx])
    if r:
        stat['rounded'] += 1; x, dec = r
        if abs(val - x) > 0.5 * 10 ** (-dec) + 1e-12: bad.append((card['id'], row['src'], 'printed rounding', x, 'value', val))
    wrong = ref * (1 + max(5 * t['rel'], 0.02)) if ref else 0.03
    if close(val, wrong, t['rel']): bad.append((card['id'], row['src'], 'vacuous test (accepts a wrong value)'))
    else: stat['mutated'] += 1
for card in items.CARDS:
    if card['tier'] not in (1, 2, 3, 4): bad.append((card['id'], 'tier'))
    if card['id'] in seen: bad.append((card['id'], 'duplicate card id'))
    seen.add(card['id'])
    for lang in (0, 1):
        if not card['title'][lang].strip(): bad.append((card['id'], 'empty title'))
    for c in card['c']:
        if c not in ids: bad.append((card['id'], 'unknown concept', c))
        else: used.add(c)
    for row in card['rows']:
        try:
            if row['n'] is not None and not all(isinstance(s, str) and s.strip() for s in row['n']): bad.append((card['id'], row['src'], 'note must be a (vi, en) pair'))
            if row['kind'] == 'test':
                stat['test'] += 1
                for t in row['t']: run_test(card, row, t)
            elif row['kind'] == 'fn':
                stat['fn'] += 1; f = row['fn']; f(row['src']) if len(inspect.signature(f).parameters) == 1 else f()
            elif row['kind'] == 'check':
                stat['check'] += 1; n = row['check']
                if n not in checks.CHECKS: bad.append((card['id'], row['src'], 'unknown check', n))
                elif n not in check_cache: check_cache[n] = checks.CHECKS[n]()
            else: stat['definition'] += 1
            for book_name, rx in row['ev']:
                stat['ev'] += 1
                if not re.search(rx, book(book_name)): bad.append((card['id'], row['src'], 'evidence not found in ' + book_name, rx))
            if row['kind'] == 'def' and not row['ev'] and not any(ids[c]['chk'] for c in card['c'] if c in ids) and card['mod'] != 'm00':
                bad.append((card['id'], row['src'], 'definition with no numeric check on its concept and no book evidence'))
            key = re.sub(r'\s+', '', row['src'])
            if key in seen: bad.append((card['id'], row['src'], 'repeated row'))
            seen.add(key)
        except Exception as e:
            bad.append((card['id'], row['src'], repr(e)[:200])); traceback.print_exc()
import tiles
printed = {x for t in tiles.TILES for x in t['fx']}
dbsrc = {r['src'] for c in items.CARDS for r in c['rows']}
if printed - dbsrc: bad.append(('tiles', 'printed formula not in the verified database', sorted(printed - dbsrc)))
for t in tiles.TILES:
    if t['page'] not in (1, 2): bad.append((t['id'], 'page'))
    for lang in (0, 1):
        for fld in ('title', 'tip', 'trap'):
            if t[fld] is not None and not t[fld][lang].strip(): bad.append((t['id'], 'empty ' + fld))
print(f'tiles {len(tiles.TILES)} on 2 pages | distinct formulas printed {len(printed)}, all in the verified database')
missing = [c['id'] for c in lib.CONCEPTS if c['facts'] and c['id'] not in used]
if missing: bad.append(('coverage', 'concepts with formulas that are not on any sheet', missing))
rows = sum(len(c['rows']) for c in items.CARDS)
print(f"cards {len(items.CARDS)} | rows {rows} | evaluated formulas {stat['test']} (wrong value rejected in {stat['mutated']} tests, printed constants checked {stat['rounded']}) | exact row checks {stat['fn']} | concept checks {stat['check']} | definitions {stat['definition']} | book-text evidence {stat['ev']}")
print('concepts with formulas on the sheet:', len([c for c in lib.CONCEPTS if c['facts'] and c['id'] in used]), '/', len([c for c in lib.CONCEPTS if c['facts']]))
print('rows per sheet:', {t: sum(len(c['rows']) for c in items.CARDS if c['tier'] == t) for t in (1, 2, 3, 4)})
print('FAILS:', bad if bad else 'none'); sys.exit(1 if bad else 0)
