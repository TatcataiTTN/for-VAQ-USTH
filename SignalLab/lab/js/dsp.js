/* Pure signal routines shared by the labs and the Analyser (browser: window.DSP, node: require).
   Conventions, same as numpy/scipy: DFT X[k] = sum x[n] e^{-j2pi kn/N} (no scaling), inverse carries 1/N.
   Checked against NumPy/SciPy by tools/lab_test.mjs + tools/lab_reference.py. */
(function (root) {
  'use strict';
  const PI = Math.PI;
  function need(cond, en, vi) { if (!cond) { const e = new Error(en); e.vi = vi; throw e; } }
  function finite(x, what) {
    need(x && x.length > 0, (what || 'Signal') + ' is empty.', 'Dãy dữ liệu rỗng.');
    for (let i = 0; i < x.length; i++)
      need(Number.isFinite(x[i]), 'Value number ' + (i + 1) + ' is not a finite number (NaN or infinity).',
        'Giá trị thứ ' + (i + 1) + ' không phải số hữu hạn (NaN hoặc vô cực).');
  }

  /* ---------- DFT (radix-2, Bluestein for other lengths) ---------- */
  function radix2(re, im, sign) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const half = len >> 1, a = sign * 2 * PI / len;
      for (let k = 0; k < half; k++) {
        const wr = Math.cos(a * k), wi = Math.sin(a * k);
        for (let i = k; i < n; i += len) {
          const j = i + half, tr = re[j] * wr - im[j] * wi, ti = re[j] * wi + im[j] * wr;
          re[j] = re[i] - tr; im[j] = im[i] - ti; re[i] += tr; im[i] += ti;
        }
      }
    }
  }
  function transform(re, im, sign) {
    const n = re.length;
    if (n <= 1) return;
    if ((n & (n - 1)) === 0) { radix2(re, im, sign); return; }
    let m = 1; while (m < 2 * n - 1) m <<= 1;
    const cr = new Float64Array(n), ci = new Float64Array(n);
    for (let k = 0; k < n; k++) { const a = sign * PI * ((k * k) % (2 * n)) / n; cr[k] = Math.cos(a); ci[k] = Math.sin(a); }
    const ar = new Float64Array(m), ai = new Float64Array(m), br = new Float64Array(m), bi = new Float64Array(m);
    for (let k = 0; k < n; k++) { ar[k] = re[k] * cr[k] - im[k] * ci[k]; ai[k] = re[k] * ci[k] + im[k] * cr[k]; }
    br[0] = cr[0]; bi[0] = -ci[0];
    for (let k = 1; k < n; k++) { br[k] = br[m - k] = cr[k]; bi[k] = bi[m - k] = -ci[k]; }
    radix2(ar, ai, -1); radix2(br, bi, -1);
    for (let k = 0; k < m; k++) { const r = ar[k] * br[k] - ai[k] * bi[k]; ai[k] = ar[k] * bi[k] + ai[k] * br[k]; ar[k] = r; }
    radix2(ar, ai, 1);
    for (let k = 0; k < n; k++) { const r = ar[k] / m, i = ai[k] / m; re[k] = r * cr[k] - i * ci[k]; im[k] = r * ci[k] + i * cr[k]; }
  }
  /* nfft > x.length zero-pads, nfft < x.length truncates (numpy.fft.fft). */
  function dft(x, nfft, xim) {
    finite(x);
    const n = nfft === undefined ? x.length : nfft;
    need(Number.isInteger(n) && n >= 1, 'The DFT length must be a positive integer.', 'Độ dài DFT phải là số nguyên dương.');
    const re = new Float64Array(n), im = new Float64Array(n);
    for (let i = 0; i < Math.min(n, x.length); i++) { re[i] = x[i]; if (xim) im[i] = xim[i]; }
    transform(re, im, -1);
    return { re, im };
  }
  function idft(re, im) {
    const r = Float64Array.from(re), i = Float64Array.from(im);
    transform(r, i, 1);
    for (let k = 0; k < r.length; k++) { r[k] /= r.length; i[k] /= r.length; }
    return { re: r, im: i };
  }

  /* ---------- windows (periodic by default, like scipy.signal.get_window) ---------- */
  function window_(name, n, symmetric) {
    need(Number.isInteger(n) && n >= 1, 'Window length must be at least 1.', 'Độ dài cửa sổ phải từ 1 trở lên.');
    const w = new Float64Array(n);
    if (n === 1) { w[0] = 1; return w; }
    const d = symmetric ? n - 1 : n;
    for (let i = 0; i < n; i++) {
      const a = 2 * PI * i / d;
      if (name === 'rect') w[i] = 1;
      else if (name === 'hann') w[i] = 0.5 - 0.5 * Math.cos(a);
      else if (name === 'hamming') w[i] = 0.54 - 0.46 * Math.cos(a);
      else if (name === 'blackman') w[i] = 0.42 - 0.5 * Math.cos(a) + 0.08 * Math.cos(2 * a);
      else need(false, 'Unknown window: ' + name, 'Không có cửa sổ tên ' + name);
    }
    return w;
  }

  /* One-sided peak-amplitude spectrum: |X| / sum(w), doubled except DC and Nyquist. */
  function spectrum(x, fs, win, nfft) {
    finite(x); need(fs > 0, 'Sampling rate must be positive.', 'Tần số lấy mẫu phải dương.');
    const w = window_(win || 'rect', x.length), xw = new Float64Array(x.length);
    let s = 0;
    for (let i = 0; i < x.length; i++) { xw[i] = x[i] * w[i]; s += w[i]; }
    need(s > 0, 'The window sums to zero for this length; use a longer record.', 'Tổng cửa sổ bằng 0; hãy dùng dãy dài hơn.');
    const n = Math.max(nfft || x.length, x.length), X = dft(xw, n), m = Math.floor(n / 2) + 1;
    const f = new Float64Array(m), amp = new Float64Array(m), phase = new Float64Array(m);
    for (let k = 0; k < m; k++) {
      const dbl = (k === 0 || (n % 2 === 0 && k === n / 2)) ? 1 : 2;
      f[k] = k * fs / n;
      amp[k] = dbl * Math.hypot(X.re[k], X.im[k]) / s;
      phase[k] = Math.atan2(X.im[k], X.re[k]);
    }
    return { f, amp, phase, nfft: n, df: fs / n };
  }

  /* ---------- time statistics ---------- */
  function stats(x) {
    finite(x);
    const n = x.length;
    let sum = 0, sq = 0, min = Infinity, max = -Infinity;
    for (let i = 0; i < n; i++) { const v = x[i]; sum += v; sq += v * v; if (v < min) min = v; if (v > max) max = v; }
    const mean = sum / n;
    let m2 = 0, m3 = 0, m4 = 0;
    for (let i = 0; i < n; i++) { const d = x[i] - mean; m2 += d * d; m3 += d * d * d; m4 += d * d * d * d; }
    m2 /= n; m3 /= n; m4 /= n;
    const rms = Math.sqrt(sq / n), peak = Math.max(Math.abs(min), Math.abs(max));
    const sorted = Float64Array.from(x).sort();
    return {
      n, min, max, mean, rms, energy: sq, power: sq / n, peak, peakToPeak: max - min,
      median: n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2,
      variance: m2, std: Math.sqrt(m2), sampleStd: n > 1 ? Math.sqrt(m2 * n / (n - 1)) : NaN,
      crest: rms > 0 ? peak / rms : NaN,
      skewness: m2 > 1e-24 ? m3 / Math.pow(m2, 1.5) : NaN,
      kurtosis: m2 > 1e-24 ? m4 / (m2 * m2) : NaN   /* Pearson: Gaussian = 3 */
    };
  }
  function db(ratio, isPower) { return ratio > 0 ? (isPower ? 10 : 20) * Math.log10(ratio) : -Infinity; }

  /* ---------- convolution / correlation (numpy.convolve modes) ---------- */
  function convolve(x, h, mode) {
    finite(x, 'x'); finite(h, 'h');
    const a = x.length >= h.length ? x : h, b = a === x ? h : x;
    const full = new Float64Array(a.length + b.length - 1);
    for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) full[i + j] += a[i] * b[j];
    if (!mode || mode === 'full') return full;
    if (mode === 'valid') return full.slice(b.length - 1, a.length);
    const start = Math.floor((b.length - 1) / 2);
    return full.slice(start, start + a.length);
  }
  /* numpy.correlate(x, y, 'full'): lags -(Ny-1) .. (Nx-1). */
  function correlate(x, y) {
    finite(x, 'x'); finite(y, 'y');
    const r = new Float64Array(x.length + y.length - 1), lags = new Int32Array(r.length);
    for (let l = -(y.length - 1); l < x.length; l++) {
      let s = 0;
      for (let n = Math.max(0, -l); n < y.length && n + l < x.length; n++) s += x[n + l] * y[n];
      r[l + y.length - 1] = s; lags[l + y.length - 1] = l;
    }
    return { r, lags };
  }

  /* ---------- Welch, cross spectrum, coherence (scipy defaults: hann, 50 %, constant detrend) ---------- */
  function segments(x, y, fs, nperseg, noverlap, win, detrend) {
    finite(x); if (y) { finite(y); need(y.length === x.length, 'x and y must have the same length.', 'x và y phải dài bằng nhau.'); }
    need(fs > 0, 'Sampling rate must be positive.', 'Tần số lấy mẫu phải dương.');
    need(Number.isInteger(nperseg) && nperseg >= 2 && nperseg <= x.length,
      'Segment length must be between 2 and the signal length (' + x.length + ').', 'Độ dài đoạn phải từ 2 đến độ dài tín hiệu (' + x.length + ').');
    const ov = noverlap === undefined || noverlap === null ? Math.floor(nperseg / 2) : noverlap;
    need(Number.isInteger(ov) && ov >= 0 && ov < nperseg, 'Overlap must be from 0 to segment length − 1.', 'Chồng lấp phải từ 0 đến độ dài đoạn − 1.');
    const w = window_(win || 'hann', nperseg), step = nperseg - ov, m = Math.floor(nperseg / 2) + 1;
    let u = 0; for (let i = 0; i < nperseg; i++) u += w[i] * w[i];
    const pxx = new Float64Array(m), pyy = new Float64Array(m), pr = new Float64Array(m), pi = new Float64Array(m);
    function seg(s, at) {
      const t = new Float64Array(nperseg); let mu = 0;
      if (detrend !== false) { for (let i = 0; i < nperseg; i++) mu += s[at + i]; mu /= nperseg; }
      for (let i = 0; i < nperseg; i++) t[i] = (s[at + i] - mu) * w[i];
      return dft(t);
    }
    let count = 0;
    for (let at = 0; at + nperseg <= x.length; at += step, count++) {
      const X = seg(x, at), Y = y ? seg(y, at) : X;
      for (let k = 0; k < m; k++) {
        pxx[k] += X.re[k] * X.re[k] + X.im[k] * X.im[k];
        pyy[k] += Y.re[k] * Y.re[k] + Y.im[k] * Y.im[k];
        pr[k] += X.re[k] * Y.re[k] + X.im[k] * Y.im[k];
        pi[k] += X.re[k] * Y.im[k] - X.im[k] * Y.re[k];
      }
    }
    const f = new Float64Array(m);
    for (let k = 0; k < m; k++) {
      const dbl = (k === 0 || (nperseg % 2 === 0 && k === nperseg / 2)) ? 1 : 2, sc = dbl / (fs * u * count);
      f[k] = k * fs / nperseg; pxx[k] *= sc; pyy[k] *= sc; pr[k] *= sc; pi[k] *= sc;
    }
    return { f, pxx, pyy, pr, pi, count };
  }
  function welch(x, fs, nperseg, noverlap, win, detrend) {
    const s = segments(x, null, fs, nperseg, noverlap, win, detrend);
    return { f: s.f, p: s.pxx, segments: s.count };
  }
  function coherence(x, y, fs, nperseg, noverlap, win) {
    const s = segments(x, y, fs, nperseg, noverlap, win, true);
    const c = s.f.map((_, k) => (s.pr[k] * s.pr[k] + s.pi[k] * s.pi[k]) / (s.pxx[k] * s.pyy[k]));
    const h1 = s.f.map((_, k) => Math.hypot(s.pr[k], s.pi[k]) / s.pxx[k]);
    return { f: s.f, coh: c, h1, segments: s.count, pxx: s.pxx, pyy: s.pyy };
  }
  /* STFT amplitude frames (same scaling as spectrum()). */
  function stft(x, fs, nperseg, hop, win) {
    finite(x);
    need(Number.isInteger(nperseg) && nperseg >= 2 && nperseg <= x.length,
      'Window length must be between 2 and the signal length.', 'Độ dài cửa sổ phải từ 2 đến độ dài tín hiệu.');
    need(Number.isInteger(hop) && hop >= 1, 'Hop must be at least 1 sample.', 'Bước nhảy phải từ 1 mẫu.');
    const t = [], frames = [];
    for (let at = 0; at + nperseg <= x.length; at += hop) {
      frames.push(spectrum(x.slice(at, at + nperseg), fs, win || 'hann').amp);
      t.push((at + nperseg / 2) / fs);
    }
    const f = []; for (let k = 0; k <= Math.floor(nperseg / 2); k++) f.push(k * fs / nperseg);
    return { t, f, frames };
  }

  /* ---------- filters ---------- */
  function lfilter(b, a, x) {
    finite(x); need(a[0] !== 0, 'a[0] must not be zero.', 'a[0] phải khác 0.');
    const y = new Float64Array(x.length);
    for (let n = 0; n < x.length; n++) {
      let s = 0;
      for (let i = 0; i < b.length && i <= n; i++) s += b[i] * x[n - i];
      for (let i = 1; i < a.length && i <= n; i++) s -= a[i] * y[n - i];
      y[n] = s / a[0];
    }
    return y;
  }
  /* H(e^{jw}) of b/a at w (rad/sample). */
  function response(b, a, w) {
    let nr = 0, ni = 0, dr = 0, di = 0;
    for (let i = 0; i < b.length; i++) { nr += b[i] * Math.cos(w * i); ni -= b[i] * Math.sin(w * i); }
    for (let i = 0; i < a.length; i++) { dr += a[i] * Math.cos(w * i); di -= a[i] * Math.sin(w * i); }
    const d = dr * dr + di * di;
    return { re: (nr * dr + ni * di) / d, im: (ni * dr - nr * di) / d };
  }
  function gainSos(sos, w) {
    let g = 1;
    for (const s of sos) { const h = response(s.slice(0, 3), s.slice(3), w); g *= Math.hypot(h.re, h.im); }
    return g;
  }
  function sosfilt(sos, x, zi) {
    let y = Float64Array.from(x);
    sos.forEach((s, k) => {
      let z1 = zi ? zi[k][0] : 0, z2 = zi ? zi[k][1] : 0;
      for (let n = 0; n < y.length; n++) {
        const v = y[n], o = s[0] * v + z1;
        z1 = s[1] * v - s[4] * o + z2; z2 = s[2] * v - s[5] * o; y[n] = o;
      }
    });
    return y;
  }
  /* zero phase, same padding and initial state as scipy.signal.sosfiltfilt */
  function sosfiltfilt(sos, x) {
    finite(x);
    let zb = 0, za = 0;
    for (const s of sos) { if (s[2] === 0) zb++; if (s[5] === 0) za++; }
    const pad = 3 * (2 * sos.length + 1 - Math.min(zb, za));
    need(x.length > pad, 'Zero-phase filtering needs more than ' + pad + ' samples.', 'Lọc pha không cần nhiều hơn ' + pad + ' mẫu.');
    const n = x.length, ext = new Float64Array(n + 2 * pad);
    for (let i = 0; i < pad; i++) { ext[i] = 2 * x[0] - x[pad - i]; ext[pad + n + i] = 2 * x[n - 1] - x[n - 2 - i]; }
    ext.set(x, pad);
    let scale = 1;
    const zi = sos.map(s => {
      const B1 = s[1] - s[4] * s[0], B2 = s[2] - s[5] * s[0], z1 = (B1 + B2) / (1 + s[4] + s[5]);
      const z = [z1 * scale, (B2 - s[5] * z1) * scale];
      scale *= (s[0] + s[1] + s[2]) / (s[3] + s[4] + s[5]);
      return z;
    });
    let y = sosfilt(sos, ext, zi.map(z => [z[0] * ext[0], z[1] * ext[0]]));
    y.reverse();
    const y0 = y[0];
    y = sosfilt(sos, y, zi.map(z => [z[0] * y0, z[1] * y0]));
    y.reverse();
    return y.slice(pad, pad + n);
  }
  function sinc(t) { return t === 0 ? 1 : Math.sin(PI * t) / (PI * t); }
  /* scipy.signal.firwin: windowed sinc, symmetric window, unit gain at the centre of the first pass band. */
  function firwin(numtaps, cutoff, fs, type, win) {
    const c = [].concat(cutoff).map(v => v / (fs / 2));
    need(Number.isInteger(numtaps) && numtaps >= 1, 'Number of taps must be a positive integer.', 'Số hệ số phải là số nguyên dương.');
    need(c.every(v => v > 0 && v < 1), 'Cut-off must lie strictly between 0 and fs/2.', 'Tần số cắt phải nằm giữa 0 và fs/2 (không kể hai đầu).');
    type = type || 'lowpass';
    if (type === 'bandpass' || type === 'bandstop') need(c.length === 2 && c[0] < c[1], 'Band filters need f1 < f2.', 'Lọc dải cần f1 < f2.');
    need(!((type === 'highpass' || type === 'bandstop') && numtaps % 2 === 0),
      'High-pass and band-stop FIR filters need an odd number of taps (even order).', 'FIR thông cao và chặn dải cần số hệ số lẻ (bậc chẵn).');
    const bands = type === 'lowpass' ? [[0, c[0]]] : type === 'highpass' ? [[c[0], 1]] :
      type === 'bandpass' ? [[c[0], c[1]]] : [[0, c[0]], [c[1], 1]];
    const w = window_(win || 'hamming', numtaps, true), h = new Float64Array(numtaps), al = (numtaps - 1) / 2;
    for (let i = 0; i < numtaps; i++) {
      const m = i - al; let v = 0;
      for (const [l, r] of bands) v += r * sinc(r * m) - l * sinc(l * m);
      h[i] = v * w[i];
    }
    const [l, r] = bands[0], fc = l === 0 ? 0 : (r === 1 ? 1 : (l + r) / 2);
    let s = 0; for (let i = 0; i < numtaps; i++) s += h[i] * Math.cos(PI * (i - al) * fc);
    for (let i = 0; i < numtaps; i++) h[i] /= s;
    return h;
  }
  /* complex numbers as [re, im] */
  const C = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1]], sub: (a, b) => [a[0] - b[0], a[1] - b[1]],
    mul: (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]],
    div: (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; },
    sqrt: a => { const r = Math.hypot(a[0], a[1]), x = Math.sqrt((r + a[0]) / 2), y = Math.sqrt((r - a[0]) / 2); return [x, a[1] < 0 ? -y : y]; }
  };
  /* Butterworth digital filter as second-order sections (bilinear transform with pre-warping). */
  function butter(order, cutoff, fs, type) {
    type = type || 'lowpass';
    need(Number.isInteger(order) && order >= 1 && order <= 20, 'Order must be an integer from 1 to 20.', 'Bậc phải là số nguyên từ 1 đến 20.');
    const c = [].concat(cutoff);
    need(c.every(v => v > 0 && v < fs / 2), 'Cut-off must lie strictly between 0 and fs/2.', 'Tần số cắt phải nằm giữa 0 và fs/2 (không kể hai đầu).');
    const band = type === 'bandpass' || type === 'bandstop';
    if (band) need(c.length === 2 && c[0] < c[1], 'Band filters need f1 < f2.', 'Lọc dải cần f1 < f2.');
    const wa = c.map(v => 4 * Math.tan(PI * v / fs));             /* analog, with internal fs = 2 */
    const proto = [];
    for (let k = 0; k < order; k++) { const a = PI * (2 * k + order + 1) / (2 * order); proto.push([Math.cos(a), Math.sin(a)]); }
    let poles = [], zeros = [];
    const w0 = band ? Math.sqrt(wa[0] * wa[1]) : wa[0], bw = band ? wa[1] - wa[0] : 0;
    for (const p of proto) {
      if (type === 'lowpass') poles.push([p[0] * w0, p[1] * w0]);
      else if (type === 'highpass') { poles.push(C.div([w0, 0], p)); zeros.push([0, 0]); }
      else {
        const half = type === 'bandpass' ? [p[0] * bw / 2, p[1] * bw / 2] : C.div([bw / 2, 0], p);
        const root_ = C.sqrt(C.sub(C.mul(half, half), [w0 * w0, 0]));
        poles.push(C.add(half, root_), C.sub(half, root_));
        if (type === 'bandpass') zeros.push([0, 0]); else zeros.push([0, w0], [0, -w0]);
      }
    }
    const zz = zeros.map(z => C.div(C.add([4, 0], z), C.sub([4, 0], z)));
    const pz = poles.map(p => C.div(C.add([4, 0], p), C.sub([4, 0], p)));
    while (zz.length < pz.length) zz.push([-1, 0]);
    /* conjugate pairs -> biquads */
    const cplx = pz.filter(p => p[1] > 1e-10).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
    const real = pz.filter(p => Math.abs(p[1]) <= 1e-10).map(p => p[0]);
    const dens = cplx.map(p => [1, -2 * p[0], p[0] * p[0] + p[1] * p[1]]);
    while (real.length >= 2) { const a = real.shift(), b = real.shift(); dens.push([1, -(a + b), a * b]); }
    if (real.length) dens.unshift([1, -real[0], 0]);
    const zr = zz.filter(z => Math.abs(z[1]) <= 1e-7).map(z => z[0]).sort((a, b) => a - b);
    const zc = zz.filter(z => z[1] > 1e-7);
    const nums = dens.map(d => {
      if (d[2] === 0) return [1, -zr.shift(), 0];
      if (zc.length) { const z = zc.shift(); return [1, -2 * z[0], z[0] * z[0] + z[1] * z[1]]; }
      /* real zeros: one from each end so band-pass sections get (+1, -1) */
      const a = zr.shift(), b = type === 'bandpass' ? zr.pop() : zr.shift();
      return [1, -(a + b), a * b];
    });
    const sos = nums.map((n, i) => n.concat(dens[i]));
    const wref = type === 'lowpass' || type === 'bandstop' ? 0 : type === 'highpass' ? PI :
      2 * Math.atan(w0 / 4);
    const g = 1 / gainSos(sos, wref);
    for (let i = 0; i < 3; i++) sos[0][i] *= g;
    return sos;
  }
  function polymul(p, q) {
    const r = new Array(p.length + q.length - 1).fill(0);
    p.forEach((a, i) => q.forEach((b, j) => { r[i + j] += a * b; }));
    return r;
  }
  function sos2tf(sos) {
    let b = [1], a = [1];
    for (const s of sos) { b = polymul(b, s.slice(0, 3)); a = polymul(a, s.slice(3)); }
    return { b, a };
  }
  /* median filter, window of odd length, edges mirrored with the edge repeated (scipy.ndimage mode="reflect") */
  function mirror(i, n) { const p = 2 * n; i = ((i % p) + p) % p; return i < n ? i : p - 1 - i; }
  function medianFilter(x, len) {
    finite(x); need(Number.isInteger(len) && len >= 1 && len % 2 === 1, 'Median window length must be odd.', 'Độ dài cửa sổ median phải lẻ.');
    const h = (len - 1) / 2, y = new Float64Array(x.length), w = new Float64Array(len);
    for (let n = 0; n < x.length; n++) {
      for (let i = 0; i < len; i++) w[i] = x[mirror(n - h + i, x.length)];
      w.sort(); y[n] = w[h];
    }
    return y;
  }
  function movingAverage(x, len) {
    need(Number.isInteger(len) && len >= 1, 'Window length must be a positive integer.', 'Độ dài cửa sổ phải là số nguyên dương.');
    return lfilter(new Array(len).fill(1 / len), [1], x);
  }

  /* ---------- seeded generator (mulberry32) ---------- */
  function rng(seed) {
    let a = seed >>> 0, spare = null;
    const u = () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    u.normal = () => {
      if (spare !== null) { const s = spare; spare = null; return s; }
      const r = Math.sqrt(-2 * Math.log(1 - u())), t = 2 * PI * u();
      spare = r * Math.sin(t); return r * Math.cos(t);
    };
    return u;
  }

  /* ---------- text input ---------- */
  /* Numbers separated by spaces, new lines, ";" or ",". With decimalComma, "," is the decimal mark. */
  function parseNumbers(text, decimalComma) {
    const tok = String(text).split(decimalComma ? /[\s;]+/ : /[\s;,]+/).filter(s => s !== '');
    need(tok.length > 0, 'No numbers were given.', 'Chưa có số nào.');
    return tok.map((s, i) => {
      const t = decimalComma ? s.replace(',', '.') : s;
      const v = /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(t) ? Number(t) : NaN;
      need(Number.isFinite(v), 'Item ' + (i + 1) + ' ("' + s.slice(0, 20) + '") is not a number.',
        'Mục thứ ' + (i + 1) + ' ("' + s.slice(0, 20) + '") không phải số.');
      return v;
    });
  }
  function parseCSV(text) {
    const lines = String(text).replace(/^\uFEFF/, '').split(/\r\n|\n|\r/).filter(l => l.trim() !== '' && l[0] !== '#');
    need(lines.length > 0, 'The file is empty.', 'Tệp rỗng.');
    const first = lines[0];
    const sep = first.indexOf(';') >= 0 ? ';' : first.indexOf('\t') >= 0 ? '\t' : first.indexOf(',') >= 0 ? ',' : /\s+/;
    const cells = lines.map(l => l.trim().split(sep).map(c => c.trim().replace(/^"(.*)"$/, '$1')));
    const num = c => {
      const t = sep === ';' ? c.replace(',', '.') : c;
      return /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(t) ? Number(t) : NaN;
    };
    const hasHeader = cells[0].some(c => c !== '' && Number.isNaN(num(c)));
    const header = hasHeader ? cells[0] : cells[0].map((_, i) => 'col' + (i + 1));
    const body = hasHeader ? cells.slice(1) : cells;
    need(body.length > 0, 'The file has a header but no data rows.', 'Tệp chỉ có dòng tiêu đề, không có dữ liệu.');
    const columns = header.map((_, j) => body.map(r => (r[j] === undefined || r[j] === '') ? NaN : num(r[j])));
    const bad = columns.map(col => col.reduce((n, v) => n + (Number.isFinite(v) ? 0 : 1), 0));
    const usable = header.map((_, j) => j).filter(j => bad[j] === 0);
    return { header, columns, bad, usable, rows: body.length, separator: String(sep) };
  }

  const DSP = {
    dft, idft, window: window_, spectrum, stats, db, convolve, correlate, welch, coherence, stft,
    lfilter, response, gainSos, sosfilt, sosfiltfilt, firwin, butter, sos2tf, polymul, medianFilter,
    movingAverage, mirror, rng, parseNumbers, parseCSV, need, finite
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = DSP; else root.DSP = DSP;
})(this);
