/* Common page frame for the labs: header, controls, canvas figures, predictions, reference table.
   Loaded before the page script; ../shared/lectures.js (loaded after) handles language and self-checks. */
(function () {
  'use strict';
  const COLORS = ['#273896', '#ED1C24', '#1f8a4c', '#8a93a8', '#b36b00', '#6a3fb5'];
  const $ = (s, el) => (el || document).querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const T = (en, vi) => en === vi ? en : '<span class="l-en">' + en + '</span><span class="l-sep"> &middot; </span><span class="l-vi">' + vi + '</span>';
  const TT = a => Array.isArray(a) ? T(a[0], a[1]) : a;
  const P = a => Array.isArray(a) ? '<p class="bi">' + T(a[0], a[1]) + '</p>' : '<p class="bi">' + a + '</p>';
  const fmt = (v, d) => {
    if (v === null || v === undefined || Number.isNaN(v)) return '&mdash;';
    if (!Number.isFinite(v)) return v > 0 ? '&infin;' : '&minus;&infin;';
    if (v === 0) return '0';
    const a = Math.abs(v);
    if (a < 1e-9) return '0';
    if (a >= 1e6 || a < 1e-3) return v.toExponential(3);
    return String(+v.toFixed(d === undefined ? 4 : d));
  };
  const table = (head, rows) => '<div class="tw"><table>' + (head ? '<tr>' + head.map(h => '<th>' + TT(h) + '</th>').join('') + '</tr>' : '') +
    rows.map(r => '<tr>' + r.map(c => typeof c === 'number' ? '<td class="num">' + fmt(c) + '</td>' : '<td>' + TT(c) + '</td>').join('') + '</tr>').join('') + '</table></div>';

  function frame(active) {
    const link = (href, en, vi) => '<a class="navlink" href="' + href + '">' + T(en, vi) + '</a>';
    const head = document.createElement('header');
    head.className = 'top';
    head.innerHTML = '<div class="wrap"><a class="brand" href="../index.html"><svg width="30" height="30" viewBox="0 0 36 36"><rect width="36" height="36" rx="10" fill="#273896"/><path d="M3 19Q10 -2 18 18T33 17" stroke="white" stroke-width="3" fill="none"/><circle cx="28" cy="8" r="4" fill="#ED1C24"/></svg><span>SignalLab<small>AE2.019 &middot; USTH</small></span></a><nav>' +
      link('../lectures/index.html', 'Lectures', 'Bài giảng') + link('../practice/index.html', 'Practice', 'Luyện tập') +
      link('../lab/index.html', 'Lab', 'Thí nghiệm') + link('../analyser/index.html', 'Analyser', 'Phân tích dữ liệu') +
      '<div class="langfab-inline"><button type="button" data-lang-set="en">EN</button><button type="button" data-lang-set="both">EN+VI</button><button type="button" data-lang-set="vi">VI</button></div></nav></div>';
    document.body.insertBefore(head, document.body.firstChild);
    const foot = document.createElement('footer');
    foot.className = 'foot';
    foot.innerHTML = '<div class="wrap">' + P(['Unofficial self-study material for AE2.019 Signal and Image Processing (USTH). Self-authored; all data are simulated unless you load your own, which stays in this browser. For learning only, not for maintenance or flight-safety decisions.',
      'Tài liệu tự học không chính thức cho môn AE2.019 Xử lý tín hiệu và hình ảnh (USTH). Tự biên soạn; mọi dữ liệu là mô phỏng trừ khi bạn nạp dữ liệu riêng, và dữ liệu đó không rời khỏi trình duyệt. Chỉ để học, không dùng cho quyết định bảo dưỡng hay an toàn bay.']) + '</div>';
    document.body.appendChild(foot);
  }

  /* ---------- canvas figures ---------- */
  const figs = [];
  function figure(spec) {
    const el = document.createElement('figure');
    el.className = 'fig'; el.id = 'fig-' + spec.id;
    el.innerHTML = (spec.title ? '<div class="ftitle">' + TT(spec.title) + '</div>' : '') + '<div class="keys"></div>' +
      (spec.y ? '<div class="yl">&uarr; ' + TT(spec.y) + '</div>' : '') +
      '<canvas role="img"></canvas>' + (spec.x ? '<div class="xl">' + TT(spec.x) + ' &rarr;</div>' : '') +
      '<div class="readout" aria-live="off"></div>' + (spec.cap ? '<figcaption>' + TT(spec.cap) + '</figcaption>' : '');
    return el;
  }
  function ticks(a, b, n, whole) {
    const step0 = (b - a) / Math.max(1, n), mag = Math.pow(10, Math.floor(Math.log10(step0))), r = step0 / mag;
    let step = (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * mag;
    if (whole) step = Math.max(1, Math.round(step));
    const out = [];
    for (let v = Math.ceil(a / step - 1e-9) * step; v <= b + step * 1e-9; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : +v.toPrecision(12));
    return out;
  }
  function extent(vals) {
    let a = Infinity, b = -Infinity;
    for (const v of vals) if (Number.isFinite(v)) { if (v < a) a = v; if (v > b) b = v; }
    if (a === Infinity) return [-1, 1];
    if (a === b) { a -= 1; b += 1; }
    return [a, b];
  }
  /* plot(el, {series:[{x,y,name:[en,vi],type,color,dash,width}], xr, yr, h, square, vlines, heat:{t,f,z,zr}, onClick}) */
  function plot(el, spec) {
    let f = figs.find(g => g.el === el);
    if (!f) {
      f = { el, hidden: {} }; figs.push(f);
      const cv = $('canvas', el);
      cv.addEventListener('pointermove', e => hover(f, e));
      cv.addEventListener('pointerdown', e => { hover(f, e); if (f.spec.onClick && f.inv) { const p = local(f, e); f.spec.onClick(f.inv.x(p[0]), f.inv.y(p[1])); } });
      cv.addEventListener('pointerleave', () => { $('.readout', el).textContent = ''; });
    }
    f.spec = spec;
    const keys = $('.keys', el), named = (spec.series || []).filter(s => s.name);
    const sig = named.map(s => TT(s.name) + s.color).join('|');
    if (sig !== f.sig) {
      f.sig = sig;
      keys.innerHTML = named.map((s, i) => '<label><input type="checkbox" data-k="' + i + '"' + (f.hidden[TT(s.name)] ? '' : ' checked') + '><i style="background:' + (s.color || COLORS[(spec.series.indexOf(s)) % COLORS.length]) + '"></i>' + TT(s.name) + '</label>').join('');
      keys.querySelectorAll('input').forEach(c => c.addEventListener('change', () => { f.hidden[TT(named[+c.dataset.k].name)] = !c.checked; draw(f); }));
    }
    draw(f);
  }
  function visible(f) { return (f.spec.series || []).filter(s => !(s.name && f.hidden[TT(s.name)])); }
  function local(f, e) { const r = $('canvas', f.el).getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function draw(f) {
    const cv = $('canvas', f.el), s = f.spec, w = cv.clientWidth;
    if (!w) return;
    const h = s.square ? Math.min(w, s.h || 360) : (s.h || 220), dpr = window.devicePixelRatio || 1;
    cv.width = w * dpr; cv.height = h * dpr; cv.style.height = h + 'px';
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const L = 46, R = 10, Top = 8, B = 20, all = s.series || [];
    let xr = s.xr, yr = s.yr;
    if (s.heat) { xr = xr || [s.heat.t0, s.heat.t1]; yr = yr || [0, s.heat.f1]; }
    if (!xr) xr = extent(all.flatMap(q => Array.from(q.x)));
    if (!yr) { yr = extent(all.flatMap(q => Array.from(q.y))); const pad = (yr[1] - yr[0]) * 0.08; yr = [yr[0] - pad, yr[1] + pad]; }
    let pw = w - L - R, ph = h - Top - B;
    if (s.square) {   /* same scale on both axes */
      const k = Math.min(pw / (xr[1] - xr[0]), ph / (yr[1] - yr[0])), cx = (xr[0] + xr[1]) / 2, cy = (yr[0] + yr[1]) / 2;
      xr = [cx - pw / k / 2, cx + pw / k / 2]; yr = [cy - ph / k / 2, cy + ph / k / 2];
    }
    const X = v => L + (v - xr[0]) / (xr[1] - xr[0]) * pw, Y = v => Top + (yr[1] - v) / (yr[1] - yr[0]) * ph;
    f.inv = { x: px => xr[0] + (px - L) / pw * (xr[1] - xr[0]), y: py => yr[1] - (py - Top) / ph * (yr[1] - yr[0]) };
    f.map = { X, Y };
    if (s.heat) {
      const z = s.heat.z, nt = z.length, nf = z[0].length, off = document.createElement('canvas');
      off.width = nt; off.height = nf;
      const og = off.getContext('2d'), im = og.createImageData(nt, nf), [z0, z1] = s.heat.zr;
      for (let i = 0; i < nt; i++) for (let k = 0; k < nf; k++) {
        const c = colour((z[i][k] - z0) / (z1 - z0)), p = ((nf - 1 - k) * nt + i) * 4;
        im.data[p] = c[0]; im.data[p + 1] = c[1]; im.data[p + 2] = c[2]; im.data[p + 3] = 255;
      }
      og.putImageData(im, 0, 0);
      g.imageSmoothingEnabled = false;
      g.drawImage(off, X(s.heat.t0), Y(s.heat.f1), X(s.heat.t1) - X(s.heat.t0), Y(0) - Y(s.heat.f1));
    }
    g.font = '11px system-ui,sans-serif'; g.fillStyle = '#5b6478'; g.strokeStyle = '#e6e9f3'; g.lineWidth = 1;
    g.textAlign = 'center';
    for (const v of ticks(xr[0], xr[1], Math.max(3, Math.floor(pw / 70)), s.intX)) {
      const x = X(v); if (!s.heat) { g.beginPath(); g.moveTo(x, Top); g.lineTo(x, Top + ph); g.stroke(); }
      g.fillText(+v.toPrecision(6), Math.min(w - 14, x), h - 6);
    }
    g.textAlign = 'right';
    for (const v of ticks(yr[0], yr[1], Math.max(3, Math.floor(ph / 40)))) {
      const y = Y(v); if (!s.heat) { g.beginPath(); g.moveTo(L, y); g.lineTo(w - R, y); g.stroke(); }
      g.fillText(+v.toPrecision(5), L - 5, y + 4);
    }
    g.save(); g.beginPath(); g.rect(L - 4, Top - 4, pw + 8, ph + 8); g.clip();
    for (const v of s.vlines || []) { g.strokeStyle = v.color || '#ED1C24'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(X(v.x), Top); g.lineTo(X(v.x), Top + ph); g.stroke(); g.setLineDash([]); }
    for (const q of visible(f)) {
      const col = q.color || COLORS[all.indexOf(q) % COLORS.length], n = q.x.length, type = q.type || 'line';
      g.strokeStyle = g.fillStyle = col; g.lineWidth = q.width || 1.6; g.setLineDash(q.dash || []);
      if (type === 'line' || type === 'step') {
        g.beginPath(); let pen = false;
        for (let i = 0; i < n; i++) {
          if (!Number.isFinite(q.y[i])) { pen = false; continue; }
          const x = X(q.x[i]), y = Y(q.y[i]);
          if (!pen) g.moveTo(x, y); else { if (type === 'step') g.lineTo(x, Y(q.y[i - 1])); g.lineTo(x, y); }
          pen = true;
        }
        g.stroke();
      } else {
        for (let i = 0; i < n; i++) {
          if (!Number.isFinite(q.y[i])) continue;
          const x = X(q.x[i]), y = Y(q.y[i]);
          if (type === 'stem') { g.beginPath(); g.moveTo(x, Y(Math.max(yr[0], Math.min(yr[1], 0)))); g.lineTo(x, y); g.stroke(); }
          g.beginPath();
          if (type === 'cross') { g.moveTo(x - 5, y - 5); g.lineTo(x + 5, y + 5); g.moveTo(x - 5, y + 5); g.lineTo(x + 5, y - 5); g.stroke(); }
          else if (type === 'ring') { g.arc(x, y, 5.5, 0, 7); g.stroke(); }
          else { g.arc(x, y, q.r || (n > 120 ? 1.6 : 3), 0, 7); g.fill(); }
        }
      }
      g.setLineDash([]);
    }
    if (s.overlay) s.overlay(g, X, Y);
    g.restore();
  }
  function colour(t) {   /* dark blue -> teal -> yellow, monotonic in lightness */
    t = Math.max(0, Math.min(1, t || 0));
    const stops = [[13, 8, 70], [39, 56, 150], [31, 134, 140], [110, 196, 90], [253, 231, 60]];
    const x = t * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(x)), a = x - i;
    return stops[i].map((v, k) => Math.round(v + (stops[i + 1][k] - v) * a));
  }
  function hover(f, e) {
    if (!f.inv) return;
    const [px, py] = local(f, e), x = f.inv.x(px), y = f.inv.y(py), s = f.spec, out = $('.readout', f.el);
    if (s.readout) { out.textContent = s.readout(x, y); return; }
    if (s.heat) {
      const z = s.heat.z, i = Math.max(0, Math.min(z.length - 1, Math.floor((x - s.heat.t0) / (s.heat.t1 - s.heat.t0) * z.length)));
      const k = Math.max(0, Math.min(z[0].length - 1, Math.round(y / s.heat.f1 * (z[0].length - 1))));
      out.textContent = 't=' + +x.toFixed(3) + '  f=' + +y.toFixed(1) + '  value=' + +z[i][k].toFixed(2);
      return;
    }
    const parts = ['x=' + +x.toPrecision(4)];
    visible(f).filter(q => q.x.length).slice(0, 4).forEach(q => {
      let best = 0, bd = Infinity;
      for (let i = 0; i < q.x.length; i++) { const d = Math.abs(q.x[i] - x); if (d < bd) { bd = d; best = i; } }
      parts.push((q.label || (q.name ? (Array.isArray(q.name) ? q.name[0] : q.name) : 'y')) + '(' + +(+q.x[best]).toPrecision(4) + ')=' + +(+q.y[best]).toPrecision(4));
    });
    out.textContent = parts.join('  ');
  }
  let timer = null;
  window.addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => figs.forEach(draw), 120); });

  /* ---------- grey / RGB image figures with pixel read-out ---------- */
  /* image(el, IMG, {signed, max, overlay(g,w,h), onPick(r,c)}); values are clipped to 0..255 for display */
  function image(el, img, opt) {
    opt = opt || {};
    const cv = $('canvas', el);
    cv.classList.add('pix');
    cv.width = img.w; cv.height = img.h; cv.style.width = '100%';
    const g = cv.getContext('2d'), data = g.createImageData(img.w, img.h);
    for (let i = 0; i < img.d.length; i++) {
      let v = img.d[i];
      if (opt.signed) v = 128 + v * 127 / (opt.max || 255);
      else if (opt.max) v = v * 255 / opt.max;
      const p = 4 * i;
      data.data[p] = data.data[p + 1] = data.data[p + 2] = v; data.data[p + 3] = 255;
      if (opt.tint && opt.tint[i]) { const c = opt.tint[i]; data.data[p] = c[0]; data.data[p + 1] = c[1]; data.data[p + 2] = c[2]; }
    }
    g.putImageData(data, 0, 0);
    if (opt.overlay) opt.overlay(g);
    cv._img = img; cv._opt = opt;
    if (!cv._bound) {
      cv._bound = true;
      const pick = (e, click) => {
        const b = cv.getBoundingClientRect(), m = cv._img;
        const c = Math.max(0, Math.min(m.w - 1, Math.floor((e.clientX - b.left) / b.width * m.w)));
        const r = Math.max(0, Math.min(m.h - 1, Math.floor((e.clientY - b.top) / b.height * m.h)));
        $('.readout', el).textContent = 'row=' + r + '  col=' + c + '  value=' + +m.d[r * m.w + c].toFixed(3);
        if (click && cv._opt.onPick) cv._opt.onPick(r, c);
      };
      cv.addEventListener('pointermove', e => pick(e, false));
      cv.addEventListener('pointerdown', e => pick(e, true));
    }
  }
  /* numeric 9x9 neighbourhood of (r, c) in one or more images */
  function zoom(list, r, c, rad) {
    rad = rad || 3;
    return '<div class="figs cols">' + list.map(([name, m]) => {
      const rows = [];
      for (let i = r - rad; i <= r + rad; i++) {
        const row = [];
        for (let j = c - rad; j <= c + rad; j++) {
          const inside = i >= 0 && i < m.h && j >= 0 && j < m.w, v = inside ? m.d[i * m.w + j] : null;
          const shade = inside ? Math.max(0, Math.min(255, v)) : 255;
          row.push('<td class="num" style="padding:2px 4px;background:rgb(' + [shade, shade, shade].join(',') + ');color:' + (shade < 128 ? '#fff' : '#000') +
            (i === r && j === c ? ';outline:2px solid #ED1C24' : '') + '">' + (inside ? +v.toFixed(0) : '') + '</td>');
        }
        rows.push('<tr>' + row.join('') + '</tr>');
      }
      return '<div><div class="ftitle">' + TT(name) + ' (' + r + ', ' + c + ')</div><div class="tw"><table>' + rows.join('') + '</table></div></div>';
    }).join('') + '</div>';
  }

  /* ---------- controls ---------- */
  function control(c) {
    const el = document.createElement(c.type === 'radio' ? 'fieldset' : 'div');
    el.className = 'ctl'; el.dataset.id = c.id;
    const name = c.label ? '<span class="ctlname">' + TT(c.label) + '</span>' : '';
    const id = 'c-' + c.id;
    if (c.type === 'range') el.innerHTML = '<label class="ctlname" for="' + id + '">' + TT(c.label) + '</label><input type="range" id="' + id + '" min="' + c.min + '" max="' + c.max + '" step="' + (c.step || 1) + '" value="' + c.value + '"><input type="number" id="' + id + '-n" min="' + c.min + '" max="' + c.max + '" step="' + (c.step || 1) + '" value="' + c.value + '" aria-label="' + esc(c.label[0]) + '">';
    else if (c.type === 'radio') el.innerHTML = name + c.options.map(o => '<label class="opt1"><input type="radio" name="' + id + '" value="' + o[0] + '"' + (String(o[0]) === String(c.value) ? ' checked' : '') + '><span>' + T(o[1], o[2] === undefined ? o[1] : o[2]) + '</span></label>').join('');
    else if (c.type === 'check') el.innerHTML = '<label class="opt1"><input type="checkbox" id="' + id + '"' + (c.value ? ' checked' : '') + '><span>' + TT(c.label) + '</span></label>';
    else if (c.type === 'text') el.innerHTML = '<label class="ctlname" for="' + id + '">' + TT(c.label) + '</label><input type="text" id="' + id + '" value="' + esc(c.value) + '" inputmode="decimal">';
    else if (c.type === 'button') el.innerHTML = '<button type="button" class="btn alt" id="' + id + '">' + TT(c.label) + '</button>';
    return el;
  }
  function controls(host, list, onChange) {
    const def = {};
    list.forEach(c => {
      const el = control(c); host.appendChild(el); def[c.id] = c.value;
      if (c.type === 'range') {
        const r = el.querySelector('[type=range]'), n = el.querySelector('[type=number]');
        r.addEventListener('input', () => { n.value = r.value; onChange(c.id); });
        n.addEventListener('input', () => { r.value = n.value; onChange(c.id); });
      } else if (c.type === 'button') el.querySelector('button').addEventListener('click', () => { if (c.action) c.action(api); onChange(c.id); });
      else el.addEventListener(c.type === 'text' ? 'input' : 'change', () => onChange(c.id));
    });
    const api = {
      values() {
        const v = {};
        for (const c of list) {
          const el = host.querySelector('.ctl[data-id="' + c.id + '"]');
          if (c.type === 'range') {
            const t = el.querySelector('[type=number]').value, x = Number(t);
            DSP.need(t !== '' && Number.isFinite(x) && x >= c.min && x <= c.max,
              c.label[0] + ': enter a number from ' + c.min + ' to ' + c.max + '.', c.label[1] + ': hãy nhập số từ ' + c.min + ' đến ' + c.max + '.');
            if ((c.step || 1) === 1) DSP.need(Number.isInteger(x), c.label[0] + ' must be a whole number.', c.label[1] + ' phải là số nguyên.');
            v[c.id] = x;
          } else if (c.type === 'radio') v[c.id] = el.querySelector('input:checked').value;
          else if (c.type === 'check') v[c.id] = el.querySelector('input').checked;
          else if (c.type === 'text') v[c.id] = el.querySelector('input').value;
        }
        return v;
      },
      set(id, val) {
        const c = list.find(q => q.id === id), el = host.querySelector('.ctl[data-id="' + id + '"]');
        if (c.type === 'range') { el.querySelector('[type=range]').value = val; el.querySelector('[type=number]').value = val; }
        else if (c.type === 'radio') el.querySelector('input[value="' + val + '"]').checked = true;
        else if (c.type === 'check') el.querySelector('input').checked = !!val;
        else if (c.type === 'text') el.querySelector('input').value = val;
      },
      reset() { list.forEach(c => { if (c.type !== 'button') api.set(c.id, def[c.id]); }); }
    };
    return api;
  }

  function download(name, head, rows) {
    const text = [head.join(',')].concat(rows.map(r => r.join(','))).join('\n') + '\n';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function mcq(q, tag) {
    return '<div class="selfcheck" data-correct="' + q.c + '"><div class="scq">' + T(tag[0], tag[1]) + ': ' + TT(q.q) + '</div>' +
      q.o.map((o, i) => '<button type="button" class="opt">' + 'ABCD'[i] + '. ' + TT(o) + '</button>').join('') +
      '<div class="scx"><div class="verdict"></div><div>' + TT(q.why) + '</div></div></div>';
  }
  function errorBox(el, e) {
    el.hidden = !e;
    el.innerHTML = e ? T(esc(e.message), esc(e.vi || e.message)) : '';
    if (e && !e.vi) console.error(e);
  }

  function page(cfg) {
    const app = document.getElementById('app');
    frame();
    const sec = (cls, html) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; app.appendChild(d); return d; };
    sec('', '<p class="muted"><a href="index.html">' + T('Lab', 'Thí nghiệm') + '</a> &rsaquo; ' + cfg.module + '</p><h1>' + cfg.module + ' &middot; ' + TT(cfg.title) + '</h1>' + P(cfg.intro) +
      '<p class="bi"><a href="' + cfg.lesson[0] + '">' + TT(cfg.lesson[1]) + '</a></p>');
    sec('labx', '<h2>' + T('1. Predict before you run', '1. Dự đoán trước khi chạy') + '</h2>' + cfg.predict.map(q => mcq(q, ['Prediction', 'Dự đoán'])).join(''));
    const lab = sec('labx', '<h2>' + T('2. Experiment', '2. Thí nghiệm') + '</h2><div class="ctls"></div><div class="laberr" role="alert" hidden></div>' +
      '<div class="gate">' + T('Choose an answer for at least one prediction above, then watch the result.', 'Hãy chọn đáp án cho ít nhất một câu dự đoán ở trên rồi mới xem kết quả.') +
      ' <button type="button" class="btn alt skip">' + T('Show without predicting', 'Xem luôn, không dự đoán') + '</button></div>' +
      '<div class="results gated"><div class="labout" aria-live="polite"></div><div class="figs' + (cfg.cols ? ' cols' : '') + '"></div><div class="extra"></div>' +
      '<p><button type="button" class="btn alt dl">' + T('Download result (CSV)', 'Tải kết quả (CSV)') + '</button></p></div>');
    const results = $('.results', lab), figHost = $('.figs', lab), err = $('.laberr', lab), out = $('.labout', lab);
    const fig = {};
    cfg.figures.forEach(f => { fig[f.id] = figure(f); figHost.appendChild(fig[f.id]); });
    let exported = null, api = null, opened = false;
    const ui = {
      fig, extra: $('.extra', lab), get controls() { return api; },
      out(html) { out.innerHTML = html; },
      plot(id, spec) { plot(fig[id], spec); },
      image(id, img, opt) { image(fig[id], img, opt); },
      export(name, head, rows) { exported = [name, head, rows]; },
      refresh: () => run()
    };
    function run(changed) {
      try { const v = api.values(); errorBox(err, null); cfg.run(v, ui, changed); }
      catch (e) { errorBox(err, e); }
    }
    api = controls($('.ctls', lab), cfg.controls.concat([{ id: '_reset', type: 'button', label: ['Reset', 'Đặt lại'], action: a => a.reset() }]), run);
    function open() { if (opened) return; opened = true; results.classList.remove('gated'); $('.gate', lab).hidden = true; run(); }
    $('.skip', lab).addEventListener('click', open);
    app.addEventListener('click', e => { if (e.target.closest('.selfcheck .opt')) open(); });
    $('.dl', lab).addEventListener('click', () => { if (exported) download.apply(null, exported); });

    sec('labx', '<h2>' + T('3. Tasks', '3. Nhiệm vụ') + '</h2><ol>' + cfg.tasks.map(t =>
      '<li>' + P([t[0], t[1]]) + '<details class="sol"><summary>' + T('Show answer', 'Xem đáp án') + '</summary>' + P([t[2], t[3]]) + '</details></li>').join('') + '</ol>');
    sec('labx', '<h2>' + T('4. Check yourself', '4. Tự kiểm tra') + '</h2>' + cfg.quiz.map(q => mcq(q, ['Question', 'Câu hỏi'])).join(''));
    const refs = cfg.ref.map(r => {
      let got = NaN;
      try { got = r[3](); } catch (e) { console.error(e); }
      const tol = r[4] === undefined ? 1e-9 : r[4], ok = Math.abs(got - r[2]) <= tol * Math.max(1, Math.abs(r[2]));
      return ['' + T(r[0], r[1]), +r[2], +got, '<span class="refmark" data-ok="' + (ok ? 1 : 0) + '" style="color:' + (ok ? 'var(--okbg)">&#10003;' : 'var(--badbg)">&#10005;') + '</span>'];
    });
    sec('labx', '<h2>' + T('5. The same in Python', '5. Làm bằng Python') + '</h2><pre class="code"><code>' + esc(cfg.python) + '</code></pre>' +
      '<h3>' + T('Reference values', 'Giá trị tham chiếu') + '</h3>' +
      table([['Quantity', 'Đại lượng'], 'NumPy / SciPy', ['This page (JavaScript)', 'Trang này (JavaScript)'], ['Match', 'Khớp']], refs));
    sec('labx', '<h2>' + T('6. Limits of this experiment', '6. Giới hạn của thí nghiệm') + '</h2><ul>' + cfg.limits.map(l => '<li>' + P(l) + '</li>').join('') + '</ul>');
    if (cfg.ready) cfg.ready(ui);
  }

  window.LAB = { page, frame, T, TT, P, fmt, table, figure, plot, image, zoom, controls, download, mcq, errorBox, esc, COLORS };
})();
