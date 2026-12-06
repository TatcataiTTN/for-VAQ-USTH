"""Tiles of the two-page cheat sheet.  A tile = title + figure(s) + the few formulas that matter + one tip/trap.
Every printed formula is looked up by its exact text in the verified database (items.py); a formula that is not there stops the build.
Page 1 = the op-amp core (most important); page 2 = filters, oscillators, power, converters, digital, servo (less central)."""
import itertools
import items, figs
DB = {r['src']: r for c in items.CARDS for r in c['rows']}
USED = []
def F(*srcs):
    for s in srcs:
        if s not in DB: raise KeyError('formula not in the verified database: ' + s)
        USED.append(s)
    return list(srcs)

PAGES = {
    1: dict(vi=('Phải thuộc', 'Mạch op-amp: tính độ lợi, ngõ ra và giới hạn'), en=('Must know', 'Op-amp circuits: gain, output and limits')),
    2: dict(vi=('Cần biết thêm', 'Lọc, dao động, 555, ổn áp, ADC/DAC, CMOS, lớp khuếch đại, servo'), en=('Good to know', 'Filters, oscillators, 555, regulators, ADC/DAC, CMOS, classes, servo')),
}

def T(page, tid, span, mod, title, fig=None, fx=(), tip=None, trap=None, extra=None):
    return dict(page=page, id=tid, span=span, mod=mod, title=title, fig=fig, fx=list(fx), tip=tip, trap=trap, extra=extra, fw=0.8, rows=1)

def logic_table():
    rows = ''
    for a, b in itertools.product((0, 1), repeat=2):
        rows += f'<tr><td>{a}</td><td>{b}</td><td>{a & b}</td><td>{a | b}</td><td>{1 - (a & b)}</td><td>{1 - (a | b)}</td><td>{a ^ b}</td></tr>'
    return '<table class="lt"><tr><th>A</th><th>B</th><th>AND</th><th>OR</th><th>NAND</th><th>NOR</th><th>XOR</th></tr>' + rows + '</table>'
def jk_table(vi):
    rows = ''
    for j, k in itertools.product((0, 1), repeat=2):
        rows += f'<tr><td>{j}</td><td>{k}</td><td>' + {(0, 0): ('giữ' if vi else 'hold'), (0, 1): ('xoá (0)' if vi else 'reset (0)'), (1, 0): ('đặt (1)' if vi else 'set (1)'), (1, 1): ('đảo' if vi else 'toggle')}[(j, k)] + '</td></tr>'
    return '<table class="lt"><tr><th>J</th><th>K</th><th>Q⁺</th></tr>' + rows + '</table>'

TILES = [
 # ============================================================ PAGE 1
 T(1, 'basic', 6, 'm02', ('Ba mạch cơ bản: đảo, không đảo, lặp', 'Three basic circuits: inverting, noninverting, follower'), figs.fig_basic,
   F('A_{cl(I)} = -R_f/R_i', 'A_{cl(NI)} = 1 + R_f/R_i', 'A_{cl(VF)} = 1', 'B = R_i/(R_i + R_f)', 'A_cl = A_ol/(1 + B*A_ol)', 'Z_{in(NI)} = (1 + B*A_ol)*Z_in', 'Z_{out(cl)} = Z_o/(1 + B*A_ol)', 'R_c = R_i*R_f/(R_i + R_f)', 'A_v(dB) = 20*log10(A_v)', 'A_p(dB) = 10*log10(A_p)', 'dB_tot = dB_1 + dB_2 + … + dB_n'),
   tip=('Hai quy tắc vàng: ① không có dòng vào ngõ op-amp; ② có hồi tiếp âm thì V₊ = V₋ (mạch đảo: V₋ ≈ 0, “đất ảo”). Hồi tiếp âm làm Z_in tăng, Z_out giảm đúng hệ số 1 + B·A_ol; R_c ở ngõ (+) triệt sai số dòng phân cực.', 'Two golden rules: ① no current enters the inputs; ② with negative feedback V₊ = V₋ (inverting: V₋ ≈ 0, a “virtual ground”). Negative feedback raises Z_in and lowers Z_out by exactly 1 + B·A_ol; R_c at (+) cancels the bias-current error.'),
   trap=('Không đảo luôn ≥ 1. dB: 20·log₁₀ cho điện áp/dòng, 10·log₁₀ cho công suất; ghép tầng thì cộng dB.', 'Noninverting is always ≥ 1. dB: 20·log₁₀ for voltage/current, 10·log₁₀ for power; cascades add in dB.')),
 T(1, 'sum', 2, 'm03', ('Cộng', 'Summing'), figs.fig_summing,
   F('V_OUT = -(R_f/R_1*V_1 + R_f/R_2*V_2 + R_f/R_3*V_3)', 'V_OUT = -(V_1 + V_2 + V_3 + V_4)/n', 'V_out = (1 + R_f/R)*(V_1/R_1 + V_2/R_2 + V_3/R_3)/(1/R_1 + 1/R_2 + 1/R_3)'),
   tip=('Trọng số mỗi ngõ = R_f/R_k (D/A: R_k = R_f/trọng số). Hình là cộng ĐẢO; công thức cuối là cộng KHÔNG đảo.', 'Weight of each input = R_f/R_k (D/A: R_k = R_f/weight). Drawn: INVERTING; the last formula is NONinverting.')),
 T(1, 'diff', 2, 'm03', ('Vi sai (trừ)', 'Difference (subtractor)'), figs.fig_diff,
   F('V_out = (1 + R_2/R_1)*R_4/(R_3 + R_4)*V_2 - (R_2/R_1)*V_1', 'V_out = (R_2/R_1)*(V_2 - V_1)'),
   tip=('Xếp chồng: V₁ qua mạch đảo, V₂ qua chia áp R₄/(R₃+R₄) rồi mạch không đảo. Cân bằng khi R₂/R₁ = R₄/R₃.', 'Superposition: V₁ via the inverting stage, V₂ via the divider R₄/(R₃+R₄) then the noninverting stage. Balanced if R₂/R₁ = R₄/R₃.')),
 T(1, 'integ', 6, 'm03', ('Tích phân và vi phân', 'Integrator and differentiator'), figs.fig_integ,
   F('ΔV_out/Δt = -V_in/(R_i*C)', 'V_out = -R_f*C*ΔV_in/Δt', 'abs(G) = 1/(2*pi*f*R*C)', 'X_C = 1/(2*pi*f*C)'),
   tip=('Tích phân: V_in hằng → dốc đều (vuông → tam giác), pha +90°. Vi phân: tam giác → vuông. Phasor: sin(ωt) = −j·biên độ; Z_C = 1/(jωC).', 'Integrator: constant V_in → straight ramp (square → triangle), +90° phase. Differentiator: triangle → square. Phasor: sin(ωt) = −j·amplitude; Z_C = 1/(jωC).'),
   trap=('Ngõ ra bão hoà dưới nguồn vài vôn; t chạm bão hoà = V_sat / độ dốc (bài giảng: V_sat ≈ nguồn − 2 V).', 'The output saturates a few volts below the supply; time to saturate = V_sat / slope (lecture: V_sat ≈ supply − 2 V).')),
 T(1, 'ia', 3, 'm05', ('Khuếch đại đo lường', 'Instrumentation amplifier'), figs.fig_ia,
   F('V_out = (R_4/R_3)*(1 + 2*R_2/R_1)*(V_2 - V_1)', 'A_v = 1 + 2*R/R_G', 'R_G = 2*R/(A_v - 1)'),
   tip=('Một điện trở R_G đặt độ lợi cho cả tầng vào; Z_in cực lớn, CMRR cao. AD622: G = 1 + 50,5 kΩ/R_G.', 'One resistor R_G sets the input-stage gain; huge Z_in, high CMRR. AD622: G = 1 + 50.5 kΩ/R_G.')),
 T(1, 'tia', 3, 'm05', ('Dòng ↔ áp', 'Current ↔ voltage'), figs.fig_tia,
   F('V_out = -I_in*R_f', 'V_out = -I_in*R_2*(1 + R/R_2 + R/R_1)', 'I_L = V_in/R_1'),
   tip=('I→V (TIA): ra = −dòng × R_f; mạng chữ T cho điện trở lớn mà không cần R_f khổng lồ. V→I: dòng tải = V_in/R₁, không phụ thuộc R_L.', 'I→V (TIA): output = −current × R_f; a T-network gives a large effective R without a huge R_f. V→I: load current = V_in/R₁, independent of R_L.')),
 T(1, 'cmp', 6, 'm03', ('Comparator và Schmitt trigger', 'Comparator and Schmitt trigger'), figs.fig_comparators,
   F('V_UTP = R_2/(R_1 + R_2)*V_max', 'V_HYS = V_UTP - V_LTP', 'V_TH = -V_L*R_1/R_2', 'V_t = -R_1/R_2*V_ref', 'delta = V_sat/A'),
   tip=('Comparator (vòng hở): ra ±V_sat theo dấu V₊ − V₋, vùng tuyến tính chỉ rộng V_sat/A. Schmitt = hồi tiếp dương, hai ngưỡng V_TL < V_TH: nhiễu nhỏ hơn V_HYS không làm ngõ ra nhảy (hình c, minh hoạ).', 'Comparator (open loop): output ±V_sat by the sign of V₊ − V₋, linear zone only V_sat/A wide. Schmitt = positive feedback, two thresholds V_TL < V_TH: noise below V_HYS does not flip the output (panel c, illustration).'),
   trap=('Nhãn R₁/R₂ khác nhau giữa các mạch (Floyd, kiểu đảo, kiểu không đảo): luôn vẽ mạch rồi viết V₊.', 'R₁/R₂ labels differ between circuits (Floyd, inverting, noninverting): always sketch the circuit and write V₊.')),
 T(1, 'limits', 2, 'm02', ('Giới hạn của op-amp thật', 'Limits of a real op-amp'), figs.fig_bode_opamp,
   F('f_{c(cl)} = f_{c(ol)}*(1 + B*A_{ol(mid)})', 'f_T = A_cl*f_{c(cl)}', 'f_max = SR/(2*pi*V_p)', 'CMRR(dB) = 20*log10(A_ol/A_cm)'),
   tip=('Độ lợi cao ⇒ băng thông hẹp: A_cl × f_c(cl) = f_T. Sin lớn còn bị giới hạn bởi slew rate.', 'More gain ⇒ less bandwidth: A_cl × f_c(cl) = f_T. Large sines are also limited by the slew rate.')),

 T(2, 'filters', 6, 'm06', ('Bộ lọc: đáp ứng biên độ', 'Filters: magnitude response'), figs.fig_filters,
   F('f_c = 1/(2*pi*R*C)', 'slope = -20*n', 'f_{c(LP)} = 1/(2*pi*R_f*C)', 'f_{c(HP)} = 1/(2*pi*R*C)', 'G_0 = R_f/R', 'f_0 = sqrt(f_c1*f_c2)', 'Q = f_0/BW', 'BW = 1/(pi*R_2*C)'),
   tip=('Mỗi cực: −3 dB tại f_c, −20 dB/decade; số cực cộng khi ghép tầng. Thông dải: f₀ = trung bình nhân hai tần số cắt, Q = f₀/BW.', 'Each pole: −3 dB at f_c, −20 dB/decade; poles add in cascades. Band-pass: f₀ = geometric mean of the two cutoffs, Q = f₀/BW.')),
 T(2, 'sk', 3, 'm06', ('Sallen-Key hai cực', 'Two-pole Sallen-Key'), figs.fig_sk,
   F('f_c = 1/(2*pi*sqrt(R_A*R_B*C_A*C_B))', 'DF = 2 - R_1/R_2', 'DF = 1.414 ⇒ R_1/R_2 = 0.586', 'DF = 1.848; 0.765 ⇒ R_1/R_2 = 0.152; 1.235', 'DF = 1.932; 1.414; 0.518 ⇒ R_1/R_2 = 0.068; 0.586; 1.482'),
   tip=('Butterworth phẳng nhất: lấy DF từng tầng theo bậc; độ lợi dải thông = 3 − DF.', 'Butterworth is the flattest: take each stage’s DF by order; passband gain = 3 − DF.')),
 T(2, 'osc', 3, 'm07', ('Dao động', 'Oscillators'), figs.fig_loop,
   F('A_v*B = 1 ,  φ = 0°', 'f_r = 1/(2*pi*R*C)', 'A_v = 1/B = 3', 'f_r = 1/(2*pi*sqrt(6)*R*C)', 'B = 1/29', 'f_r = 1/(2*pi*sqrt(L*C_T))', 'A_v = C_1/C_2', 'f = 1/(2*R*C*ln((1 + B)/(1 - B)))'),
   tip=('Cần hồi tiếp dương, A_v·B = 1, pha vòng 0°. Wien: B = 1/3 → R_f = 2R_i. Dịch pha: B = 1/29. Colpitts: B = C₂/C₁.', 'Needs positive feedback, A_v·B = 1, loop phase 0°. Wien: B = 1/3 → R_f = 2R_i. Phase shift: B = 1/29. Colpitts: B = C₂/C₁.'),
   trap=('Khởi động cần A_v lớn hơn giá trị tính một chút.', 'Start-up needs A_v a little above the computed value.')),
 T(2, 't555', 6, 'm07', ('IC 555 và nạp tụ RC', '555 timer and RC charging'), figs.fig_555,
   F('f = 1.44/((R_1 + 2*R_2)*C)', 'duty = (R_1 + R_2)/(R_1 + 2*R_2)', 't_H = 0.693*(R_1 + R_2)*C', 't_L = 0.693*R_2*C', 't_W = 1.1*R*C', 'v_C(t) = V_s + (v_0 - V_s)*exp(-t/(R*C))', 't_1 = R_f*C*ln(3)'),
   tip=('Tụ nạp qua R₁+R₂, xả qua R₂ giữa ⅓ và ⅔ V_CC nên duty luôn > 50 %. Đơn ổn: t_W = ln3·RC. Dao động thư giãn op-amp cùng luật RC: t₁ = R_f·C·ln3 (R₁ = R₂).', 'The capacitor charges via R₁+R₂, discharges via R₂ between ⅓ and ⅔ V_CC, so duty is always > 50 %. Monostable: t_W = ln3·RC. The op-amp relaxation oscillator follows the same RC law: t₁ = R_f·C·ln3 (R₁ = R₂).')),
 T(2, 'reg', 3, 'm08', ('Ổn áp', 'Regulators'), figs.fig_reg,
   F('V_OUT = (1 + R_2/R_3)*V_REF', 'V_OUT = V_REF*(1 + R_2/R_1) + I_ADJ*R_2', 'Load = (V_NL - V_FL)/V_FL*100', 'I_{L(max)} = 0.7/R_4', 'P_D = (V_IN - V_OUT)*I_L', 'η = V_OUT/V_IN', 'V_OUT = duty*V_IN'),
   tip=('Ổn áp nối tiếp = mạch không đảo của V_REF; LM317: 1,25 V trên R₁. Hạn dòng: 0,7 V trên R₄. Tuyến tính toả (V_IN − V_OUT)·I_L; xung hiệu suất cao hơn.', 'A series regulator is a noninverting amplifier of V_REF; LM317: 1.25 V across R₁. Current limit: 0.7 V across R₄. Linear dissipates (V_IN − V_OUT)·I_L; a switcher is more efficient.'),
   trap=('Load regulation chia cho V_FL (đầy tải), không phải V_NL.', 'Load regulation divides by V_FL (full load), not V_NL.')),
 T(2, 'adc', 2, 'm05', ('ADC và DAC', 'ADC and DAC'), figs.fig_adc,
   F('LSB = V_FS/2^n', 'V = (N ± ½)*LSB', 'T_conv = n/f_C'),
   tip=('n bit → 2ⁿ mã; sai số lượng tử ±½ LSB; SAR cần n xung nhịp.', 'n bits → 2ⁿ codes; quantisation error ±½ LSB; a SAR needs n clocks.')),
 T(2, 'cmos', 2, 'm01', ('Họ logic và CMOS', 'Logic families and CMOS'), figs.fig_cmos,
   F('NM_H = V_OH - V_IH', 'NM_L = V_IL - V_OL', 'V_SP = (V_DD + V_TP + V_TN*sqrt(K_R))/(1 + sqrt(K_R))', 'P = C*V^2*f'),
   tip=('CMOS: V_OH = V_DD, V_OL = 0. K_R = 1 và V_TN = −V_TP cho V_SP = V_DD/2.', 'CMOS: V_OH = V_DD, V_OL = 0. K_R = 1 and V_TN = −V_TP give V_SP = V_DD/2.')),
 T(2, 'classes', 2, 'm04', ('Lớp khuếch đại', 'Amplifier classes'), figs.fig_classes,
   F('η_max = pi/4 ≈ 0.785', 'I_{c(sat)} = V_CC/R_L', 'P_D = duty*V_{ce(sat)}*I_{c(sat)}'),
   tip=('Góc dẫn: A 360°, AB 180–360°, B 180°, C < 180°; B đẩy kéo ≤ 79 %.', 'Conduction angle: A 360°, AB 180–360°, B 180°, C < 180°; push-pull B ≤ 79 %.')),
 T(2, 'servo', 3, 'm10', ('Servo, synchro, LVDT, resolver, PWM', 'Servo, synchro, LVDT, resolver, PWM'), figs.fig_servo,
   F('error = θ_desired - θ_actual', 'V_out = V_S1 - V_S2', 'V_S1 ∝ sin θ ,  V_S2 ∝ cos θ', 'V_err ∝ sin(Δθ) ≈ Δθ', 'V_Smax = 115/2.2 ≈ 52', 'V_avg = duty*V_high'),
   tip=('Servo kín quay đến khi sai số = 0. LVDT: biên độ ∝ độ dịch, pha cho chiều. Synchro: ba điện áp stato lệch 120°, đảo S₁–S₃ đảo chiều. PWM: V trung bình = duty × V_cao.', 'A closed servo turns until the error is 0. LVDT: amplitude ∝ displacement, phase gives direction. Synchro: three stator voltages 120° apart, swapping S₁–S₃ reverses direction. PWM: mean V = duty × V_high.'),
   extra=figs.fig_synchro),
 T(2, 'consts', 3, '≈', ('Hằng số nhớ nhanh', 'Constants worth remembering'), None,
   F('1/sqrt(2) ≈ 0.707', 'sqrt(2) ≈ 1.414', '1/(2*pi) ≈ 0.159', 'ln(2) ≈ 0.693', 'ln(3) ≈ 1.1', '1/ln(2) ≈ 1.44', 'pi/4 ≈ 0.785'),
   tip=('0,707 = −3 dB (biên độ ×0,707); 1,414 = DF Butterworth hai cực; 0,159 → f_c = 0,159/(R·C). 555: ln2 = 0,693 cho t_H, t_L; ln3 ≈ 1,1 cho t_W và t₁; 1/ln2 = 1,44 cho f. π/4: hiệu suất lớp B.', '0.707 = −3 dB (amplitude ×0.707); 1.414 = two-pole Butterworth DF; 0.159 → f_c = 0.159/(R·C). 555: ln2 = 0.693 for t_H, t_L; ln3 ≈ 1.1 for t_W and t₁; 1/ln2 = 1.44 for f. π/4: class-B efficiency.')),
 T(2, 'logic', 3, 'm01', ('Logic và flip-flop', 'Logic and flip-flops'), None,
   F('¬(A·B) = Ā + B̄ ,  ¬(A+B) = Ā·B̄', 'S = A⊕B⊕C_in ,  C_out = A·B + C_in·(A⊕B)', 'N = Σ b_i*2^i'),
   extra=lambda lang: logic_table() + jk_table(lang == 'vi'),
   tip=('De Morgan; bộ cộng đầy đủ; BCD dùng 0000…1001. RS: S = R = 1 cấm, JK khắc phục bằng đảo.', 'De Morgan; full adder; BCD uses 0000…1001. RS: S = R = 1 is forbidden, JK fixes it by toggling.')),
 T(2, 'pcb', 3, 'm09', ('PCB và ESD', 'PCB and ESD'), None,
   F('R = ρ*L/(w*t)', 'V_{ESD}: BJT 380–7 000 V ;  CMOS 250–3 000 V ;  EPROM ≥ 100 V', 'MIL-STD-1686C: Class I 100–1 000 V ;  Class II 1 001–4 000 V'),
   tip=('CMOS hỏng từ 250 V, EPROM từ 100 V; dây đeo cổ tay nối đất qua 1 MΩ. R vệt đồng ∝ chiều dài / tiết diện.', 'CMOS fails from 250 V, EPROM from 100 V; a wrist strap is grounded through 1 MΩ. Trace R ∝ length / cross-section.')),
]

# more ideas: formulas of the verified database that fit in the free room of a tile
EXTRA = {
 'basic': ['A_v = 10^(dB/20)', 'Z_{in(I)} = R_i'],
 'limits': ['f_T = A_{ol(mid)}*f_{c(ol)}', 'A_ol(f) = A_{ol(mid)}/sqrt(1 + (f/f_c)^2)', 'θ = -atan(f/f_c)', 'Δt = ΔV/SR', 'I_BIAS = (I_1 + I_2)/2', 'I_OS = abs(I_1 - I_2)'],
 'cmp': ['V_LTP = -R_2/(R_1 + R_2)*V_max', '|V_out| = V_Z + 0.7'],
 'ia': ['G = 1 + 50.5e3/R_G'],
 'sk': ['A_cl = 1 + R_1/R_2'],
 'filters': ['n_tot = n_1 + n_2 + …'],
 'osc': ['B = 1/3', 'C_T = C_1*C_2/(C_1 + C_2)', 'L_T = L_1 + L_2'],
 'reg': ['R_ext = 0.7/I_{REG(max)}', 'P_{R4} = I_{L(max)}^2*R_4'],
 'cmos': ['PDP = P*τ_p'],
 'classes': ['A_cl = A/(1 + A*B) → 1/B'],
 'logic': ['D: Q⁺ = D ;  T: Q⁺ = T⊕Q', 'BCD: 0000 … 1001 = 0 … 9', 'JK: Q⁺ = J·Q̄ + K̄·Q'],
}
for _t in TILES:
    _have = set(_t['fx'])
    _t['fx'] += F(*[x for x in EXTRA.get(_t['id'], []) if x not in _have])

# figure width as a fraction of the tile width at figure-scale 1 (the page script lowers it only if the sheet does not fit), rows spanned, order on the sheet
FW = dict(basic=.74, sum=1.0, diff=1.0, integ=.70, ia=1.0, tia=.72, limits=1.0, cmp=.78, filters=1.0, sk=.62, osc=.62, t555=1.0, reg=.96, adc=1.0, cmos=1.0, classes=1.0, servo=[1.0, .55], consts=1.0, logic=1.0, pcb=1.0)
ROWS = dict(logic=2)
ORDER = ['basic', 'sum', 'diff', 'limits', 'integ', 'ia', 'tia', 'cmp', 'filters', 'sk', 'osc', 't555', 'reg', 'servo', 'adc', 'cmos', 'classes', 'logic', 'pcb', 'consts']
SIDE = {'filters', 't555'}
for _t in TILES:
    _t['fw'] = FW.get(_t['id'], .8); _t['rows'] = ROWS.get(_t['id'], 1); _t['side'] = _t['id'] in SIDE
TILES.sort(key=lambda t: (t['page'], ORDER.index(t['id'])))
