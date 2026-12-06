"""Body of the formula cheat sheet page (vi/en): TWO A4 sides made of tiles (figure + the few formulas that matter + one tip/trap).
Tiles live in build/cheatsheet/tiles.py; every formula they print comes from the verified database in build/cheatsheet/items.py."""
import os, sys, re, html, importlib
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'cheatsheet')); sys.path.insert(0, os.path.join(HERE, 'concepts'))
import render, items, tiles
ACCENT = {1: '#c8102e', 2: '#273896'}; TINT = {1: '#fdecee', 2: '#e8ebf8'}
TXT = {
 'vi': dict(h1='Tóm tắt công thức (2 mặt A4)', sheet='MẶT', brand='AE2.025 Điện tử học 2 · USTH', print_all='🖨 In 2 mặt A4', print_one='In mặt', tip='Mẹo', trap='Bẫy',
            foot='Mọi công thức in ở đây đã được tính lại bằng một đường độc lập (script). Hình là minh hoạ. Nguồn: Floyd 9e, Jaeger 5e, EASA M04, SERVOMECHANISM, vở và bảng ghi trong lớp.',
            lead='Hai mặt A4: mặt 1 là phần phải thuộc (mạch op-amp), mặt 2 là phần cần biết thêm. Mỗi ô gồm hình, vài công thức chính và một mẹo hoặc bẫy. Bấm In, chọn khổ A4, lề “Không có”, bỏ “Đầu trang và chân trang”.',
            how_t='Cách xếp mức và cách kiểm', go='Mở khái niệm'),
 'en': dict(h1='Formula cheat sheet (2 A4 sides)', sheet='SIDE', brand='AE2.025 Electronics 2 · USTH', print_all='🖨 Print 2 A4 sides', print_one='Print side', tip='Tip', trap='Trap',
            foot='Every formula printed here was recomputed by an independent route (script). Figures are illustrations. Sources: Floyd 9e, Jaeger 5e, EASA M04, SERVOMECHANISM, class notebooks and board photos.',
            lead='Two A4 sides: side 1 holds what you must know (op-amp circuits), side 2 what is good to know. Each tile has a figure, the few formulas that matter and a tip or trap. Press Print, choose A4, margins “None”, untick “Headers and footers”.',
            how_t='How the sides are ordered and checked', go='Open concept'),
}
def tile_html(t, lang, tx):
    i = 0 if lang == 'vi' else 1
    fx = ''.join(f'<span class="fx" title="{html.escape((items_note(s) or ""), quote=True)}">{render.to_html(s)}</span>' for s in t['fx'])
    figs_html = ''; fws = t['fw'] if isinstance(t['fw'], list) else [t['fw']]
    for f, fw in zip((t['fig'], t['extra'] if callable(t['extra']) and t['id'] == 'servo' else None), fws + [0]):
        if f:
            svg = f(lang) if f.__code__.co_argcount else f()
            svg = svg.replace('<svg ', f'<svg style="width:calc(var(--fk,1) * {fw * 100:.0f}%)" ', 1); figs_html += svg
    if figs_html: figs_html = f'<div class="fg">{figs_html}</div>'
    extra = ''
    if t['extra'] and t['id'] == 'logic': extra = f'<div class="lt-wrap">{t["extra"](lang)}</div>'
    tip = f'<p class="tp"><b>{tx["tip"]}</b> {render.to_html(t["tip"][i])}</p>' if t['tip'] else ''
    trap = f'<p class="tr"><b>{tx["trap"]}</b> {render.to_html(t["trap"][i])}</p>' if t['trap'] else ''
    mod = f'<span class="cs-mod">{t["mod"]}</span>'
    return (f'<article class="tile w{t["span"]}{" r2" if t["rows"] == 2 else ""}" data-tile="{t["id"]}"><h3>{mod}{html.escape(t["title"][i], quote=False)}</h3>{figs_html}{extra}'
            f'<div class="fxs">{fx}</div>{tip}{trap}</article>')
def items_note(src):
    r = tiles.DB.get(src); return r['n'][0] if r and r['n'] else ''
def body(lang):
    importlib.reload(tiles); tx = TXT[lang]; i = 0 if lang == 'vi' else 1
    bar = (f'<div class="cs-bar noprint"><button class="btn" type="button" data-print="all">{tx["print_all"]}</button>'
           + ''.join(f'<button class="btn alt" type="button" data-print="{p}">{tx["print_one"]} {p}</button>' for p in (1, 2)) + '</div>')
    sheets = ''
    for p in (1, 2):
        ttl, sub = tiles.PAGES[p][lang]
        grid = ''.join(tile_html(t, lang, tx) for t in tiles.TILES if t['page'] == p)
        sheets += (f'<div class="sheet-wrap" data-sheet="{p}"><section class="sheet" id="cs-{p}" style="--accent:{ACCENT[p]};--tint:{TINT[p]}">'
                   f'<header class="cs-head"><div><span class="cs-no">{tx["sheet"]} {p}/2</span> <b>{html.escape(ttl, quote=False)}</b><span class="cs-sub">{html.escape(sub, quote=False)}</span></div><span class="cs-brand">{tx["brand"]}</span></header>'
                   f'<div class="cs-body">{grid}</div><footer class="cs-foot"><span>{tx["foot"]}</span><span>{tx["sheet"]} {p}/2</span></footer></section></div>')
    nform = len({s for t in tiles.TILES for s in t['fx']})
    how = {'vi': (f'<p>Đề cương không nêu hình thức thi, nên “quan trọng” ở đây là cách xếp của site, không phải của giảng viên: mặt 1 gồm các mạch op-amp (m02, m03, m05), nơi có nhiều bài tính nhất trong sách và trong vở ghi của lớp; mặt 2 là các chương còn lại.</p>'
                   f'<p>Cách kiểm: <code>python3 -I build/verify/verify_cheatsheet.py</code>. {nform} công thức in trên hai mặt đều lấy từ một cơ sở công thức; mỗi dòng của cơ sở được <b>tính trực tiếp</b> tại một điểm thử rồi so với một cách tính khác (giải nút mạch op-amp có độ lợi hữu hạn, mô phỏng theo thời gian, hàm truyền phức, tìm nghiệm số, bảng chân trị), rồi phép thử bị thử lại với giá trị sai và phải thất bại. Hình vẽ bằng các hàm truyền thật nhưng chỉ là minh hoạ.</p>'
                   '<p>Chỗ cần lưu ý: công thức từ vở ghi tay của lớp gồm vi sai, cộng không đảo, đo lường toàn mạch, TIA chữ T, Schmitt không đảo, lọc chủ động bậc 1 và t₁ của dao động thư giãn; bài Ex2 trên bảng có dòng giới hạn tự mâu thuẫn (xem báo cáo), nên không đưa số đó vào.</p>'),
           'en': (f'<p>The syllabus gives no exam format, so “important” here is the site’s own ordering, not the lecturer’s: side 1 holds the op-amp circuits (m02, m03, m05), which carry the most numeric exercises in the books and in the class notebooks; side 2 holds the other chapters.</p>'
                   f'<p>How it is checked: <code>python3 -I build/verify/verify_cheatsheet.py</code>. The {nform} formulas printed on the two sides all come from one formula database; each row of it is <b>evaluated</b> at a test point and compared with a different computation (nodal equations of a finite-gain op-amp, time stepping, complex transfer functions, numerical root finding, truth tables), then the test is re-run on a wrong value and must fail. The drawings use the true transfer functions but are illustrations.</p>'
                   '<p>Note: formulas from the class notebook (difference, noninverting summer, full instrumentation amp, T-network TIA, noninverting Schmitt, first-order active filters, the relaxation t₁) are included; the board example Ex2 has a self-contradicting limit line (see the report), so those numbers are not used.</p>')}[lang]
    return (f'<div class="crumbs noprint"><a href="../index.html">{"Trang chủ" if lang == "vi" else "Home"}</a> › {tx["h1"]}</div><h1 class="noprint">{tx["h1"]}</h1><p class="lead noprint">{tx["lead"]}</p>{bar}'
            f'<div id="cheatsheet" class="cs-root">{sheets}</div><details class="noprint panel"><summary><b>{tx["how_t"]}</b></summary>{how}</details>')
