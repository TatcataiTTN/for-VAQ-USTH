"""Figures of the cheat sheet.  Component labels only (the formulas themselves are printed as text from the verified database).
Curves are computed from the real transfer functions (not hand-drawn), so the sketches show true shapes; they are illustrations, not measurements."""
import math
from svgkit import *

def S(w, h, body): return svg(w, h, DEFS + body)

# ------------------------------------------------------------------------------ op-amp circuits
def inv_core(dx=0, dy=0, inp='res', fb='res', li='R_i', lf='R_f', lin='V_in', lout='V_out', src='v'):
    """inverting stage: (inp) from the source to the (−) node, (fb) from the output to the (−) node.  local size 170 x 100"""
    s = ''; a, an = opamp(84, 52, 44, 40); s += a
    mx, my = 70, 42
    if src == 'v': s += circ(10, my, 2.6) + text(10, my + 15, lin, 9.5, 'middle')
    else:  # current source arrow into the node
        s += circ(18, my, 9) + line(18, my + 5, 18, my - 5, INK, 1.3, arrow=True) + text(18, my + 22, lin, 9.5, 'middle')
    x0 = 14 if src == 'v' else 27
    if inp == 'res': s += res(x0, my, 62, my) + text((x0 + 62) / 2, my - 8, li, 9.5, 'middle')
    elif inp == 'cap': s += cap(x0, my, 62, my) + text((x0 + 62) / 2, my - 11, li, 9.5, 'middle')
    elif inp == 'wire': s += line(x0, my, 62, my)
    s += line(62, my, 84, my) + dot(mx, my)
    s += line(mx, my, mx, 14) + line(mx, 14, 88, 14)
    if fb == 'res': s += res(88, 14, 140, 14) + text(114, 8, lf, 9.5, 'middle')
    else: s += cap(88, 14, 140, 14) + text(114, 4, lf, 9.5, 'middle')
    s += line(140, 14, 150, 14) + line(150, 14, 150, 52) + dot(150, 52) + line(128, 52, 168, 52) + text(168, 45, lout, 9.5, 'end')
    s += line(84, 62, 70, 62) + gnd(70, 62)
    return g(dx, dy, s)

def noninv_core(dx=0, dy=0, follower=False, lf='R_f', li='R_i'):
    s = ''; a, an = opamp(84, 52, 44, 40, flip=True); s += a
    s += circ(10, 42, 2.6) + text(10, 57, 'V_in', 9.5, 'middle') + line(13, 42, 84, 42)
    s += line(84, 62, 70, 62) + dot(70, 62)
    s += line(128, 52, 168, 52) + dot(150, 52) + text(168, 45, 'V_out', 9.5, 'end')
    s += line(150, 52, 150, 80)
    if follower: s += line(150, 80, 70, 80) + line(70, 80, 70, 62)
    else:
        s += line(150, 80, 132, 80) + res(132, 80, 88, 80) + line(88, 80, 70, 80) + line(70, 80, 70, 62) + text(110, 94, lf, 9.5, 'middle')
        s += line(70, 62, 56, 62) + res(56, 62, 24, 62) + gnd(24, 62) + text(40, 55, li, 9.5, 'middle')
    return g(dx, dy, s)

def fig_basic():
    return S(540, 100, inv_core(0, 0) + noninv_core(185, 0) + noninv_core(370, 0, follower=True))

def fig_summing(lang):
    s = ''; a, an = opamp(150, 53, 46, 44); s += a
    ys = [20, 42, 64]
    for k, y in enumerate(ys, 1):
        s += circ(8, y, 2.4) + text(2, y - 6, f'V_{k}', 8.5, 'start') + line(10, y, 24, y) + res(24, y, 96, y) + line(96, y, 108, y) + text(60, y - 6, f'R_{k}', 8, 'middle')
    s += line(108, 20, 108, 64) + dot(108, 42) + line(108, 42, 150, 42)
    s += dot(120, 42) + line(120, 42, 120, 8) + line(120, 8, 140, 8) + res(140, 8, 192, 8) + line(192, 8, 214, 8) + line(214, 8, 214, 53) + dot(214, 53) + text(166, 3, 'R_f', 9, 'middle')
    s += line(196, 53, 250, 53) + text(250, 46, 'V_out', 9.5, 'end')
    s += line(150, 64, 138, 64) + gnd(138, 64)
    return S(256, 84, s)

def fig_diff(lang):
    s = ''; a, an = opamp(130, 60, 46, 44); s += a
    s += circ(8, 49, 2.4) + text(8, 40, 'V_1', 9, 'middle') + line(10, 49, 24, 49) + res(24, 49, 100, 49) + line(100, 49, 130, 49) + text(62, 43, 'R_1', 9, 'middle') + dot(104, 49)
    s += line(104, 49, 104, 16) + line(104, 16, 130, 16) + res(130, 16, 184, 16) + line(184, 16, 200, 16) + line(200, 16, 200, 60) + dot(200, 60) + text(157, 10, 'R_2', 9, 'middle')
    s += line(176, 60, 250, 60) + text(250, 53, 'V_out', 9.5, 'end')
    s += circ(8, 71, 2.4) + text(8, 88, 'V_2', 9, 'middle') + line(10, 71, 24, 71) + res(24, 71, 100, 71) + line(100, 71, 130, 71) + text(62, 66, 'R_3', 9, 'middle') + dot(104, 71)
    s += res(104, 71, 104, 106) + gnd(104, 106) + text(112, 92, 'R_4', 9)
    return S(256, 122, s)

def fig_integ(lang):
    # integrator (R in, C feedback) with square -> triangle ; differentiator (C in, R feedback) with triangle -> square
    s = inv_core(0, 0, 'res', 'cap', 'R', 'C') + inv_core(268, 0, 'cap', 'res', 'C', 'R')
    def wave(x, y, w, h, pts, c, lab):
        return axes(x, y, w, h, '', '', GREY, False) + poly([(x + px * w, y - py * h) for px, py in pts], c, 1.7) + text(x + w + 2, y - h * 0.5 + 3, lab, 8.5, 'start', c)
    sq = [(0, .2), (0, .9), (.25, .9), (.25, .2), (.5, .2), (.5, .9), (.75, .9), (.75, .2), (1, .2)]
    tr = [(0, .2), (.25, .85), (.5, .2), (.75, .85), (1, .2)]
    s += wave(182, 40, 70, 28, sq, GREEN, 'in') + wave(182, 90, 70, 28, [(a, 1.05 - b) for a, b in [(0, .2), (.25, .85), (.5, .2), (.75, .85), (1, .2)]], RED, 'out') if False else ''
    s += wave(178, 38, 60, 26, sq, GREEN, '') + text(178, 14, 'in', 8, 'start', GREEN)
    s += wave(178, 88, 60, 26, tr, RED, '') + text(178, 64, 'out', 8, 'start', RED)
    s += wave(446, 38, 60, 26, tr, GREEN, '') + text(446, 14, 'in', 8, 'start', GREEN)
    s += wave(446, 88, 60, 26, sq, RED, '') + text(446, 64, 'out', 8, 'start', RED)
    return S(520, 100, s)

def fig_ia(lang):
    s = ''
    a1, _ = opamp(50, 30, 40, 36, flip=True); a2, _ = opamp(50, 100, 40, 36); a3, _ = opamp(170, 65, 46, 44)
    s += a1 + a2 + a3
    s += circ(8, 21, 2.4) + text(8, 14, 'V_1', 9, 'middle') + line(10, 21, 50, 21) + circ(8, 109, 2.4) + text(8, 124, 'V_2', 9, 'middle') + line(10, 109, 50, 109)
    s += line(50, 39, 36, 39) + line(36, 39, 36, 50) + dot(36, 50) + res(36, 52, 36, 78) + dot(36, 80) + line(36, 80, 36, 91) + line(36, 91, 50, 91) + text(30, 69, 'R_G', 9, 'end')
    s += line(90, 30, 100, 30) + dot(100, 30) + line(100, 30, 100, 50) + res(100, 50, 44, 50) + line(44, 50, 36, 50) + text(72, 41, 'R_2', 8.5, 'middle')
    s += line(90, 100, 100, 100) + dot(100, 100) + line(100, 100, 100, 80) + res(100, 80, 44, 80) + line(44, 80, 36, 80) + text(72, 71, 'R_2', 8.5, 'middle')
    s += line(100, 30, 118, 30) + res(118, 30, 118, 54) + line(118, 54, 170, 54) + text(125, 46, 'R_3', 8.5)
    s += line(100, 100, 118, 100) + res(118, 100, 118, 76) + line(118, 76, 170, 76) + text(125, 92, 'R_3', 8.5)
    s += dot(140, 54) + line(140, 54, 140, 40) + line(140, 40, 156, 40) + res(156, 40, 226, 40) + line(226, 40, 236, 40) + line(236, 40, 236, 65) + dot(236, 65) + text(190, 35, 'R_4', 8.5, 'middle')
    s += dot(146, 76) + res(146, 76, 146, 102) + gnd(146, 102) + text(153, 94, 'R_4', 8.5)
    s += line(216, 65, 256, 65) + text(256, 58, 'V_out', 9.5, 'end')
    return S(262, 134, s)

def fig_tia():
    return S(170, 100, inv_core(0, 0, 'wire', 'res', '', 'R', 'I_in', 'V_out', src='i'))

# ------------------------------------------------------------------------------ transfer plots
def fig_comparators(lang):
    vi = lang == 'vi'; s = ''
    # (a) comparator transfer (finite gain: thin linear zone) -----------------------------------------------------------------
    x0, y0, w, h = 14, 62, 110, 46
    s += axes(x0, y0, w, h * 2 - 6, 'V_in', 'V_out', GREY)
    s += line(x0 - 3, y0 - h + 6, x0 + w - 4, y0 - h + 6, GREY, .8, '2 3') + line(x0 - 3, y0 + h - 6 - 2 * 0, x0 + w - 4, y0 + h - 6, GREY, .8, '2 3') if False else ''
    ref = x0 + 52
    s += poly([(x0 + 2, y0 + 30), (ref - 3, y0 + 30), (ref - 1.2, y0 + 12), (ref + 1.2, y0 - 12), (ref + 3, y0 - 30), (x0 + w - 6, y0 - 30)], RED, 2)
    s += line(ref, y0 + 3, ref, y0 + 8, GREY, .8) + text(ref + 14, y0 + 20, 'V_ref', 8.5, 'start') + text(x0 + 6, y0 - 33, '+V_sat', 8, 'start', RED) + text(x0 + w - 2, y0 + 41, '−V_sat', 8, 'end', RED)
    s += text(x0 + w / 2, y0 - 66 + 4, 'V_o = A(V_+ − V_−)', 8.5, 'middle', INK)
    # (b) Schmitt hysteresis loop -----------------------------------------------------------------------------------------------
    x1 = 168; yc = 62
    s += axes(x1, yc, 110, 90, 'V_in', 'V_out', GREY)
    tl, th = x1 + 40, x1 + 74
    s += poly([(x1 + 6, yc + 30), (th, yc + 30), (th, yc - 30), (x1 + 100, yc - 30)], RED, 2) + poly([(x1 + 100, yc - 30), (tl, yc - 30), (tl, yc + 30), (x1 + 6, yc + 30)], BLUE, 2)
    s += line(th, yc + 30, th, yc - 30, RED, 2, arrow=True) + line(tl, yc - 30, tl, yc + 30, BLUE, 2, arrow=True)
    s += text(tl, yc + 11, 'V_TL', 8.5, 'middle', BLUE) + text(th, yc + 11, 'V_TH', 8.5, 'middle', RED) + text(x1 + 106, yc - 33, 'V_H', 8, 'end') + text(x1 + 6, yc + 40, 'V_L', 8, 'start')
    s += text(x1 + 55, yc - 62 + 2, 'V_HYS = V_TH − V_TL', 8.5, 'middle')
    # (c) chattering vs Schmitt -------------------------------------------------------------------------------------------------
    x2 = 312; w2 = 150
    def sig(t): return math.sin(2 * math.pi * 1.6 * t) * 0.8 + 0.22 * math.sin(2 * math.pi * 23 * t + 0.6)
    N = 300; ts = [i / N for i in range(N + 1)]
    pin = [(x2 + t * w2, 24 - 16 * sig(t)) for t in ts]
    thr_h, thr_l = 0.32, -0.32
    comp = []; sch = []; st = -1
    for t in ts:
        v = sig(t); comp.append(1 if v > 0 else -1)
        if st < 0 and v > thr_h: st = 1
        elif st > 0 and v < thr_l: st = -1
        sch.append(st)
    def steps(vals, y, amp):
        pts = [(x2 + ts[0] * w2, y - amp * vals[0])]
        for i in range(1, len(vals)):
            if vals[i] != vals[i - 1]: pts.append((x2 + ts[i] * w2, y - amp * vals[i - 1]))
            pts.append((x2 + ts[i] * w2, y - amp * vals[i]))
        return pts
    s += poly(pin, GREEN, 1.3) + line(x2, 24, x2 + w2, 24, GREY, .7, '2 3')
    s += line(x2, 24 - 16 * thr_h, x2 + w2, 24 - 16 * thr_h, RED, .8, '3 2') + line(x2, 24 - 16 * thr_l, x2 + w2, 24 - 16 * thr_l, BLUE, .8, '3 2')
    s += text(x2 - 3, 22, 'V_in', 8.5, 'end', GREEN) + text(x2 + w2 + 3, 24 - 16 * thr_h + 3, 'V_TH', 7.5, 'start', RED) + text(x2 + w2 + 3, 24 - 16 * thr_l + 3, 'V_TL', 7.5, 'start', BLUE)
    s += poly(steps(comp, 66, 11), AMBER, 1.5) + text(x2 - 3, 68, 'V_o', 8.5, 'end', AMBER) + text(x2 + w2 / 2, 90, '(comparator)', 8, 'middle', GREY)
    s += poly(steps(sch, 104, 11), RED, 1.7) + text(x2 - 3, 106, 'V_o', 8.5, 'end', RED) + text(x2 + w2 / 2, 126, '(Schmitt)', 8, 'middle', GREY)
    s += text(x2 + w2 / 2, 8, 'chattering' if True else '', 8.5, 'middle', INK, italic=True)
    return S(490, 160, g(0, 34, s))

def fig_bode_opamp(lang):
    # log-log sketch: open-loop gain (single pole) and closed-loop gain 1/B; the flat line stops where it meets the -20 dB/decade slope
    x0, y0, W, H = 30, 108, 190, 92
    A0db, fc_dec, fT_dec = 100, 1.0, 6.0; Bdb = 40
    X = lambda dec: x0 + W * dec / 7.2
    Y = lambda db: y0 - H * db / 115
    s = axes(x0, y0, W + 8, H + 6, 'f', 'dB', GREY)
    s += poly([(X(0), Y(A0db)), (X(fc_dec), Y(A0db)), (X(fT_dec), Y(0))], RED, 2.2)
    s += line(X(0), Y(Bdb), X(fT_dec - (Bdb / 20)), Y(Bdb), BLUE, 1.8)
    s += line(X(fc_dec), Y(A0db), X(fc_dec), y0, GREY, .8, '2 3') + line(X(fT_dec - Bdb / 20), Y(Bdb), X(fT_dec - Bdb / 20), y0, GREY, .8, '2 3') + line(X(fT_dec), Y(0), X(fT_dec), y0, GREY, .8, '2 3')
    s += text(X(fc_dec), y0 + 10, 'f_{c(ol)}', 8, 'middle') + text(X(fT_dec - Bdb / 20), y0 + 10, 'f_{c(cl)}', 8, 'middle') + text(X(fT_dec), y0 + 10, 'f_T', 8, 'middle')
    s += text(X(0.15), Y(A0db) - 5, 'A_{ol(mid)}', 8.5, 'start', RED) + text(X(0.15), Y(Bdb) - 5, 'A_{cl} = 1/B', 8.5, 'start', BLUE) + text(X(3.2), Y(60) - 2, '−20 dB/dec', 8, 'start', RED, rot=0)
    return S(236, 128, s)

# ------------------------------------------------------------------------------ filters, oscillators, 555
def _bode(x, y, w, h, fn, c=RED, order_ref=True):
    pts = [(x + w * i / 120, y - h * max(0.0, min(1.0, (fn(10 ** (-2 + 4 * i / 120)) + 40) / 40))) for i in range(121)]
    return poly(pts, c, 2)
def fig_filters(lang):
    vi = lang == 'vi'; s = ''
    n = lambda f, o: 1 / math.sqrt(1 + f ** (2 * o))
    db = lambda m: 20 * math.log10(max(m, 1e-9))
    lp = lambda f: db(n(f, 2)); hp = lambda f: db(n(1 / f, 2)); lp1 = lambda f: db(n(f, 1)); hp1 = lambda f: db(n(1 / f, 1))
    bp = lambda f: db(n(f / 4, 2) * n(4 / f, 2)) if False else db(n(f / 4.0, 2) * n(1.0 / f, 2)) if False else db(1 / math.sqrt((1 + (f / 8.0) ** 4) * (1 + (1.0 / (f * 8.0)) ** 4)))
    for k, (title, fn, f1, label) in enumerate((('LP', lp, lp1, 'f_c'), ('HP', hp, hp1, 'f_c'), ('BP', bp, None, 'f_0'))):
        x = 22 + k * 118; y = 80; w, h = 92, 54
        s += axes(x, y, w + 4, h + 6, 'f', 'dB', GREY)
        if f1: s += _bode(x, y, w, h, f1, GREY) + ''
        s += _bode(x, y, w, h, fn, RED)
        s += line(x + w / 2, y - h * (37 / 40), x + w / 2, y, GREY, .8, '2 3') if k < 2 else line(x + w * 0.5, y - h, x + w * 0.5, y, GREY, .8, '2 3')
        s += text(x + w / 2, y + 10, label, 8.5, 'middle') + text(x + 2, y - h - 2 + 0, title, 9.5, 'start', BLUE, bold=True)
        if k < 2: s += text(x + w - 2, y - h * 0.9 + (28 if k == 0 else -4), '−3 dB', 7.5, 'end', GREY) if False else ''
    s += text(12, 99, '─ ' + ('bậc 2' if vi else '2nd order'), 8, 'start', RED) + text(96, 99, '─ ' + ('bậc 1' if vi else '1st order'), 8, 'start', GREY)
    return S(360, 104, s)

def fig_sk(lang):
    s = ''; a, an = opamp(110, 45, 40, 36, flip=True); s += a
    s += circ(8, 36, 2.4) + text(8, 28, 'V_in', 9, 'middle') + line(10, 36, 14, 36) + res(14, 36, 48, 36) + text(31, 29, 'R_A', 8.5, 'middle') + line(48, 36, 54, 36) + dot(54, 36)
    s += res(54, 36, 84, 36) + text(69, 29, 'R_B', 8.5, 'middle') + line(84, 36, 88, 36) + dot(88, 36) + line(88, 36, 110, 36)
    s += cap(88, 36, 88, 66) + gnd(88, 66) + text(94, 56, 'C_B', 8.5)
    s += line(54, 36, 54, 12) + line(54, 12, 66, 12) + cap(66, 12, 100, 12) + line(100, 12, 162, 12) + text(83, 6, 'C_A', 8.5, 'middle')
    s += line(150, 45, 170, 45) + dot(162, 45) + line(162, 45, 162, 12) + text(170, 38, 'V_out', 9, 'end')
    s += line(110, 54, 102, 54) + dot(102, 54) + line(102, 54, 102, 74) + dot(102, 74) + res(102, 74, 102, 98) + gnd(102, 98) + text(108, 92, 'R_1', 8.5)
    s += line(102, 74, 110, 74) + res(110, 74, 150, 74) + line(150, 74, 162, 74) + line(162, 74, 162, 45) + text(130, 69, 'R_2', 8.5, 'middle') if False else ''
    s += line(102, 74, 110, 74) + res(110, 74, 150, 74) + line(150, 74, 162, 74) + line(162, 74, 162, 45) + text(130, 69, 'R_2', 8.5, 'middle')
    return S(176, 110, s)

def fig_555(lang):
    vi = lang == 'vi'; s = ''
    # circuit
    s += line(12, 6, 70, 6) + text(10, 10, '+V_CC', 8.5, 'end') + line(26, 6, 26, 14) + res(26, 14, 26, 44) + text(32, 32, 'R_1', 9) + dot(26, 6)
    s += line(26, 44, 26, 48) + dot(26, 48) + res(26, 48, 26, 78) + text(32, 66, 'R_2', 9) + line(26, 78, 26, 82) + dot(26, 82) + cap(26, 82, 26, 108) + text(32, 98, 'C', 9) + gnd(26, 108)
    s += rect(54, 28, 40, 60, INK, '#fff', 4) + text(74, 62, '555', 13, 'middle', INK, bold=True)
    s += line(26, 48, 54, 40) + text(58, 38, '7', 7.5, 'start', GREY) + line(26, 82, 40, 82) + line(40, 82, 40, 72) + line(40, 72, 54, 72) + text(58, 70, '6,2', 7.5, 'start', GREY)
    s += line(94, 58, 112, 58) + text(112, 52, 'V_out', 8.5, 'end')
    # waveforms ---------------------------------------------------------------------------------------------------------------------
    x0, w = 130, 190; yv = 58; hv = 46
    s += axes(x0, yv, w + 6, hv + 6, 't', 'V_C', GREY)
    tH, tL = 40.0, 22.0; T = tH + tL; pts = []; t = 0.0; v = 1 / 3; hi = True; dt = 0.25; tau_h = tH / math.log(2) if False else 1
    # RC charging between 1/3 and 2/3 of Vcc: charging to Vcc with tau_c, discharging to 0 with tau_d ; tH = tau_c ln2 , tL = tau_d ln2
    tau_c = tH / math.log(2); tau_d = tL / math.log(2); X = lambda tt: x0 + tt * 1.0
    for cyc in range(3):
        base = cyc * T
        for i in range(0, int(tH * 4) + 1):
            tt = i / 4; v = 1 - (1 - 1 / 3) * math.exp(-tt / tau_c); pts.append((X(base + tt), yv - hv * v))
        for i in range(0, int(tL * 4) + 1):
            tt = i / 4; v = (2 / 3) * math.exp(-tt / tau_d); pts.append((X(base + tH + tt), yv - hv * v))
    s += poly(pts, RED, 1.8)
    s += line(x0, yv - hv * 2 / 3, x0 + w, yv - hv * 2 / 3, GREY, .8, '3 2') + line(x0, yv - hv / 3, x0 + w, yv - hv / 3, GREY, .8, '3 2')
    s += text(x0 - 3, yv - hv * 2 / 3 + 3, '⅔V_CC', 7.5, 'end', GREY) + text(x0 - 3, yv - hv / 3 + 3, '⅓V_CC', 7.5, 'end', GREY)
    # output
    yo = 112; ho = 22
    op = [(X(0), yo)]
    for cyc in range(3):
        b = cyc * T; op += [(X(b), yo - ho), (X(b + tH), yo - ho), (X(b + tH), yo), (X(b + T), yo)]
    s += axes(x0, yo, w + 6, ho + 8, 't', 'V_out', GREY) + poly(op, BLUE, 1.8)
    s += line(X(0), yo + 6, X(tH), yo + 6, GREEN, 1.2, arrow=True) + line(X(tH), yo + 6, X(T), yo + 6, AMBER, 1.2, arrow=True)
    s += text(X(tH / 2), yo + 16, 't_H', 8.5, 'middle', GREEN) + text(X(tH + tL / 2), yo + 16, 't_L', 8.5, 'middle', AMBER)
    return S(330, 132, s)

def fig_loop(lang):
    vi = lang == 'vi'; s = ''
    s += rect(30, 20, 56, 32, BLUE, '#eef0fb', 5) + text(58, 41, 'A_v', 12, 'middle', BLUE, bold=True)
    s += rect(30, 68, 56, 32, RED, '#fdecee', 5) + text(58, 89, 'B', 12, 'middle', RED, bold=True)
    s += line(86, 36, 150, 36) + line(150, 36, 150, 84, INK, 1.3) + line(150, 84, 86, 84, INK, 1.3, arrow=True) + dot(150, 36) + line(150, 36, 176, 36, INK, 1.3, arrow=True) + text(180, 40, 'V_out', 9, 'start')
    s += line(30, 84, 12, 84) + line(12, 84, 12, 36) + line(12, 36, 30, 36, INK, 1.3, arrow=True)
    s += text(95, 12, ('Hồi tiếp dương: A_v·B = 1, φ = 0°' if vi else 'Positive feedback: A_v·B = 1, φ = 0°'), 8.5, 'middle', INK, bold=True)
    return S(230, 106, s)

# ------------------------------------------------------------------------------ regulators
def fig_reg(lang):
    vi = lang == 'vi'; s = ''
    # series regulator
    s += line(6, 20, 40, 20) + text(4, 14, 'V_IN', 8.5, 'start') + rect(40, 10, 38, 22, INK, '#fff', 3) + text(59, 25, 'Q', 11, 'middle', INK, bold=True) + line(78, 20, 120, 20) + dot(104, 20) + text(120, 14, 'V_OUT', 8.5, 'end')
    s += line(59, 32, 59, 44) + line(59, 44, 40, 44) + a_err(30, 44) + line(104, 20, 104, 36) + res(104, 36, 104, 62) + text(110, 52, 'R_2', 8.5) + dot(104, 64) + res(104, 64, 104, 90) + text(110, 82, 'R_3', 8.5) + gnd(104, 90)
    s += line(104, 64, 56, 64) + line(56, 64, 56, 56)
    s += rect(8, 66, 30, 16, GREEN, '#e7f5ec', 3) + text(23, 77, 'V_REF', 7.5, 'middle', GREEN) + line(23, 66, 23, 56)
    s += text(60, 106, ('ổn áp tuyến tính nối tiếp' if vi else 'series linear regulator'), 8, 'middle', GREY, italic=True)
    # LM317
    x = 150
    s += rect(x + 30, 8, 52, 38, INK, '#fff', 4) + text(x + 56, 31, 'LM317', 10, 'middle', INK, bold=True)
    s += line(x + 6, 18, x + 30, 18) + text(x + 4, 14, 'V_IN', 8.5, 'start') + line(x + 82, 18, x + 130, 18) + text(x + 130, 12, 'V_OUT', 8.5, 'end') + dot(x + 108, 18)
    s += line(x + 56, 46, x + 56, 56) + dot(x + 56, 56) + line(x + 108, 18, x + 108, 30) + res(x + 108, 30, x + 108, 56) + line(x + 108, 56, x + 56, 56) + text(x + 114, 46, 'R_1', 8.5)
    s += res(x + 56, 56, x + 56, 90) + text(x + 62, 76, 'R_2', 8.5) + gnd(x + 56, 90) + text(x + 36, 54, 'ADJ', 7.5, 'end', GREY)
    s += text(x + 70, 106, ('1,25 V rơi trên R_1' if vi else '1.25 V across R_1'), 8, 'middle', GREY, italic=True)
    return S(300, 112, s)
def a_err(x, y):
    return poly([(x, y - 14), (x + 22, y), (x, y + 14), (x, y - 14)], INK, 1.4, '#fff') + text(x + 3, y - 3, '−', 8, c=INK, bold=True) + text(x + 3, y + 10, '+', 8, c=INK, bold=True) + text(x + 12, y + 3, '', 8)

# ------------------------------------------------------------------------------ converters, CMOS, classes, servo
def fig_adc(lang):
    vi = lang == 'vi'; x0, y0, W, H = 26, 100, 150, 84; n = 8; s = axes(x0, y0, W + 8, H + 6, 'V_in', 'code', GREY)
    pts = [(x0, y0)]
    for k in range(n):
        xa = x0 + W * k / n; xb = x0 + W * (k + 1) / n; ya = y0 - H * k / n
        pts += [(xa, ya), (xb, ya)] if k else [(xa, y0 - 0)]
    stair = []
    for k in range(n):
        xa = x0 + W * (k + 0.5) / n if k else x0; xb = x0 + W * (k + 1.5) / n if k < n - 1 else x0 + W
        yk = y0 - H * k / (n - 1) * (n - 1) / n; stair += [(xa, yk), (xb, yk)]
    s += poly(stair, RED, 2) + line(x0, y0, x0 + W, y0 - H * (n - 1) / n - 4, BLUE, 1.2, '4 3')
    s += text(x0 + W - 4, y0 - H * 0.98, ('dốc: V_in' if vi else 'ramp: V_in'), 8, 'end', BLUE) + text(x0 + 10, y0 - H * 0.45, 'N', 9, 'start', RED)
    xl = x0 + W * 3.5 / n
    s += line(xl, y0 - H * 3 / n * (n - 1) / n * 1.0, xl, y0, GREY, .8, '2 3') + text(xl + 3, y0 + 10, '', 8)
    s += text(x0 + W * 3 / n, y0 + 10, 'LSB', 8, 'middle', GREEN) + line(x0 + W * 3 / n, y0 + 3, x0 + W * 4 / n, y0 + 3, GREEN, 1.5, arrow=True) + line(x0 + W * 4 / n, y0 + 3, x0 + W * 3 / n, y0 + 3, GREEN, 1.5, arrow=True)
    return S(200, 116, s)

def fig_cmos(lang):
    vi = lang == 'vi'; x0, y0, W, H = 28, 100, 130, 84; s = axes(x0, y0, W + 8, H + 6, 'V_in', 'V_out', GREY)
    vtc = lambda x: 1 / (1 + math.exp(14 * (x - 0.5)))
    s += poly([(x0 + W * i / 100, y0 - H * vtc(i / 100)) for i in range(101)], RED, 2.2) + line(x0, y0, x0 + W, y0 - H, GREY, .9, '3 3')
    s += text(x0 + W * 0.55, y0 - H * 0.5 - 5, 'V_SP', 8.5, 'start', BLUE) + dot(x0 + W * 0.5, y0 - H * 0.5, 2.6, BLUE)
    vil, vih = 0.42, 0.58
    s += line(x0 + W * vil, y0, x0 + W * vil, y0 - H * 0.8, GREY, .7, '2 3') + line(x0 + W * vih, y0, x0 + W * vih, y0 - H * 0.2, GREY, .7, '2 3')
    s += text(x0 + W * vil, y0 + 10, 'V_IL', 8, 'middle') + text(x0 + W * vih, y0 + 10, 'V_IH', 8, 'middle')
    s += text(x0 - 3, y0 - H + 4, 'V_OH', 8, 'end') + text(x0 - 3, y0 + 3, 'V_OL', 8, 'end')
    s += line(x0 + W * 0.02, y0 - H * 0.97, x0 + W * 0.02, y0 - H * 0.8, GREEN, 1.6, arrow=True) + text(x0 + 4, y0 - H * 0.88, 'NM_H', 7.5, 'start', GREEN)
    s += line(x0 + W * 0.97, y0 - H * 0.03, x0 + W * 0.97, y0 - H * 0.2, GREEN, 1.6, arrow=True) + text(x0 + W - 4, y0 - H * 0.12, 'NM_L', 7.5, 'end', GREEN)
    return S(190, 116, s)

def fig_classes(lang):
    vi = lang == 'vi'; s = ''; W, H = 50, 20
    for k, (name, thr) in enumerate((('A', -1.01), ('AB', -0.35), ('B', 0.0), ('C', 0.55))):
        x = 6 + k * 62; y = 36
        pts = [(x + W * i / 60, y - H * math.sin(2 * math.pi * i / 60)) for i in range(61)]
        s += line(x, y, x + W, y, GREY, .8)
        seg = []; fillpts = []
        for i in range(61):
            v = math.sin(2 * math.pi * i / 60)
            if v > thr: seg.append((x + W * i / 60, y - H * v))
            else:
                if len(seg) > 1: s += poly(seg, RED, 2.2)
                seg = []
        if len(seg) > 1: s += poly(seg, RED, 2.2)
        s += poly(pts, GREY, .9) + line(x, y - H * thr if thr > -1 else y + H, x + W, y - H * thr if thr > -1 else y + H, BLUE, .8, '2 2')
        s += text(x + W / 2, y + 30, ('lớp ' if vi else 'class ') + name, 9, 'middle', INK, bold=True)
        s += text(x + W / 2, y + 41, ['360°', '180°–360°', '180°', '< 180°'][k], 8, 'middle', GREY)
    return S(256, 80, s)

def fig_servo(lang):
    vi = lang == 'vi'; s = ''
    s += text(6, 36, 'θ_in', 9.5, 'start') + line(30, 32, 44, 32, INK, 1.3, arrow=True) + circ(52, 32, 8) + text(48, 31, '+', 8, c=INK, bold=True) + text(49, 42, '−', 8, c=INK, bold=True)
    s += line(60, 32, 78, 32, INK, 1.3, arrow=True) + rect(78, 20, 40, 24, BLUE, '#eef0fb', 4) + text(98, 36, ('Khuếch đại' if vi else 'Amplifier'), 7.5, 'middle', BLUE)
    s += line(118, 32, 134, 32, INK, 1.3, arrow=True) + rect(134, 20, 40, 24, RED, '#fdecee', 4) + text(154, 36, ('Động cơ' if vi else 'Motor'), 7.5, 'middle', RED)
    s += line(174, 32, 190, 32, INK, 1.3, arrow=True) + rect(190, 20, 36, 24, INK, '#fff', 4) + text(208, 36, ('Tải' if vi else 'Load'), 7.5, 'middle') + line(226, 32, 244, 32, INK, 1.3, arrow=True) + text(246, 36, 'θ_out', 9.5, 'start')
    s += dot(236, 32) + line(236, 32, 236, 66) + line(236, 66, 52, 66) + line(52, 66, 52, 40, INK, 1.3, arrow=True) + rect(110, 58, 90, 16, GREEN, '#e7f5ec', 3) + text(155, 69, ('synchro / LVDT / tốc kế' if vi else 'synchro / LVDT / tach'), 7.5, 'middle', GREEN)
    s += text(52, 15, ('sai số = θ_in − θ_out → 0' if vi else 'error = θ_in − θ_out → 0'), 8.5, 'start', INK, bold=True)
    return S(292, 80, s)

def fig_synchro(lang):
    x0, y0, W, H = 22, 40, 110, 32; s = axes(x0, y0, W + 6, H + 10, 'θ', 'V', GREY)
    cols = (RED, BLUE, GREEN)
    for k, (c, ph) in enumerate(zip(cols, (0, -120, 120))):
        s += poly([(x0 + W * i / 90, y0 - H * 0 - H * math.cos(math.radians(i * 4 + ph)) * 0.9 + 0) for i in range(91)], c, 1.5) if False else poly([(x0 + W * i / 90, y0 - 4 - 22 * math.cos(math.radians(i * 4 + ph))) for i in range(91)], c, 1.5)
    s += text(x0 + W + 2, y0 - 26, 'S_1', 8, 'start', RED) + text(x0 + W + 2, y0 - 14, 'S_2', 8, 'start', BLUE) + text(x0 + W + 2, y0 - 2, 'S_3', 8, 'start', GREEN)
    return S(170, 56, s)

def fig_cmos_gate_dummy(): return ''
