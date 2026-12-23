/* Pure grey-image routines (browser: window.IMG, node: require). An image is {w, h, d: Float64Array},
   d[r*w + c], row r downwards, column c to the right. Border names follow scipy.ndimage:
   zero = constant 0, nearest = a a|abcd|d d, reflect = b a|abcd|d c, mirror = c b|abcd|c b. */
(function (root) {
  'use strict';
  const DSP = typeof module !== 'undefined' && module.exports ? require('./dsp.js') : root.DSP;
  const need = DSP.need;
  function make(w, h, d) { return { w, h, d: d ? Float64Array.from(d) : new Float64Array(w * h) }; }
  function map(a, f) { const o = make(a.w, a.h); for (let i = 0; i < o.d.length; i++) o.d[i] = f(a.d[i], i); return o; }
  const roundHalfUp = v => Math.floor(v + 0.5);
  const toU8 = a => map(a, v => Math.min(255, Math.max(0, roundHalfUp(v))));

  function border(i, n, mode) {
    if (i >= 0 && i < n) return i;
    if (mode === 'zero') return -1;
    if (mode === 'nearest') return i < 0 ? 0 : n - 1;
    if (mode === 'wrap') return ((i % n) + n) % n;
    if (mode === 'mirror') { if (n === 1) return 0; const p = 2 * n - 2; i = ((i % p) + p) % p; return i < n ? i : p - i; }
    return DSP.mirror(i, n);
  }
  function at(a, r, c, mode) {
    const i = border(r, a.h, mode), j = border(c, a.w, mode);
    return i < 0 || j < 0 ? 0 : a.d[i * a.w + j];
  }
  /* correlation (kernel not flipped), anchor at the centre, like scipy.ndimage.correlate for odd kernels */
  function correlate(a, k, mode) {
    const kh = k.length, kw = k[0].length;
    need(kh % 2 === 1 && kw % 2 === 1, 'Kernel sides must be odd.', 'Cạnh kernel phải lẻ.');
    const o = make(a.w, a.h), ry = (kh - 1) / 2, rx = (kw - 1) / 2;
    for (let r = 0; r < a.h; r++) for (let c = 0; c < a.w; c++) {
      let s = 0;
      for (let i = 0; i < kh; i++) for (let j = 0; j < kw; j++) if (k[i][j]) s += k[i][j] * at(a, r + i - ry, c + j - rx, mode);
      o.d[r * a.w + c] = s;
    }
    return o;
  }
  function median(a, size, mode) {
    need(size % 2 === 1 && size >= 1, 'Median size must be odd.', 'Cỡ cửa sổ median phải lẻ.');
    const o = make(a.w, a.h), h = (size - 1) / 2, v = new Float64Array(size * size);
    for (let r = 0; r < a.h; r++) for (let c = 0; c < a.w; c++) {
      let n = 0;
      for (let i = -h; i <= h; i++) for (let j = -h; j <= h; j++) v[n++] = at(a, r + i, c + j, mode);
      v.sort(); o.d[r * a.w + c] = v[(v.length - 1) / 2];
    }
    return o;
  }
  const box = n => Array.from({ length: n }, () => new Array(n).fill(1 / (n * n)));
  /* sampled Gaussian, radius int(truncate*sigma + 0.5) like scipy.ndimage.gaussian_filter */
  function gaussian1d(sigma, truncate) {
    need(sigma > 0, 'sigma must be positive.', 'sigma phải dương.');
    const r = Math.floor((truncate || 4) * sigma + 0.5), g = [];
    for (let i = -r; i <= r; i++) g.push(Math.exp(-0.5 * i * i / (sigma * sigma)));
    const s = g.reduce((p, q) => p + q, 0);
    return g.map(v => v / s);
  }
  function gaussian(a, sigma, mode) {
    const g = gaussian1d(sigma);
    return correlate(correlate(a, [g], mode), g.map(v => [v]), mode);
  }
  const sobelX = [[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]], sobelY = [[-1, -2, -1], [0, 0, 0], [1, 2, 1]];

  function histogram(a, bins) {
    bins = bins || 256;
    const h = new Array(bins).fill(0);
    for (let i = 0; i < a.d.length; i++) h[Math.min(bins - 1, Math.max(0, Math.floor(a.d[i] * bins / 256)))]++;
    return h;
  }
  /* Otsu on integer grey levels: returns t, class 0 = values <= t */
  function otsu(a) {
    const h = histogram(toU8(a)), n = a.d.length;
    let total = 0; h.forEach((c, i) => { total += i * c; });
    let w = 0, s = 0, best = -1, t = 0;
    for (let i = 0; i < 255; i++) {
      w += h[i]; s += i * h[i];
      if (!w || w === n) continue;
      const d = s / w - (total - s) / (n - w), v = w * (n - w) * d * d;
      if (v > best) { best = v; t = i; }
    }
    return t;
  }
  /* uniform quantisation to b bits, mid-rise: keeps the top b bits */
  function quantize(a, bits) {
    need(Number.isInteger(bits) && bits >= 1 && bits <= 8, 'Bit depth must be 1…8.', 'Số bit phải từ 1 đến 8.');
    const step = 256 >> bits, top = (1 << bits) - 1;
    return map(a, v => roundHalfUp(Math.floor(v / step) * 255 / top));
  }
  function mse(a, b) {
    need(a.w === b.w && a.h === b.h, 'Images must have the same size.', 'Hai ảnh phải cùng kích thước.');
    let s = 0; for (let i = 0; i < a.d.length; i++) s += (a.d[i] - b.d[i]) * (a.d[i] - b.d[i]);
    return s / a.d.length;
  }
  function psnr(a, b) { const m = mse(a, b); return m === 0 ? Infinity : 10 * Math.log10(255 * 255 / m); }

  /* affine by inverse mapping: output (x,y) reads input at A^-1((x,y) - t), pixel centres at integers */
  function affine(a, M, t, interp) {
    const det = M[0][0] * M[1][1] - M[0][1] * M[1][0];
    need(Math.abs(det) > 1e-9, 'The matrix is singular (determinant 0).', 'Ma trận suy biến (định thức bằng 0).');
    const inv = [[M[1][1] / det, -M[0][1] / det], [-M[1][0] / det, M[0][0] / det]];
    const o = make(a.w, a.h), clean = v => Math.abs(v - Math.round(v)) < 1e-9 ? Math.round(v) : v;
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
      const dx = x - t[0], dy = y - t[1];
      const u = clean(inv[0][0] * dx + inv[0][1] * dy), v = clean(inv[1][0] * dx + inv[1][1] * dy);
      let val = 0;
      if (u >= 0 && v >= 0 && u <= a.w - 1 && v <= a.h - 1) {
        if (interp === 'nearest') val = a.d[roundHalfUp(v) * a.w + roundHalfUp(u)];
        else {
          const c = Math.min(Math.floor(u), a.w - 2), r = Math.min(Math.floor(v), a.h - 2), al = u - c, be = v - r;
          val = (1 - be) * ((1 - al) * a.d[r * a.w + c] + al * a.d[r * a.w + c + 1]) +
            be * ((1 - al) * a.d[(r + 1) * a.w + c] + al * a.d[(r + 1) * a.w + c + 1]);
        }
      }
      o.d[y * a.w + x] = val;
    }
    return o;
  }
  /* orthonormal 8x8 DCT-II quantisation with one step q for every coefficient (the idea of JPEG) */
  function dctQuant(a, q) {
    need(q > 0, 'The quantisation step must be positive.', 'Bước lượng tử phải dương.');
    const N = 8, C = [];
    for (let k = 0; k < N; k++) { C.push([]); for (let n = 0; n < N; n++) C[k].push(Math.sqrt((k ? 2 : 1) / N) * Math.cos(Math.PI * (n + 0.5) * k / N)); }
    need(a.w % 8 === 0 && a.h % 8 === 0, 'Image sides must be multiples of 8.', 'Cạnh ảnh phải chia hết cho 8.');
    const mul = (A, B) => A.map(r => B[0].map((_, j) => r.reduce((s, v, i) => s + v * B[i][j], 0)));
    const T = C[0].map((_, i) => C.map(r => r[i]));
    const o = make(a.w, a.h); let kept = 0;
    for (let br = 0; br < a.h; br += 8) for (let bc = 0; bc < a.w; bc += 8) {
      const blk = Array.from({ length: 8 }, (_, i) => Array.from({ length: 8 }, (_, j) => a.d[(br + i) * a.w + bc + j] - 128));
      const F = mul(mul(C, blk), T).map(r => r.map(v => { const k = Math.floor(v / q + 0.5 + 1e-9);   /* exact halves go up despite round-off */ if (k) kept++; return k * q; }));
      const back = mul(mul(T, F), C);
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) o.d[(br + i) * a.w + bc + j] = back[i][j] + 128;
    }
    return { image: o, kept };
  }

  /* 2-D DFT: rows then columns, forward unscaled, inverse 1/(MN) */
  function fft2(re, im, w, h, inverse) {
    const R = Float64Array.from(re), I = im ? Float64Array.from(im) : new Float64Array(w * h);
    const line = (start, step, n) => {
      const a = new Float64Array(n), b = new Float64Array(n);
      for (let i = 0; i < n; i++) { a[i] = R[start + i * step]; b[i] = I[start + i * step]; }
      const X = inverse ? DSP.idft(a, b) : DSP.dft(a, n, b);
      for (let i = 0; i < n; i++) { R[start + i * step] = X.re[i]; I[start + i * step] = X.im[i]; }
    };
    for (let r = 0; r < h; r++) line(r * w, 1, w);
    for (let c = 0; c < w; c++) line(c, w, h);
    return { re: R, im: I };
  }
  /* numpy.fft.fftshift: zero frequency moves to [floor(h/2), floor(w/2)] */
  function fftshift(d, w, h) {
    const o = new Float64Array(w * h);
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++)
      o[((r + (h >> 1)) % h) * w + ((c + (w >> 1)) % w)] = d[r * w + c];
    return o;
  }
  /* orthonormal Haar, multi level, quadrants: [LL, detail across columns; detail across rows, diagonal] */
  function haar2(a, levels, inverse) {
    need(Number.isInteger(levels) && levels >= 1 && a.w % (1 << levels) === 0 && a.h % (1 << levels) === 0,
      'Image sides must be divisible by 2^levels.', 'Cạnh ảnh phải chia hết cho 2^mức.');
    const o = make(a.w, a.h, a.d), s = Math.SQRT1_2;
    const line = (start, step, n) => {
      const t = new Float64Array(n), half = n >> 1;
      for (let i = 0; i < n; i++) t[i] = o.d[start + i * step];
      for (let i = 0; i < half; i++) {
        if (!inverse) {
          o.d[start + i * step] = (t[2 * i] + t[2 * i + 1]) * s;
          o.d[start + (half + i) * step] = (t[2 * i] - t[2 * i + 1]) * s;
        } else {
          o.d[start + 2 * i * step] = (t[i] + t[half + i]) * s;
          o.d[start + (2 * i + 1) * step] = (t[i] - t[half + i]) * s;
        }
      }
    };
    const order = [...Array(levels).keys()];
    if (inverse) order.reverse();
    for (const l of order) {
      const w = a.w >> l, h = a.h >> l;
      const rows = () => { for (let r = 0; r < h; r++) line(r * a.w, 1, w); };
      const cols = () => { for (let c = 0; c < w; c++) line(c, a.w, h); };
      if (inverse) { cols(); rows(); } else { rows(); cols(); }
    }
    return o;
  }

  /* ---------- masks and boxes ---------- */
  function scores(pred, truth) {
    let tp = 0, fp = 0, fn = 0, tn = 0;
    for (let i = 0; i < pred.length; i++) {
      if (pred[i] && truth[i]) tp++; else if (pred[i]) fp++; else if (truth[i]) fn++; else tn++;
    }
    return ratios(tp, fp, fn, tn);
  }
  function ratios(tp, fp, fn, tn) {
    const div = (p, q) => q ? p / q : null;    /* null = undefined (zero denominator) */
    return { tp, fp, fn, tn, precision: div(tp, tp + fp), recall: div(tp, tp + fn), iou: div(tp, tp + fp + fn),
      f1: div(2 * tp, 2 * tp + fp + fn) };
  }
  /* boxes [x1, y1, x2, y2] in continuous coordinates */
  function boxIou(p, q) {
    const area = b => Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);
    const inter = area([Math.max(p[0], q[0]), Math.max(p[1], q[1]), Math.min(p[2], q[2]), Math.min(p[3], q[3])]);
    const uni = area(p) + area(q) - inter;
    return uni > 0 ? inter / uni : 0;
  }
  function nms(boxes, thr) {
    const order = boxes.map((_, i) => i).sort((i, j) => boxes[j].score - boxes[i].score), keep = [];
    for (const i of order) if (keep.every(k => boxIou(boxes[i].box, boxes[k].box) <= thr)) keep.push(i);
    return keep;
  }
  /* greedy matching in score order; each true box is claimed once */
  function matchBoxes(preds, truths, iouThr) {
    const used = new Set();
    let tp = 0, fp = 0;
    const flags = preds.slice().sort((a, b) => b.score - a.score).map(p => {
      let best = -1, bv = iouThr;
      truths.forEach((t, i) => { const v = boxIou(p.box, t); if (!used.has(i) && v >= bv) { bv = v; best = i; } });
      if (best >= 0) { used.add(best); tp++; return { p, ok: true }; }
      fp++; return { p, ok: false };
    });
    return Object.assign(ratios(tp, fp, truths.length - used.size, 0), { flags });
  }

  /* simulated inspection plate (seeded): grey gradient, rivets, a dark scratch and a corrosion patch */
  function plate(n, seed, noise) {
    const g = DSP.rng(seed === undefined ? 7 : seed), img = make(n, n), truth = new Uint8Array(n * n);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      let v = 150 + 40 * c / (n - 1);
      if (Math.hypot((c % (n / 4)) - n / 8, r - n / 8) < n / 40) v -= 25;                     /* rivet row */
      const scratch = c > n * 0.2 && c < n * 0.7 && Math.abs(r - (0.45 * c + n * 0.3)) < n / 90;
      const patch = Math.hypot((c - n * 0.72) / 1.4, r - n * 0.38) < n * 0.09;
      if (scratch || patch) { v -= scratch ? 75 : 55; truth[r * n + c] = 1; }
      img.d[r * n + c] = v + (noise || 0) * g.normal();
    }
    return { image: toU8(img), truth };
  }

  const IMG = { make, map, toU8, at, border, correlate, median, box, gaussian1d, gaussian, sobelX, sobelY, histogram,
    otsu, quantize, mse, psnr, affine, dctQuant, fft2, fftshift, haar2, scores, ratios, boxIou, nms, matchBoxes, plate };
  if (typeof module !== 'undefined' && module.exports) module.exports = IMG; else root.IMG = IMG;
})(this);
