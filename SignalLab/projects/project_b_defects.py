# %% [markdown]
# # Project B - Segmenting abnormal marks on a self-generated surface image
# # Dự án B - Phân đoạn dấu bất thường trên ảnh bề mặt tự tạo
#
# AE2.019 self-study sample project (SignalLab). **Every image is synthetic** (drawn scratches and pits on a
# drawn brushed surface) so the ground truth is exact. Results say nothing about real aircraft structures
# and must not support any maintenance or airworthiness decision.
#
# Dự án mẫu tự học AE2.019 (SignalLab). **Mọi ảnh đều là ảnh tổng hợp** (vết xước và rỗ được vẽ trên nền
# xước hướng được vẽ) nên nhãn chuẩn là chính xác. Kết quả không nói gì về kết cấu máy bay thật và không
# được dùng cho quyết định bảo dưỡng hay an toàn bay.
#
# **Question / Câu hỏi.** Under uneven lighting, is it worth estimating the background before thresholding,
# compared with one global threshold, and when does each method fail?
# Khi chiếu sáng không đều, ước lượng nền trước khi đặt ngưỡng có đáng làm so với một ngưỡng toàn cục
# không, và mỗi phương pháp hỏng khi nào?
#
# Run / Chạy: `python3 project_b_defects.py` (NumPy and SciPy only; tested with NumPy 1.26.4, SciPy 1.13.1).
# Optional: `--json out.json` also writes every number to a file.

# %%
import itertools
import json
import sys

import numpy as np
from scipy import ndimage as ndi

SIZE = 256
BASE_GREY = 150.0
GRADIENT = 50.0          # peak-to-peak illumination ramp, grey levels
TEXTURE_SD = 5.0         # brushed texture, elongated horizontally
NOISE_SD = 4.0           # sensor noise
DEV_SEEDS = range(100, 112)      # 12 images used to choose parameters
TEST_SEEDS = range(1000, 1040)   # 40 images used once, for the reported comparison
STRESS_SEEDS = range(2000, 2020)  # 20 images for each stress condition
SHRINK = 4               # the background is estimated on a SHRINK-times block-averaged image (speed)
BOOT_SEED = 7

# %% [markdown]
# ## 1. Data and ground truth / Dữ liệu và nhãn chuẩn
# Each image has 2 scratches and 3 pits, all darker than the surface. The ground truth is the set of pixels
# covered at least 50 % by a defect. An optional large faint stain tests a defect unlike the usual ones.
# Mỗi ảnh có 2 vết xước và 3 vết rỗ, đều tối hơn nền. Nhãn chuẩn là các pixel bị khuyết tật phủ từ 50 % trở lên.

# %%
def make_image(seed, gradient=GRADIENT, contrast=1.0, noise_sd=NOISE_SD, defects=True, stain=False):
    """Return (uint8 image, ground-truth mask, list of (type, mask)). Geometry depends on the seed only."""
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:SIZE, 0:SIZE].astype(float)
    phi = rng.uniform(0, 2 * np.pi)
    ramp = xx * np.cos(phi) + yy * np.sin(phi)
    ramp = (ramp - ramp.min()) / (ramp.max() - ramp.min()) - 0.5
    texture = ndi.gaussian_filter(rng.standard_normal((SIZE, SIZE)), (0.6, 6.0))
    image = BASE_GREY + gradient * ramp + TEXTURE_SD * texture / texture.std()

    occupied = np.zeros((SIZE, SIZE), bool)
    objects, layers = [], []

    def place(kind, draw, level):
        while True:
            cov = draw()
            mask = cov >= 0.5
            if not (ndi.binary_dilation(mask, iterations=6) & occupied).any():
                occupied[mask] = True
                objects.append((kind, mask))
                layers.append(level * cov)
                return

    def scratch():
        cy, cx = rng.uniform(45, SIZE - 45, 2)
        half, ang, radius = rng.uniform(20, 45), rng.uniform(0, np.pi), rng.uniform(1.0, 1.6)
        dx, dy = half * np.cos(ang), half * np.sin(ang)
        u = np.clip(((xx - cx + dx) * 2 * dx + (yy - cy + dy) * 2 * dy) / (4 * half ** 2), 0, 1)
        dist = np.hypot(xx - (cx - dx + 2 * dx * u), yy - (cy - dy + 2 * dy * u))
        return np.clip(radius + 0.5 - dist, 0, 1)

    def disc(r_lo, r_hi, margin):
        def draw():
            cy, cx = rng.uniform(margin, SIZE - margin, 2)
            radius = rng.uniform(r_lo, r_hi)
            return np.clip(radius + 0.5 - np.hypot(xx - cx, yy - cy), 0, 1)
        return draw

    for _ in range(2):
        place("scratch", scratch, -rng.uniform(30, 45))
    for _ in range(3):
        place("pit", disc(3.0, 6.0, 15), -rng.uniform(30, 50))
    place("stain", disc(24.0, 28.0, 45), -25.0)   # always generated so that the random stream never changes

    truth = np.zeros((SIZE, SIZE), bool)
    kept = []
    for (kind, mask), layer in zip(objects, layers):
        if defects and (stain or kind != "stain"):
            image = image + contrast * layer
            truth |= mask
            kept.append((kind, mask))
    image = ndi.gaussian_filter(image, 0.7) + rng.normal(0, noise_sd, (SIZE, SIZE))
    return np.clip(np.round(image), 0, 255).astype(np.uint8), truth, kept

# %% [markdown]
# ## 2. Methods / Các phương pháp
# * **A, global threshold** (baseline): a pixel is abnormal if it is more than `c` grey levels below the image median.
# * **B, background-corrected threshold**: subtract a median-filtered background, then threshold at
#   `k` times a robust noise estimate (1.4826 x MAD). The median runs on a 4x block-averaged copy and is
#   enlarged back bilinearly, so `window` is given in original pixels.
# * A naive reference, **Otsu** on the raw grey levels, is reported too.
# All methods use the same optional Gaussian smoothing and the same small-component removal.

# %%
def clean(mask, min_area):
    if min_area <= 0:
        return mask
    lab, n = ndi.label(mask, structure=np.ones((3, 3)))
    keep = np.bincount(lab.ravel(), minlength=n + 1) >= min_area
    keep[0] = False
    return keep[lab]


def smooth(img, sigma):
    img = img.astype(float)
    return ndi.gaussian_filter(img, sigma) if sigma > 0 else img


def method_global(img, c, sigma, min_area):
    s = smooth(img, sigma)
    return clean(s < np.median(s) - c, min_area)


def background(s, window):
    """Median background: block-average by SHRINK, median filter, enlarge back (window in original pixels)."""
    small = s.reshape(SIZE // SHRINK, SHRINK, SIZE // SHRINK, SHRINK).mean(axis=(1, 3))
    small = ndi.median_filter(small, size=window // SHRINK, mode="reflect")
    return ndi.zoom(small, SHRINK, order=1, mode="nearest", grid_mode=True)


def robust_residual(img, sigma, window):
    """Residual after background removal, in units of its robust standard deviation."""
    s = smooth(img, sigma)
    d = s - background(s, window)
    centre = np.median(d)
    return (d - centre) / (1.4826 * np.median(np.abs(d - centre)) + 1e-12)


def method_local(img, window, k, sigma, min_area):
    return clean(robust_residual(img, sigma, window) < -k, min_area)


def otsu_threshold(values):
    """Threshold t maximising the between-class variance; class 0 is values <= t."""
    hist = np.bincount(np.clip(np.round(values), 0, 255).astype(int).ravel(), minlength=256).astype(float)
    p = hist / hist.sum()
    w0 = np.cumsum(p)
    m0 = np.cumsum(p * np.arange(256))
    between = (m0[-1] * w0 - m0) ** 2 / np.maximum(w0 * (1 - w0), 1e-12)
    between[(w0 <= 0) | (w0 >= 1)] = 0
    return int(np.argmax(between))


def method_otsu(img, sigma=1.0, min_area=10):
    s = smooth(img, sigma)
    return clean(np.round(s) <= otsu_threshold(s), min_area)

# %% [markdown]
# ## 3. Metrics and checks / Chỉ số và kiểm tra

# %%
def scores(pred, truth):
    """Pixel precision, recall, F1 and IoU. Two empty masks agree perfectly (all scores 1)."""
    tp = int((pred & truth).sum())
    fp = int((pred & ~truth).sum())
    fn = int((~pred & truth).sum())
    if tp + fp + fn == 0:
        return {"precision": 1.0, "recall": 1.0, "f1": 1.0, "iou": 1.0}
    return {"precision": tp / (tp + fp) if tp + fp else 0.0, "recall": tp / (tp + fn) if tp + fn else 0.0,
            "f1": 2 * tp / (2 * tp + fp + fn), "iou": tp / (tp + fp + fn)}


def false_blobs(pred, truth):
    """Number of predicted connected components that touch no ground-truth pixel."""
    lab, n = ndi.label(pred, structure=np.ones((3, 3)))
    return n - len(np.unique(lab[truth & (lab > 0)]))


def self_test():
    e = np.zeros((4, 4), bool)
    one = e.copy()
    one[1, 1] = True
    two = e.copy()
    two[2, 2] = True
    assert scores(e, e)["iou"] == 1.0 and scores(one, e)["iou"] == 0.0 and scores(e, one)["precision"] == 0.0
    assert scores(one, one)["f1"] == 1.0 and scores(one, two)["iou"] == 0.0
    img = np.r_[np.full(50, 40.0), np.full(50, 200.0)]
    assert 40 <= otsu_threshold(img) < 200
    a, t, _ = make_image(1)
    b, t2, _ = make_image(1)
    assert np.array_equal(a, b) and np.array_equal(t, t2)

# %% [markdown]
# ## 4. Choose parameters on development images only / Chọn tham số chỉ trên tập phát triển

# %%
GRID_A = {"c": (10, 15, 20, 25, 30, 35, 40), "sigma": (0.0, 1.0, 1.5), "min_area": (0, 10, 20)}
GRID_B = {"window": (12, 20, 28, 36, 44), "k": (2.5, 3.0, 3.5, 4.0, 4.5, 5.0), "sigma": (0.0, 1.0, 1.5), "min_area": (0, 10, 20)}


def tune(**condition):
    dev = [make_image(s, **condition)[:2] for s in DEV_SEEDS]
    best_a = (-1.0, None)
    for c, sigma, area in itertools.product(*GRID_A.values()):
        v = np.mean([scores(method_global(i, c, sigma, area), t)["iou"] for i, t in dev])
        if v > best_a[0]:
            best_a = (float(v), {"c": c, "sigma": sigma, "min_area": area})
    cache = {(w, s): [robust_residual(i, s, w) for i, _ in dev] for w in GRID_B["window"] for s in GRID_B["sigma"]}
    best_b = (-1.0, None)
    for w, k, sigma, area in itertools.product(*GRID_B.values()):
        v = np.mean([scores(clean(r < -k, area), t)["iou"] for r, (_, t) in zip(cache[w, sigma], dev)])
        if v > best_b[0]:
            best_b = (float(v), {"window": w, "k": k, "sigma": sigma, "min_area": area})
    return {"A": {"dev_iou": best_a[0], "params": best_a[1]}, "B": {"dev_iou": best_b[0], "params": best_b[1]}}

# %% [markdown]
# ## 5. Held-out test, stress tests, failure cases / Kiểm tra độc lập, thử giới hạn, trường hợp hỏng

# %%
def methods(best):
    pa, pb = best["A"]["params"], best["B"]["params"]
    return {"A_global": lambda i: method_global(i, **pa), "B_local": lambda i: method_local(i, **pb),
            "Otsu": method_otsu}


def evaluate(meth, seeds, **condition):
    """Same images for every method (paired)."""
    acc = {m: {k: [] for k in ("precision", "recall", "f1", "iou", "false_blobs", "fp_px")} for m in meth}
    found = {m: {} for m in meth}
    total = {}
    stain_recall = {m: [] for m in meth}
    for s in seeds:
        img, truth, objects = make_image(s, **condition)
        preds = {m: f(img) for m, f in meth.items()}
        for kind, _ in objects:
            total[kind] = total.get(kind, 0) + 1
        for m, pred in preds.items():
            for k, v in scores(pred, truth).items():
                acc[m][k].append(v)
            acc[m]["false_blobs"].append(false_blobs(pred, truth))
            acc[m]["fp_px"].append(int((pred & ~truth).sum()))
            for kind, mask in objects:
                share = (pred & mask).sum() / mask.sum()
                found[m][kind] = found[m].get(kind, 0) + int(share >= 0.5)
                if kind == "stain":
                    stain_recall[m].append(share)
    out = {}
    for m in meth:
        out[m] = {k: float(np.mean(v)) for k, v in acc[m].items()}
        out[m]["iou_sd"] = float(np.std(acc[m]["iou"], ddof=1))
        out[m]["iou_each"] = [float(v) for v in acc[m]["iou"]]
        out[m]["objects_found"] = {kind: found[m][kind] / total[kind] for kind in total}
        if stain_recall[m]:
            out[m]["stain_pixel_recall"] = float(np.mean(stain_recall[m]))
    return out


def paired_difference(test):
    d = np.array(test["B_local"]["iou_each"]) - np.array(test["A_global"]["iou_each"])
    rng = np.random.default_rng(BOOT_SEED)
    boot = d[rng.integers(0, len(d), (10000, len(d)))].mean(axis=1)
    lo, hi = np.percentile(boot, [2.5, 97.5])
    return {"mean": float(d.mean()), "ci95": [float(lo), float(hi)], "b_wins": int((d > 0).sum()), "n": len(d)}


def stress(meth):
    two = {m: meth[m] for m in ("A_global", "B_local")}
    short = lambda r, k="iou": {m: r[m][k] for m in r}
    out = {"gradient": [{"value": g, **short(evaluate(two, STRESS_SEEDS, gradient=g))} for g in (0, 25, 50, 100, 150)],
           "contrast": [{"value": c, **short(evaluate(two, STRESS_SEEDS, contrast=c))} for c in (1.0, 0.8, 0.6, 0.45)],
           "noise": [{"value": n, **short(evaluate(two, STRESS_SEEDS, noise_sd=n))} for n in (4, 8, 12)]}
    clean_imgs = evaluate(two, STRESS_SEEDS, defects=False)
    out["clean_images"] = {m: {"fp_px": clean_imgs[m]["fp_px"], "false_blobs": clean_imgs[m]["false_blobs"]} for m in two}
    st = evaluate(two, STRESS_SEEDS, stain=True)
    out["stain"] = {m: {"iou": st[m]["iou"], "stain_pixel_recall": st[m]["stain_pixel_recall"]} for m in two}
    return out


def window_on_stain(best):
    """Exploratory only (not used to retune the test result): how the background window decides what survives."""
    rows = []
    for w in (28, 44, 68, 100):
        p = dict(best["B"]["params"], window=w)
        r = evaluate({"B": lambda i: method_local(i, **p)}, STRESS_SEEDS, stain=True)["B"]
        rows.append({"window": w, "iou": r["iou"], "stain_pixel_recall": r["stain_pixel_recall"]})
    return rows

def flat_light():
    """Fairness check: give every method flat light for BOTH tuning and testing."""
    best = tune(gradient=0)
    r = evaluate(methods(best), TEST_SEEDS, gradient=0)
    return {"tuned": best, "iou": {m: r[m]["iou"] for m in r}}


def noise_with_smoothing(best):
    """Exploratory only: method B on noisier images with more smoothing than the value chosen at noise SD 4."""
    rows = []
    for sigma in (0.0, 1.0, 1.5):
        p = dict(best["B"]["params"], sigma=sigma)
        r = evaluate({"B": lambda i: method_local(i, **p)}, STRESS_SEEDS, noise_sd=12)["B"]
        rows.append({"sigma": sigma, "iou": r["iou"]})
    return rows

# %% [markdown]
# ## 6. Run everything and print the report / Chạy toàn bộ và in báo cáo

# %%
def report():
    self_test()
    best = tune()
    meth = methods(best)
    test = evaluate(meth, TEST_SEEDS)
    res = {"config": {"size": SIZE, "gradient": GRADIENT, "texture_sd": TEXTURE_SD, "noise_sd": NOISE_SD,
                      "n_dev": len(DEV_SEEDS), "n_test": len(TEST_SEEDS), "n_stress": len(STRESS_SEEDS),
                      "defect_fraction": float(np.mean([make_image(s)[1].mean() for s in TEST_SEEDS]))},
           "tuned": best, "test": test, "paired": paired_difference(test), "stress": stress(meth),
           "stain_window": window_on_stain(best), "flat": flat_light(), "noise_smoothing": noise_with_smoothing(best)}
    c = res["config"]
    print("PROJECT B - abnormal marks on synthetic surface images")
    print("%dx%d, illumination ramp %.0f, texture SD %.0f, noise SD %.0f; defect pixels %.2f%% of the image"
          % (c["size"], c["size"], c["gradient"], c["texture_sd"], c["noise_sd"], 100 * c["defect_fraction"]))
    print("\n[1] Parameters chosen on %d development images (mean IoU)" % c["n_dev"])
    for m, v in best.items():
        print("  %s: %s -> dev IoU %.3f" % (m, ", ".join("%s=%g" % kv for kv in v["params"].items()), v["dev_iou"]))
    print("\n[2] %d held-out test images (mean)" % c["n_test"])
    print("  method    precision recall  F1     IoU (SD)      scratches pits   false blobs/image")
    for m, r in test.items():
        print("  %-9s %.3f     %.3f   %.3f  %.3f (%.3f) %.3f     %.3f  %.2f" % (
            m, r["precision"], r["recall"], r["f1"], r["iou"], r["iou_sd"],
            r["objects_found"]["scratch"], r["objects_found"]["pit"], r["false_blobs"]))
    p = res["paired"]
    print("  IoU(B) - IoU(A) = %.3f, bootstrap 95%% CI [%.3f, %.3f], B better on %d of %d images"
          % (p["mean"], p["ci95"][0], p["ci95"][1], p["b_wins"], p["n"]))
    s = res["stress"]
    print("\n[3] Stress tests with the parameters unchanged (%d images each), mean IoU A / B" % c["n_stress"])
    for key, label in (("gradient", "illumination ramp"), ("contrast", "defect contrast x"), ("noise", "noise SD")):
        print("  %-18s " % label + " | ".join("%g: %.3f / %.3f" % (r["value"], r["A_global"], r["B_local"]) for r in s[key]))
    print("  defect-free images, false pixels per image: A %.1f / B %.1f"
          % (s["clean_images"]["A_global"]["fp_px"], s["clean_images"]["B_local"]["fp_px"]))
    print("  with a large faint stain: IoU A %.3f / B %.3f; stain pixels recovered A %.3f / B %.3f"
          % (s["stain"]["A_global"]["iou"], s["stain"]["B_local"]["iou"],
             s["stain"]["A_global"]["stain_pixel_recall"], s["stain"]["B_local"]["stain_pixel_recall"]))
    print("\n[4] Method B with a stain present, by background window (exploratory)")
    for r in res["stain_window"]:
        print("  window %3d: IoU %.3f, stain pixels recovered %.3f" % (r["window"], r["iou"], r["stain_pixel_recall"]))
    f = res["flat"]
    print("\n[5] Fairness check: flat light, parameters re-tuned on flat development images")
    for m in ("A", "B"):
        print("  %s: %s" % (m, ", ".join("%s=%g" % kv for kv in f["tuned"][m]["params"].items())))
    print("  test IoU: " + " | ".join("%s %.3f" % kv for kv in f["iou"].items()))
    print("\n[6] Method B at noise SD 12 with other smoothing values (exploratory)")
    print("  " + " | ".join("sigma %g: IoU %.3f" % (r["sigma"], r["iou"]) for r in res["noise_smoothing"]))
    return res


if __name__ == "__main__":
    RESULTS = report()
    if "--json" in sys.argv:
        with open(sys.argv[sys.argv.index("--json") + 1], "w", encoding="utf-8") as fh:
            json.dump(RESULTS, fh, indent=1)

# %% [markdown]
# ## 7. Pictures / Hình (notebook only)

# %%
if __name__ == "__main__" and "ipykernel" in sys.modules:
    import matplotlib.pyplot as plt
    _img, _truth, _ = make_image(TEST_SEEDS[0])
    _best = RESULTS["tuned"]
    _a, _b = methods(_best)["A_global"](_img), methods(_best)["B_local"](_img)
    fig, ax = plt.subplots(1, 4, figsize=(13, 3.6))
    for axis, data, title in zip(ax, (_img, _truth, _a, _b), ("image", "ground truth", "A: global", "B: local")):
        axis.imshow(data, cmap="gray"); axis.set_title(title); axis.axis("off")
    plt.tight_layout(); plt.show()

# %% [markdown]
# ## 8. Your turn / Bài tập tự làm
# 1. Add method C: black top-hat (`scipy.ndimage.black_tophat`) followed by the same robust threshold. Tune it
#    on the development images only.
#    Thêm phương pháp C: black top-hat rồi ngưỡng bền vững như trên; chỉ chỉnh trên tập phát triển.
# 2. Make one scratch parallel to the brushing (angle 0) and one perpendicular: is there a difference?
#    Cho một vết xước song song và một vết vuông góc với vân chải: có khác nhau không?
# 3. Report object-level precision as well as recall.
#    Báo cáo thêm precision mức đối tượng bên cạnh recall.
