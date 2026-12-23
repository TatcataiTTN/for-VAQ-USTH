/* Practice bank engine (bilingual, client-side only, no backend).
   Behaviour is the MANDATORY Aircraft-Systems pattern (site/Aircraft-Systems/_shared/bank.js):
   4 real full-row buttons -> pick once -> all 4 lock -> correct/wrong shown by colour AND text ->
   correct answer + explanation + source revealed -> running done/correct/wrong counters saved.
   Language follows the SAME <html data-lang="en|vi|both"> switch and the SAME localStorage
   namespace ("ae2019v1:") as shared/lectures.js, so switching language on one page keeps the
   choice on the next page, and this course's data never touches another course's keys. */
(function(){
  'use strict';
  var root = document.getElementById('bank');
  if(!root) return;
  var NS = 'ae2019v1';
  var D = JSON.parse(document.getElementById('bank-data').textContent);
  var KEY = NS + ':bank:' + D.module + (D.v ? ':v' + D.v : '');
  var PROG = NS + ':prog:bank:' + D.module;
  var LETTERS = ['A', 'B', 'C', 'D'];
  var state = {ans: {}, level: 'all', topic: 'all', origin: 'all', onlyWrong: false, order: D.items.map(function(_, i){ return i; }), page: 0, size: 20};
  try{ var s = JSON.parse(localStorage.getItem(KEY) || 'null'); if(s && s.ans) state.ans = s.ans; }catch(e){}

  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]; }); }
  function bi(en, vi){ return '<span class="l-en">' + esc(en) + '</span><span class="l-sep"> &middot; </span><span class="l-vi">' + esc(vi) + '</span>'; }
  function el(t, c, html){ var e = document.createElement(t); if(c) e.className = c; if(html !== undefined) e.innerHTML = html; return e; }

  function save(){
    try{
      localStorage.setItem(KEY, JSON.stringify({ans: state.ans}));
      var a = 0, c = 0;
      D.items.forEach(function(it){ var v = state.ans[it.id]; if(v !== undefined){ a++; if(v === it.correct) c++; } });
      localStorage.setItem(PROG, JSON.stringify({t: Date.now(), a: a, c: c, n: D.items.length}));
    }catch(e){}
  }
  function stats(){
    var n = D.items.length, a = 0, c = 0;
    D.items.forEach(function(it){ var v = state.ans[it.id]; if(v !== undefined){ a++; if(v === it.correct) c++; } });
    return {n: n, a: a, c: c, w: a - c};
  }
  var topics = []; D.items.forEach(function(i){ if(topics.indexOf(i.topic) < 0) topics.push(i.topic); });

  function filtered(){
    return state.order.map(function(i){ return D.items[i]; }).filter(function(it){
      if(state.origin !== 'all' && it.origin !== state.origin) return false;
      if(state.level !== 'all' && String(it.level) !== state.level) return false;
      if(state.topic !== 'all' && it.topic !== state.topic) return false;
      if(state.onlyWrong){ var v = state.ans[it.id]; return v !== undefined && v !== it.correct; }
      return true;
    });
  }

  function render(){
    root.innerHTML = '';
    var st = stats();
    var top = el('div', 'sim');
    top.appendChild(el('div', 'simh', bi('Filters', 'Bộ lọc')));
    var row = el('div', 'row');
    function sel(labelHtml, opts, val, cb){
      var l = el('label'); l.innerHTML = labelHtml + '&nbsp;';
      var s = document.createElement('select');
      opts.forEach(function(o){ var op = document.createElement('option'); op.value = o[0]; op.innerHTML = o[1]; if(o[0] === val) op.selected = true; s.appendChild(op); });
      s.onchange = function(){ cb(s.value); };
      l.appendChild(s); row.appendChild(l);
    }
    sel(bi('Level', 'Mức'), [['all', bi('All', 'Tất cả')], ['1', '\u2605 ' + bi('Context', 'B\u1ed5 tr\u1ee3')], ['2', '\u2605\u2605 ' + bi('Important', 'Quan tr\u1ecdng')], ['3', '\u2605\u2605\u2605 ' + bi('Core', 'C\u1ed1t l\u00f5i')]], state.level, function(v){ state.level = v; render(); });
    sel(bi('Topic', 'Ch\u1ee7 \u0111\u1ec1'), [['all', bi('All', 'T\u1ea5t c\u1ea3') + ' (' + D.items.length + ')']].concat(topics.map(function(t){ return [t, esc(t) + ' (' + D.items.filter(function(i){ return i.topic === t; }).length + ')']; })), state.topic, function(v){ state.topic = v; render(); });
    var lw = el('label'); var cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = state.onlyWrong;
    cb.onchange = function(){ state.onlyWrong = cb.checked; render(); };
    lw.appendChild(cb); lw.insertAdjacentHTML('beforeend', '&nbsp;' + bi('Only wrong answers', 'Ch\u1ec9 c\u00e2u \u0111\u00e3 sai'));
    row.appendChild(lw);
    top.appendChild(row);

    var row2 = el('div', 'row');
    var b1 = el('button', 'btn alt', bi('Shuffle', 'X\u00e1o tr\u1ed9n'));
    b1.onclick = function(){ var o = state.order.slice(); for(var i = o.length - 1; i > 0; i--){ var j = Math.floor(Math.random() * (i + 1)); var t = o[i]; o[i] = o[j]; o[j] = t; } state.order = o; render(); };
    var b3 = el('button', 'btn alt', bi('Original order', 'Th\u1ee9 t\u1ef1 g\u1ed1c'));
    b3.onclick = function(){ state.order = D.items.map(function(_, i){ return i; }); render(); };
    var b2 = el('button', 'btn', bi('Reset progress', 'L\u00e0m l\u1ea1i t\u1eeb \u0111\u1ea7u'));
    b2.onclick = function(){ if(confirm('Reset all answers for this bank? / X\u00f3a to\u00e0n b\u1ed9 \u0111\u00e1p \u00e1n \u0111\u00e3 ch\u1ecdn?')){ state.ans = {}; save(); render(); } };
    row2.appendChild(b1); row2.appendChild(b3); row2.appendChild(b2);
    top.appendChild(row2);
    top.appendChild(el('div', 'quiz-score', bi('Done', 'Đ\u00e3 l\u00e0m') + ': ' + st.a + '/' + st.n + ' \u2014 ' + bi('correct', '\u0111\u00fang') + ': ' + st.c + ' \u2014 ' + bi('wrong', 'sai') + ': ' + st.w));
    root.appendChild(top);

    var list = filtered();
    root.appendChild(el('p', 'muted', bi('Showing', 'Hi\u1ec3n th\u1ecb') + ' ' + list.length + ' / ' + D.items.length + ' ' + bi('questions', 'c\u00e2u')));

    list.forEach(function(it){
      var box = el('div', 'qitem'); box.id = it.id;
      var head = el('div', null, '<span class="tag">' + it.id + '</span><span class="tag' + (it.level === 3 ? ' exam' : '') + '">' + '\u2605'.repeat(it.level) + '</span><span class="tag">' + esc(it.topic) + '</span>');
      box.appendChild(head);
      box.appendChild(el('div', 'srcline', (it.origin === 'src' ? (/^m0[1-3]$/.test(D.module) ? bi('From the lecture slide', 'B\u00e1m s\u00e1t slide g\u1ed1c') : bi('Adapted from a textbook', 'Chuy\u1ec3n th\u1ec3 t\u1eeb s\u00e1ch')) : bi('Self-authored question', 'C\u00e2u t\u1ef1 so\u1ea1n')) + ' \u2014 ' + esc(it.src)));
      box.appendChild(el('div', 'qtxt', bi(it.q.en, it.q.vi)));
      var exp = el('div', 'explain');
      function showResult(oi){
        var opts = box.querySelectorAll('.opt');
        [].forEach.call(opts, function(o){ o.dataset.done = '1'; });
        opts[oi].classList.add(oi === it.correct ? 'correct' : 'wrong');
        var m1 = opts[oi].querySelector('.mark'); if(m1) m1.innerHTML = oi === it.correct ? bi('Correct', 'Đ\u00fang') : bi('Wrong', 'Sai');
        if(oi !== it.correct){ opts[it.correct].classList.add('correct'); var m2 = opts[it.correct].querySelector('.mark'); if(m2) m2.innerHTML = bi('Correct answer', 'Đ\u00e1p \u00e1n \u0111\u00fang'); }
        exp.innerHTML = '<div class="verdict ' + (oi === it.correct ? 'ok' : 'bad') + '">' + (oi === it.correct ? bi('Correct!', 'Ch\u00ednh x\u00e1c!') : bi('Wrong \u2014 correct answer: ', 'Sai \u2014 \u0111\u00e1p \u00e1n \u0111\u00fang: ') + LETTERS[it.correct]) + '</div>' +
          '<div>' + bi(it.explain.en, it.explain.vi) + '</div>';
        exp.classList.add('show');
      }
      it.opts.en.forEach(function(oen, oi){
        var b = el('button', 'opt', LETTERS[oi] + '. ' + bi(oen, it.opts.vi[oi]) + '<span class="mark"></span>');
        b.type = 'button';
        b.onclick = function(){ if(b.dataset.done) return; state.ans[it.id] = oi; save(); showResult(oi); refreshStats(); };
        box.appendChild(b);
      });
      box.appendChild(exp);
      var rb = el('button', 'btn alt retry', bi('Retry this question', 'L\u00e0m l\u1ea1i c\u00e2u n\u00e0y'));
      rb.type = 'button';
      rb.onclick = function(){ delete state.ans[it.id]; save(); render(); };
      box.appendChild(rb);
      root.appendChild(box);
      if(state.ans[it.id] !== undefined) showResult(state.ans[it.id]);
    });
  }
  function refreshStats(){
    var st = stats();
    var p = root.querySelector('.quiz-score');
    if(p) p.innerHTML = bi('Done', 'Đ\u00e3 l\u00e0m') + ': ' + st.a + '/' + st.n + ' \u2014 ' + bi('correct', '\u0111\u00fang') + ': ' + st.c + ' \u2014 ' + bi('wrong', 'sai') + ': ' + st.w;
  }
  render();
})();
