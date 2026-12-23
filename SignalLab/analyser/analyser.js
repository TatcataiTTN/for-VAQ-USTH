/* Analyser: the learner's own numbers, CSV or image, processed only in this browser. */
(function () {
  'use strict';
  const { T, P, TT, fmt, table, figure, plot, image, zoom, controls, download, errorBox, esc } = LAB;
  const MAX_FILE = 5 * 1024 * 1024, MAX_IMG = 10 * 1024 * 1024, MAX_N = 200000, MAX_SIDE = 512;
  const $ = s => document.querySelector(s);
  LAB.frame();
  const app = $('#app');
  app.innerHTML = '<p class="muted"><a href="../index.html">SignalLab</a> &rsaquo; Analyser</p><h1>' + T('Analyser', 'Phân tích dữ liệu') + '</h1>' + '<p class="xlinks"><a href="exam.html">' + T('Exam blueprint and weak topics', 'Ma trận đề và chủ đề yếu') + '</a></p>' +
    P(['Your numbers and files are read by this page only. Nothing is uploaded and nothing is stored: the page is configured to block network connections from scripts.',
      'Số liệu và tệp của bạn chỉ được trang này đọc. Không gửi đi đâu và không lưu lại: trang được cấu hình để chặn mọi kết nối mạng từ mã lệnh.']) +
    '<div class="tabs" role="tablist"><button type="button" class="btn" role="tab" id="tab-s" aria-selected="true">' + T('Signal', 'Tín hiệu') + '</button><button type="button" class="btn alt" role="tab" id="tab-i" aria-selected="false">' + T('Image', 'Ảnh') + '</button></div>' +
    '<section id="sig"></section><section id="img" hidden></section>';
  function tab(name) {
    for (const [id, sec] of [['s', 'sig'], ['i', 'img']]) {
      const on = id === name;
      $('#' + sec).hidden = !on; $('#tab-' + id).className = 'btn' + (on ? '' : ' alt'); $('#tab-' + id).setAttribute('aria-selected', on);
    }
    window.dispatchEvent(new Event('resize'));
  }
  $('#tab-s').addEventListener('click', () => tab('s'));
  $('#tab-i').addEventListener('click', () => tab('i'));
  const box = (host, title) => { const d = document.createElement('div'); d.className = 'labx'; d.innerHTML = '<h2>' + title + '</h2>'; host.appendChild(d); return d; };
  const add = (host, html) => { const d = document.createElement('div'); d.innerHTML = html; host.appendChild(d); return d; };
  const figs = (host, list, cols) => {
    const d = add(host, ''); d.className = 'figs' + (cols ? ' cols' : '');
    const o = {}; list.forEach(f => { o[f.id] = figure(f); d.appendChild(o[f.id]); });
    return o;
  };
  const guard = (errEl, f) => { try { errorBox(errEl, null); f(); return true; } catch (e) { errorBox(errEl, e); return false; } };
  const num = (s, en, vi) => { const v = Number(String(s).trim().replace(',', '.')); DSP.need(String(s).trim() !== '' && Number.isFinite(v), en + ' must be a number.', vi + ' phải là một số.'); return v; };

  /* ================= signal ================= */
  const S = { x: null, csv: null };
  const sIn = box($('#sig'), T('1. Data', '1. Dữ liệu'));
  add(sIn, '<p><button type="button" class="btn alt" data-sample="vib">' + T('Sample: simulated vibration', 'Mẫu: rung động mô phỏng') + '</button> <button type="button" class="btn alt" data-sample="step">' + T('Sample: noisy step', 'Mẫu: bước nhảy có nhiễu') + '</button></p>' +
    '<div class="ctl"><label class="ctlname" for="paste">' + T('Paste numbers (spaces, new lines, commas or ;)', 'Dán số (cách bằng dấu cách, xuống dòng, phẩy hoặc ;)') + '</label><textarea id="paste" rows="4" spellcheck="false"></textarea>' +
    '<label class="opt1"><input type="checkbox" id="dec"><span>' + T('comma is the decimal mark', 'dấu phẩy là dấu thập phân') + '</span></label><button type="button" class="btn" id="usepaste">' + T('Analyse pasted numbers', 'Phân tích số đã dán') + '</button></div>' +
    '<div class="ctl"><label class="ctlname" for="file">' + T('Or open a CSV/text file (max 5 MB)', 'Hoặc mở tệp CSV/văn bản (tối đa 5 MB)') + '</label><input type="file" id="file" accept=".csv,.txt,.tsv,text/csv,text/plain">' +
    '<label class="opt1"><input type="checkbox" id="skip"><span>' + T('drop rows with missing or non-numeric values', 'bỏ dòng thiếu hoặc không phải số') + '</span></label></div>' +
    '<div id="cols" class="ctl"></div><div class="laberr" id="s-err" role="alert" hidden></div><div class="labout" id="s-info" aria-live="polite">' + T('No data yet: choose a sample, paste numbers or open a file.', 'Chưa có dữ liệu: chọn mẫu, dán số hoặc mở tệp.') + '</div>');
  const sOut = add($('#sig'), ''); sOut.hidden = true;
  const sSet = box(sOut, T('2. Settings', '2. Thiết lập'));
  const setErr = add(sSet, ''); setErr.className = 'laberr'; setErr.hidden = true;
  const sCtl = controls(add(sSet, ''), [
    { id: 'fs', type: 'text', label: ['Sampling rate fₛ (Hz)', 'Tần số lấy mẫu fₛ (Hz)'], value: '1000' },
    { id: 'win', type: 'radio', label: ['Window', 'Cửa sổ'], value: 'hann', options: [['rect', 'rectangular', 'chữ nhật'], ['hann', 'Hann'], ['hamming', 'Hamming'], ['blackman', 'Blackman']] },
    { id: 'db', type: 'check', label: ['Spectrum in dB', 'Phổ theo dB'], value: false },
    { id: 'demean', type: 'check', label: ['Remove the mean before the spectrum', 'Trừ trung bình trước khi tính phổ'], value: true },
    { id: 'seg', type: 'radio', label: ['Segment length (PSD, spectrogram)', 'Độ dài đoạn (PSD, spectrogram)'], value: '256', options: [['64', '64'], ['128', '128'], ['256', '256'], ['512', '512'], ['1024', '1024']] },
    { id: 'flt', type: 'radio', label: ['Filter', 'Bộ lọc'], value: 'none', options: [['none', 'none', 'không'], ['ma', 'moving average', 'trung bình trượt'], ['med', 'median'], ['fir', 'FIR (Hamming)'], ['iir', 'Butterworth']] },
    { id: 'band', type: 'radio', label: ['Type (FIR, Butterworth)', 'Kiểu (FIR, Butterworth)'], value: 'lowpass', options: [['lowpass', 'low-pass', 'thông thấp'], ['highpass', 'high-pass', 'thông cao'], ['bandpass', 'band-pass', 'thông dải'], ['bandstop', 'band-stop', 'chặn dải']] },
    { id: 'order', type: 'text', label: ['Order (FIR/Butterworth) or window length (average/median)', 'Bậc (FIR/Butterworth) hoặc độ dài cửa sổ (trung bình/median)'], value: '4' },
    { id: 'f1', type: 'text', label: ['Cut-off f1 (Hz)', 'Tần số cắt f1 (Hz)'], value: '100' },
    { id: 'f2', type: 'text', label: ['Cut-off f2 (band types, Hz)', 'Tần số cắt f2 (lọc dải, Hz)'], value: '200' },
    { id: 'zero', type: 'check', label: ['Zero-phase Butterworth', 'Butterworth pha không'], value: true }
  ], () => analyse());
  const sRes = box(sOut, T('3. Results', '3. Kết quả'));
  const stat = add(sRes, '');
  const F = figs(sRes, [
    { id: 't', title: ['Time domain', 'Miền thời gian'], x: ['time (s)', 'thời gian (s)'] },
    { id: 's', title: ['One-sided amplitude spectrum', 'Phổ biên độ một phía'], x: ['frequency (Hz)', 'tần số (Hz)'] },
    { id: 'p', title: ['Welch PSD (dB re unit²/Hz)', 'PSD Welch (dB so với đơn vị²/Hz)'], x: ['frequency (Hz)', 'tần số (Hz)'] },
    { id: 'g', title: ['Spectrogram (dB, 60 dB range)', 'Spectrogram (dB, dải 60 dB)'], x: ['time (s)', 'thời gian (s)'], y: ['frequency (Hz)', 'tần số (Hz)'] },
    { id: 'h', title: ['Histogram of values', 'Histogram giá trị'], x: ['value', 'giá trị'], y: ['count', 'số lần'] }]);
  const peaks = add(sRes, '');
  add(sRes, '<p><button type="button" class="btn alt" id="s-dl">' + T('Download data and filtered signal (CSV)', 'Tải dữ liệu và tín hiệu đã lọc (CSV)') + '</button></p>' +
    P(['A spectral peak is an observation, not a diagnosis. The result depends on fₛ being right, on the sensor, on anti-aliasing before sampling and on the record length.',
      'Đỉnh phổ là một quan sát, chưa phải chẩn đoán. Kết quả phụ thuộc vào fₛ đúng, cảm biến, lọc chống chồng phổ trước khi lấy mẫu và độ dài bản ghi.']));
  let dl = null;
  $('#s-dl').addEventListener('click', () => { if (dl) download('analysis.csv', dl[0], dl[1]); });

  function load(x, fs, info) {
    DSP.need(x.length <= MAX_N, 'Too many samples (' + x.length + '); the limit is ' + MAX_N + '.', 'Quá nhiều mẫu (' + x.length + '); giới hạn là ' + MAX_N + '.');
    DSP.finite(x);
    S.x = Array.from(x);
    if (fs) sCtl.set('fs', String(+fs.toPrecision(8)));
    const L = [1024, 512, 256, 128, 64].find(v => v <= x.length / 4) || 64;
    sCtl.set('seg', String(L));
    $('#s-info').innerHTML = info; sOut.hidden = false; analyse();
  }
  function invalid() { S.x = null; dl = null; sOut.hidden = true; $('#s-info').innerHTML = T('No data loaded.', 'Chưa nạp được dữ liệu.'); }

  /* draw long records as min/max per pixel column */
  function thin(t, y) {
    if (y.length <= 4000) return [t, y];
    const step = Math.ceil(y.length / 2000), a = [], b = [];
    for (let i = 0; i < y.length; i += step) {
      let lo = i, hi = i;
      for (let j = i; j < Math.min(y.length, i + step); j++) { if (y[j] < y[lo]) lo = j; if (y[j] > y[hi]) hi = j; }
      for (const j of lo < hi ? [lo, hi] : [hi, lo]) { a.push(t[j]); b.push(y[j]); }
    }
    return [a, b];
  }
  function filtered(x, fs, v) {
    if (v.flt === 'none') return null;
    const order = num(v.order, 'Order or window length', 'Bậc hoặc độ dài cửa sổ');
    DSP.need(Number.isInteger(order) && order >= 1, 'Order or window length must be a positive integer.', 'Bậc hoặc độ dài cửa sổ phải là số nguyên dương.');
    if (v.flt === 'ma' || v.flt === 'med') {
      DSP.need(order <= Math.min(501, x.length), 'Window length must not exceed 501 or the record length.', 'Độ dài cửa sổ không quá 501 và không quá độ dài bản ghi.');
      return v.flt === 'ma' ? DSP.movingAverage(x, order) : DSP.medianFilter(x, order);
    }
    const f1 = num(v.f1, 'Cut-off f1', 'Tần số cắt f1');
    const cut = v.band === 'bandpass' || v.band === 'bandstop' ? [f1, num(v.f2, 'Cut-off f2', 'Tần số cắt f2')] : f1;
    if (v.flt === 'fir') {
      DSP.need(order <= 1000, 'FIR order is limited to 1000 here.', 'Bậc FIR ở đây giới hạn 1000.');
      return DSP.lfilter(DSP.firwin(order + 1, cut, fs, v.band, 'hamming'), [1], x);
    }
    const sos = DSP.butter(order, cut, fs, v.band);
    return v.zero ? DSP.sosfiltfilt(sos, x) : DSP.sosfilt(sos, x);
  }
  function analyse() {
    if (!S.x) return;
    errorBox(setErr, null);
    let v, fs;
    if (!guard(setErr, () => { v = sCtl.values(); fs = num(v.fs, 'fₛ', 'fₛ'); DSP.need(fs > 0, 'fₛ must be positive.', 'fₛ phải dương.'); })) { sRes.hidden = true; return; }
    sRes.hidden = false;
    const x = S.x, N = x.length, t = x.map((_, i) => i / fs), st = DSP.stats(x);
    let y = null;
    guard(setErr, () => { y = filtered(x, fs, v); });     /* a bad filter setting keeps the unfiltered results */
    const rows = [['N', N], [['Duration (s)', 'Thời lượng (s)'], N / fs], [['Minimum / maximum', 'Nhỏ nhất / lớn nhất'], fmt(st.min) + ' / ' + fmt(st.max)],
      [['Mean', 'Trung bình'], st.mean], [['Median', 'Trung vị'], st.median], [['Standard deviation (÷N)', 'Độ lệch chuẩn (÷N)'], st.std],
      [['Sample std (÷(N−1))', 'Độ lệch chuẩn mẫu (÷(N−1))'], st.sampleStd], ['RMS', st.rms], [['Peak-to-peak', 'Đỉnh-đỉnh'], st.peakToPeak],
      [['Crest factor', 'Hệ số đỉnh'], st.crest], [['Skewness', 'Độ lệch (skewness)'], st.skewness], [['Kurtosis (Gaussian = 3)', 'Kurtosis (Gauss = 3)'], st.kurtosis]];
    if (y) rows.push([['RMS after the filter', 'RMS sau lọc'], DSP.stats(y).rms]);
    stat.innerHTML = table(null, rows) + (st.std === 0 ? P(['The record is constant: skewness and kurtosis are not defined.', 'Bản ghi là hằng số: skewness và kurtosis không xác định.']) : '');
    const series = [];
    const a = thin(t, x); series.push({ x: a[0], y: a[1], name: ['input', 'ngõ vào'], color: y ? '#8a93a8' : '#273896', width: 1 });
    if (y) { const b = thin(t, y); series.push({ x: b[0], y: b[1], name: ['filtered', 'sau lọc'], color: '#273896', width: 1.2 }); }
    plot(F.t, { series });
    const spec = q => { const m = v.demean ? DSP.stats(q).mean : 0; return DSP.spectrum(m ? Array.from(q, e => e - m) : q, fs, v.win); };
    const enough = N >= 4;
    for (const id of ['s', 'p', 'g']) F[id].hidden = false;
    if (!enough) { F.s.hidden = F.p.hidden = F.g.hidden = true; peaks.innerHTML = P(['At least 4 samples are needed for spectra.', 'Cần ít nhất 4 mẫu để tính phổ.']); }
    else {
      const X = spec(x), Y = y ? spec(y) : null, tr = q => v.db ? Array.from(q, e => Math.max(-120, DSP.db(e))) : q;
      const ss = [{ x: X.f, y: tr(X.amp), name: ['input', 'ngõ vào'], color: y ? '#8a93a8' : '#273896' }];
      if (Y) ss.push({ x: Y.f, y: tr(Y.amp), name: ['filtered', 'sau lọc'], color: '#273896' });
      plot(F.s, { xr: [0, fs / 2], series: ss });
      const list = [], top = Math.max(...X.amp);
      for (let k = 1; k < X.amp.length - 1; k++) if (X.amp[k] > X.amp[k - 1] && X.amp[k] >= X.amp[k + 1] && X.amp[k] > top * 0.05) list.push([X.f[k], X.amp[k]]);
      list.sort((p, q) => q[1] - p[1]);
      peaks.innerHTML = '<h3>' + T('Largest spectral peaks of the input', 'Các đỉnh phổ lớn nhất của ngõ vào') + '</h3>' +
        (list.length && top > 0 ? table([['f (Hz)', 'f (Hz)'], ['Amplitude', 'Biên độ']], list.slice(0, 5)) : P(['No peak above 5 % of the maximum.', 'Không có đỉnh nào trên 5 % giá trị lớn nhất.'])) +
        P(['Bin spacing fₛ/N = ' + fmt(fs / N) + ' Hz.', 'Khoảng cách bin fₛ/N = ' + fmt(fs / N) + ' Hz.']);
      const L = Math.min(+v.seg, N);
      const dB = q => Array.from(q, e => Math.max(-150, DSP.db(e, true)));
      const w = DSP.welch(x, fs, L, Math.floor(L / 2), 'hann'), ps = [{ x: w.f, y: dB(w.p), name: ['input', 'ngõ vào'], color: y ? '#8a93a8' : '#273896' }];
      if (y) { const wy = DSP.welch(y, fs, L, Math.floor(L / 2), 'hann'); ps.push({ x: wy.f, y: dB(wy.p), name: ['filtered', 'sau lọc'], color: '#273896' }); }
      const hiP = Math.max(...ps.flatMap(q => q.y));
      plot(F.p, { xr: [0, fs / 2], yr: [hiP - 100, hiP + 5], series: ps });
      if (N < 2 * L) F.g.hidden = true;
      else {
        const hop = Math.max(Math.floor(L / 4), Math.ceil((N - L) / 800) || 1), sg = DSP.stft(y || x, fs, L, hop, 'hann');
        let zm = -200; const z = sg.frames.map(fr => Array.from(fr, e => { const d = Math.max(-200, DSP.db(e)); if (d > zm) zm = d; return d; }));
        for (const fr of z) for (let k = 0; k < fr.length; k++) fr[k] = Math.max(zm - 60, fr[k]);
        plot(F.g, { h: 260, xr: [0, N / fs], yr: [0, fs / 2], heat: { t0: (L / 2 - hop / 2) / fs, t1: sg.t[sg.t.length - 1] + hop / 2 / fs, f1: fs / 2, z, zr: [zm - 60, zm] } });
      }
    }
    const bins = st.peakToPeak ? Math.min(60, Math.max(1, Math.ceil(Math.sqrt(N)))) : 1, h = new Array(bins).fill(0), wbin = st.peakToPeak / bins || 1;
    for (const q of x) h[Math.min(bins - 1, Math.floor((q - st.min) / wbin))]++;
    plot(F.h, { h: 180, yr: [0, Math.max(...h) * 1.1], series: [{ x: h.map((_, i) => st.min + (i + 0.5) * wbin), y: h, type: 'stem', width: 3, label: 'n' }] });
    dl = [y ? ['t_s', 'x', 'y_filtered'] : ['t_s', 'x'], x.map((q, i) => y ? [t[i], q, y[i]] : [t[i], q])];
  }

  const SAMPLES = {
    vib() {
      const g = DSP.rng(2019);
      return { fs: 2000, x: Array.from({ length: 4096 }, (_, n) => { const s = n / 2000; return +(Math.sin(2 * Math.PI * 25 * s) + 0.4 * Math.sin(2 * Math.PI * 50 * s) + 0.25 * Math.sin(2 * Math.PI * 310 * s) + 0.3 * g.normal()).toFixed(5); }),
        info: T('Simulated vibration (seed 2019): 25 Hz, 50 Hz, 310 Hz and noise; fₛ = 2000 Hz. Not a measurement of any machine.', 'Rung động mô phỏng (seed 2019): 25 Hz, 50 Hz, 310 Hz và nhiễu; fₛ = 2000 Hz. Không phải số đo từ máy nào.') };
    },
    step() {
      const g = DSP.rng(7);
      return { fs: 100, x: Array.from({ length: 600 }, (_, n) => +((n < 300 ? 1 : 3) + 0.15 * g.normal() + (n % 149 === 100 ? 2 : 0)).toFixed(4)),
        info: T('Simulated sensor step with noise and isolated spikes (seed 7); fₛ = 100 Hz.', 'Tín hiệu cảm biến mô phỏng: bước nhảy, nhiễu và vài xung gai (seed 7); fₛ = 100 Hz.') };
    }
  };
  const sErr = $('#s-err');
  app.querySelectorAll('[data-sample]').forEach(b => b.addEventListener('click', () => guard(sErr, () => {
    $('#cols').innerHTML = '';
    const d = SAMPLES[b.dataset.sample](); sCtl.set('f1', String(d.fs / 10)); sCtl.set('f2', String(d.fs / 5)); load(d.x, d.fs, d.info);
  })));
  $('#usepaste').addEventListener('click', () => {
    $('#cols').innerHTML = '';
    if (!guard(sErr, () => {
      const x = DSP.parseNumbers($('#paste').value, $('#dec').checked);
      load(x, null, T(x.length + ' pasted numbers. Set fₛ below; it cannot be guessed.', x.length + ' số đã dán. Hãy đặt fₛ bên dưới; không thể đoán được.'));
    })) invalid();
  });
  function pickColumn(j) {
    if (!guard(sErr, () => {
      const c = S.csv; let col = c.columns[j], keep = col.map((_, i) => i);
      if (c.bad[j]) {
        DSP.need($('#skip').checked, 'Column "' + c.header[j].slice(0, 30) + '" has ' + c.bad[j] + ' missing or non-numeric cell(s), first in data row ' + (col.findIndex(q => !Number.isFinite(q)) + 1) + '. Fix the file or tick "drop rows".',
          'Cột "' + c.header[j].slice(0, 30) + '" có ' + c.bad[j] + ' ô thiếu hoặc không phải số, đầu tiên ở dòng dữ liệu ' + (col.findIndex(q => !Number.isFinite(q)) + 1) + '. Hãy sửa tệp hoặc chọn "bỏ dòng".');
        keep = keep.filter(i => Number.isFinite(col[i]));
        DSP.need(keep.length > 0, 'This column has no numeric value at all.', 'Cột này không có giá trị số nào.');
      }
      /* a time column: named t/time and strictly increasing with a constant step */
      let fs = null, note = '';
      const tj = c.header.findIndex(h => /^\s*(t|time|t_s|time_s|t \(s\)|thời gian)\s*$/i.test(h));
      if (tj >= 0 && tj !== j && !c.bad[tj] && c.rows > 2) {
        const tt = c.columns[tj], dt = (tt[tt.length - 1] - tt[0]) / (tt.length - 1);
        const uniform = dt > 0 && tt.every((q, i) => i === 0 || Math.abs(q - tt[i - 1] - dt) <= 0.01 * dt);
        if (uniform) { fs = 1 / dt; note = T(' fₛ taken from the time column (assumed in seconds).', ' fₛ lấy từ cột thời gian (giả định đơn vị giây).'); }
        else note = T(' The time column is not evenly spaced: set fₛ yourself; spectra assume uniform sampling.', ' Cột thời gian không đều: hãy tự đặt fₛ; phổ giả định lấy mẫu đều.');
      }
      const dropped = col.length - keep.length;
      load(keep.map(i => col[i]), fs, T('Column "' + esc(c.header[j].slice(0, 40)) + '": ' + keep.length + ' samples.', 'Cột "' + esc(c.header[j].slice(0, 40)) + '": ' + keep.length + ' mẫu.') + note +
        (dropped ? ' <b>' + T(dropped + ' rows were dropped; sampling is no longer uniform there.', 'Đã bỏ ' + dropped + ' dòng; tại đó việc lấy mẫu không còn đều.') + '</b>' : ''));
    })) invalid();
  }
  function useCSV(text) {
    S.csv = DSP.parseCSV(text);
    const c = S.csv, shown = c.header.slice(0, 20);
    DSP.need(c.columns.some((col, j) => c.bad[j] < c.rows), 'No column contains numbers.', 'Không có cột nào chứa số.');
    $('#cols').innerHTML = '<span class="ctlname">' + T('Column to analyse', 'Cột cần phân tích') + '</span>' + shown.map((h, j) => c.bad[j] < c.rows ? '<label class="opt1"><input type="radio" name="col" value="' + j + '">' + esc(h.slice(0, 30) || 'col' + (j + 1)) + (c.bad[j] ? ' (!)' : '') + '</label>' : '').join('');
    const radios = [...$('#cols').querySelectorAll('input')];
    radios.forEach(r => r.addEventListener('change', () => pickColumn(+r.value)));
    const first = radios.find(r => !/^\s*(t|time|t_s|time_s|thời gian)\s*$/i.test(c.header[+r.value])) || radios[0];
    first.checked = true; pickColumn(+first.value);
  }
  $('#file').addEventListener('change', e => {
    const f = e.target.files[0];
    if (!f) return;
    $('#cols').innerHTML = '';
    if (!guard(sErr, () => DSP.need(f.size <= MAX_FILE, 'The file is larger than 5 MB.', 'Tệp lớn hơn 5 MB.'))) { invalid(); return; }
    f.text().then(text => {
      if (!guard(sErr, () => {
        DSP.need(text.indexOf('\u0000') < 0, 'This looks like a binary file, not CSV or text.', 'Đây có vẻ là tệp nhị phân, không phải CSV hay văn bản.');
        useCSV(text);
      })) invalid();
    }, () => { guard(sErr, () => DSP.need(false, 'The file could not be read.', 'Không đọc được tệp.')); invalid(); });
  });
  $('#skip').addEventListener('change', () => { const r = $('#cols input:checked'); if (r) pickColumn(+r.value); });

  /* ================= image ================= */
  const M = { grey: null };
  const iIn = box($('#img'), T('1. Image', '1. Ảnh'));
  add(iIn, '<p><button type="button" class="btn alt" id="i-sample">' + T('Sample: simulated panel', 'Mẫu: tấm vỏ mô phỏng') + '</button></p>' +
    '<div class="ctl"><label class="ctlname" for="ifile">' + T('Or open an image (PNG, JPEG, …; max 10 MB)', 'Hoặc mở ảnh (PNG, JPEG, …; tối đa 10 MB)') + '</label><input type="file" id="ifile" accept="image/*"></div>' +
    '<div class="laberr" id="i-err" role="alert" hidden></div><div class="labout" id="i-info" aria-live="polite">' + T('No image yet.', 'Chưa có ảnh.') + '</div>');
  const iOut = add($('#img'), ''); iOut.hidden = true;
  const iSet = box(iOut, T('2. Processing', '2. Xử lý'));
  const iSetErr = add(iSet, ''); iSetErr.className = 'laberr'; iSetErr.hidden = true;
  const iCtl = controls(add(iSet, ''), [
    { id: 'op', type: 'radio', label: ['Operation', 'Phép xử lý'], value: 'gauss', options: [['mean', 'mean', 'trung bình'], ['gauss', 'Gaussian', 'Gauss'], ['median', 'median', 'trung vị'], ['sharp', 'sharpen', 'làm sắc'], ['sobel', 'Sobel'], ['otsu', 'Otsu threshold', 'ngưỡng Otsu'], ['eq', 'histogram equalisation', 'cân bằng histogram']] },
    { id: 'size', type: 'radio', label: ['Window (mean, median)', 'Cửa sổ (trung bình, median)'], value: '3', options: [['3', '3×3'], ['5', '5×5'], ['7', '7×7']] },
    { id: 'sigma', type: 'range', label: ['Gaussian sigma', 'sigma Gauss'], min: 0.3, max: 5, step: 0.1, value: 1.5 }
  ], () => process());
  const iRes = box(iOut, T('3. Results', '3. Kết quả'));
  const iStat = add(iRes, '');
  const G = figs(iRes, [{ id: 'a', title: ['Grey input (click to zoom)', 'Ảnh xám vào (bấm để phóng)'] }, { id: 'o', title: ['Result', 'Kết quả'] }, { id: 'd', title: ['Result − input (mid-grey = 0)', 'Ra trừ vào (xám giữa = 0)'] },
    { id: 's', title: ['Log magnitude of the 2-D DFT (centred)', 'Log biên độ DFT 2D (tâm ở giữa)'] }, { id: 'h', title: ['Histograms', 'Histogram'], x: ['grey level', 'mức xám'] }], true);
  const iZoom = add(iRes, '');
  add(iRes, '<p><button type="button" class="btn alt" id="i-dl">' + T('Download result (PNG)', 'Tải ảnh kết quả (PNG)') + '</button></p>');
  $('#i-dl').addEventListener('click', () => {
    const a = document.createElement('a'); a.href = G.o.querySelector('canvas').toDataURL('image/png'); a.download = 'result.png';
    document.body.appendChild(a); a.click(); a.remove();
  });
  let out = null;
  const showZoom = (r, c) => { iZoom.innerHTML = zoom([[['Input', 'Vào'], M.grey], [['Result', 'Ra'], out]], r, c); };
  function loadImage(img, info) {
    M.grey = img; $('#i-info').innerHTML = info; iOut.hidden = false;
    const F2 = IMG.fft2(img.d, null, img.w, img.h), mag = F2.re.map((q, i) => Math.log(1 + Math.hypot(q, F2.im[i])));
    image(G.a, img, { onPick: showZoom });
    image(G.s, IMG.make(img.w, img.h, IMG.fftshift(mag, img.w, img.h)), { max: Math.max(...mag) || 1 });
    process();
  }
  function process() {
    const a = M.grey;
    if (!a) return;
    guard(iSetErr, () => {
      const v = iCtl.values(), size = +v.size;
      let o;
      if (v.op === 'mean') o = IMG.correlate(a, IMG.box(size), 'reflect');
      else if (v.op === 'gauss') o = IMG.gaussian(a, v.sigma, 'reflect');
      else if (v.op === 'median') o = IMG.median(a, size, 'reflect');
      else if (v.op === 'sharp') o = IMG.correlate(a, [[0, -1, 0], [-1, 5, -1], [0, -1, 0]], 'reflect');
      else if (v.op === 'sobel') { const p = IMG.correlate(a, IMG.sobelX, 'reflect'), q = IMG.correlate(a, IMG.sobelY, 'reflect'); o = IMG.map(p, (e, i) => Math.hypot(e, q.d[i])); }
      else if (v.op === 'otsu') { const t = IMG.otsu(a); o = IMG.map(a, e => e > t ? 255 : 0); o.t = t; }
      else {
        const h = IMG.histogram(IMG.toU8(a)), cdf = []; h.reduce((s, c, i) => (cdf[i] = s + c), 0);
        const lo = cdf.find(c => c > 0), den = a.d.length - lo;
        o = den ? IMG.map(IMG.toU8(a), e => Math.floor((cdf[e] - lo) / den * 255 + 0.5)) : IMG.map(a, e => e);
      }
      out = IMG.toU8(o);
      image(G.o, out, { onPick: showZoom });
      image(G.d, IMG.map(out, (e, i) => e - a.d[i]), { signed: true });
      const ha = IMG.histogram(a), ho = IMG.histogram(out), idx = ha.map((_, i) => i);
      plot(G.h, { xr: [-2, 257], series: [{ x: idx, y: ha, name: ['input', 'vào'], color: '#8a93a8' }, { x: idx, y: ho, name: ['result', 'ra'], color: '#273896' }] });
      const s = DSP.stats(a.d), r = DSP.stats(out.d);
      const rows = [[['Size (width × height)', 'Kích thước (rộng × cao)'], a.w + ' × ' + a.h], [['Input mean / std', 'Vào: trung bình / độ lệch'], fmt(s.mean, 2) + ' / ' + fmt(s.std, 2)],
        [['Input min / max', 'Vào: nhỏ nhất / lớn nhất'], s.min + ' / ' + s.max], [['Result mean / std', 'Ra: trung bình / độ lệch'], fmt(r.mean, 2) + ' / ' + fmt(r.std, 2)], [['MSE result vs input', 'MSE ra so vào'], IMG.mse(a, out)]];
      if (o.t !== undefined) rows.push([['Otsu threshold', 'Ngưỡng Otsu'], o.t]);
      iStat.innerHTML = table(null, rows);
      showZoom(Math.floor(a.h / 2), Math.floor(a.w / 2));
    });
  }
  const iErr = $('#i-err');
  const noImage = () => { M.grey = null; iOut.hidden = true; $('#i-info').innerHTML = T('No image loaded.', 'Chưa nạp được ảnh.'); };
  $('#i-sample').addEventListener('click', () => guard(iErr, () =>
    loadImage(IMG.plate(128, 7, 8).image, T('Simulated 128 × 128 panel with noise (seed 7).', 'Tấm vỏ mô phỏng 128 × 128 có nhiễu (seed 7).'))));
  $('#ifile').addEventListener('change', e => {
    const f = e.target.files[0];
    if (!f) return;
    const fail = (en, vi) => { guard(iErr, () => DSP.need(false, en, vi)); noImage(); };
    if (f.size > MAX_IMG) return fail('The image file is larger than 10 MB.', 'Tệp ảnh lớn hơn 10 MB.');
    const url = URL.createObjectURL(f), im = new Image();
    im.onerror = () => { URL.revokeObjectURL(url); fail('This file is not an image the browser can decode.', 'Trình duyệt không giải mã được tệp này thành ảnh.'); };
    im.onload = () => {
      URL.revokeObjectURL(url);
      const W = im.naturalWidth, H = im.naturalHeight;
      if (!W || !H) return fail('The image has no pixels.', 'Ảnh không có pixel nào.');
      const k = Math.min(1, MAX_SIDE / Math.max(W, H)), w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k));
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h).data, grey = IMG.make(w, h);
      for (let i = 0; i < w * h; i++) grey.d[i] = Math.floor(0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2] + 0.5);
      guard(iErr, () => loadImage(grey, T(W + ' × ' + H + ' pixels, converted to grey (0.299 R + 0.587 G + 0.114 B)' + (k < 1 ? ', reduced to ' + w + ' × ' + h : '') + '. Transparent parts become white.',
        W + ' × ' + H + ' pixel, đổi sang xám (0,299 R + 0,587 G + 0,114 B)' + (k < 1 ? ', thu nhỏ còn ' + w + ' × ' + h : '') + '. Phần trong suốt thành trắng.')));
    };
    im.src = url;
  });
})();
