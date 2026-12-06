"""Independent reference computations for the cheat sheet.  Each function recomputes a quantity by a DIFFERENT route from the formula printed
on the sheet (nodal circuit equations with a finite-gain op-amp, time stepping, complex transfer functions, exhaustive truth tables,
numerical root finding) and takes the same variable dictionary `v` as the formula."""
import os, sys, math, cmath, itertools
from functools import lru_cache
import numpy as np
from scipy.optimize import brentq
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'concepts'))
import checks as K                                           # nodal solvers already used by the Concept finder

# ---------------------------------------------------------------- op-amp circuits (nodal, finite gain)
def noninv_nodal(Ri, Rf, A=1e9):
    """unknowns (V-, Vo), Vin = 1:  V-(1/Ri + 1/Rf) - Vo/Rf = 0 ;  Vo + A V- = A"""
    M = np.array([[1 / Ri + 1 / Rf, -1 / Rf], [A, 1.0]]); return np.linalg.solve(M, [0.0, A])[1]
def inv_nodal(Ri, Rf, A=1e9):
    M = np.array([[1 / Ri + 1 / Rf, -1 / Rf], [A, 1.0]]); return np.linalg.solve(M, [1 / Ri, 0.0])
def inv_gain(v): return inv_nodal(v['R_i'], v['R_f'])[1]
def inv_zin(v): Vm, Vo = inv_nodal(v['R_i'], v['R_f']); return 1.0 / ((1.0 - Vm) / v['R_i'])
def noninv_gain(v): return noninv_nodal(v['R_i'], v['R_f'])
def noninv_finite(v): return noninv_nodal(v['R_i'], v['R_f'], A=v['A_ol'])
def divider_B(v): return (1 / v['R_f']) / (1 / v['R_i'] + 1 / v['R_f'])         # conductance divider: V- / Vo
def zin_ni(v):
    """loop equations of the noninverting stage with an input resistance Zin between the inputs: Vo = A(V - V-), V- = B Vo"""
    A, B, Zin = v['A_ol'], v['B'], v['Z_in']; V = 1.0; Vo = A * V / (1 + A * B); Iin = (V - B * Vo) / Zin; return V / Iin
def zout_cl(v):
    A, B, Zo = v['A_ol'], v['B'], v['Z_o']; I = 1e-3; Vo = (-I * Zo) / (1 + A * B); return abs(Vo / I)
def pole_model(A0, fc, B):
    Aol = lambda f: A0 / (1 + 1j * f / fc); Acl = lambda f: Aol(f) / (1 + B * Aol(f)); return Aol, Acl
def cl_bandwidth(v):
    Aol, Acl = pole_model(v['A_olmid'], v['f_col'], v['B']); a0 = abs(Acl(1e-9))
    return brentq(lambda f: abs(Acl(f)) - a0 / math.sqrt(2), v['f_col'], v['f_col'] * (1 + v['B'] * v['A_olmid']) * 10, xtol=1e-9, rtol=1e-12)
def unity_gain_freq(v):
    Aol, _ = pole_model(v['A_olmid'], v['f_col'], 0.0); return brentq(lambda f: abs(Aol(f)) - 1, v['f_col'], v['A_olmid'] * v['f_col'] * 10, rtol=1e-12)
def gbw_product(v):                                                     # same model: A_cl(mid) x closed-loop bandwidth
    A0, fc, B = v['A_olmid'], v['f_col'], v['B']; _, Acl = pole_model(A0, fc, B); return abs(Acl(1e-9)) * cl_bandwidth(v)
def aol_at(v): return abs(pole_model(v['A_olmid'], v['f_c'], 0.0)[0](v['f']))
def phase_at(v): return cmath.phase(1 / (1 + 1j * v['f'] / v['f_c']))
def max_sine_freq(v):
    """highest frequency of a sine of peak Vp whose steepest slope (numerical derivative) does not exceed SR"""
    def slope(f):
        t = np.linspace(0, 1 / f, 200001); return np.max(np.abs(np.gradient(v['V_p'] * np.sin(2 * math.pi * f * t), t)))
    f0 = v['SR'] / (2 * math.pi * v['V_p']); return brentq(lambda f: slope(f) - v['SR'], 0.2 * f0, 5 * f0, rtol=1e-9)
def slew_time(v):
    """time for a slew-limited output to travel dV, stepping the output at the slew rate"""
    SR, dV = v['SR'], v['ΔV']; dt = dV / SR / 20000; x = 0.0; t = 0.0
    while x < dV - 1e-12: x += SR * dt; t += dt
    return t
def db_from_power(v):                                                    # voltage ratio seen as a power ratio into one resistor
    R = 50.0; return 10 * math.log10((v['A_v'] ** 2 / R) / (1.0 / R))
def db_from_root(v): return 20 * math.log10(math.sqrt(v['A_p']))
def ratio_from_db(v): return brentq(lambda a: 20 * math.log10(a) - v['dB'], 1e-6, 1e12, rtol=1e-12)
def db_of_cascade(v):
    gains = [10 ** (v['dB_1'] / 20), 10 ** (v['dB_2'] / 20), 10 ** (v['dB_3'] / 20)]; return 20 * math.log10(float(np.prod(gains)))
def rc_corner(v):
    R, C = v['R'], v['C']; return brentq(lambda f: abs(1 / (1 + 2j * math.pi * f * R * C)) - 1 / math.sqrt(2), 1e-3 / (R * C), 1e3 / (R * C), rtol=1e-12)
def rolloff_slope(v):
    one = lambda f: 1 / (1 + 1j * f); n = int(v['n'])
    return 20 * math.log10(abs(one(1000.0)) ** n) - 20 * math.log10(abs(one(100.0)) ** n)

# ---------------------------------------------------------------- summing, integrator, differentiator, Schmitt
def summing_unequal(v):
    return K.amp_nodal(1e9, [v['R_1'], v['R_2'], v['R_3']], [v['V_1'], v['V_2'], v['V_3']], v['R_f'])
def summing_equal(v):
    return K.amp_nodal(1e9, [v['R_i']] * 3, [v['V_1'], v['V_2'], v['V_3']], v['R_f'])
def averaging(v):
    vs = [v[f'V_{k}'] for k in range(1, int(v['n']) + 1)]; Ri = 10e3; return K.amp_nodal(1e9, [Ri] * len(vs), vs, Ri / v['n'])
def integrator_slope(v):
    T = 5e-3; y = K.simulate_stage('int', v['R_i'], v['C'], lambda t: v['V_in'], T); return (y[-1] - y[0]) / (T * (1 - 1 / len(y)))
def differentiator(v):
    t = np.linspace(0, 1e-3, 100001); vin = (v['ΔV_in'] / v['Δt']) * t; return float((-v['R_f'] * v['C'] * np.gradient(vin, t))[500])
def schmitt_trips(R1, R2, Vm):
    B = R2 / (R1 + R2); state = Vm; up = low = None; scan = np.linspace(-1.5 * Vm * B, 1.5 * Vm * B, 40001)
    for x in scan:
        if state == Vm and x > B * Vm: state = -Vm; up = x; break
    for x in scan[::-1]:
        if state == -Vm and x < -B * Vm: state = Vm; low = x; break
    return up, low
def trip_up(v): return schmitt_trips(v['R_1'], v['R_2'], v['V_max'])[0]
def trip_low(v): return schmitt_trips(v['R_1'], v['R_2'], v['V_max'])[1]
def trip_width(v): u, l = schmitt_trips(v['R_1'], v['R_2'], v['V_max']); return u - l

# ---------------------------------------------------------------- filters
def sk_cutoff(v):
    R, C = v['R'], v['C']; H = K.sk_lowpass(R, C, 1.586); fc = 1 / (2 * math.pi * R * C)
    return brentq(lambda f: abs(H(f)) - abs(H(1e-3)) / math.sqrt(2), 0.1 * fc, 10 * fc, rtol=1e-12)
def sk_natural(v):
    """a2 s^2 + a1 s + 1 of the unity-feedback Sallen-Key low-pass; the natural frequency is the modulus of its complex roots"""
    RA, RB, CA, CB = v['R_A'], v['R_B'], v['C_A'], v['C_B']; a2 = RA * RB * CA * CB; a1 = CB * (RA + RB)
    root = np.roots([a2, a1, 1.0]); return abs(root[0]) / (2 * math.pi)
def sk_df(v):
    R, C = 10e3, 10e-9; K_ = 1 + v['R_1'] / v['R_2']; a2 = (R * C) ** 2; a1 = (3 - K_) * R * C; return a1 / math.sqrt(a2)       # DF = 2 zeta = a1 / sqrt(a2)
def sk_gain(v):
    K_ = 1 + v['R_1'] / v['R_2']; return abs(K.sk_lowpass(10e3, 10e-9, K_)(1e-6))
def butter_df(n):
    poles = [cmath.exp(1j * math.pi * (2 * k + n - 1) / (2 * n)) for k in range(1, n + 1)]
    return sorted([-2 * p.real for p in poles if p.imag > 1e-9], reverse=True)
def butter_ratio(n): return [2 - d for d in butter_df(n)]
def bp_centre(v):
    fc1, fc2 = v['f_c1'], v['f_c2']; fs = np.geomspace(fc1 / 100, fc2 * 100, 400001)
    mag = 1 / np.sqrt(1 + (fc1 / fs) ** 2) / np.sqrt(1 + (fs / fc2) ** 2); return fs[mag.argmax()]
@lru_cache(None)
def mfb(R1, R2, R3, C):
    H = K.mfb_bandpass(R1, R2, R3, C); f0 = (1 / (2 * math.pi * C)) * math.sqrt((R1 + R3) / (R1 * R2 * R3))
    fs = np.geomspace(f0 / 100, f0 * 100, 300001); mag = np.array([abs(H(f)) for f in fs]); i = mag.argmax(); peak = mag[i]
    lo = fs[:i][np.argmin(abs(mag[:i] - peak / math.sqrt(2)))]; hi = fs[i:][np.argmin(abs(mag[i:] - peak / math.sqrt(2)))]
    return fs[i], hi - lo
def mfb_f0(v): return mfb(v['R_1'], v['R_2'], v['R_3'], v['C'])[0]
def mfb_bw(v): return mfb(v['R_1'], v['R_2'], v['R_3'], v['C'])[1]

# ---------------------------------------------------------------- oscillators
def wien_network(R, C):
    s = lambda f: 2j * math.pi * f; Z1 = lambda f: R + 1 / (s(f) * C); Z2 = lambda f: R / (1 + s(f) * R * C); return lambda f: Z2(f) / (Z1(f) + Z2(f))
def wien_peak(v):
    B = wien_network(v['R'], v['C']); f0 = 1 / (2 * math.pi * v['R'] * v['C']); fs = np.geomspace(f0 / 10, f0 * 10, 40001); return fs[np.argmax([abs(B(f)) for f in fs])]
def wien_B(v): B = wien_network(v['R'], v['C']); return abs(B(wien_peak(v)))
def wien_gain_needed(v): return 1 / wien_B(v)
def ladder(R, C, f):
    Zc = 1 / (1j * 2 * math.pi * f * C); A = np.array([[Zc + R, -R, 0], [-R, Zc + 2 * R, -R], [0, -R, Zc + 2 * R]], dtype=complex); i = np.linalg.solve(A, [1, 0, 0]); return i[2] * R
def phase_shift_f(v):
    """frequency at which the three-section ladder turns the phase by 180 degrees (phase taken in [0, 2 pi))"""
    R, C = v['R'], v['C']; f0 = 1 / (2 * math.pi * R * C)
    ang = lambda f: cmath.phase(ladder(R, C, f)) % (2 * math.pi)
    return brentq(lambda f: ang(f) - math.pi, 0.05 * f0, 2 * f0, rtol=1e-12)
def phase_shift_B(v): return abs(ladder(v['R'], v['C'], phase_shift_f(v)))
def phase_shift_Rf(v): return 1 / phase_shift_B(v)
def tank_zero(v, parts):
    """frequency where the series loop impedance of the tank is purely resistive (reactance = 0)"""
    L, caps = parts; im = lambda f: (1j * 2 * math.pi * f * L + sum(1 / (1j * 2 * math.pi * f * c) for c in caps)).imag
    f0 = 1 / (2 * math.pi * math.sqrt(L * (1 / sum(1 / c for c in caps)))); return brentq(im, 0.1 * f0, 10 * f0, rtol=1e-12)
def colpitts_f(v): return tank_zero(v, (v['L'], (v['C_1'], v['C_2'])))
def colpitts_ct(v):
    w = 2 * math.pi * 1e5; x = abs(sum(1 / (1j * w * c) for c in (v['C_1'], v['C_2'])).imag); return 1 / (w * x)      # the series pair behaves as one capacitor
def colpitts_av(v):
    f = colpitts_f(v); Ic = 1e-3; Vf = Ic / (2 * math.pi * f * v['C_1']); Vo = Ic / (2 * math.pi * f * v['C_2']); return Vo / Vf        # gain needed = 1 / B, B = Vf/Vo
def hartley_f(v): L1, L2 = v['L_1'], v['L_2']; return tank_zero(v, (L1 + L2, (v['C'],)))
def hartley_lt(v):
    w = 2 * math.pi * 1e5; return ((1j * w * v['L_1'] + 1j * w * v['L_2']).imag) / w
@lru_cache(None)
def relax_sim(R1, R2, R, C):
    B = R2 / (R1 + R2); Vs = 12.0; dt = 1e-8 * (R * C / 1e-4); vc = 0.0; vo = Vs; cross = []; t = 0.0; n = 0
    while len(cross) < 7 and n < 6_000_000:
        vc += (vo - vc) * dt / (R * C); t += dt; n += 1
        if vo > 0 and vc > B * Vs: vo = -Vs; cross.append(t)
        elif vo < 0 and vc < -B * Vs: vo = Vs; cross.append(t)
    return 1 / (cross[-1] - cross[-3])
def relax_f(v): return relax_sim(v['R_1'], v['R_2'], v['R'], v['C'])

# ---------------------------------------------------------------- 555
@lru_cache(None)
def sim555(R1, R2, C):
    Vcc = 1.0; dt = (R2 * C) / 20000; x = Vcc / 3; t = 0.0; hi = True; edges = []
    while len(edges) < 6:
        tau = (R1 + R2) * C if hi else R2 * C; target = Vcc if hi else 0.0; x += (target - x) * dt / tau; t += dt
        if hi and x >= 2 * Vcc / 3: hi = False; edges.append(t)
        elif (not hi) and x <= Vcc / 3: hi = True; edges.append(t)
    T = edges[-1] - edges[-3]; th = edges[-2] - edges[-3]; return dict(f=1 / T, duty=th / T, tH=th, tL=T - th)
def m555(key): return lambda v: sim555(v['R_1'], v['R_2'], v['C'])[key]
def mono_width(v):
    R, C = v['R'], v['C']; dt = R * C / 200000; x = 0.0; t = 0.0
    while x < 2 / 3: x += (1 - x) * dt / (R * C); t += dt
    return t

# ---------------------------------------------------------------- regulators, instrumentation, converters
def series_vout(v): return v['V_REF'] * noninv_nodal(v['R_3'], v['R_2'])
def lm317_vout(v): return 1.25 + (1.25 / v['R_1'] + v['I_ADJ']) * v['R_2']                 # KCL at the ADJ node

def power_loss(v): return v['V_IN'] * v['I_L'] - v['V_OUT'] * v['I_L']                     # supply power minus load power (quiescent current ignored)
def efficiency(v): return (v['V_OUT'] * v['I_L']) / (v['V_IN'] * v['I_L'])
def pow_res(v): return (0.7 ** 2) / v['R_4']                                               # P = V^2/R with the 0.7 V across R4
def pwm_avg(v):
    T = 100e-6; n = 200000; t = np.linspace(0, T, n, endpoint=False); x = np.where(t < v['t_on'], v['V_IN'], 0.0); return float(x.mean())
def ia_gain(v):
    R, RG = v['R'], v['R_G']; i = (0.2 - 0.195) / RG; a = 0.2 + i * R; b = 0.195 - i * R; return (a - b) / 0.005
def ia_rg(v):
    f = lambda RG: (0.005 / RG * (2 * v['R']) + 0.005) / 0.005 - v['A_v']; return brentq(f, 1.0, 1e9, rtol=1e-12)
def sar_code(vin, n, vfs):
    code = 0
    for i in range(n - 1, -1, -1):
        trial = code | (1 << i)
        if vfs * trial / 2 ** n <= vin + 1e-15: code = trial
    return code
def lsb_by_bisection(v):
    n, vfs = int(v['n']), v['V_FS']; N = 2 ** (n - 1)
    edge = lambda k: brentq(lambda x: sar_code(x, n, vfs) - k + 0.5, 0, vfs * (1 - 1e-12), xtol=1e-15)
    return edge(N + 1) - edge(N)
def vsp_exact(v):
    VDD, VTN, VTP, Kn, Kp = v['V_DD'], v['V_TN'], v['V_TP'], v['K_n'], v['K_p']
    In = lambda x: 0.5 * Kn * max(x - VTN, 0) ** 2; Ip = lambda x: 0.5 * Kp * max(VDD - x + VTP, 0) ** 2
    return brentq(lambda x: In(x) - Ip(x), VTN + 1e-9, VDD + VTP - 1e-9, xtol=1e-14)
def cap_energy(v):
    """energy drawn from the supply while a capacitor is charged to V through a resistor, integrated step by step, times f"""
    C, V, f = v['C'], v['V'], v['f']; R = 1e3; dt = R * C / 2000; q = 0.0; E = 0.0
    while q < C * V * 0.999999: i = (V - q / C) / R; E += V * i * dt; q += i * dt
    return E * f
def log_amp(v):
    """diode in the feedback path: Vin/R = IR exp(VD/VT)  ->  Vout = -VD, solved numerically"""
    R, IR, Vin, VT = v['R'], v['I_R'], v['V_in'], 0.025
    VD = brentq(lambda x: IR * (math.exp(x / VT) - 1) - Vin / R, 0.0, 1.0, rtol=1e-14); return -VD
def antilog_amp(v):
    """diode with -Vin across it feeds the inverting node: I = IR (exp(VD/VT) - 1), VD = -Vin, Vout = -R I"""
    R, IR, Vin, VT = v['R'], v['I_R'], v['V_in'], 0.025
    return -R * IR * (math.exp(-Vin / VT) - 1)
def i_to_v(v):
    A = 1e9; Rf, Iin = v['R_f'], v['I_in']; M = np.array([[1 / Rf, -1 / Rf], [A, 1.0]]); Vm, Vo = np.linalg.solve(M, [Iin, 0.0]); return Vo
def v_to_i(v):
    """Vin on (+), load RL between the output and the inverting node, R1 from that node to ground; unknowns (V-, Vo)"""
    A = 1e9; R1, RL, Vin = v['R_1'], v['R_L'], v['V_in']
    M = np.array([[1 / R1 + 1 / RL, -1 / RL], [A, 1.0]]); Vm, Vo = np.linalg.solve(M, [0.0, A * Vin]); return (Vo - Vm) / RL
def class_b_eff(v):
    VCC, RL = 12.0, 8.0; th = np.linspace(0, math.pi, 200001); Pout = 0.5 * VCC ** 2 / RL; Ip = VCC / RL
    Iavg = K.TRAPZ(Ip * np.sin(th), th) / (2 * math.pi); return Pout / (VCC * 2 * Iavg)
def parallel_slices(v):
    n = 1000; rho, L, w, t = v['ρ'], v['L'], v['w'], v['t']; G = sum(1 / (rho * L / ((w / n) * t)) for _ in range(n)); return 1 / G


def rc_time(frac):
    """time, in units of R*C, for a capacitor charging towards 1 to reach `frac` (explicit stepping)"""
    dt = 1e-5; x = 0.0; t = 0.0
    while x < frac: x += (1 - x) * dt; t += dt
    return t
def sqrt2_root(): return float(max(np.roots([1, 0, -2])))

# ---------------------------------------------------------------- formulas taken from the lecture notebook photos (op-amp circuits)
def _mna_diff(R1, R2, R3, R4, V1, V2, A=1e9):
    """difference amplifier, finite gain: V+ = V2 R4/(R3+R4) (no input current); unknowns (V-, Vo): (V1-Vn)/R1 + (Vo-Vn)/R2 = 0 ; Vo = A (V+ - Vn)"""
    Vp = V2 * R4 / (R3 + R4); M = np.array([[1 / R1 + 1 / R2, -1 / R2], [A, 1.0]]); return np.linalg.solve(M, [V1 / R1, A * Vp])[1]
def diff_amp(v): return _mna_diff(v['R_1'], v['R_2'], v['R_3'], v['R_4'], v['V_1'], v['V_2'])
def diff_amp_bal(v): return _mna_diff(v['R_1'], v['R_1'] * v['k'], v['R_1'], v['R_1'] * v['k'], v['V_1'], v['V_2'])
def summer_noninv(v):
    """unknown V+ from KCL at the + node (no current into the op-amp); the stage then amplifies V+ by the exact nodal solution of the noninverting amplifier"""
    Rs = [v['R_1'], v['R_2'], v['R_3']]; Vs = [v['V_1'], v['V_2'], v['V_3']]
    Vp = sum(V / R for V, R in zip(Vs, Rs)) / sum(1 / R for R in Rs); return Vp * noninv_nodal(v['R'], v['R_f'])
def ia_full(v):
    """three-op-amp instrumentation amplifier solved stage by stage with finite-gain nodal equations"""
    R1, R2, R3, R4, V1, V2 = v['R_1'], v['R_2'], v['R_3'], v['R_4'], v['V_1'], v['V_2']; A = 1e9
    # input stages: unknowns Vn1, Vn2, Vo1, Vo2 ; Vn = V of the (-) nodes ; Vo = A (V - Vn) for each
    M = np.array([[1 / R1 + 1 / R2, -1 / R1, -1 / R2, 0], [-1 / R1, 1 / R1 + 1 / R2, 0, -1 / R2], [A, 0, 1, 0], [0, A, 0, 1]], dtype=float)
    b = np.array([0, 0, A * V1, A * V2]); Vn1, Vn2, Vo1, Vo2 = np.linalg.solve(M, b)
    return _mna_diff(R3, R4, R3, R4, Vo1, Vo2)
def integrator_gain(v):
    Zc = 1 / (1j * 2 * math.pi * v['f'] * v['C']); return abs(-Zc / v['R'])
def xc(v): return abs(1 / (1j * 2 * math.pi * v['f'] * v['C']))
def lp_active_fc(v):
    Rf, R, C = v['R_f'], v['R'], v['C']; H = lambda f: abs(-(Rf / (1 + 1j * 2 * math.pi * f * Rf * C)) / R)
    f0 = 1 / (2 * math.pi * Rf * C); return brentq(lambda f: H(f) - H(1e-6) / math.sqrt(2), f0 / 100, f0 * 100, rtol=1e-12)
def hp_active_fc(v):
    Rf, R, C = v['R_f'], v['R'], v['C']; H = lambda f: abs(-Rf / (R + 1 / (1j * 2 * math.pi * f * C)))
    f0 = 1 / (2 * math.pi * R * C); return brentq(lambda f: H(f) - H(1e9) / math.sqrt(2), f0 / 100, f0 * 100, rtol=1e-12)
def lp_active_gain(v): return abs(-v['R_f'] / v['R'])
def schmitt_ni_trips(R1, R2, VH, VL):
    """non-inverting Schmitt: V+ = (Vin R2 + Vo R1)/(R1+R2) ; the output flips when V+ crosses 0 (V- grounded)"""
    state = VL; up = down = None; scan = np.linspace(-3 * abs(VH) * R1 / R2, 3 * abs(VH) * R1 / R2, 60001)
    for x in scan:
        if state == VL and (x * R2 + state * R1) > 0: state = VH; up = x; break
    for x in scan[::-1]:
        if state == VH and (x * R2 + state * R1) < 0: state = VL; down = x; break
    return up, down
def ni_th(v): return schmitt_ni_trips(v['R_1'], v['R_2'], v['V_H'], v['V_L'])[0]
def ni_tl(v): return schmitt_ni_trips(v['R_1'], v['R_2'], v['V_H'], v['V_L'])[1]
def rc_step(v):
    R, C, Vs, v0, t = v['R'], v['C'], v['V_s'], v['v_0'], v['t']; x = v0; n = 200000; dt = t / n
    for _ in range(n): x += (Vs - x) * dt / (R * C)
    return x
def relax_t1(v):
    """capacitor charged towards V_H from V_L/2 until it reaches V_H/2 (R1 = R2 so V_ref = V_H/2)"""
    VH, VL, R, C = v['V_H'], v['V_L'], v['R_f'], v['C']; x = VL / 2; t = 0.0; dt = R * C / 20000
    while x < VH / 2: x += (VH - x) * dt / (R * C); t += dt
    return t
def lin_limit(v):
    """V_in2 that puts the output of the inverting summer exactly at V_out, solved from the nodal equations"""
    R1, R2, Rf, V1, Vo = v['R_1'], v['R_2'], v['R_f'], v['V_1'], v['V_out']
    return brentq(lambda V2: K.amp_nodal(1e9, [R1, R2], [V1, V2], Rf) - Vo, -1e4, 1e4, xtol=1e-12)
def delta_lin(v):
    """half-width of the linear zone of a finite-gain comparator: the input difference at which A*dV reaches V_sat"""
    A, Vs = v['A'], v['V_sat']; return brentq(lambda d: min(Vs, A * d) - Vs * (1 - 1e-12), 1e-12, 1.0, xtol=1e-18)
def tia_t(v):
    """T-network transimpedance amplifier, finite gain: unknowns V-, VA, Vo ; current I into the (-) node"""
    A = 1e9; R, R1, R2, I = v['R'], v['R_1'], v['R_2'], v['I_in']
    M = np.array([[1 / R, -1 / R, 0], [-1 / R, 1 / R + 1 / R1 + 1 / R2, -1 / R2], [A, 0, 1]], dtype=float); return np.linalg.solve(M, [I, 0.0, 0.0])[2]

def ref_comp_threshold(v):
    """comparator with V_in (through R1) and V_ref (through R2) joined at the (+) input, (-) grounded: the V_in at which the node voltage is 0"""
    R1, R2, Vr = v['R_1'], v['R_2'], v['V_ref']
    return brentq(lambda vin: (vin / R1 + Vr / R2) / (1 / R1 + 1 / R2), -1e3, 1e3, xtol=1e-12)
