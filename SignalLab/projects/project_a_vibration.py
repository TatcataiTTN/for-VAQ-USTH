# %% [markdown]
# # Project A - Simulated vibration analysis at a known shaft speed
# # Dự án A - Phân tích rung mô phỏng với tốc độ quay biết trước
#
# AE2.019 self-study sample project (SignalLab). **All data are simulated**; nothing here describes a real
# machine and no output may be used for maintenance or airworthiness decisions.
#
# Dự án mẫu tự học AE2.019 (SignalLab). **Mọi dữ liệu đều là mô phỏng**; không mô tả máy thật nào và không
# được dùng cho quyết định bảo dưỡng hay an toàn bay.
#
# **Question / Câu hỏi.** With the shaft speed known from a tachometer, how accurately can the frequency and
# amplitude of the components be read from a noisy sampled record, and when does the reading fail?
# Khi đã biết tốc độ trục từ cảm biến tốc độ, đọc tần số và biên độ các thành phần từ bản ghi có nhiễu
# chính xác đến đâu, và khi nào phép đọc hỏng?
#
# Run / Chạy: `python3 project_a_vibration.py` (NumPy and SciPy only; tested with NumPy 1.26.4, SciPy 1.13.1).
# Optional: `--json out.json` also writes every number to a file.

# %%
import json
import sys

import numpy as np
from scipy.interpolate import CubicSpline
from scipy.signal import fftconvolve, firwin

FS = 2048.0              # sampling rate of the acquisition, Hz
T_REC = 2.0              # record length, s  ->  N = 4096, bin spacing 0.5 Hz
OVERSAMPLE = 16          # the "analogue" signal is simulated at OVERSAMPLE*FS
F_ROT = 29.7             # shaft rotation frequency, Hz (1782 rpm), known from the tachometer
# (order, peak amplitude in mm/s): 1x and 2x are synchronous; 3.58x is a non-synchronous tone
COMPONENTS = {"1x": (1.0, 2.0), "2x": (2.0, 0.8), "3.58x": (3.58, 0.30)}
F_INTERF = FS - 4 * F_ROT    # 1929.2 Hz analogue interference: it folds exactly onto 4x
A_INTERF = 0.6
NOISE_SD = 0.5           # white sensor noise added to the samples, mm/s RMS
AA_TAPS, AA_CUT = 801, 800.0             # anti-alias low-pass: FIR, Hamming window
AA_FIR = firwin(AA_TAPS, AA_CUT, fs=FS * OVERSAMPLE)
HALF_BAND = 2.0          # a peak is searched within +/- HALF_BAND Hz of order*speed
DET_FACTOR = 4.0         # detection: peak > DET_FACTOR * median of the amplitude spectrum
SEED = 2019
N_MC = 500               # Monte-Carlo trials for the main comparison
N_MC_SWEEP = 200         # trials for each point of the sweeps

# %% [markdown]
# ## 1. Data model / Mô hình dữ liệu
# $x(t)=\sum_k A_k\cos(2\pi o_k\,\theta(t)+\varphi_k)+A_i\cos(2\pi f_i t+\varphi_i)$, where $\theta(t)$ is the
# shaft angle in revolutions. The sum passes (or does not pass) the anti-alias filter, is sampled at `FS`,
# and white noise is added. Phases are random and set by the seed.
# Pha ngẫu nhiên theo seed; tổng tín hiệu qua (hoặc không qua) bộ lọc chống chồng phổ rồi mới lấy mẫu.

# %%
def shaft_angle(t, f0, f1, T):
    """Shaft angle in revolutions for a speed that changes linearly from f0 to f1 Hz over T seconds."""
    return f0 * t + (f1 - f0) * t ** 2 / (2 * T)


def simulate(seed, T=T_REC, noise_sd=NOISE_SD, f0=F_ROT, f1=F_ROT, antialias=True):
    rng = np.random.default_rng(seed)
    n = int(round(T * FS))
    pad = AA_TAPS // 2
    t_hi = np.arange(-pad, (n - 1) * OVERSAMPLE + pad + 1) / (FS * OVERSAMPLE)
    theta = shaft_angle(t_hi, f0, f1, T)
    x = sum(a * np.cos(2 * np.pi * order * theta + rng.uniform(0, 2 * np.pi)) for order, a in COMPONENTS.values())
    x = x + A_INTERF * np.cos(2 * np.pi * F_INTERF * t_hi + rng.uniform(0, 2 * np.pi))
    x = fftconvolve(x, AA_FIR, mode="valid") if antialias else x[pad:-pad]
    t = np.arange(n) / FS
    y = x[::OVERSAMPLE] + rng.normal(0.0, noise_sd, n)
    return t, y

# %% [markdown]
# ## 2. Three estimators / Ba cách ước lượng
# * **Baseline** - rectangular window, take the largest FFT bin near `order * speed`.
# * **Hann + interpolation** - Hann window, parabola through the log magnitude of the three bins at the peak.
# * **Least squares at known frequencies** - fit cosine and sine at exactly 1x and 2x (only possible because
#   the speed is known; not used for 3.58x, whose frequency would not be known on a real machine).

# %%
def amplitude_spectrum(y, window="rect", fs=FS):
    """Single-sided peak-amplitude spectrum, corrected by the window's coherent gain."""
    n = len(y)
    w = np.ones(n) if window == "rect" else 0.5 - 0.5 * np.cos(2 * np.pi * np.arange(n) / n)
    mag = np.abs(np.fft.rfft(y * w)) * 2.0 / w.sum()
    mag[0] /= 2
    if n % 2 == 0:
        mag[-1] /= 2
    return np.fft.rfftfreq(n, 1 / fs), mag


def peak_bin(f, mag, f_expected, half=HALF_BAND):
    half = max(half, 1.01 * (f[1] - f[0]))
    band = np.flatnonzero(np.abs(f - f_expected) <= half)
    return int(band[np.argmax(mag[band])])


def est_baseline(y, f_expected, fs=FS):
    f, mag = amplitude_spectrum(y, "rect", fs)
    k = peak_bin(f, mag, f_expected)
    return float(f[k]), float(mag[k])


def est_hann(y, f_expected, fs=FS):
    f, mag = amplitude_spectrum(y, "hann", fs)
    k = peak_bin(f, mag, f_expected)
    a, b, c = np.log(mag[k - 1:k + 2])
    curve = a - 2 * b + c
    d = 0.0 if curve >= 0 else float(np.clip(0.5 * (a - c) / curve, -0.5, 0.5))
    return float(f[k] + d * (f[1] - f[0])), float(np.exp(b - 0.25 * (a - c) * d))


def est_ls(y, t, freqs):
    """Joint least-squares fit of a constant plus one cosine/sine pair per known frequency."""
    cols = [np.ones_like(t)]
    for f in freqs:
        cols += [np.cos(2 * np.pi * f * t), np.sin(2 * np.pi * f * t)]
    coef = np.linalg.lstsq(np.stack(cols, axis=1), y, rcond=None)[0]
    return [float(np.hypot(coef[1 + 2 * i], coef[2 + 2 * i])) for i in range(len(freqs))]


def detected(y, f_expected):
    f, mag = amplitude_spectrum(y, "hann")
    floor = np.median(mag[(f > 5) & (f < 700)])
    return bool(mag[peak_bin(f, mag, f_expected)] > DET_FACTOR * floor)

# %% [markdown]
# ## 3. Checks before trusting the code / Kiểm tra trước khi tin mã
# A bin-centred cosine must be read exactly, and the filter must pass the wanted tones and stop the
# interference. Cosine đúng tâm bin phải đọc đúng tuyệt đối; bộ lọc phải cho qua thành phần cần đo và chặn nhiễu.

# %%
def self_test():
    t = np.arange(1000) / 1000.0
    y = 2.0 * np.cos(2 * np.pi * 50 * t)
    f, a = est_baseline(y, 50.0, fs=1000.0)
    assert abs(f - 50) < 1e-9 and abs(a - 2) < 1e-9
    f, a = est_hann(y, 50.0, fs=1000.0)
    assert abs(f - 50) < 1e-6 and abs(a - 2) < 1e-6
    assert abs(est_ls(y, t, [50.0])[0] - 2) < 1e-9
    gain = lambda hz: abs(np.sum(AA_FIR * np.exp(-2j * np.pi * hz * np.arange(AA_TAPS) / (FS * OVERSAMPLE))))
    assert abs(gain(3.58 * F_ROT) - 1) < 0.01 and gain(F_INTERF) < 0.01
    return float(gain(3.58 * F_ROT)), float(gain(F_INTERF))

# %% [markdown]
# ## 4. Experiments / Các thí nghiệm

# %%
def true_values(f_rot=F_ROT):
    return {k: (o * f_rot, a) for k, (o, a) in COMPONENTS.items()}


def single_run():
    t, y = simulate(SEED)
    out = {}
    for name, (f_true, _) in true_values().items():
        out[name] = {"baseline": est_baseline(y, f_true), "hann": est_hann(y, f_true)}
    ls = est_ls(y, t, [F_ROT, 2 * F_ROT])
    out["1x"]["ls"], out["2x"]["ls"] = ls
    return out


def monte_carlo():
    """Same seeds for every method (paired comparison)."""
    tv = true_values()
    err = {(k, m): [] for k in tv for m in ("baseline", "hann")}
    err.update({(k, "ls"): [] for k in ("1x", "2x")})
    hit = {k: 0 for k in tv}
    false_alarm = 0
    for s in range(N_MC):
        t, y = simulate(SEED + s)
        for name, (f_true, a_true) in tv.items():
            for m, est in (("baseline", est_baseline), ("hann", est_hann)):
                f, a = est(y, f_true)
                err[name, m].append((f - f_true, (a - a_true) / a_true))
            hit[name] += detected(y, f_true)
        for name, a in zip(("1x", "2x"), est_ls(y, t, [F_ROT, 2 * F_ROT])):
            err[name, "ls"].append((0.0, (a - tv[name][1]) / tv[name][1]))
        false_alarm += detected(y, 4.6 * F_ROT)          # nothing exists at 4.6x
    table = {}
    for (name, m), e in err.items():
        e = np.array(e)
        table.setdefault(name, {})[m] = {
            "f_mae": None if m == "ls" else float(np.abs(e[:, 0]).mean()),
            "a_bias_pct": float(100 * e[:, 1].mean()),
            "a_mae_pct": float(100 * np.abs(e[:, 1]).mean()),
            "a_p95_pct": float(100 * np.percentile(np.abs(e[:, 1]), 95))}
    return {"table": table, "detection": {k: v / N_MC for k, v in hit.items()}, "false_alarm": false_alarm / N_MC}


def aliasing():
    """Failure case 1: sampling without the anti-alias filter creates a tone at 4x that the machine does not have."""
    f4 = 4 * F_ROT
    out = {}
    for key, aa in (("with_filter", True), ("no_filter", False)):
        _, y = simulate(SEED, antialias=aa)
        hits = sum(detected(simulate(SEED + s, antialias=aa)[1], f4) for s in range(N_MC_SWEEP))
        out[key] = {"amp_at_4x": est_hann(y, f4)[1], "detection_rate": hits / N_MC_SWEEP}
    return out


def angle_resample(t, y, f0, f1, T, per_rev=64):
    """Computed order tracking with an ideal shaft angle: resample y at equal angle steps."""
    t_fine = np.linspace(0, t[-1], 20 * len(t))
    theta_fine = shaft_angle(t_fine, f0, f1, T)
    revs = int(np.floor(theta_fine[-1]))
    theta_u = np.arange(revs * per_rev) / per_rev
    return theta_u, CubicSpline(t, y)(np.interp(theta_u, theta_fine, t_fine))


def speed_change(f1=31.2):
    """Failure case 2: the speed rises from F_ROT to f1 during the record."""
    mean_speed = (F_ROT + f1) / 2
    acc = {}
    for s in range(N_MC_SWEEP):
        t, y = simulate(SEED + s, f1=f1)
        theta_u, y_u = angle_resample(t, y, F_ROT, f1, T_REC)
        ls = est_ls(y, t, [mean_speed, 2 * mean_speed])
        for i, name in enumerate(("1x", "2x")):
            order, a_true = COMPONENTS[name]
            vals = {"baseline": est_baseline(y, order * mean_speed)[1], "hann": est_hann(y, order * mean_speed)[1],
                    "ls_mean_speed": ls[i],
                    # in the angle domain "fs" is samples per revolution and "frequency" is the order
                    "order_tracking": order_peak(y_u, order)}
            for m, a in vals.items():
                acc.setdefault(name, {}).setdefault(m, []).append(100 * abs(a - a_true) / a_true)
    return {"f1": f1, "a_mae_pct": {n: {m: float(np.mean(v)) for m, v in d.items()} for n, d in acc.items()}}


def order_peak(y_u, order, per_rev=64):
    f, mag = amplitude_spectrum(y_u, "hann", fs=per_rev)
    k = peak_bin(f, mag, order, half=0.07)
    a, b, c = np.log(mag[k - 1:k + 2])
    d = float(np.clip(0.5 * (a - c) / (a - 2 * b + c), -0.5, 0.5))
    return float(np.exp(b - 0.25 * (a - c) * d))


def record_length():
    """Failure case 3: a shorter record means wider bins and fewer averaged samples."""
    tv = true_values()
    rows = []
    for T in (0.25, 0.5, 1.0, 2.0, 4.0):
        acc = {(k, m): [] for k in tv for m in ("baseline", "hann")}
        for s in range(N_MC_SWEEP):
            _, y = simulate(SEED + s, T=T)
            for name, (f_true, a_true) in tv.items():
                for m, est in (("baseline", est_baseline), ("hann", est_hann)):
                    acc[name, m].append(100 * abs(est(y, f_true)[1] - a_true) / a_true)
        rows.append({"T": T, "df": 1 / T, **{"%s_%s" % k: float(np.mean(v)) for k, v in acc.items()}})
    return rows


def noise_sweep():
    """Failure case 4: the weak 3.58x tone sinks into the noise floor."""
    f3 = 3.58 * F_ROT
    return [{"noise_sd": sd, "detection_3p58x": sum(detected(simulate(SEED + s, noise_sd=sd)[1], f3)
                                                     for s in range(N_MC_SWEEP)) / N_MC_SWEEP}
            for sd in (0.5, 1.0, 2.0, 3.0, 4.0)]


def tachometer_error():
    """Sensitivity: least squares trusts the speed reading completely."""
    rows = []
    for pct in (0.0, 0.2, 0.5, 1.0):
        acc = {"1x": [], "2x": []}
        for s in range(N_MC_SWEEP):
            t, y = simulate(SEED + s)
            assumed = F_ROT * (1 + pct / 100)
            for name, a in zip(("1x", "2x"), est_ls(y, t, [assumed, 2 * assumed])):
                acc[name].append(100 * abs(a - COMPONENTS[name][1]) / COMPONENTS[name][1])
        rows.append({"speed_error_pct": pct, **{k: float(np.mean(v)) for k, v in acc.items()}})
    return rows

# %% [markdown]
# ## 5. Run everything and print the report / Chạy toàn bộ và in báo cáo

# %%
def report():
    g_pass, g_stop = self_test()
    res = {"config": {"fs": FS, "T": T_REC, "N": int(FS * T_REC), "df": 1 / T_REC, "f_rot": F_ROT, "noise_sd": NOISE_SD,
                      "components": {k: [o * F_ROT, a] for k, (o, a) in COMPONENTS.items()}, "f_interf": F_INTERF,
                      "a_interf": A_INTERF, "seed": SEED, "n_mc": N_MC, "n_mc_sweep": N_MC_SWEEP,
                      "gain_pass": g_pass, "gain_stop": g_stop},
           "single": single_run(), "mc": monte_carlo(), "alias": aliasing(), "ramp": speed_change(),
           "length": record_length(), "noise": noise_sweep(), "tacho": tachometer_error()}
    c = res["config"]
    print("PROJECT A - simulated vibration, known shaft speed")
    print("fs = %.0f Hz, T = %.1f s, N = %d, bin spacing = %.2f Hz, shaft = %.1f Hz, noise SD = %.2f mm/s, seed = %d"
          % (c["fs"], c["T"], c["N"], c["df"], c["f_rot"], c["noise_sd"], c["seed"]))
    print("anti-alias gain: %.4f at 3.58x, %.5f at %.1f Hz" % (g_pass, g_stop, F_INTERF))
    print("\n[1] One record (seed %d): frequency Hz / peak amplitude mm/s" % SEED)
    for name, (f_true, a_true) in true_values().items():
        r = res["single"][name]
        line = "  %-6s true %7.2f / %.3f | baseline %7.2f / %.3f | hann %7.2f / %.3f" % (
            name, f_true, a_true, *r["baseline"], *r["hann"])
        print(line + (" | ls %.3f" % r["ls"] if "ls" in r else ""))
    print("\n[2] %d trials: frequency MAE (Hz), amplitude bias / MAE / 95th percentile (%%)" % N_MC)
    for name, d in res["mc"]["table"].items():
        for m, v in d.items():
            f_txt = "   -  " if v["f_mae"] is None else "%.4f" % v["f_mae"]
            print("  %-6s %-9s f %s | amp %+6.2f / %5.2f / %5.2f" % (name, m, f_txt, v["a_bias_pct"], v["a_mae_pct"], v["a_p95_pct"]))
    print("  detection rate (peak > %.0f x median): %s" % (DET_FACTOR, ", ".join("%s %.3f" % kv for kv in res["mc"]["detection"].items())))
    print("  false alarms at an empty order (4.6x): %.3f" % res["mc"]["false_alarm"])
    print("\n[3] Aliasing: apparent tone at 4x = %.1f Hz caused by %.1f Hz interference" % (4 * F_ROT, F_INTERF))
    for k, v in res["alias"].items():
        print("  %-12s amplitude %.3f mm/s, detected in %.3f of trials" % (k, v["amp_at_4x"], v["detection_rate"]))
    print("\n[4] Speed rises %.1f -> %.1f Hz: amplitude MAE (%%)" % (F_ROT, res["ramp"]["f1"]))
    for name, d in res["ramp"]["a_mae_pct"].items():
        print("  %-3s " % name + " | ".join("%s %.2f" % kv for kv in d.items()))
    print("\n[5] Record length: amplitude MAE (%) baseline / hann")
    for r in res["length"]:
        print("  T %.2f s (df %.2f Hz) " % (r["T"], r["df"]) + " | ".join(
            "%s %.2f / %.2f" % (n, r[n + "_baseline"], r[n + "_hann"]) for n in COMPONENTS))
    print("\n[6] Noise: detection rate of the 3.58x tone")
    print("  " + " | ".join("SD %.1f: %.3f" % (r["noise_sd"], r["detection_3p58x"]) for r in res["noise"]))
    print("\n[7] Tachometer error: least-squares amplitude MAE (%)")
    for r in res["tacho"]:
        print("  speed off by %.1f%%: 1x %.2f | 2x %.2f" % (r["speed_error_pct"], r["1x"], r["2x"]))
    return res


if __name__ == "__main__":
    RESULTS = report()
    if "--json" in sys.argv:
        with open(sys.argv[sys.argv.index("--json") + 1], "w", encoding="utf-8") as fh:
            json.dump(RESULTS, fh, indent=1)

# %% [markdown]
# ## 6. Pictures / Hình (notebook only)

# %%
if __name__ == "__main__" and "ipykernel" in sys.modules:
    import matplotlib.pyplot as plt
    _t, _y = simulate(SEED)
    _t2, _y2 = simulate(SEED, antialias=False)
    fig, ax = plt.subplots(3, 1, figsize=(9, 8))
    ax[0].plot(_t[:400], _y[:400], lw=0.8)
    ax[0].set_xlabel("time (s)"); ax[0].set_ylabel("mm/s")
    for sig, lab in ((_y2, "no anti-alias filter"), (_y, "with filter")):
        f, m = amplitude_spectrum(sig, "hann")
        ax[1].semilogy(f, m, lw=0.8, label=lab)
    ax[1].set_xlim(0, 160); ax[1].set_xlabel("frequency (Hz)"); ax[1].set_ylabel("peak mm/s"); ax[1].legend()
    _t3, _y3 = simulate(SEED, f1=31.2)
    th, yu = angle_resample(_t3, _y3, F_ROT, 31.2, T_REC)
    o, m = amplitude_spectrum(yu, "hann", fs=64)
    ax[2].semilogy(o, m, lw=0.8); ax[2].set_xlim(0, 5); ax[2].set_xlabel("order (run-up record, angle resampled)")
    plt.tight_layout(); plt.show()

# %% [markdown]
# ## 7. Your turn / Bài tập tự làm
# 1. Replace the Hann window by a flat-top window (`scipy.signal.windows.flattop`) and compare amplitude errors.
#    Thay cửa sổ Hann bằng flat-top rồi so sai số biên độ.
# 2. Lower `AA_CUT` to 150 Hz: what happens to the 3.58x reading and why?
#    Hạ `AA_CUT` xuống 150 Hz: số đọc 3.58x đổi thế nào, vì sao?
# 3. Add an error of a few degrees to the shaft angle used in `angle_resample` and measure the effect.
#    Thêm sai số vài độ vào góc trục dùng trong `angle_resample` rồi đo ảnh hưởng.
