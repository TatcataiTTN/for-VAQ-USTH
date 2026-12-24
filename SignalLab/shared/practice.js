/* Practice bank engine (bilingual, client-side only, no backend).
   Behaviour is the MANDATORY Aircraft-Systems pattern (site/Aircraft-Systems/_shared/bank.js):
   4 real full-row buttons -> pick once -> all 4 lock -> correct/wrong shown by colour AND text ->
   correct answer + explanation + source revealed -> running done/correct/wrong counters saved.
   Language follows the SAME <html data-lang="en|vi|both"> switch and the SAME localStorage
   namespace ("ae2019v1:") as shared/lectures.js.

   Three kinds of page use this file:
     practice/mNN.html    one module        (#bank, data.module = "m01".."m12")
     bank/index.html      all modules       (#bank, data.module = "all", item.m, data.banks[m].v)
     practice/index.html  table of modules  (#practice-index)

   Saved data, one key per module, shared by the module page and the bank page:
     ae2019v1:bank:mNN[:vK] = {ans:{id:index}, mark:{id:1}, wrong:{id:times}, pick:{id:index}, cause:{id:code}}
   "ans" is the original schema; the other fields are additions. "wrong"/"pick" survive a retry. */
(function(){
  'use strict';
  var NS = 'ae2019v1';
  var LETTERS = ['A', 'B', 'C', 'D'];
  var MODS = ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08', 'm09', 'm10', 'm11', 'm12'];
  /* section that holds the written questions inside modules/mNN.html (M01-M06 have written/mNN.html) */
  var WRITTEN_SECTION = {m07: 's13', m08: 's17', m09: 's15', m10: 's15', m11: 's17', m12: 's11'};

  function obj(v){ return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]; }); }
  function bi(en, vi){ return '<span class="l-en">' + esc(en) + '</span><span class="l-sep"> &middot; </span><span class="l-vi">' + esc(vi) + '</span>'; }
  function el(t, c, html){ var e = document.createElement(t); if(c) e.className = c; if(html !== undefined) e.innerHTML = html; return e; }
  function btn(cls, html, fn){ var b = el('button', cls, html); b.type = 'button'; if(fn) b.onclick = fn; return b; }
  function link(href, html, cls){ var a = el('a', cls, html); a.href = href; return a; }

  /* ---------- storage that keeps working (in memory) when the browser blocks it ---------- */
  var unsaved = {}, blocked = false, banner = null;
  function showBlocked(){
    blocked = true;
    if(banner) banner.hidden = false;
  }
  function read(key){
    if(unsaved[key]) return unsaved[key];
    try{ return JSON.parse(localStorage.getItem(key) || 'null'); }catch(e){ return null; }
  }
  function write(key, val){
    try{ localStorage.setItem(key, JSON.stringify(val)); delete unsaved[key]; }
    catch(e){ unsaved[key] = val; showBlocked(); }
  }
  try{ localStorage.setItem(NS + ':probe', '1'); localStorage.removeItem(NS + ':probe'); }catch(e){ blocked = true; }
  function makeBanner(){
    banner = el('p', 'warnbox', bi('This browser blocks local storage. You can still practise, but answers and marks are lost when you leave or reload the page.',
      'Trình duyệt đang chặn lưu trữ cục bộ. Bạn vẫn luyện được, nhưng câu trả lời và đánh dấu sẽ mất khi rời hoặc tải lại trang.'));
    banner.setAttribute('role', 'alert');
    banner.hidden = !blocked;
    return banner;
  }

  /* ---------- practice/index.html: progress column ---------- */
  var index = document.getElementById('practice-index');
  if(index){
    var rows = [].slice.call(index.querySelectorAll('tr[data-mod]'));
    var paint = function(){
      var A = 0, C = 0, N = 0;
      rows.forEach(function(tr){
        var m = tr.getAttribute('data-mod'), v = tr.getAttribute('data-v'), n = Number(tr.getAttribute('data-n'));
        var s = read(NS + ':bank:' + m + (v ? ':v' + v : '')), p = read(NS + ':prog:bank:' + m), a = 0, c = null;
        if(obj(s) && obj(s.ans)){
          if(obj(p) && typeof p.a === 'number' && typeof p.c === 'number'){ a = p.a; c = p.c; }
          else a = Object.keys(s.ans).length;
        }
        A += a; C += c || 0; N += n;
        var cell = tr.querySelector('.pg');
        cell.innerHTML = '<progress max="' + n + '" value="' + Number(a) + '"></progress> ' + Number(a) + '/' + n +
          (c === null ? '' : '<small>' + bi('correct', 'đúng') + ' ' + Number(c) + '</small>');
      });
      var t = document.getElementById('pi-total');
      if(t) t.innerHTML = bi('Total: ' + A + ' of ' + N + ' answered, ' + C + ' correct.', 'Tổng: đã làm ' + A + '/' + N + ' câu, đúng ' + C + '.');
    };
    index.parentNode.insertBefore(makeBanner(), index);
    paint();
    window.addEventListener('pageshow', paint);
    window.addEventListener('storage', paint);
    return;
  }

  var root = document.getElementById('bank');
  if(!root) return;
  var D = JSON.parse(document.getElementById('bank-data').textContent);
  var ALL = D.module === 'all';
  var KEY = NS + ':bank:' + D.module + (D.v ? ':v' + D.v : '');
  D.items.forEach(function(it){ it._m = it.m || D.module; });
  var mods = MODS.filter(function(m){ return D.items.some(function(i){ return i._m === m; }); });
  if(!mods.length) mods = [D.module];
  function keyOf(m){
    if(!ALL) return KEY;
    var v = D.banks && D.banks[m] && D.banks[m].v;
    return NS + ':bank:' + m + (v ? ':v' + v : '');
  }

  /* ---------- per-module records ---------- */
  var S = {};
  function load(m){
    var s = read(keyOf(m));
    if(!obj(s)) s = {};
    ['ans', 'mark', 'wrong', 'pick', 'cause'].forEach(function(f){ if(!obj(s[f])) s[f] = {}; });
    return s;
  }
  function loadAll(){ mods.forEach(function(m){ S[m] = load(m); }); }
  function picked(it, s){
    var v = (s || S[it._m]).ans[it.id];
    return (typeof v === 'number' && v >= 0 && v < it.opts.en.length && v % 1 === 0) ? v : undefined;
  }
  function isWrongNow(it){ var v = picked(it); return v !== undefined && v !== it.correct; }
  function wrongTimes(it){ return Math.max(Number(S[it._m].wrong[it.id]) || 0, isWrongNow(it) ? 1 : 0); }
  function lastWrong(it){ return isWrongNow(it) ? picked(it) : S[it._m].pick[it.id]; }
  function isMarked(it){ return !!S[it._m].mark[it.id]; }

  /* Re-read before every write, so the module page and the bank page open side by side do not
     overwrite each other's answers. */
  function update(m, fn){
    var s = load(m);
    fn(s);
    var out = {};
    Object.keys(s).forEach(function(f){ if(f === 'ans' || !obj(s[f]) || Object.keys(s[f]).length) out[f] = s[f]; });
    S[m] = s;
    write(keyOf(m), out);
    var a = 0, c = 0, n = 0;
    D.items.forEach(function(it){ if(it._m !== m) return; n++; var v = picked(it, s); if(v !== undefined){ a++; if(v === it.correct) c++; } });
    write(NS + ':prog:bank:' + m, {t: Date.now(), a: a, c: c, n: n});
  }
  /* clearing an answer must not erase the mistake it records (old saves have no "wrong" field) */
  function forget(s, it){
    var v = picked(it, s);
    if(v !== undefined && v !== it.correct && !s.wrong[it.id]){ s.wrong[it.id] = 1; s.pick[it.id] = v; }
    delete s.ans[it.id];
  }
  function clearMany(items){
    mods.forEach(function(m){
      var mine = items.filter(function(it){ return it._m === m; });
      if(mine.length) update(m, function(s){ mine.forEach(function(it){ forget(s, it); }); });
    });
  }

  /* ---------- filters, kept in the URL ---------- */
  var DEF = {m: 'all', t: 'all', o: 'all', l: 'all', s: 'all', q: '', p: 1, r: '', v: ''};
  var F = {};
  (function(){
    var qs = null;
    try{ qs = new URLSearchParams(location.search); }catch(e){}
    Object.keys(DEF).forEach(function(k){ var v = qs && qs.get(k); F[k] = v === null || v === undefined || v === '' ? DEF[k] : v; });
    if(!ALL || mods.indexOf(F.m) < 0) F.m = 'all';
    if(['all', 'src', 'gen'].indexOf(F.o) < 0) F.o = 'all';
    if(['all', 'todo', 'wrong', 'marked', 'log'].indexOf(F.s) < 0) F.s = 'all';
    if(!D.items.some(function(i){ return String(i.level) === F.l; })) F.l = 'all';
    if(!D.items.some(function(i){ return i.topic === F.t && (F.m === 'all' || i._m === F.m); })) F.t = 'all';
    F.p = Math.max(1, parseInt(F.p, 10) || 1);
    F.r = /^\d+$/.test(F.r) ? F.r : '';
    F.v = F.v === 'log' ? 'log' : '';
  })();
  function syncURL(){
    try{
      var qs = new URLSearchParams();
      Object.keys(DEF).forEach(function(k){ if(String(F[k]) !== String(DEF[k])) qs.set(k, F[k]); });
      var q = qs.toString();
      history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash);
    }catch(e){}
  }

  function fold(s){ return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd'); }
  D.items.forEach(function(it){
    it._hay = fold([it.id, it.topic, it.src, it.q.en, it.q.vi].concat(it.opts.en, it.opts.vi).join(' \n '));
  });

  var order = [];
  function makeOrder(){
    order = D.items.slice();
    if(!F.r) return;
    var a = Number(F.r) >>> 0;
    function rnd(){ a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    for(var i = order.length - 1; i > 0; i--){ var j = Math.floor(rnd() * (i + 1)); var x = order[i]; order[i] = order[j]; order[j] = x; }
  }
  function match(it, f){
    if(f.m !== 'all' && it._m !== f.m) return false;
    if(f.t !== 'all' && it.topic !== f.t) return false;
    if(f.o !== 'all' && it.origin !== f.o) return false;
    if(f.l !== 'all' && String(it.level) !== f.l) return false;
    if(f.s === 'todo' && picked(it) !== undefined) return false;
    if(f.s === 'wrong' && !isWrongNow(it)) return false;
    if(f.s === 'marked' && !isMarked(it)) return false;
    if(f.s === 'log' && !wrongTimes(it)) return false;
    if(f.q){
      var words = fold(f.q).split(/\s+/);
      for(var i = 0; i < words.length; i++) if(it._hay.indexOf(words[i]) < 0) return false;
    }
    return true;
  }
  function withF(changes){ var f = {}; Object.keys(F).forEach(function(k){ f[k] = F[k]; }); Object.keys(changes).forEach(function(k){ f[k] = changes[k]; }); return f; }
  function count(f){ return D.items.filter(function(it){ return match(it, f); }).length; }

  /* The list is a snapshot taken when a filter changes: a card you have just answered does not
     jump out from under you when the status filter is "not answered" or "wrong". */
  var list = [];
  function recompute(){
    var log = F.v === 'log';
    var f = log ? withF({s: 'log'}) : F;
    list = order.filter(function(it){ return match(it, f); });
    if(log) list.sort(function(a, b){ return wrongTimes(b) - wrongTimes(a); });
  }

  /* ---------- labels ---------- */
  function lang(){ return document.documentElement.getAttribute('data-lang'); }
  function txt(en, vi){ var l = lang(); return l === 'en' || en === vi ? en : l === 'vi' ? vi : en + ' · ' + vi; }
  var LEVELS = {1: ['★ Context', '★ Bổ trợ'], 2: ['★★ Important', '★★ Quan trọng'], 3: ['★★★ Core', '★★★ Cốt lõi'], 4: ['★★★★ Advanced', '★★★★ Nâng cao']};
  var ORIGINS = {
    src: /^m0[1-3]$/.test(D.module) ? ['From the lecture slide', 'Bám sát slide gốc'] : ALL ? ['Adapted (slide or textbook)', 'Chuyển thể (slide hoặc sách)'] : ['Adapted from a textbook', 'Chuyển thể từ sách'],
    gen: ['Self-authored', 'Tự soạn']
  };
  var STATUS = {todo: ['Not answered', 'Chưa làm'], wrong: ['Answered wrong', 'Đang sai'], marked: ['Marked', 'Đã đánh dấu'], log: ['Ever wrong (mistake log)', 'Từng sai (sổ lỗi)']};
  var CAUSES = {'': ['not noted', 'chưa ghi'], concept: ['concept not understood', 'chưa hiểu khái niệm'], calc: ['calculation slip', 'tính toán sai'], read: ['misread the question', 'đọc nhầm đề'], guess: ['guessed', 'đoán mò']};
  function lessonHref(it){
    if(/^m0[1-3]$/.test(it._m)){
      var p = /trang (\d+)\//.exec(it.src);
      return '../lectures/L' + it._m.slice(1) + '.html' + (p ? '#s' + p[1] : '');
    }
    return '../modules/' + it._m + '.html';
  }
  function lessonLink(it){ return link(lessonHref(it), bi('Review the lesson', 'Ôn lại bài học') + ' &rarr;', 'lesson'); }
  function writtenHref(m){ return WRITTEN_SECTION[m] ? '../modules/' + m + '.html#' + WRITTEN_SECTION[m] : '../written/' + m + '.html'; }

  /* ---------- skeleton ---------- */
  var ui = {};
  var armed = false;
  root.innerHTML = '';
  root.appendChild(makeBanner());

  var top = el('div', 'sim');
  top.appendChild(el('div', 'simh', bi('Search and filters', 'Tìm kiếm và bộ lọc')));
  var sl = el('label', 'search', bi('Search', 'Tìm') + ' ');
  ui.q = el('input'); ui.q.type = 'search'; ui.q.autocomplete = 'off';
  var timer = null;
  function applySearch(){ clearTimeout(timer); if(F.q !== ui.q.value.trim()){ F.q = ui.q.value.trim(); changed(); } }
  ui.q.oninput = function(){ clearTimeout(timer); timer = setTimeout(applySearch, 200); };
  ui.q.onchange = applySearch;
  sl.appendChild(ui.q); top.appendChild(sl);

  var row = el('div', 'row filters');
  ui.sel = {};
  function addSelect(key, en, vi){
    var l = el('label', null, '<span>' + bi(en, vi) + '</span>');
    var s = el('select'); s.setAttribute('data-f', key);
    s.onchange = function(){ F[key] = s.value; if(key === 'm') F.t = 'all'; changed(); };
    l.appendChild(s); row.appendChild(l); ui.sel[key] = s;
  }
  if(ALL) addSelect('m', 'Module', 'Mô-đun');
  addSelect('t', 'Topic', 'Chủ đề');
  addSelect('o', 'Source', 'Nguồn');
  addSelect('l', 'Level', 'Mức');
  addSelect('s', 'Status', 'Trạng thái');
  top.appendChild(row);

  function options(s, opts, val){
    s.innerHTML = '';
    opts.forEach(function(o){ var op = document.createElement('option'); op.value = o[0]; op.textContent = o[1]; s.appendChild(op); });
    s.value = val;
  }
  function fillControls(){
    var here = D.items.filter(function(i){ return F.m === 'all' || i._m === F.m; });
    var all = txt('All', 'Tất cả');
    function uniq(f){ var out = []; here.forEach(function(i){ var v = f(i); if(out.indexOf(v) < 0) out.push(v); }); return out; }
    function n(f){ return ' (' + here.filter(f).length + ')'; }
    if(ALL) options(ui.sel.m, [['all', all + ' (' + D.items.length + ')']].concat(mods.map(function(m){ return [m, m.toUpperCase() + ' (' + D.items.filter(function(i){ return i._m === m; }).length + ')']; })), F.m);
    options(ui.sel.t, [['all', all + ' (' + here.length + ')']].concat(uniq(function(i){ return i.topic; }).map(function(t){ return [t, t + n(function(i){ return i.topic === t; })]; })), F.t);
    options(ui.sel.o, [['all', all]].concat(['src', 'gen'].map(function(o){ return [o, txt(ORIGINS[o][0], ORIGINS[o][1]) + n(function(i){ return i.origin === o; })]; })), F.o);
    options(ui.sel.l, [['all', all]].concat(uniq(function(i){ return i.level; }).sort().map(function(v){ var t = LEVELS[v] || ['' + v, '' + v]; return [String(v), txt(t[0], t[1]) + n(function(i){ return i.level === v; })]; })), F.l);
    options(ui.sel.s, [['all', all]].concat(Object.keys(STATUS).map(function(k){ return [k, txt(STATUS[k][0], STATUS[k][1])]; })), F.v === 'log' ? 'log' : F.s);
    ui.sel.s.disabled = F.v === 'log';
    ui.q.placeholder = txt('English or Vietnamese, accents optional', 'tiếng Anh hoặc Việt, không cần dấu');
    if(ui.q.value.trim() !== F.q) ui.q.value = F.q;
  }

  var row2 = el('div', 'row actions');
  ui.shuffle = btn('btn alt', bi('Shuffle', 'Xáo trộn'), function(){ F.r = String(1 + Math.floor(Math.random() * 1e9)); makeOrder(); changed(); });
  ui.shuffle.id = 'b-shuffle';
  ui.restore = btn('btn alt', bi('Original order', 'Thứ tự gốc'), function(){ F.r = ''; makeOrder(); changed(); });
  ui.restore.id = 'b-order';
  ui.clear = btn('btn alt', bi('Clear filters', 'Bỏ lọc'), clearFilters);
  ui.clear.id = 'b-clear';
  row2.appendChild(ui.shuffle); row2.appendChild(ui.restore); row2.appendChild(ui.clear);
  top.appendChild(row2);
  var row3 = el('div', 'row actions');
  ui.reset = btn('btn', '', function(){ armed = true; paintReset(); ui.confirm.focus(); });
  ui.reset.id = 'b-reset';
  ui.confirm = btn('btn danger', '', doReset); ui.confirm.id = 'b-confirm';
  ui.cancel = btn('btn alt', bi('Cancel', 'Huỷ'), function(){ armed = false; paintReset(); }); ui.cancel.id = 'b-cancel';
  row3.appendChild(ui.reset); row3.appendChild(ui.confirm); row3.appendChild(ui.cancel);
  top.appendChild(row3);
  ui.score = el('div', 'quiz-score'); ui.score.setAttribute('aria-live', 'polite');
  top.appendChild(ui.score);
  var links = el('p', 'blinks');
  if(!ALL){
    links.appendChild(link('../bank/index.html?m=' + D.module, bi('Open in the question bank', 'Mở trong kho câu hỏi')));
    links.appendChild(link(writtenHref(D.module), bi('Written questions', 'Bài tự luận')));
  }else{
    links.appendChild(link('../practice/index.html', bi('Practice by module', 'Luyện theo mô-đun')));
  }
  top.appendChild(links);
  root.appendChild(top);

  var tabs = el('div', 'btabs');
  function tab(v){
    var b = btn('', '', function(){ if(F.v === v) return; F.v = v; changed(); });
    b.id = v ? 'tab-log' : 'tab-q'; tabs.appendChild(b); return b;
  }
  ui.tabQ = tab(''); ui.tabLog = tab('log');
  root.appendChild(tabs);
  ui.showing = el('p', 'muted showing'); root.appendChild(ui.showing);
  ui.list = el('div', 'blist'); root.appendChild(ui.list);
  ui.pager = el('div', 'row pager'); root.appendChild(ui.pager);

  function clearFilters(){ F.m = F.t = F.o = F.l = F.s = 'all'; F.q = ''; ui.q.value = ''; changed(); }
  function changed(){ F.p = 1; armed = false; recompute(); render(); }

  function doReset(){
    var items = list.slice();
    clearMany(items);
    armed = false;
    if(F.v === 'log'){ F.v = ''; F.s = 'log'; recompute(); }
    F.p = 1;
    render();
    ui.reset.focus();
  }
  function paintReset(){
    var log = F.v === 'log';
    var k = list.filter(function(it){ return picked(it) !== undefined; }).length;
    ui.reset.innerHTML = log ? bi('Practise these ' + list.length + ' again', 'Luyện lại ' + list.length + ' câu này') : bi('Retry the filtered group (' + k + ' answered)', 'Làm lại nhóm đang lọc (' + k + ' câu đã làm)');
    ui.reset.disabled = log ? !list.length : !k;
    ui.confirm.innerHTML = bi('Confirm: clear ' + k + ' answers', 'Xác nhận: xoá ' + k + ' câu trả lời');
    ui.reset.hidden = armed;
    ui.confirm.hidden = ui.cancel.hidden = !armed;
  }
  function paintStats(){
    var pool = D.items.filter(function(it){ return F.m === 'all' || it._m === F.m; });
    var n = pool.length, a = 0, c = 0, lg = 0;
    pool.forEach(function(it){ var v = picked(it); if(v !== undefined){ a++; if(v === it.correct) c++; } if(wrongTimes(it)) lg++; });
    ui.score.innerHTML = bi('Done', 'Đã làm') + ': ' + a + '/' + n + ' — ' + bi('correct', 'đúng') + ': ' + c + ' — ' + bi('wrong', 'sai') + ': ' + (a - c);
    ui.tabQ.innerHTML = bi('Questions', 'Câu hỏi');
    ui.tabLog.innerHTML = bi('Mistake log', 'Sổ lỗi') + ' (' + lg + ')';
    [ui.tabQ, ui.tabLog].forEach(function(b, i){ var on = (F.v === 'log') === (i === 1); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    paintReset();
  }

  /* ---------- one question card ---------- */
  function headTags(it){
    var h = el('div', 'qhead', '<span class="tag">' + esc(it.id) + '</span><span class="tag' + (it.level === 3 ? ' exam' : '') + '">' + '★'.repeat(it.level) + '</span><span class="tag">' + esc(it.topic) + '</span>' + (ALL ? '<span class="tag mod">' + it._m.toUpperCase() + '</span>' : ''));
    var mk = btn('mk', '');
    function paintMark(){
      var on = isMarked(it);
      mk.innerHTML = on ? '★ ' + bi('Marked', 'Đã đánh dấu') : '☆ ' + bi('Mark', 'Đánh dấu');
      mk.classList.toggle('on', on); mk.setAttribute('aria-pressed', on);
    }
    mk.onclick = function(){
      update(it._m, function(s){ if(s.mark[it.id]) delete s.mark[it.id]; else s.mark[it.id] = 1; });
      paintMark(); paintStats();
    };
    paintMark();
    h.appendChild(mk);
    return h;
  }
  function card(it){
    var box = el('div', 'qitem'); box.id = it.id;
    box.appendChild(headTags(it));
    var o = it.origin === 'src' ? (/^m0[1-3]$/.test(it._m) ? bi('From the lecture slide', 'Bám sát slide gốc') : bi('Adapted from a textbook', 'Chuyển thể từ sách')) : bi('Self-authored question', 'Câu tự soạn');
    box.appendChild(el('div', 'srcline', o + ' — ' + esc(it.src)));
    box.appendChild(el('div', 'qtxt', bi(it.q.en, it.q.vi)));
    var exp = el('div', 'explain'); exp.setAttribute('role', 'status');
    var opts = [];
    function showResult(oi){
      opts.forEach(function(b){ b.dataset.done = '1'; b.setAttribute('aria-disabled', 'true'); });
      var ok = oi === it.correct;
      opts[oi].classList.add(ok ? 'correct' : 'wrong');
      opts[oi].querySelector('.mark').innerHTML = ok ? '✓ ' + bi('Correct', 'Đúng') : '✕ ' + bi('Wrong', 'Sai');
      if(!ok){ opts[it.correct].classList.add('correct'); opts[it.correct].querySelector('.mark').innerHTML = '✓ ' + bi('Correct answer', 'Đáp án đúng'); }
      exp.innerHTML = '<div class="verdict ' + (ok ? 'ok' : 'bad') + '">' + (ok ? '✓ ' + bi('Correct!', 'Chính xác!') : '✕ ' + bi('Wrong — correct answer: ', 'Sai — đáp án đúng: ') + LETTERS[it.correct]) + '</div>' +
        '<div>' + bi(it.explain.en, it.explain.vi) + '</div>';
      exp.appendChild(lessonLink(it));
      exp.classList.add('show');
    }
    it.opts.en.forEach(function(oen, oi){
      var b = btn('opt', LETTERS[oi] + '. ' + bi(oen, it.opts.vi[oi]) + '<span class="mark"></span>');
      b.onclick = function(){
        if(b.dataset.done) return;
        var shown = oi;
        update(it._m, function(s){
          var before = picked(it, s);
          if(before !== undefined){ shown = before; return; }   /* answered meanwhile in another tab */
          s.ans[it.id] = oi;
          if(oi !== it.correct){ s.wrong[it.id] = (Number(s.wrong[it.id]) || 0) + 1; s.pick[it.id] = oi; }
        });
        showResult(shown); paintStats();
      };
      opts.push(b); box.appendChild(b);
    });
    box.appendChild(exp);
    box.appendChild(btn('btn alt retry', bi('Retry this question', 'Làm lại câu này'), function(){
      update(it._m, function(s){ forget(s, it); });
      var fresh = card(it);
      box.parentNode.replaceChild(fresh, box);
      paintStats();
    }));
    var v = picked(it);
    if(v !== undefined) showResult(v);
    return box;
  }

  /* ---------- one mistake log entry ---------- */
  function entry(it){
    var box = el('div', 'eitem'); box.setAttribute('data-id', it.id);
    box.appendChild(headTags(it));
    box.appendChild(el('div', 'qtxt', bi(it.q.en, it.q.vi)));
    var w = lastWrong(it);
    if(w !== undefined && it.opts.en[w] !== undefined) box.appendChild(el('div', 'yours', '<b>✕ ' + bi('Your wrong choice', 'Bạn đã chọn sai') + ':</b> ' + LETTERS[w] + '. ' + bi(it.opts.en[w], it.opts.vi[w])));
    box.appendChild(el('div', 'right', '<b>✓ ' + bi('Correct answer', 'Đáp án đúng') + ':</b> ' + LETTERS[it.correct] + '. ' + bi(it.opts.en[it.correct], it.opts.vi[it.correct])));
    var v = picked(it);
    box.appendChild(el('div', 'meta', bi('Times wrong', 'Số lần sai') + ': <b class="times">' + wrongTimes(it) + '</b> — ' + bi('now', 'hiện tại') + ': ' +
      (v === undefined ? bi('not answered', 'chưa làm lại') : v === it.correct ? bi('answered correctly', 'đã làm đúng') : bi('still wrong', 'vẫn sai'))));
    var det = el('details', null, '<summary>' + bi('Explanation', 'Lời giải') + '</summary><div>' + bi(it.explain.en, it.explain.vi) + '</div>');
    box.appendChild(det);
    var cl = el('label', 'cause', bi('Why was it wrong?', 'Vì sao sai?') + ' ');
    var cs = el('select');
    options(cs, Object.keys(CAUSES).map(function(k){ return [k, txt(CAUSES[k][0], CAUSES[k][1])]; }), CAUSES[S[it._m].cause[it.id]] ? S[it._m].cause[it.id] : '');
    cs.onchange = function(){ update(it._m, function(s){ if(cs.value) s.cause[it.id] = cs.value; else delete s.cause[it.id]; }); };
    cl.appendChild(cs); box.appendChild(cl);
    var r = el('div', 'row');
    r.appendChild(btn('btn alt again', bi('Retry this question', 'Luyện lại câu này'), function(){
      update(it._m, function(s){ forget(s, it); });
      box.innerHTML = ''; box.className = 'eslot'; box.appendChild(card(it));
      paintStats();
    }));
    r.appendChild(lessonLink(it));
    box.appendChild(r);
    return box;
  }

  /* ---------- empty state: say why, offer a way out ---------- */
  function emptyState(){
    var log = F.v === 'log';
    var box = el('div', 'empty');
    var why = [];
    if(log && !D.items.some(function(i){ return wrongTimes(i) > 0; })) why.push(bi('No wrong answer has been recorded yet, so the mistake log is empty.', 'Chưa ghi nhận câu sai nào nên sổ lỗi đang trống.'));
    else if(F.s === 'marked' && !D.items.some(isMarked)) why.push(bi('You have not marked any question yet. Use the "Mark" button on a question.', 'Bạn chưa đánh dấu câu nào. Bấm nút "Đánh dấu" trên câu hỏi.'));
    else if((F.s === 'wrong' && !D.items.some(isWrongNow)) || (F.s === 'log' && !D.items.some(function(i){ return wrongTimes(i) > 0; }))) why.push(bi('No wrong answer has been recorded yet.', 'Chưa ghi nhận câu trả lời sai nào.'));
    else why.push(bi('No question matches all the active filters together.', 'Không có câu nào khớp đồng thời tất cả bộ lọc đang bật.'));
    box.appendChild(el('p', 'why', why.join('')));
    var active = [];
    if(F.q) active.push(['q', '', bi('Search', 'Tìm') + ': ' + esc(F.q)]);
    if(F.m !== 'all') active.push(['m', 'all', bi('Module', 'Mô-đun') + ': ' + esc(F.m.toUpperCase())]);
    if(F.t !== 'all') active.push(['t', 'all', bi('Topic', 'Chủ đề') + ': ' + esc(F.t)]);
    if(F.o !== 'all') active.push(['o', 'all', bi('Source', 'Nguồn') + ': ' + bi(ORIGINS[F.o][0], ORIGINS[F.o][1])]);
    if(F.l !== 'all') active.push(['l', 'all', bi('Level', 'Mức') + ': ' + bi((LEVELS[F.l] || [F.l])[0], (LEVELS[F.l] || [F.l, F.l])[1])]);
    if(F.s !== 'all' && !log) active.push(['s', 'all', bi('Status', 'Trạng thái') + ': ' + bi(STATUS[F.s][0], STATUS[F.s][1])]);
    var r = el('div', 'chips');
    active.forEach(function(a){
      var ch = {}; ch[a[0]] = a[1];
      if(log) ch.s = 'log';
      var b = btn('chip', '✕ ' + a[2] + ' <small>&rarr; ' + count(withF(ch)) + '</small>', function(){
        F[a[0]] = a[1]; if(a[0] === 'm') F.t = 'all'; if(a[0] === 'q') ui.q.value = ''; changed();
      });
      b.setAttribute('data-drop', a[0]);
      r.appendChild(b);
    });
    box.appendChild(r);
    if(active.length) box.appendChild(btn('btn', bi('Remove all filters', 'Bỏ tất cả bộ lọc'), clearFilters));
    return box;
  }

  var SIZE = 20;
  function renderPage(){
    var pages = Math.max(1, Math.ceil(list.length / SIZE));
    F.p = Math.min(F.p, pages);
    var from = (F.p - 1) * SIZE, part = list.slice(from, from + SIZE);
    ui.list.innerHTML = '';
    if(!part.length) ui.list.appendChild(emptyState());
    part.forEach(function(it){ ui.list.appendChild(F.v === 'log' ? entry(it) : card(it)); });
    ui.showing.innerHTML = bi('Showing', 'Hiển thị') + ' ' + (part.length ? (from + 1) + '–' + (from + part.length) : 0) + ' / ' + list.length + ' ' + bi('matching questions', 'câu khớp bộ lọc') + ' (' + bi('bank of', 'trong kho') + ' ' + D.items.length + ')';
    ui.pager.innerHTML = '';
    ui.pager.hidden = pages < 2;
    function go(p){ F.p = p; renderPage(); syncURL(); ui.showing.scrollIntoView({block: 'start'}); }
    var prev = btn('btn alt prev', '&lsaquo; ' + bi('Previous', 'Trang trước'), function(){ go(F.p - 1); });
    var next = btn('btn alt next', bi('Next', 'Trang sau') + ' &rsaquo;', function(){ go(F.p + 1); });
    prev.disabled = F.p <= 1; next.disabled = F.p >= pages;
    ui.pager.appendChild(prev);
    ui.pager.appendChild(el('span', 'pageno', bi('Page', 'Trang') + ' ' + F.p + ' / ' + pages));
    ui.pager.appendChild(next);
  }
  function render(){
    fillControls();
    renderPage();
    paintStats();
    ui.restore.disabled = !F.r;
    syncURL();
  }

  /* answers may have changed on another page (back button, second tab) */
  function refresh(){ loadAll(); renderPage(); paintStats(); }
  window.addEventListener('pageshow', function(e){ if(e.persisted) refresh(); });
  window.addEventListener('storage', function(e){ if(!e.key || e.key.indexOf(NS + ':bank:') === 0) refresh(); });
  try{ new MutationObserver(function(){ fillControls(); [].forEach.call(ui.list.querySelectorAll('.cause option'), function(o){ var c = CAUSES[o.value]; if(c) o.textContent = txt(c[0], c[1]); }); }).observe(document.documentElement, {attributes: true, attributeFilter: ['data-lang']}); }catch(e){}

  loadAll();
  makeOrder();
  recompute();
  render();
})();
