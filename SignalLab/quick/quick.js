/* Quick drill: multiple choice, true/false, number entry, flashcards, matching.
   Data: the JSON block #quick-data (built by tools/build_quick.py). Numbers are graded by
   shared/drafts.js (window.SLGrade). Storage keys, all under "ae2019v1:quick:":
   setup (last choice), session (round in progress), items (per question), stats (per mode),
   history (finished rounds). */
(function(){
  'use strict';
  var D = JSON.parse(document.getElementById('quick-data').textContent);
  var NS = 'ae2019v1:quick:';
  var MODES = {mcq: ['Multiple choice', 'Trắc nghiệm'], tf: ['True / false', 'Đúng / sai'], num: ['Number entry', 'Nhập số'],
    card: ['Flashcards', 'Thẻ ghi nhớ'], match: ['Matching', 'Ghép cặp']};
  var LETTERS = ['A', 'B', 'C', 'D'];
  var byId = {};
  Object.keys(D.items).forEach(function(k){ D.items[k].forEach(function(it){ byId[it.id] = it; }); });

  var form = document.getElementById('setup'), play = document.getElementById('play'), note = document.getElementById('note'),
      countBox = document.getElementById('count'), avail = document.getElementById('avail'), results = document.getElementById('results');
  var session = null;

  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); }
  function biRaw(en, vi){ return '<span class="l-en">' + en + '</span><span class="l-sep"> &middot; </span><span class="l-vi">' + vi + '</span>'; }
  function bi(en, vi){ return biRaw(esc(en), esc(vi)); }
  function tx(p){ return p.en === p.vi ? esc(p.en) : bi(p.en, p.vi); }
  /* plain text for <option>, which cannot hold the language spans */
  function plain(p){
    var l = document.documentElement.getAttribute('data-lang');
    return l === 'en' || p.en === p.vi ? p.en : l === 'vi' ? p.vi : p.en + ' / ' + p.vi;
  }
  function el(tag, cls, html){ var e = document.createElement(tag); if(cls) e.className = cls; if(html !== undefined) e.innerHTML = html; return e; }
  function button(cls, html, fn){ var b = el('button', cls, html); b.type = 'button'; if(fn) b.addEventListener('click', fn); return b; }

  /* ---- storage ---- */
  function warnStore(){ note.innerHTML = bi('This browser blocks local storage: results will not survive a reload.', 'Trình duyệt chặn lưu trữ: kết quả sẽ mất khi tải lại.'); }
  function load(key, fallback){
    try{ var v = JSON.parse(localStorage.getItem(NS + key)); return v && typeof v === 'object' ? v : fallback; }
    catch(e){ return fallback; }
  }
  function save(key, value){
    try{ if(value === null) localStorage.removeItem(NS + key); else localStorage.setItem(NS + key, JSON.stringify(value)); }
    catch(e){ warnStore(); }
  }

  /* ---- setup form ---- */
  function chosenMods(){ return [].filter.call(form.querySelectorAll('input[name=mod]'), function(c){ return c.checked; }).map(function(c){ return c.value; }); }
  function chosenMode(){ var r = form.querySelector('input[name=mode]:checked'); return r ? r.value : 'mcq'; }
  function pool(){ var mods = chosenMods(); return D.items[chosenMode()].filter(function(it){ return mods.indexOf(it.m) >= 0; }); }
  function showAvailable(){
    var n = pool().length;
    avail.innerHTML = chosenMods().length ? bi('Available for this choice: ' + n, 'Có sẵn cho lựa chọn này: ' + n)
      : bi('No module selected.', 'Chưa chọn mô-đun nào.');
  }
  (function restoreSetup(){
    var s = load('setup', {});
    var mods = Array.isArray(s.mods) ? s.mods : D.modules;
    [].forEach.call(form.querySelectorAll('input[name=mod]'), function(c){ c.checked = mods.indexOf(c.value) >= 0; });
    var mode = MODES[s.mode] ? s.mode : 'mcq';
    form.querySelector('input[name=mode][value=' + mode + ']').checked = true;
    if(s.n > 0) countBox.value = s.n;
  })();
  form.addEventListener('change', function(){ note.textContent = ''; showAvailable(); });
  [['allmods', true], ['nomods', false]].forEach(function(p){
    document.getElementById(p[0]).addEventListener('click', function(){
      [].forEach.call(form.querySelectorAll('input[name=mod]'), function(c){ c.checked = p[1]; });
      note.textContent = ''; showAvailable();
    });
  });

  function shuffled(a){
    var o = a.slice();
    for(var i = o.length - 1; i > 0; i--){ var j = Math.floor(Math.random() * (i + 1)), t = o[i]; o[i] = o[j]; o[j] = t; }
    return o;
  }
  /* an order in which no right-hand option sits opposite its own left-hand row */
  function mixedOrder(rows){
    var o;
    do{ o = shuffled(rows); } while(o.some(function(v, i){ return v === rows[i]; }));
    return o;
  }
  function begin(mode, items){
    session = {mode: mode, ids: items.map(function(it){ return it.id; }), at: 0, ans: [], layout: {}, done: false};
    if(mode === 'match') items.forEach(function(it){
      var rows = shuffled(it.pairs.map(function(_, i){ return i; }));
      session.layout[it.id] = {rows: rows, opts: mixedOrder(rows)};
    });
    save('session', session);
    note.textContent = '';
    form.hidden = true;
    render(true);
  }
  form.addEventListener('submit', function(e){
    e.preventDefault();
    var mods = chosenMods(), n = Number(countBox.value);
    if(!mods.length){ note.innerHTML = bi('Choose at least one module.', 'Hãy chọn ít nhất một mô-đun.'); return; }
    if(countBox.value.trim() === '' || !Number.isInteger(n) || n < 1){ note.innerHTML = bi('Enter how many questions you want, as a whole number of at least 1.', 'Hãy nhập số câu, là số nguyên từ 1 trở lên.'); countBox.focus(); return; }
    var p = pool();
    if(!p.length){ note.innerHTML = bi('Nothing is available for this choice.', 'Không có câu nào cho lựa chọn này.'); return; }
    save('setup', {mods: mods, mode: chosenMode(), n: n});
    begin(chosenMode(), shuffled(p).slice(0, n));
  });

  function newRound(){
    session = null; save('session', null);
    play.hidden = true; play.innerHTML = ''; form.hidden = false;
    showAvailable(); showResults();
    document.getElementById('start').focus();
  }

  /* ---- records ---- */
  function record(item, ok){
    var items = load('items', {}), r = items[item.id] || {n: 0, ok: 0};
    r.n++; if(ok) r.ok++; r.last = ok ? 1 : 0; items[item.id] = r; save('items', items);
    var stats = load('stats', {}), s = stats[session.mode] || {n: 0, ok: 0};
    s.n++; if(ok) s.ok++; stats[session.mode] = s; save('stats', stats);
  }
  function answer(value, ok){
    if(session.ans[session.at]) return;
    session.ans[session.at] = {v: value, ok: ok};
    record(byId[session.ids[session.at]], ok);
    save('session', session);
    render(false);
    var next = play.querySelector('.next');
    if(next) next.focus();
    showResults();
  }
  function advance(){
    if(session.at + 1 < session.ids.length){ session.at++; }
    else{
      session.done = true;
      var h = load('history', []);
      if(!Array.isArray(h)) h = [];
      h.unshift({t: Date.now(), mode: session.mode, n: session.ids.length, ok: session.ans.filter(function(a){ return a && a.ok; }).length});
      save('history', h.slice(0, 50));
    }
    save('session', session);
    render(true);
    showResults();
  }

  /* ---- one question ---- */
  function verdict(ok, self){
    var t = self ? (ok ? bi('You marked: known', 'Bạn đánh dấu: đã nhớ') : bi('You marked: not yet', 'Bạn đánh dấu: chưa nhớ'))
                 : (ok ? bi('✓ Correct', '✓ Đúng') : bi('✕ Wrong', '✕ Sai'));
    var v = el('p', 'verdict ' + (ok ? 'ok' : 'bad'), t);
    v.setAttribute('role', 'status');
    return v;
  }
  function why(box, item){ box.appendChild(el('div', 'why', tx(item.x))); }

  var VIEWS = {
    mcq: function(box, it, a){
      box.appendChild(el('p', 'stem', tx(it.q)));
      it.o.en.forEach(function(en, i){
        var b = button('opt', LETTERS[i] + '. ' + tx({en: en, vi: it.o.vi[i]}), function(){ answer(i, i === it.c); });
        b.dataset.key = String(i + 1); b.dataset.alt = LETTERS[i].toLowerCase();
        if(a){
          b.disabled = true;
          if(i === it.c){ b.classList.add('correct'); b.insertAdjacentHTML('beforeend', ' <b>✓ ' + bi('correct answer', 'đáp án đúng') + '</b>'); }
          else if(i === a.v){ b.classList.add('wrong'); b.insertAdjacentHTML('beforeend', ' <b>✕ ' + bi('your choice', 'bạn chọn') + '</b>'); }
        }
        box.appendChild(b);
      });
      if(a){ box.appendChild(verdict(a.ok)); why(box, it); box.appendChild(el('p', 'meta', bi('Source', 'Nguồn') + ': ' + esc(it.src))); }
    },
    tf: function(box, it, a){
      box.appendChild(el('p', 'stem', tx(it.q)));
      [[true, 'True', 'Đúng', 't'], [false, 'False', 'Sai', 'f']].forEach(function(o, i){
        var b = button('opt', (i + 1) + '. ' + bi(o[1], o[2]), function(){ answer(o[0], o[0] === it.a); });
        b.dataset.key = String(i + 1); b.dataset.alt = o[3]; b.dataset.value = String(o[0]);
        if(a){
          b.disabled = true;
          if(o[0] === it.a) b.classList.add('correct'); else if(o[0] === a.v) b.classList.add('wrong');
        }
        box.appendChild(b);
      });
      if(a){ box.appendChild(verdict(a.ok)); why(box, it); }
    },
    num: function(box, it, a){
      var label = el('label', 'stem', tx(it.q)); label.htmlFor = 'numv'; label.style.display = 'block';
      box.appendChild(label);
      var f = el('form', 'ans');
      f.innerHTML = '<input type="text" id="numv" class="nv" autocomplete="off" spellcheck="false" placeholder="number / số">' +
        (it.u ? '<input type="text" class="nu" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="unit / đơn vị" aria-label="Unit / Đơn vị">' : '') +
        '<button type="submit" class="btn">' + bi('Check', 'Chấm') + '</button>';
      var msg = el('p', 'verdict bad'); msg.setAttribute('role', 'status');
      var v = f.querySelector('.nv'), u = f.querySelector('.nu');
      f.addEventListener('submit', function(e){
        e.preventDefault();
        if(a) return;
        var code = window.SLGrade.grade(v.value, u ? u.value : '', it);
        if(code !== 'ok' && code !== 'no'){ msg.innerHTML = window.SLGrade.message(code); msg.dataset.code = code; return; }
        answer([v.value, u ? u.value : ''], code === 'ok');
      });
      box.appendChild(el('p', 'meta', bi('Comma or point for decimals; at least three significant figures.', 'Dấu phẩy hoặc chấm thập phân; ít nhất ba chữ số có nghĩa.')));
      box.appendChild(f);
      if(a){
        v.value = a.v[0]; if(u) u.value = a.v[1];
        [].forEach.call(f.elements, function(x){ x.disabled = true; });
        box.appendChild(verdict(a.ok));
        box.appendChild(el('p', null, bi('Answer', 'Đáp số') + ': <b>' + esc(Number(it.v.toPrecision(5))) + (it.u ? ' ' + esc(it.u) : '') + '</b> (±' + esc(it.tol) + ')'));
        why(box, it);
      } else box.appendChild(msg);
    },
    card: function(box, it, a){
      box.appendChild(el('p', 'stem', tx(it.t)));
      var back = el('div', 'why', tx(it.d) + '<br><a href="' + esc(it.href) + '">' + bi('Open in the lesson', 'Mở trong bài học') + '</a>');
      var rate = el('div', 'row');
      [[true, 'I knew it', 'Đã nhớ'], [false, 'Not yet', 'Chưa nhớ']].forEach(function(o, i){
        var b = button('btn' + (i ? ' alt' : ''), (i + 1) + '. ' + bi(o[1], o[2]), function(){ answer(o[0], o[0]); });
        b.dataset.key = String(i + 1); rate.appendChild(b);
      });
      if(a){ box.appendChild(back); box.appendChild(verdict(a.ok, true)); return; }
      back.hidden = true; rate.hidden = true;
      var flip = button('btn flip', bi('Show the definition', 'Lật thẻ xem định nghĩa'), function(){
        back.hidden = false; rate.hidden = false; flip.hidden = true; rate.querySelector('button').focus();
      });
      box.appendChild(flip); box.appendChild(back); box.appendChild(rate);
    },
    match: function(box, it, a){
      box.appendChild(el('p', 'stem', tx(it.q)));
      var lay = session.layout[it.id], selects = [];
      lay.rows.forEach(function(pi, r){
        var row = el('div', 'mrow');
        var label = el('label', null, tx(it.pairs[pi][0])); label.htmlFor = 'm' + r;
        var s = el('select'); s.id = 'm' + r; s.dataset.pair = String(pi);
        s.appendChild(new Option('—', ''));
        lay.opts.forEach(function(oi){ s.appendChild(new Option(plain(it.pairs[oi][1]), String(oi))); });
        var res = el('span', 'mres');
        if(a){
          s.value = String(a.v[r]); s.disabled = true;
          var ok = a.v[r] === pi;
          res.className = 'mres ' + (ok ? 'ok' : 'bad');
          res.innerHTML = ok ? bi('✓ Correct', '✓ Đúng') : bi('✕ Wrong. Correct', '✕ Sai. Đúng là') + ': ' + tx(it.pairs[pi][1]);
        }
        row.appendChild(label); row.appendChild(s); row.appendChild(res); box.appendChild(row);
        selects.push(s);
      });
      if(a){ box.appendChild(verdict(a.ok)); why(box, it); return; }
      var msg = el('p', 'verdict bad'); msg.setAttribute('role', 'status');
      box.appendChild(button('btn check', bi('Check the matches', 'Chấm ghép cặp'), function(){
        if(selects.some(function(s){ return s.value === ''; })){ msg.innerHTML = bi('Choose a partner for every row first.', 'Hãy chọn cặp cho mọi dòng trước.'); return; }
        var v = selects.map(function(s){ return Number(s.value); });
        answer(v, v.every(function(x, r){ return x === lay.rows[r]; }));
      }));
      box.appendChild(msg);
    }
  };

  function stemOf(it){ return it.q ? tx(it.q) : tx(it.t); }
  function solutionOf(mode, it){
    if(mode === 'mcq') return tx({en: it.o.en[it.c], vi: it.o.vi[it.c]});
    if(mode === 'tf') return it.a ? bi('True', 'Đúng') : bi('False', 'Sai');
    if(mode === 'num') return esc(Number(it.v.toPrecision(5))) + (it.u ? ' ' + esc(it.u) : '');
    if(mode === 'card') return tx(it.d);
    return it.pairs.map(function(p){ return tx(p[0]) + ' → ' + tx(p[1]); }).join('<br>');
  }

  function summary(box){
    var good = session.ans.filter(function(a){ return a && a.ok; }).length, n = session.ids.length;
    box.appendChild(el('h2', 'stem', session.mode === 'card'
      ? bi('Round finished: you marked ' + good + ' of ' + n + ' as known', 'Xong lượt: bạn đánh dấu đã nhớ ' + good + '/' + n)
      : bi('Round finished: ' + good + ' of ' + n + ' correct', 'Xong lượt: đúng ' + good + '/' + n)));
    var missed = session.ids.filter(function(_, i){ return !(session.ans[i] && session.ans[i].ok); }).map(function(id){ return byId[id]; });
    missed.forEach(function(it){
      box.appendChild(el('div', 'why', '<b>' + stemOf(it) + '</b><br>' + solutionOf(session.mode, it)));
    });
    var row = el('div', 'row');
    if(missed.length){
      var mode = session.mode;
      row.appendChild(button('btn retry', bi('Retry the ' + missed.length + ' missed', 'Làm lại ' + missed.length + ' câu chưa đúng'), function(){ begin(mode, shuffled(missed)); }));
    }
    row.appendChild(button('btn alt next', bi('New round', 'Lượt mới'), newRound));
    box.appendChild(row);
  }

  function render(moveFocus){
    play.hidden = false; play.innerHTML = '';
    var box = el('div', 'card-q');
    if(session.done){ summary(box); play.appendChild(box); }
    else{
      var it = byId[session.ids[session.at]], a = session.ans[session.at] || null;
      box.dataset.id = it.id;
      box.appendChild(el('p', 'meta', bi(MODES[session.mode][0], MODES[session.mode][1]) + ' &middot; ' + esc(it.m.toUpperCase()) + ' &middot; ' +
        (session.at + 1) + '/' + session.ids.length +
        (session.mode === 'tf' || session.mode === 'num' || session.mode === 'match' ? ' &middot; ' + bi('self-authored', 'tự soạn') : '')));
      VIEWS[session.mode](box, it, a);
      var row = el('div', 'row'); row.style.marginTop = '12px';
      if(a) row.appendChild(button('btn next', session.at + 1 < session.ids.length ? bi('Next', 'Câu tiếp') : bi('Finish', 'Kết thúc'), advance));
      row.appendChild(button('btn alt stop', bi('Stop this round', 'Dừng lượt này'), newRound));
      box.appendChild(row);
      play.appendChild(box);
      var hint = {mcq: ['Keys: 1-4 or A-D.', 'Phím: 1-4 hoặc A-D.'], tf: ['Keys: 1 / T = true, 2 / F = false.', 'Phím: 1 / T = đúng, 2 / F = sai.'],
        num: ['Enter checks.', 'Nhấn Enter để chấm.'], card: ['Enter or Space turns the card; then 1 or 2.', 'Enter hoặc Space để lật; sau đó 1 hoặc 2.'],
        match: ['Tab between rows; arrow keys choose.', 'Tab để qua dòng; phím mũi tên để chọn.']}[session.mode];
      play.appendChild(el('p', 'muted', bi(hint[0], hint[1])));
    }
    if(moveFocus){
      var target = box.querySelector('.stem');
      if(target){ target.tabIndex = -1; target.focus({preventScroll: true}); }
      box.scrollIntoView({block: 'nearest'});
    }
  }

  document.addEventListener('keydown', function(e){
    if(!session || session.done || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    var k = e.key.toLowerCase();
    var b = [].filter.call(play.querySelectorAll('button[data-key]'), function(x){
      return (x.dataset.key === k || x.dataset.alt === k) && !x.disabled && !x.parentNode.hidden;
    })[0];
    if(b){ e.preventDefault(); b.click(); }
  });
  /* <option> text is plain, so redraw when the language changes (selection is kept) */
  new MutationObserver(function(){
    if(!session || session.mode !== 'match' || session.done) return;
    var keep = [].map.call(play.querySelectorAll('select'), function(s){ return s.value; });
    render(false);
    [].forEach.call(play.querySelectorAll('select'), function(s, i){ if(!s.disabled) s.value = keep[i]; });
  }).observe(document.documentElement, {attributes: true, attributeFilter: ['data-lang']});

  /* ---- results ---- */
  function showResults(){
    var stats = load('stats', {}), h = load('history', []), out = '';
    Object.keys(MODES).forEach(function(m){
      var s = stats[m];
      if(s) out += '<li>' + bi(MODES[m][0], MODES[m][1]) + ': <b>' + Number(s.ok) + '/' + Number(s.n) + '</b> ' +
        (m === 'card' ? bi('marked known (self-rated)', 'đánh dấu đã nhớ (tự đánh giá)') : bi('correct', 'đúng')) + '</li>';
    });
    if(!out){ results.innerHTML = '<p class="muted">' + bi('No results yet.', 'Chưa có kết quả nào.') + '</p>'; return; }
    var rounds = '';
    (Array.isArray(h) ? h.slice(0, 8) : []).forEach(function(r){
      if(!MODES[r.mode]) return;
      rounds += '<li>' + esc(new Date(r.t).toLocaleString()) + ' &middot; ' + bi(MODES[r.mode][0], MODES[r.mode][1]) + ' &middot; ' + Number(r.ok) + '/' + Number(r.n) + '</li>';
    });
    results.innerHTML = '<ul>' + out + '</ul>' + (rounds ? '<p><b>' + bi('Recent rounds', 'Các lượt gần đây') + '</b></p><ul>' + rounds + '</ul>' : '');
  }
  document.getElementById('wipe').addEventListener('click', function(){
    if(!confirm('Delete all quick-drill results? / Xóa toàn bộ kết quả luyện nhanh?')) return;
    ['session', 'items', 'stats', 'history'].forEach(function(k){ save(k, null); });
    newRound();
  });

  /* ---- resume a round after a reload ---- */
  (function(){
    var s = load('session', null);
    var valid = s && MODES[s.mode] && Array.isArray(s.ids) && s.ids.length && Array.isArray(s.ans) && s.at >= 0 && s.at < s.ids.length &&
      s.ids.every(function(id){ return byId[id] && (s.mode !== 'match' || (s.layout && s.layout[id])); });
    if(valid){ session = s; form.hidden = true; render(false); }
    else if(s) save('session', null);
  })();
  showAvailable();
  showResults();
  try{ localStorage.getItem(NS + 'setup'); }catch(e){ warnStore(); }
})();
