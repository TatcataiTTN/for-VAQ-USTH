"""Formula mini-language of the cheat sheet.  ONE source string is both what the page prints and what the verifier evaluates, so a typo
cannot hide between the two.

  names       letters/digits; `_x` is a subscript (R_f, V_out), `_{...}` a longer one (A_{cl(NI)}); inside an evaluated part the braces and
              brackets are dropped (A_{ol(mid)} -> A_olmid) so the test variables are plain identifiers
  operators   `*` prints as a middle dot, `^` as a superscript (use `^(a/b)` for long exponents), `/` stays inline
  functions   sqrt( log10( ln( exp( atan( abs(x) pi        (printed as the usual symbols)
  chains      `LHS = part1 = part2`   each part can be evaluated;  `part ≈ 0.707` also checks the rounded constant that is printed
  Unicode     any other symbol (≈ ⇒ → ≫ ± Σ Δ Ω θ …) is printed as it is and is never evaluated except Δ θ Ω … inside names
"""
import re, html, math

def to_html(src):
    s = html.escape(src, quote=False)
    s = s.replace('||', '‖')
    s = re.sub(r'abs\(([^()]*)\)', r'|\1|', s)
    s = re.sub(r'_\{([^}]*)\}', r'<sub>\1</sub>', s)
    s = re.sub(r'_([A-Za-z0-9]+)', r'<sub>\1</sub>', s)
    s = re.sub(r'\^\(([^)]*)\)', r'<sup>\1</sup>', s)
    s = re.sub(r'\^(-?[A-Za-z0-9.]+)', r'<sup>\1</sup>', s)
    s = re.sub(r'\blog10\(', 'log<sub>10</sub>(', s)
    s = s.replace('atan(', 'tan<sup>−1</sup>(').replace('sqrt(', '√(')
    s = re.sub(r'\bpi\b', 'π', s)
    s = re.sub(r'(\d)e3\b', r'\1 k', s)
    s = s.replace('*', '·')
    s = re.sub(r'(?<=[\s(=,;])-(?=[\w(√])', '−', s)
    s = re.sub(r'^-(?=[\w(√])', '−', s)
    s = s.replace(' - ', ' − ').replace('<sup>-', '<sup>−')
    return s

def parts(src):
    """['LHS', 'part1', 'part2', ...] split on ' = '"""
    return src.split(' = ')

def to_py(expr):
    e = re.sub(r'_\{([^}]*)\}', lambda m: '_' + re.sub(r'[^A-Za-z0-9]', '', m.group(1)), expr)
    return e.replace('^', '**')

ENV = dict(sqrt=math.sqrt, log10=math.log10, ln=math.log, exp=math.exp, atan=math.atan, tan=math.tan, pi=math.pi, abs=abs)

def evaluate(expr, vars_):
    """Evaluate one part of a formula (text after any ' ≈ ' is ignored)."""
    e = to_py(expr.split(' ≈ ')[0].strip())
    return eval(e, {'__builtins__': {}}, {**ENV, **vars_})

def rounded_of(part):
    """the rounded constant printed after ' ≈ ' in this part, as (value, number of decimals) or None"""
    if ' ≈ ' not in part: return None
    m = re.search(r'[-−]?\d+(?:[.,](\d+))?', part.split(' ≈ ', 1)[1])
    if not m: return None
    return float(m.group(0).replace('−', '-').replace(',', '.')), len(m.group(1) or '')
