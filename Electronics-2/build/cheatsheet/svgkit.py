"""Tiny SVG kit for the cheat sheet figures (circuit symbols, axes, waves).  Coordinates are in a local viewBox; every drawing function returns a string.
Text labels use the same `_x` subscript / `^x` superscript convention as the formulas."""
import re, math, html

INK = '#1b1f2a'; RED = '#c8102e'; BLUE = '#273896'; GREEN = '#1b7f4c'; GREY = '#8a90a0'; AMBER = '#b86e00'; FILL = '#fff6d8'

def svg(w, h, body, cls='fig'):
    return f'<svg class="{cls}" viewBox="0 0 {w} {h}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">{body}</svg>'

def g(dx, dy, body, s=1.0):
    return f'<g transform="translate({dx} {dy}) scale({s})">{body}</g>'

def _t(s):
    s = html.escape(s, quote=False)
    s = re.sub(r'_\{([^}]*)\}', r'<tspan class="sb" dy="2.6" font-size="70%">\1</tspan><tspan dy="-2.6"></tspan>', s)
    s = re.sub(r'_([A-Za-z0-9]+)', r'<tspan class="sb" dy="2.6" font-size="70%">\1</tspan><tspan dy="-2.6"></tspan>', s)
    s = re.sub(r'\^\{([^}]*)\}', r'<tspan dy="-3.4" font-size="70%">\1</tspan><tspan dy="3.4"></tspan>', s)
    return s

def text(x, y, s, size=10, anchor='start', c=INK, bold=False, italic=False, rot=0):
    size = round(size * 1.22, 1)
    st = f'font-size="{size}" fill="{c}" text-anchor="{anchor}"' + (' font-weight="700"' if bold else '') + (' font-style="italic"' if italic else '')
    tr = f' transform="rotate({rot} {x} {y})"' if rot else ''
    return f'<text x="{x}" y="{y}" {st}{tr}>{_t(s)}</text>'

def line(x1, y1, x2, y2, c=INK, w=1.3, dash=None, arrow=False):
    d = f' stroke-dasharray="{dash}"' if dash else ''
    a = ' marker-end="url(#ar)"' if arrow else ''
    return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{c}" stroke-width="{w}" stroke-linecap="round"{d}{a}/>'

def path(d, c=INK, w=1.3, fill='none', dash=None):
    ds = f' stroke-dasharray="{dash}"' if dash else ''
    return f'<path d="{d}" stroke="{c}" stroke-width="{w}" fill="{fill}" stroke-linecap="round" stroke-linejoin="round"{ds}/>'

def poly(pts, c=INK, w=1.3, fill='none'):
    return f'<polyline points="{" ".join(f"{x},{y}" for x, y in pts)}" stroke="{c}" stroke-width="{w}" fill="{fill}" stroke-linejoin="round" stroke-linecap="round"/>'

def rect(x, y, w, h, c=INK, fill='none', r=3, sw=1.3):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" stroke="{c}" stroke-width="{sw}" fill="{fill}"/>'

def dot(x, y, r=2.2, c=INK): return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>'
def circ(x, y, r=7, c=INK, fill='none', sw=1.3): return f'<circle cx="{x}" cy="{y}" r="{r}" stroke="{c}" stroke-width="{sw}" fill="{fill}"/>'

DEFS = ('<defs><marker id="ar" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L8,4 L0,8 z" fill="#1b1f2a"/></marker></defs>')

def res(x1, y1, x2, y2, c=INK, w=1.3):
    """resistor (zigzag) from (x1,y1) to (x2,y2); leads of 22 % at both ends"""
    L = math.hypot(x2 - x1, y2 - y1); ux, uy = (x2 - x1) / L, (y2 - y1) / L; nx, ny = -uy, ux
    a = 0.22 * L; b = L - a; n = 6; amp = 4.2; pts = [(x1, y1), (x1 + ux * a, y1 + uy * a)]
    for i in range(n):
        t = a + (b - a) * (i + 0.5) / n; s = amp if i % 2 == 0 else -amp
        pts.append((x1 + ux * t + nx * s, y1 + uy * t + ny * s))
    pts += [(x1 + ux * b, y1 + uy * b), (x2, y2)]
    return poly([(round(p, 2), round(q, 2)) for p, q in pts], c, w)

def cap(x1, y1, x2, y2, c=INK, w=1.3):
    L = math.hypot(x2 - x1, y2 - y1); ux, uy = (x2 - x1) / L, (y2 - y1) / L; nx, ny = -uy, ux
    m = 0.5 * L; gap = 2.6; h = 7.5
    p1 = (x1 + ux * (m - gap), y1 + uy * (m - gap)); p2 = (x1 + ux * (m + gap), y1 + uy * (m + gap))
    return (line(x1, y1, p1[0], p1[1], c, w) + line(p2[0], p2[1], x2, y2, c, w)
            + line(p1[0] + nx * h, p1[1] + ny * h, p1[0] - nx * h, p1[1] - ny * h, c, w + .3) + line(p2[0] + nx * h, p2[1] + ny * h, p2[0] - nx * h, p2[1] - ny * h, c, w + .3))

def gnd(x, y, c=INK):
    return line(x, y, x, y + 4, c) + line(x - 7, y + 4, x + 7, y + 4, c) + line(x - 4.5, y + 7.2, x + 4.5, y + 7.2, c) + line(x - 2, y + 10.4, x + 2, y + 10.4, c)

def src_ac(x, y, r=8, c=INK):
    return circ(x, y, r, c) + path(f'M{x-5},{y} q2.5,-5 5,0 t5,0', c, 1.2)

def opamp(x, y, w=46, h=44, flip=False, signs=True, c=INK):
    """triangle with the left edge at x, centred on y.  Default: (−) on top, (+) at the bottom; flip=True swaps them.
    returns (svg, anchors) with anchors in, in_top, in_bot, out"""
    top, bot = y - h / 4, y + h / 4
    s = poly([(x, y - h / 2), (x + w, y), (x, y + h / 2), (x, y - h / 2)], c, 1.6, '#fff')
    if signs:
        a, b = ('+', '−') if flip else ('−', '+')
        s += text(x + 4, top + 3.6, a, 11, c=c, bold=True) + text(x + 4, bot + 3.6, b, 11, c=c, bold=True)
    return s, dict(top=(x, top), bot=(x, bot), out=(x + w, y), minus=(x, bot if flip else top), plus=(x, top if flip else bot))

def axes(x, y, w, h, xl='', yl='', c=INK, arrows=True):
    s = line(x, y, x + w, y, c, 1.2, arrow=arrows) + line(x, y, x, y - h, c, 1.2, arrow=arrows)
    if xl: s += text(x + w, y + 11, xl, 8.5, 'end', GREY)
    if yl: s += text(x - 3, y - h - 2, yl, 8.5, 'end', GREY)
    return s
