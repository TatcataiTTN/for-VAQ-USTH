"""Content of the cheat sheet (trang "Tóm tắt công thức").  Three A4 sheets, most important first.

HOW THE SHEETS ARE ORDERED (the syllabus gives no exam format, so this is the site's own, checkable rule, not the lecturer's):
  Sheet 1  foundations: formulas that nearly every calculation question starts from (decibels, closed-loop gain and feedback, bandwidth, RC corner,
           the op-amp circuits of Floyd ch.12-13) = modules m02 and m03, which hold 339 of the 724 numeric exercises of the books.
  Sheet 2  circuits asked in the later chapters (filters, oscillators, 555, regulators, instrumentation amp, converters, CMOS noise margin)
           = m01 digital numerics and m04-m08.
  Sheet 3  less often needed: classes, log/antilog, V-I, LC and relaxation oscillators, current limiting, switching, binary and logic identities,
           and the mostly qualitative modules that carry only a few numbers (PCB, ESD, servo, synchro, LVDT, resolver, PWM).
Per-module counts of numeric exercises: data/numeric/coverage.json (m01 125, m02 204, m03 135, m04 99, m05 78, m06 45, m07 44, m08 40, m09 3, m10 0).

Every row is one of:
  test    the printed formula is evaluated at a test point and compared with an independent recomputation (refs.py): nodal circuit equations, time
          stepping, complex transfer functions, numerical root finding; a printed rounded constant (`≈ 0.707`) is checked too
  fn      an exhaustive truth-table / exact check written for that row
  check   the numeric check of the Concept finder for that concept (build/concepts/checks.py)
  def     a definition or qualitative statement taken from the book; its source is the concept (`c`) and, where a number comes from a book, `ev`
`ev` = (book, regex) that must be found in the text of that book (pdf_ocr_fixed/text).
Notation: see render.py (`_x` subscript, `^` superscript, `*` product).
"""
import math, itertools
import numpy as np
import refs as X
import checks as K

CARDS = []
SHEET_TITLES = {
    1: dict(vi=('Phải thuộc', 'Nền tảng: dB, hồi tiếp, băng thông, RC, mạch op-amp cơ bản'), en=('Must know', 'Foundations: dB, feedback, bandwidth, RC, basic op-amp circuits')),
    2: dict(vi=('Rất hay gặp', 'Bộ lọc, dao động, 555, ổn áp, đo lường, ADC/DAC, CMOS'), en=('Very common', 'Filters, oscillators, 555, regulators, instrumentation, ADC/DAC, CMOS')),
    3: dict(vi=('Ít gặp hơn', 'Lớp khuếch đại, log, V↔I, LC, hạn dòng, nhị phân, logic; PCB, ESD, servo, synchro'), en=('Less common', 'Amplifier classes, log, V↔I, LC, current limit, binary, logic; PCB, ESD, servo, synchro')),
}

def T(vars, ref, part=1, expr=None, rel=1e-6):
    return dict(vars=vars, ref=ref, part=part, expr=expr, rel=rel)
def R(src, n=None, t=None, fn=None, check=None, ev=None, why=None):
    kind = 'test' if t else 'fn' if fn else 'check' if check else 'def'
    return dict(src=src, n=n, t=[t] if isinstance(t, dict) else (t or []), fn=fn, check=check, ev=ev or [], kind=kind, why=why)
def card(tier, cid, mod, title, c, rows):
    CARDS.append(dict(tier=tier, id=cid, mod=mod, title=title, c=[c] if isinstance(c, str) else c, rows=rows))

RI_RF = {'R_i': 10e3, 'R_f': 220e3}
BF = 'Floyd_Electronic_Devices_9e_fixed.txt'; EASA = 'EASA_M04_Electronics_Fundamentals_ocr.txt'; SERVO = 'SERVOMECHANISM_sv.txt'

# =============================================================== SHEET 1: foundations
card(1, 'db', 'm04', ('Decibel và ghép tầng', 'Decibels and cascaded stages'), 'm04-cascade', [
    R('A_v(dB) = 20*log10(A_v)', ('tỉ số điện áp hoặc dòng', 'voltage or current ratio'), T({'A_v': 100}, X.db_from_power, rel=1e-9)),
    R('A_p(dB) = 10*log10(A_p)', ('tỉ số công suất', 'power ratio'), T({'A_p': 1000}, X.db_from_root, rel=1e-9)),
    R('A_v = 10^(dB/20)', ('đổi dB về tỉ số', 'dB back to a ratio'), T({'dB': 46}, X.ratio_from_db, rel=1e-9)),
    R('dB_tot = dB_1 + dB_2 + … + dB_n', ('ghép tầng: nhân tỉ số = cộng dB', 'cascade: multiply ratios = add dB'),
      T({'dB_1': 20, 'dB_2': 14, 'dB_3': 6}, X.db_of_cascade, expr='dB_1 + dB_2 + dB_3', rel=1e-9)),
])
card(1, 'feedback', 'm02', ('Op-amp vòng kín và hồi tiếp', 'Closed-loop op-amp and feedback'), ['m02-feedback-gain', 'm02-noninverting', 'm02-inverting', 'm02-follower', 'm02-impedances'], [
    R('A_{cl(NI)} = 1 + R_f/R_i', ('không đảo, cùng pha, luôn ≥ 1', 'noninverting, in phase, always ≥ 1'), T(RI_RF, X.noninv_gain)),
    R('A_{cl(I)} = -R_f/R_i', ('đảo pha; V₋ ≈ 0 (đất ảo)', 'inverting; V₋ ≈ 0 (virtual ground)'), T(RI_RF, X.inv_gain)),
    R('A_{cl(VF)} = 1', ('mạch lặp điện áp (R_f = 0)', 'voltage follower (R_f = 0)'), T({'R_i': 1e9, 'R_f': 1.0}, X.noninv_gain, rel=1e-8)),
    R('B = R_i/(R_i + R_f)', ('hệ số hồi tiếp (mạch không đảo)', 'feedback fraction (noninverting)'), T(RI_RF, X.divider_B)),
    R('A_cl = A_ol/(1 + B*A_ol)', ('→ 1/B khi B·A_ol ≫ 1', '→ 1/B when B·A_ol ≫ 1'), T({'A_ol': 1e3, 'R_i': 1e3, 'R_f': 9e3, 'B': 0.1}, X.noninv_finite)),
    R('Z_{in(NI)} = (1 + B*A_ol)*Z_in', ('hồi tiếp làm Z_in tăng', 'feedback raises Z_in'), T({'A_ol': 1e5, 'B': 1 / 101, 'Z_in': 2e6}, X.zin_ni, rel=1e-9)),
    R('Z_{out(cl)} = Z_o/(1 + B*A_ol)', ('và làm Z_out giảm (cả hai mạch)', 'and lowers Z_out (both circuits)'), T({'A_ol': 1e5, 'B': 1 / 101, 'Z_o': 75.0}, X.zout_cl, rel=1e-9)),
    R('Z_{in(I)} = R_i', ('mạch đảo: Z_in ≈ R_i', 'inverting: Z_in ≈ R_i'), T(RI_RF, X.inv_zin, rel=1e-5)),
])
BWV = {'f_col': 10.0, 'A_olmid': 1e5, 'B': 1 / 101}
card(1, 'bw', 'm02', ('Băng thông và tích GBW', 'Bandwidth and the GBW product'), 'm02-frequency', [
    R('f_{c(cl)} = f_{c(ol)}*(1 + B*A_{ol(mid)})', ('băng thông vòng kín', 'closed-loop bandwidth'), T(BWV, X.cl_bandwidth)),
    R('f_T = A_{ol(mid)}*f_{c(ol)}', ('tần số khi độ lợi = 1', 'unity-gain frequency'), T(BWV, X.unity_gain_freq)),
    R('f_T = A_cl*f_{c(cl)}', ('tích độ lợi–băng thông không đổi', 'gain–bandwidth product is constant'),
      T(lambda: {**BWV, 'A_cl': 1e5 / (1 + 1e5 / 101), 'f_ccl': 10.0 * (1 + 1e5 / 101)}, X.unity_gain_freq, rel=1e-6)),
    R('A_ol(f) = A_{ol(mid)}/sqrt(1 + (f/f_c)^2)', ('−3 dB (×0,707) tại f = f_c', '−3 dB (×0.707) at f = f_c'), T({'A_olmid': 1e5, 'f_c': 10.0, 'f': 30.0}, X.aol_at)),
    R('θ = -atan(f/f_c)', ('trễ pha; −45° tại f_c', 'phase lag; −45° at f_c'), T({'f': 30.0, 'f_c': 10.0}, X.phase_at)),
])
card(1, 'cmrr', 'm02', ('CMRR, slew rate và offset', 'CMRR, slew rate and offset'), ['m02-modes-cmrr', 'm02-slew-rate', 'm02-bias-offset'], [
    R('CMRR(dB) = 20*log10(A_ol/A_cm)', ('càng lớn càng triệt nhiễu chung tốt', 'larger = better common-mode rejection'), T({'A_ol': 1e5, 'A_cm': 1.0}, 100.0, rel=1e-9)),
    R('f_max = SR/(2*pi*V_p)', ('sin đỉnh V_p không méo; SR đổi ra V/s', 'undistorted sine of peak V_p; SR in V/s'), T({'SR': 0.5e6, 'V_p': 10.0}, X.max_sine_freq, rel=1e-4)),
    R('Δt = ΔV/SR', ('thời gian đổi mức (1 V/μs = 10⁶ V/s)', 'time to change level (1 V/μs = 10⁶ V/s)'), T({'ΔV': 20.0, 'SR': 0.5e6}, X.slew_time, rel=1e-3)),
    R('I_BIAS = (I_1 + I_2)/2', ('dòng phân cực trung bình', 'average bias current')),
    R('I_OS = abs(I_1 - I_2)', ('dòng offset', 'offset current')),
    R('R_c = R_i*R_f/(R_i + R_f)', ('điện trở bù ở ngõ (+) = R_i ‖ R_f', 'compensating resistor at (+) = R_i ‖ R_f'), T(RI_RF, lambda v: 1 / (1 / v['R_i'] + 1 / v['R_f']), rel=1e-12)),
])
card(1, 'rc', 'm06', ('RC: tần số cắt và độ dốc', 'RC corner frequency and roll-off'), ['m06-poles', 'm04-coupling'], [
    R('f_c = 1/(2*pi*R*C)', ('−3 dB; R = điện trở tổng mà tụ nhìn thấy', '−3 dB; R = total resistance the capacitor sees'), T({'R': 10e3, 'C': 1e-6}, X.rc_corner, rel=1e-9)),
    R('slope = -20*n', ('dB/decade, n = số cực (−6n dB/octave)', 'dB/decade, n = number of poles (−6n dB/octave)'), T({'n': 3}, X.rolloff_slope, rel=1e-3)),
    R('n_tot = n_1 + n_2 + …', ('ghép tầng lọc: số cực cộng lại', 'cascaded filters: poles add up')),
])
card(1, 'sum', 'm03', ('Cộng, tích phân, vi phân', 'Summer, integrator, differentiator'), ['m03-summing', 'm03-averaging', 'm03-scaling', 'm03-integrator', 'm03-differentiator'], [
    R('V_OUT = -(R_f/R_1*V_1 + R_f/R_2*V_2 + R_f/R_3*V_3)', ('trọng số ngõ k = R_f/R_k (D/A)', 'weight of input k = R_f/R_k (D/A)'),
      T({'R_f': 10e3, 'R_1': 10e3, 'R_2': 5e3, 'R_3': 2.5e3, 'V_1': 1.0, 'V_2': 0.5, 'V_3': 2.0}, X.summing_unequal)),
    R('V_OUT = -(R_f/R_i)*(V_1 + V_2 + V_3)', ('R bằng nhau; R_f = R_i → cộng đơn vị', 'equal R; R_f = R_i → unity adder'),
      T({'R_f': 22e3, 'R_i': 10e3, 'V_1': 0.5, 'V_2': -0.2, 'V_3': 1.1}, X.summing_equal)),
    R('V_OUT = -(V_1 + V_2 + V_3 + V_4)/n', ('trung bình: R_f/R_i = 1/n (ở đây n = 4)', 'average: R_f/R_i = 1/n (here n = 4)'),
      T({'V_1': 1.0, 'V_2': 1.3, 'V_3': 1.6, 'V_4': 2.0, 'n': 4}, X.averaging)),
    R('ΔV_out/Δt = -V_in/(R_i*C)', ('tích phân: V_in hằng → dốc đều', 'integrator: constant V_in → constant slope'), T({'V_in': 1.0, 'R_i': 10e3, 'C': 0.1e-6}, X.integrator_slope, rel=1e-3)),
    R('V_out = -R_f*C*ΔV_in/Δt', ('vi phân: theo tốc độ đổi của V_in', 'differentiator: follows the rate of change of V_in'), T({'R_f': 10e3, 'C': 0.1e-6, 'ΔV_in': 2.0, 'Δt': 1e-3}, X.differentiator, rel=1e-4)),
])
SCH = {'R_1': 10e3, 'R_2': 100e3, 'V_max': 12.0}
card(1, 'schmitt', 'm03', ('Comparator và Schmitt trigger', 'Comparator and Schmitt trigger'), ['m03-comparator', 'm03-hysteresis'], [
    R('V_UTP = R_2/(R_1 + R_2)*V_max', ('ngưỡng trên (V_max = mức ra bão hoà)', 'upper trip point (V_max = saturated output)'), T(SCH, X.trip_up, rel=2e-3)),
    R('V_LTP = -R_2/(R_1 + R_2)*V_max', ('ngưỡng dưới', 'lower trip point'), T(SCH, X.trip_low, rel=2e-3)),
    R('V_HYS = V_UTP - V_LTP', ('độ rộng vòng trễ = 2·R_2/(R_1+R_2)·V_max', 'hysteresis width = 2·R_2/(R_1+R_2)·V_max'),
      T({**SCH, 'V_UTP': 12 * 100 / 110, 'V_LTP': -12 * 100 / 110}, X.trip_width, rel=2e-3)),
    R('V_in > V_ref ⇒ V_out = +V_sat', ('tín hiệu ở ngõ (+); đổi chỗ hai ngõ thì đảo mức ra', 'signal on (+); swapping the inputs swaps the level'), check='comparator'),
    R('|V_out| = V_Z + 0.7', ('comparator có giới hạn: hai zener ngược chiều (V)', 'bounded comparator: back-to-back zeners (V)'), check='comparator'),
])
card(1, 'consts', 'm00', ('Hằng số nhớ nhanh', 'Constants worth remembering'), ['m06-poles', 'm07-555-astable', 'm07-555-monostable', 'm04-classes'], [
    R('1/sqrt(2) ≈ 0.707', ('−3 dB: biên độ × 0,707', '−3 dB: amplitude × 0.707'), T({}, lambda v: abs(1 / (1 + 1j)), part=0, rel=1e-9)),
    R('sqrt(2) ≈ 1.414', ('DF Butterworth hai cực', 'two-pole Butterworth DF'), T({}, lambda v: X.sqrt2_root(), part=0, rel=1e-9)),
    R('1/(2*pi) ≈ 0.159', ('f_c = 0,159/(R·C)', 'f_c = 0.159/(R·C)'), T({}, lambda v: X.rc_corner({'R': 1.0, 'C': 1.0}), part=0, rel=1e-9)),
    R('ln(2) ≈ 0.693', ('555: t_H, t_L', '555: t_H, t_L'), T({}, lambda v: X.rc_time(0.5), part=0, rel=1e-4)),
    R('ln(3) ≈ 1.1', ('555 đơn ổn: t_W = 1,1·R·C (ln 3 = 1,0986)', '555 monostable: t_W = 1.1·R·C (ln 3 = 1.0986)'), T({}, lambda v: X.rc_time(2 / 3), part=0, rel=1e-4)),
    R('1/ln(2) ≈ 1.44', ('555 phi ổn: f = 1,44/((R₁+2R₂)C)', '555 astable: f = 1.44/((R₁+2R₂)C)'), T({}, lambda v: 1 / X.rc_time(0.5), part=0, rel=1e-4), ev=[(BF, r'Equation 16–12')]),
    R('pi/4 ≈ 0.785', ('η lớp B tối đa ≈ 79 %', 'max class-B efficiency ≈ 79 %'), T({}, X.class_b_eff, part=0, rel=1e-6), ev=[(BF, r'maximum efficiency of a class B amplifier is 79%')]),
])

# =============================================================== SHEET 2: circuits of the later chapters
card(2, 'sk', 'm06', ('Bộ lọc Sallen-Key hai cực', 'Two-pole Sallen-Key filter'), ['m06-sallen-key', 'm06-characteristics', 'm06-cascade'], [
    R('f_c = 1/(2*pi*sqrt(R_A*R_B*C_A*C_B))', ('= 1/(2πRC) khi R_A = R_B, C_A = C_B', '= 1/(2πRC) when R_A = R_B, C_A = C_B'),
      [T({'R_A': 10e3, 'R_B': 22e3, 'C_A': 10e-9, 'C_B': 4.7e-9}, X.sk_natural, rel=1e-9), T({'R': 10e3, 'C': 15e-9}, X.sk_cutoff, expr='1/(2*pi*R*C)', rel=2e-3)]),
    R('DF = 2 - R_1/R_2', ('hệ số tắt dần của một tầng hai cực', 'damping factor of one two-pole stage'), T({'R_1': 5.86e3, 'R_2': 10e3}, X.sk_df, rel=1e-9)),
    R('A_cl = 1 + R_1/R_2', ('độ lợi dải thông = 3 − DF', 'passband gain = 3 − DF'), T({'R_1': 5.86e3, 'R_2': 10e3}, X.sk_gain, rel=1e-9)),
    R('DF = 1.414 ⇒ R_1/R_2 = 0.586', ('Butterworth 2 cực (độ lợi 1,586)', '2-pole Butterworth (gain 1.586)'), fn=lambda s: nums_equal(s, X.butter_df(2) + X.butter_ratio(2))),
    R('DF = 1.848; 0.765 ⇒ R_1/R_2 = 0.152; 1.235', ('Butterworth 4 cực: hai tầng', '4-pole Butterworth: two stages'),
      fn=lambda s: nums_equal(s, X.butter_df(4) + X.butter_ratio(4))),
    R('DF = 1.932; 1.414; 0.518 ⇒ R_1/R_2 = 0.068; 0.586; 1.482', ('Butterworth 6 cực: ba tầng', '6-pole Butterworth: three stages'),
      fn=lambda s: nums_equal(s, X.butter_df(6) + X.butter_ratio(6))),
])
MFB = {'R_1': 2.2e3, 'R_2': 22e3, 'R_3': 22e3, 'C': 10e-9}
card(2, 'bp', 'm06', ('Lọc thông dải và chắn dải', 'Band-pass and band-stop filters'), 'm06-bandpass', [
    R('f_0 = sqrt(f_c1*f_c2)', ('tâm = trung bình nhân hai tần số cắt', 'centre = geometric mean of the two cutoffs'), T({'f_c1': 1e3, 'f_c2': 4e3}, X.bp_centre, rel=1e-3)),
    R('BW = f_c2 - f_c1', ('độ rộng dải', 'bandwidth')),
    R('Q = f_0/BW', ('Q lớn → dải hẹp', 'large Q → narrow band')),
    R('f_0 = (1/(2*pi*C))*sqrt((R_1 + R_3)/(R_1*R_2*R_3))', ('MFB dải thông, hai tụ bằng nhau', 'multiple-feedback band-pass, equal capacitors'), T(MFB, X.mfb_f0, rel=5e-3)),
    R('BW = 1/(pi*R_2*C)', ('cùng mạch MFB', 'same MFB circuit'), T(MFB, X.mfb_bw, rel=2e-2)),
])
WN = {'R': 10e3, 'C': 16e-9}
card(2, 'osc', 'm07', ('Dao động: Barkhausen, Wien, dịch pha', 'Oscillation: Barkhausen, Wien, phase shift'), ['m04-oscillation', 'm07-barkhausen', 'm07-wien', 'm07-phase-shift'], [
    R('A_v*B = 1 ,  φ = 0°', ('điều kiện Barkhausen: hồi tiếp dương, pha vòng 0° (360°)', 'Barkhausen: positive feedback, loop phase 0° (360°)'), check='oscillation'),
    R('f_r = 1/(2*pi*R*C)', ('Wien: R và C bằng nhau', 'Wien: equal R and equal C'), T(WN, X.wien_peak, rel=1e-3)),
    R('B = 1/3', ('Wien tại f_r, lệch pha 0°', 'Wien at f_r, zero phase'), T(WN, X.wien_B, rel=1e-6)),
    R('A_v = 1/B = 3', ('R_f = 2·R_i (hơn một chút để khởi động)', 'R_f = 2·R_i (a little more to start)'), [T({**WN, 'B': 1 / 3}, X.wien_gain_needed, part=2, rel=1e-6), T({**WN, 'B': 1 / 3}, X.wien_gain_needed, part=1, rel=1e-6)]),
    R('f_r = 1/(2*pi*sqrt(6)*R*C)', ('dịch pha, ba khâu RC giống nhau', 'phase shift, three identical RC sections'), T({'R': 10e3, 'C': 10e-9}, X.phase_shift_f, rel=1e-9)),
    R('B = 1/29', ('→ A_v ≥ 29, tức R_f = 29·R_i', '→ A_v ≥ 29, i.e. R_f = 29·R_i'), T({'R': 10e3, 'C': 10e-9}, X.phase_shift_B, rel=1e-6)),
])
M555 = {'R_1': 1e3, 'R_2': 10e3, 'C': 0.1e-6}
card(2, '555', 'm07', ('IC 555', '555 timer'), ['m07-555-astable', 'm07-555-monostable'], [
    R('f = 1.44/((R_1 + 2*R_2)*C)', ('phi ổn', 'astable'), T(M555, X.m555('f'), rel=5e-3), ev=[(BF, r'Equation 16–12')]),
    R('duty = (R_1 + R_2)/(R_1 + 2*R_2)', ('luôn > 50 % ở mạch cơ bản', 'always > 50 % in the basic circuit'), T(M555, X.m555('duty'), rel=5e-3)),
    R('t_H = 0.693*(R_1 + R_2)*C', ('mức cao (ln 2; ngưỡng ⅓ và ⅔ V_CC)', 'high time (ln 2; ⅓ and ⅔ V_CC thresholds)'), T(M555, X.m555('tH'), rel=5e-3)),
    R('t_L = 0.693*R_2*C', ('mức thấp', 'low time'), T(M555, X.m555('tL'), rel=5e-3)),
    R('t_W = 1.1*R*C', ('đơn ổn: độ rộng xung (ln 3 ≈ 1,0986)', 'monostable: pulse width (ln 3 ≈ 1.0986)'), T({'R': 10e3, 'C': 10e-6}, X.mono_width, rel=2e-3)),
])
card(2, 'reg', 'm08', ('Ổn áp tuyến tính', 'Linear regulators'), ['m08-regulation', 'm08-series', 'm08-ic-regulators', 'm08-heat'], [
    R('Line = ΔV_OUT/ΔV_IN*100', ('theo %, hoặc %/V', 'in %, or %/V'), ev=[(BF, r'Equation 17–1')]),
    R('Load = (V_NL - V_FL)/V_FL*100', ('theo %; mẫu số là V_FL (đầy tải)', 'in %; the denominator is V_FL (full load)'), T({'V_NL': 5.05, 'V_FL': 5.00}, 1.0, rel=1e-9), ev=[(BF, r'Equation 17–3')]),
    R('V_OUT = (1 + R_2/R_3)*V_REF', ('ổn áp nối tiếp', 'series regulator'), T({'R_2': 5.6e3, 'R_3': 2.2e3, 'V_REF': 2.4}, X.series_vout, rel=1e-6), ev=[(BF, r'Equation 17–5')]),
    R('V_OUT = V_REF*(1 + R_2/R_1) + I_ADJ*R_2', ('LM317, V_REF = 1,25 V', 'LM317, V_REF = 1.25 V'), T({'V_REF': 1.25, 'R_1': 240.0, 'R_2': 1.68e3, 'I_ADJ': 50e-6}, X.lm317_vout, rel=1e-9), ev=[(BF, r'Equation 17–9')]),
    R('I_{L(max)} = 0.7/R_4', ('hạn dòng: V_BE ≈ 0,7 V trên R_4', 'current limit: V_BE ≈ 0.7 V across R_4'), ev=[(BF, r'Equation 17–6')]),
    R('P_D = (V_IN - V_OUT)*I_L', ('công suất toả nhiệt ở phần tử điều chỉnh', 'dissipated in the pass element'), T({'V_IN': 12.0, 'V_OUT': 5.0, 'I_L': 0.5}, X.power_loss, rel=1e-9)),
    R('η = V_OUT/V_IN', ('hiệu suất ổn áp tuyến tính (bỏ qua dòng tĩnh)', 'linear-regulator efficiency (quiescent current ignored)'), T({'V_IN': 12.0, 'V_OUT': 5.0, 'I_L': 0.5}, X.efficiency, rel=1e-9)),
])
card(2, 'ia', 'm05', ('Khuếch đại đo lường', 'Instrumentation amplifier'), 'm05-instrumentation', [
    R('A_v = 1 + 2*R/R_G', ('R: hai điện trở hồi tiếp bằng nhau của tầng vào', 'R: the two equal feedback resistors of the input stage'), T({'R': 100e3, 'R_G': 1e3}, X.ia_gain, rel=1e-9)),
    R('R_G = 2*R/(A_v - 1)', ('chọn R_G cho độ lợi mong muốn', 'pick R_G for the wanted gain'), T({'R': 100e3, 'A_v': 1001.0}, X.ia_rg, rel=1e-9)),
    R('G = 1 + 50.5e3/R_G', ('AD622 (R_G tính bằng Ω)', 'AD622 (R_G in Ω)'), T({'R_G': 1e3, 'R': 25.25e3}, X.ia_gain, rel=1e-9), ev=[(BF, r'50\.5 kΩ'), (BF, r'AD622')]),
])
card(2, 'adc', 'm05', ('ADC và DAC', 'ADC and DAC'), 'm05-adc-dac', [
    R('LSB = V_FS/2^n', ('n bit; 1 LSB = một bước mã', 'n bits; 1 LSB = one code step'), T({'V_FS': 5.0, 'n': 10}, X.lsb_by_bisection, rel=1e-6)),
    R('V = (N ± ½)*LSB', ('khoảng điện áp của mã N; sai số lượng tử ±½ LSB', 'voltage span of code N; quantisation error ±½ LSB'), check='adcdac'),
    R('T_conv = n/f_C', ('SAR: n chu kỳ xung nhịp', 'SAR: n clock cycles'), check='adcdac'),
])
card(2, 'cmos', 'm01', ('Họ logic và bộ đảo CMOS', 'Logic families and the CMOS inverter'), ['m01-families', 'm01-cmos'], [
    R('NM_H = V_OH - V_IH', ('biên nhiễu mức cao', 'high noise margin')),
    R('NM_L = V_IL - V_OL', ('biên nhiễu mức thấp', 'low noise margin')),
    R('V_SP = (V_DD + V_TP + V_TN*sqrt(K_R))/(1 + sqrt(K_R))', ('ngưỡng chuyển; K_R = K_n/K_p; V_TP < 0', 'switching threshold; K_R = K_n/K_p; V_TP < 0'),
      T({'V_DD': 5.0, 'V_TN': 1.0, 'V_TP': -1.0, 'K_n': 200e-6, 'K_p': 100e-6, 'K_R': 2.0}, X.vsp_exact, rel=1e-9)),
    R('P = C*V^2*f', ('công suất động của tải điện dung', 'dynamic power of a capacitive load'), T({'C': 1e-12, 'V': 3.3, 'f': 100e6}, X.cap_energy, rel=2e-3)),
    R('PDP = P*τ_p', ('τ_p = (t_PHL + t_PLH)/2', 'τ_p = (t_PHL + t_PLH)/2')),
])

# =============================================================== SHEET 3: good to know
card(3, 'classes', 'm04', ('Lớp khuếch đại và đẩy kéo', 'Amplifier classes and push-pull'), ['m04-classes', 'm04-push-pull', 'm04-cascade', 'm04-feedback'], [
    R('η_max = pi/4 ≈ 0.785', ('lớp B đẩy kéo ≈ 79 % (lớp AB thấp hơn chút)', 'class B push-pull ≈ 79 % (class AB slightly lower)'), T({}, X.class_b_eff, rel=1e-6)),
    R('I_{c(sat)} = V_CC/R_L', ('dòng đỉnh qua tải', 'peak load current')),
    R('P_D = duty*V_{ce(sat)}*I_{c(sat)}', ('lớp C: dẫn ngắn nên toả nhiệt ít', 'class C: conducts briefly, little heat')),
    R('A_cl = A/(1 + A*B) → 1/B', ('hồi tiếp âm: mạng hồi tiếp đặt độ lợi', 'negative feedback: the network sets the gain'), check='feedback'),
])
card(3, 'logamp', 'm05', ('Log, antilog, V↔I, OTA', 'Log, antilog, V↔I, OTA'), ['m05-log', 'm05-v-i', 'm05-ota', 'm05-isolation', 'm05-peak'], [
    R('V_out = -0.025*ln(V_in/(R*I_R))', ('log: dùng ln, không phải log₁₀; V_in ≫ R·I_R', 'log: use ln, not log₁₀; V_in ≫ R·I_R'), T({'V_in': 1.0, 'R': 10e3, 'I_R': 2e-9}, X.log_amp, rel=1e-3)),
    R('V_out = -R*I_R*exp(-V_in/0.025)', ('mạch antilog', 'antilog circuit'), T({'V_in': -0.3, 'R': 10e3, 'I_R': 2e-9}, X.antilog_amp, rel=1e-4)),
    R('I_L = V_in/R_1', ('V→I: dòng tải không phụ thuộc R_L', 'V→I: load current independent of R_L'), T({'V_in': 5.0, 'R_1': 10e3, 'R_L': 1e3}, X.v_to_i, rel=1e-6)),
    R('V_out = -I_in*R_f', ('I→V', 'I→V'), T({'I_in': 50e-6, 'R_f': 22e3}, X.i_to_v, rel=1e-6)),
    R('I_out = g_m*V_in', ('OTA: A_v = g_m·R_L, g_m = K·I_BIAS (siemens)', 'OTA: A_v = g_m·R_L, g_m = K·I_BIAS (siemens)'), check='ota'),
    R('A_tot = A_1*A_2', ('khuếch đại cách ly: tích hai tầng', 'isolation amp: product of the two stages'), check='isolation'),
])
card(3, 'lc', 'm07', ('LC, tinh thể và dao động thư giãn', 'LC, crystal and relaxation oscillators'), ['m07-lc', 'm07-relaxation'], [
    R('f_r = 1/(2*pi*sqrt(L*C_T))', ('Colpitts', 'Colpitts'), T({'L': 1e-3, 'C_1': 100e-12, 'C_2': 100e-12, 'C_T': 50e-12}, X.colpitts_f, rel=1e-9)),
    R('C_T = C_1*C_2/(C_1 + C_2)', ('hai tụ nối tiếp', 'two capacitors in series'), T({'C_1': 100e-12, 'C_2': 220e-12}, X.colpitts_ct, rel=1e-9)),
    R('A_v = C_1/C_2', ('B = C_2/C_1; khởi động: A_v > C_1/C_2', 'B = C_2/C_1; start-up: A_v > C_1/C_2'), T({'C_1': 100e-12, 'C_2': 200e-12, 'L': 1e-3}, X.colpitts_av, rel=1e-9)),
    R('f_r = 1/(2*pi*sqrt(L_T*C))', ('Hartley', 'Hartley'), T({'L_1': 1e-3, 'L_2': 2e-3, 'L_T': 3e-3, 'C': 100e-12}, X.hartley_f, rel=1e-9)),
    R('L_T = L_1 + L_2', ('bỏ qua hỗ cảm', 'mutual inductance neglected'), T({'L_1': 1e-3, 'L_2': 2e-3}, X.hartley_lt, rel=1e-9)),
    R('f = 1/(2*R*C*ln((1 + B)/(1 - B)))', ('thư giãn; B = R_2/(R_1 + R_2)', 'relaxation; B = R_2/(R_1 + R_2)'), T({'R': 10e3, 'C': 10e-9, 'B': 0.5, 'R_1': 10e3, 'R_2': 10e3}, X.relax_f, rel=5e-3)),
])
card(3, 'limit', 'm08', ('Hạn dòng, shunt, điều chế xung', 'Current limit, shunt, switching'), ['m08-current-limit', 'm08-shunt', 'm08-switching'], [
    R('R_ext = 0.7/I_{REG(max)}', ('transistor ngoài mở rộng dòng của IC', 'external pass transistor extends the IC current'), ev=[(BF, r'Equation 17–6')]),
    R('P_{R4} = I_{L(max)}^2*R_4', ('công suất trên R_4', 'power in R_4'), T({'I_Lmax': 0.25, 'R_4': 2.8}, X.pow_res, rel=1e-9)),
    R('I_{L(max)} = V_IN/R_1', ('shunt, đầu ra bị ngắn mạch', 'shunt regulator, output shorted'), check='shunt'),
    R('V_OUT = duty*V_IN', ('giảm áp xung; duty = t_on/T', 'step-down switcher; duty = t_on/T'), T({'duty': 0.4, 'V_IN': 24.0, 't_on': 40e-6}, X.pwm_avg, rel=1e-3)),
    R('η = P_OUT/P_IN', ('ổn áp xung hiệu suất cao hơn ổn áp tuyến tính', 'a switcher is more efficient than a linear regulator'), check='switching'),
])
card(3, 'opamp', 'm02', ('Op-amp lý tưởng và giá trị điển hình', 'Ideal op-amp and typical values'), 'm02-ideal-practical', [
    R('Z_in = ∞ ,  Z_out = 0 ,  A_ol = ∞', ('op-amp lý tưởng: không có dòng vào; V₊ = V₋ khi hồi tiếp âm', 'ideal op-amp: no input current; V₊ = V₋ with negative feedback'), check='idealmodel'),
    R('A_ol ≈ 10^5 … 2·10^5 ;  CMRR ≳ 90 dB', ('thực tế (bảng bài giảng); Z_in MΩ–GΩ, Z_out 10–100 Ω', 'practical (lecture table); Z_in MΩ–GΩ, Z_out 10–100 Ω'), ev=[(BF, r'200,000 \(106 dB\)')]),
])
card(3, 'digital', 'm01', ('Nhị phân, cổng, bộ cộng, flip-flop', 'Binary, gates, adders, flip-flops'), ['m01-binary', 'm01-gates', 'm01-adders', 'm01-combinational', 'm01-flipflops', 'm01-opamp-logic'], [
    R('N = Σ b_i*2^i', ('n bit → 2^n giá trị (0 … 2^n − 1)', 'n bits → 2^n values (0 … 2^n − 1)'), check='binary'),
    R('BCD: 0000 … 1001 = 0 … 9', ('45₁₀ = 0100 0101 (BCD) = 101101₂', '45₁₀ = 0100 0101 (BCD) = 101101₂'),
      fn=lambda: (_must(format(45, 'b') == '101101' and ' '.join(format(int(d), '04b') for d in '45') == '0100 0101', 'BCD'))),
    R('¬(A·B) = Ā + B̄ ,  ¬(A+B) = Ā·B̄', ('định lý De Morgan', 'De Morgan'), fn=lambda: [_must((1 - (a & b)) == ((1 - a) | (1 - b)) and (1 - (a | b)) == ((1 - a) & (1 - b)), 'dm') for a, b in itertools.product((0, 1), repeat=2)]),
    R('A⊕B = A·B̄ + Ā·B', ('XOR: 1 khi hai ngõ vào khác nhau', 'XOR: 1 when the inputs differ'), fn=lambda: [_must((a ^ b) == ((a & (1 - b)) | ((1 - a) & b)) == int(a != b), 'xor') for a, b in itertools.product((0, 1), repeat=2)]),
    R('S = A⊕B⊕C_in ,  C_out = A·B + C_in·(A⊕B)', ('bộ cộng đầy đủ; nửa: S = A⊕B, C = A·B', 'full adder; half adder: S = A⊕B, C = A·B'),
      fn=lambda: [_must(a + b + c == 2 * ((a & b) | (c & (a ^ b))) + (a ^ b ^ c), 'fa') for a, b, c in itertools.product((0, 1), repeat=3)]),
    R('JK: Q⁺ = J·Q̄ + K̄·Q', ('J=K=0 giữ; 0-1 xoá; 1-0 đặt; 1-1 đảo', 'J=K=0 hold; 0-1 reset; 1-0 set; 1-1 toggle'),
      fn=lambda: [_must(((j & (1 - q)) | ((1 - k) & q)) == {(0, 0): q, (0, 1): 0, (1, 0): 1, (1, 1): 1 - q}[(j, k)], 'jk') for j, k, q in itertools.product((0, 1), repeat=3)]),
    R('D: Q⁺ = D ;  T: Q⁺ = T⊕Q', ('T = 1 thì đảo; RS: S = R = 1 là tổ hợp cấm', 'T = 1 toggles; RS: S = R = 1 is forbidden'), fn=lambda: [_must((t ^ q) == (1 - q if t else q), 'T') for t, q in itertools.product((0, 1), repeat=2)]),
    R('n → 2^n', ('bộ giải mã n ngõ vào → 2^n ngõ ra', 'decoder: n inputs → 2^n outputs'), check='comb'),
])

# =============================================================== SHEET 4: few numbers
card(3, 'pcb', 'm09', ('PCB và ESD', 'PCB and ESD'), ['m09-trace', 'm09-esd-physics', 'm09-esd-protection', 'm09-pcb-construction', 'm09-mounting', 'm09-vias'], [
    R('R = ρ*L/(w*t)', ('vệt đồng: ρ là điện trở suất của đồng (tra bảng)', 'copper trace: ρ is the resistivity of copper (look it up)'), T({'ρ': 1.0e-8, 'L': 0.10, 'w': 0.25e-3, 't': 35e-6}, X.parallel_slices, rel=1e-9)),
    R('V_{ESD}: BJT 380–7 000 V ;  CMOS 250–3 000 V ;  EPROM ≥ 100 V', ('độ nhạy tĩnh điện của linh kiện (EASA M04)', 'static sensitivity of components (EASA M04)'),
      ev=[(EASA, r'380 to 7 000 volts'), (EASA, r'250 volts and 3 000 volts'), (EASA, r'as low as 100 volts')], check='esdtable'),
    R('MIL-STD-1686C: Class I 100–1 000 V ;  Class II 1 001–4 000 V', ('hai lớp linh kiện nhạy ESD', 'two classes of ESD-sensitive items'), ev=[(EASA, r'for 100 to 1 000\s*volts and Class II for 1 001 to 4 000')]),
])
card(3, 'servo', 'm10', ('Servo, synchro, LVDT, resolver, PWM', 'Servo, synchro, LVDT, resolver, PWM'), ['m10-servo-loop', 'm10-lvdt', 'm10-synchro', 'm10-control-synchro', 'm10-resolver', 'm10-stability', 'm10-pwm'], [
    R('error = θ_desired - θ_actual', ('servo dừng khi điểm cộng = 0', 'the servo stops when the summing point is 0'), check='servoloop'),
    R('V_out = V_S1 - V_S2', ('LVDT: biên độ ∝ độ dịch, pha cho chiều', 'LVDT: amplitude ∝ displacement, phase gives direction'), check='lvdt'),
    R('V_S1 ∝ sin θ ,  V_S2 ∝ cos θ', ('resolver: hai cuộn lệch 90°', 'resolver: two windings 90° apart'), check='resolver'),
    R('V_err ∝ sin(Δθ) ≈ Δθ', ('synchro điều khiển (CX–CT): nhỏ thì tuyến tính', 'control synchro (CX–CT): linear for small angles'), check='controlsynchro'),
    R('V_Smax = 115/2.2 ≈ 52', ('rôto 115 V, giảm áp 2,2:1 → ≈ 52 V trên một cuộn stato', 'rotor 115 V, 2.2:1 step-down → ≈ 52 V per stator coil'), T({}, lambda v: 115 / 2.2, rel=1e-9), ev=[(SERVO, r'2\.2:1 stepdown'), (SERVO, r'stator coil is 52 volts')]),
    R('V_avg = duty*V_high', ('PWM: duty = t_H/T', 'PWM: duty = t_H/T'), T({'duty': 0.4, 'V_high': 12.0, 'V_IN': 12.0, 't_on': 40e-6}, X.pwm_avg, rel=1e-3)),
])


# =============================================================== database rows from the lecture notebook photos (tier 4: printed by the tiles of the page)
card(4, 'x_diff', 'm03', ('Khuếch đại vi sai (trừ)', 'Difference amplifier'), 'm03-summing', [
    R('V_out = (1 + R_2/R_1)*R_4/(R_3 + R_4)*V_2 - (R_2/R_1)*V_1', ('xếp chồng: V₁ đảo, V₂ không đảo', 'superposition: V₁ inverting, V₂ noninverting'), T({'R_1': 10e3, 'R_2': 22e3, 'R_3': 10e3, 'R_4': 22e3, 'V_1': 1.0, 'V_2': 1.5}, X.diff_amp, rel=1e-6)),
    R('V_out = (R_2/R_1)*(V_2 - V_1)', ('cân bằng R₂/R₁ = R₄/R₃', 'balanced: R₂/R₁ = R₄/R₃'), T({'R_1': 1.5e3, 'R_2': 12e3, 'V_1': 0.3, 'V_2': 0.7}, lambda v: X.diff_amp(dict(v, R_3=v['R_1'], R_4=v['R_2'])), rel=1e-6)),
])
card(4, 'x_sumni', 'm03', ('Cộng không đảo', 'Noninverting summer'), 'm03-summing', [
    R('V_out = (1 + R_f/R)*(V_1/R_1 + V_2/R_2 + V_3/R_3)/(1/R_1 + 1/R_2 + 1/R_3)', ('V₊ là trung bình trọng số 1/R_k, rồi khuếch đại 1 + R_f/R', 'V₊ is the 1/R_k-weighted mean, then amplified by 1 + R_f/R'),
      T({'R_1': 10e3, 'R_2': 20e3, 'R_3': 40e3, 'V_1': 1.0, 'V_2': 2.0, 'V_3': 3.0, 'R': 10e3, 'R_f': 20e3}, X.summer_noninv, rel=1e-6)),
])
card(4, 'x_ia', 'm05', ('Khuếch đại đo lường: toàn mạch', 'Instrumentation amplifier: full circuit'), 'm05-instrumentation', [
    R('V_out = (R_4/R_3)*(1 + 2*R_2/R_1)*(V_2 - V_1)', ('tầng vào đưa 1 + 2R₂/R₁, tầng ra đưa R₄/R₃', 'input stage gives 1 + 2R₂/R₁, output stage R₄/R₃'),
      T({'R_1': 1e3, 'R_2': 49.5e3, 'R_3': 10e3, 'R_4': 30e3, 'V_1': 0.2, 'V_2': 0.195}, X.ia_full, rel=1e-6)),
])
card(4, 'x_tf', 'm03', ('Tích phân, thông thấp/cao chủ động', 'Integrator, active low-pass/high-pass'), ['m03-integrator', 'm06-poles'], [
    R('abs(G) = 1/(2*pi*f*R*C)', ('tích phân: |G| = 1/(ωRC), pha +90° mọi tần số', 'integrator: |G| = 1/(ωRC), phase +90° at every frequency'), T({'f': 100.0, 'R': 10e3, 'C': 0.1e-6}, X.integrator_gain, expr='1/(2*pi*f*R*C)', rel=1e-9)),
    R('X_C = 1/(2*pi*f*C)', ('dung kháng; Z_C = 1/(jωC)', 'capacitive reactance; Z_C = 1/(jωC)'), T({'f': 200 / (2 * math.pi), 'C': 2e-6}, X.xc, rel=1e-9)),
    R('f_{c(LP)} = 1/(2*pi*R_f*C)', ('thông thấp đảo (C song song R_f), độ lợi R_f/R', 'inverting low-pass (C across R_f), gain R_f/R'), T({'R_f': 10e3, 'R': 5e3, 'C': 1e-6}, X.lp_active_fc, rel=1e-6)),
    R('f_{c(HP)} = 1/(2*pi*R*C)', ('thông cao đảo (C nối tiếp R ở ngõ vào)', 'inverting high-pass (C in series with R at the input)'), T({'R_f': 10e3, 'R': 10e3, 'C': 1e-6}, X.hp_active_fc, rel=1e-6)),
    R('G_0 = R_f/R', ('độ lợi dải thông của lọc bậc 1', 'passband gain of the first-order filter'), T({'R_f': 10e3, 'R': 5e3}, X.lp_active_gain, rel=1e-9)),
])
card(4, 'x_tia', 'm05', ('Chuyển dòng thành áp (TIA)', 'Current-to-voltage (TIA)'), 'm05-v-i', [
    R('V_out = -I_in*R_2*(1 + R/R_2 + R/R_1)', ('TIA mạng chữ T: R vào, R₁ xuống đất, R₂ về ngõ ra', 'T-network TIA: R in, R₁ to ground, R₂ to the output'), T({'R': 10e3, 'R_1': 5e3, 'R_2': 20e3, 'I_in': 1e-6}, X.tia_t, rel=1e-6)),
])
card(4, 'x_cmp', 'm03', ('Comparator hữu hạn, Schmitt không đảo, tham chiếu', 'Finite-gain comparator, noninverting Schmitt, reference'), ['m03-comparator', 'm03-hysteresis'], [
    R('delta = V_sat/A', ('nửa bề rộng vùng tuyến tính ở ngõ vào (741: A = 200 000)', 'half-width of the linear zone at the input (741: A = 200,000)'), T({'V_sat': 13.0, 'A': 200000.0}, X.delta_lin, rel=1e-6)),
    R('V_TH = -V_L*R_1/R_2', ('Schmitt KHÔNG đảo: V_in qua R₁, hồi tiếp R₂', 'NONinverting Schmitt: V_in through R₁, feedback R₂'), T({'R_1': 10e3, 'R_2': 100e3, 'V_H': 12.0, 'V_L': -12.0}, X.ni_th, rel=2e-3)),
    R('V_TL = -V_H*R_1/R_2', ('ngưỡng dưới của Schmitt không đảo', 'lower threshold of the noninverting Schmitt'), T({'R_1': 10e3, 'R_2': 100e3, 'V_H': 12.0, 'V_L': -12.0}, X.ni_tl, rel=2e-3)),
    R('V_t = -R_1/R_2*V_ref', ('comparator có V_ref: ngưỡng chuyển của V_in', 'comparator with V_ref: switching level of V_in'), T({'R_1': 10e3, 'R_2': 40e3, 'V_ref': 3.0}, X.ref_comp_threshold, rel=1e-6)),
])
card(4, 'x_rc', 'm07', ('Nạp tụ RC và dao động thư giãn', 'RC charging and the relaxation oscillator'), 'm07-relaxation', [
    R('v_C(t) = V_s + (v_0 - V_s)*exp(-t/(R*C))', ('τ = RC; sau 1τ còn 37 % khoảng cách tới V_s', 'τ = RC; after 1τ, 37 % of the gap to V_s is left'), T({'R': 10e3, 'C': 1e-6, 'V_s': 5.0, 'v_0': -2.5, 't': 0.02}, X.rc_step, part=1, rel=1e-4)),
    R('t_1 = R_f*C*ln(3)', ('R₁ = R₂: V_ref = ±V_H/2, tụ chạy từ V_L/2 tới V_H/2', 'R₁ = R₂: V_ref = ±V_H/2, the capacitor runs from V_L/2 to V_H/2'), T({'V_H': 5.0, 'V_L': -5.0, 'R_f': 10e3, 'C': 10e-9}, X.relax_t1, rel=1e-3)),
])
card(4, 'x_lin', 'm03', ('Vùng tuyến tính của bộ cộng đảo', 'Linear region of the inverting summer'), 'm03-summing', [
    R('V_2 = -(V_out + R_f*V_1/R_1)*R_2/R_f', ('giải ngược V₂ từ giới hạn của V_out (|V_out| ≤ V_sat)', 'solve V₂ back from a limit of V_out (|V_out| ≤ V_sat)'), T({'R_1': 100e3, 'R_2': 150e3, 'R_f': 300e3, 'V_1': 1.0, 'V_out': 15.0}, X.lin_limit, rel=1e-6)),
])

# ---------------------------------------------------------------- helpers used by row tests
def _must(c, m):
    if not c: raise AssertionError(m)
def nums_equal(src, ref, rel=2e-3):
    """the decimals printed in a row (subscripts removed) must equal the values computed from the poles, in order"""
    import re
    s = re.sub(r'_\{[^}]*\}|_[A-Za-z0-9]+', '', src); got = [float(x) for x in re.findall(r'\d+\.\d+', s)]
    _must(len(got) == len(ref) and all(abs(a - b) <= max(rel * abs(b), 6e-4) for a, b in zip(got, ref)), (got, ref))
