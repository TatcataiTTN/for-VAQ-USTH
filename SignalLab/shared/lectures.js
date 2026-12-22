/* Lecture walkthrough engine — adapted from ustm-suite lecture-walkthrough/lectures.js.
   Same job: language switch (EN / EN+VI / VI, remembered in localStorage), open/close every
   solution, open all on print. DIFFERENT from the original: the slide viewer (lightbox) here
   clones the reconstruction CARD's HTML (an .lrecon element) into the overlay instead of loading
   a bitmap <img src>, because this course does not publish the lecturer's original slide images.
   Namespace: localStorage keys are prefixed "ae2019v1:" so this never collides with other
   courses on the same GitHub Pages site (PowerLab24 uses "ustm:", Aircraft-Systems uses "ae2021:"). */
(function(){
  'use strict';
  var NS = 'ae2019v1';
  var root = document.documentElement;

  function mark(lang){
    [].forEach.call(document.querySelectorAll('[data-lang-set]'), function(b){ b.classList.toggle('on', b.getAttribute('data-lang-set') === lang); });
  }
  function setLang(lang){
    root.setAttribute('data-lang', lang);
    try{ localStorage.setItem(NS + ':lang', JSON.stringify(lang)); }catch(e){}
    mark(lang);
  }
  function sols(){ return [].slice.call(document.querySelectorAll('details.sol')); }
  function openAll(open){ sols().forEach(function(d){ if(open) d.setAttribute('open', ''); else d.removeAttribute('open'); }); }

  /* ---- self-check MCQ: 4 real buttons, lock after one answer, colour + text, show explanation ---- */
  function initSelfChecks(){
    [].forEach.call(document.querySelectorAll('.selfcheck'), function(box){
      var opts = [].slice.call(box.querySelectorAll('.opt'));
      var exp = box.querySelector('.scx');
      opts.forEach(function(b, oi){
        b.addEventListener('click', function(){
          if(b.dataset.done) return;
          var correct = Number(box.dataset.correct);
          opts.forEach(function(o){ o.dataset.done = '1'; });
          b.classList.add(oi === correct ? 'correct' : 'wrong');
          if(oi !== correct) opts[correct].classList.add('correct');
          if(exp){
            exp.classList.add('show');
            var v = exp.querySelector('.verdict');
            if(v) v.className = 'verdict ' + (oi === correct ? 'ok' : 'bad');
          }
        });
      });
    });
  }

  /* ---- slide viewer (lightbox) over reconstruction cards, not bitmaps ---- */
  function initViewer(){
    var cards = [].slice.call(document.querySelectorAll('.lpic'));
    var N = cards.length;
    if(!N) return;
    var box = null, stageCard, cap, cnt, prev, next, fs, lastFocus = null, cur = 0, start = 0, tx = null, ty = null;
    function el(tag, cls, label, text){ var e = document.createElement(tag); e.className = cls; if(label){ e.setAttribute('aria-label', label); e.title = label; } if(text) e.textContent = text; if(tag === 'button') e.type = 'button'; return e; }
    function build(){
      box = el('div', 'lbx'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Slide viewer'); box.hidden = true; box.tabIndex = -1;
      var top = el('div', 'lbx-top'); cap = el('span', 'lbx-cap'); cnt = el('span', 'lbx-cnt'); cnt.setAttribute('aria-live', 'polite');
      var x = el('button', 'lbx-btn lbx-x', 'Close (Esc)', '\u2715');
      top.appendChild(cap); top.appendChild(cnt); top.appendChild(x);
      var stage = el('div', 'lbx-stage'); stageCard = el('div', 'lbx-card');
      prev = el('button', 'lbx-nav lbx-prev', 'Previous slide (\u2190)', '\u2039'); next = el('button', 'lbx-nav lbx-next', 'Next slide (\u2192)', '\u203a');
      stage.appendChild(prev); stage.appendChild(stageCard); stage.appendChild(next);
      box.appendChild(top); box.appendChild(stage); document.body.appendChild(box);
      prev.addEventListener('click', function(){ go(cur - 1); }); next.addEventListener('click', function(){ go(cur + 1); });
      x.addEventListener('click', close);
      stage.addEventListener('click', function(e){ if(e.target === stage) close(); });
      stage.addEventListener('touchstart', function(e){ var t = e.changedTouches[0]; tx = t.clientX; ty = t.clientY; }, {passive: true});
      stage.addEventListener('touchend', function(e){ if(tx === null) return; var t = e.changedTouches[0], dx = t.clientX - tx, dy = t.clientY - ty; tx = null; if(Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) go(cur + (dx < 0 ? 1 : -1)); }, {passive: true});
    }
    function go(i){
      if(i < 0 || i >= N) return;
      cur = i; var src = cards[i];
      var recon = src.querySelector('.recon');
      stageCard.innerHTML = recon ? recon.outerHTML : src.innerHTML;
      cap.textContent = src.getAttribute('data-caption') || '';
      cnt.textContent = (i + 1) + ' / ' + N;
      prev.disabled = i === 0; next.disabled = i === N - 1;
    }
    function show(i){
      if(!box) build();
      lastFocus = document.activeElement; start = i; document.body.style.overflow = 'hidden'; box.hidden = false; go(i); box.focus();
    }
    function close(){
      if(!box || box.hidden) return;
      box.hidden = true; document.body.style.overflow = '';
      if(cur !== start) cards[cur].scrollIntoView({block: 'center'});
      if(lastFocus && lastFocus.focus){ try{ lastFocus.focus({preventScroll: true}); }catch(e){} }
    }
    cards.forEach(function(a, i){
      a.title = 'Click to view this reconstruction card full screen (\u2190 \u2192 to move)';
      a.addEventListener('click', function(e){ if(e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); show(i); });
    });
    document.addEventListener('keydown', function(e){
      if(!box || box.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
      var k = e.key, used = true;
      if(k === 'ArrowRight' || k === 'PageDown' || (k === ' ' && !/^(BUTTON|A)$/.test(document.activeElement.tagName))) go(cur + 1);
      else if(k === 'ArrowLeft' || k === 'PageUp') go(cur - 1);
      else if(k === 'Home') go(0);
      else if(k === 'End') go(N - 1);
      else if(k === 'Escape') close();
      else if(k === 'Tab'){
        var f = [].filter.call(box.querySelectorAll('button'), function(b){ return !b.disabled; }), first = f[0], last = f[f.length - 1];
        if(e.shiftKey && (document.activeElement === first || document.activeElement === box)){ last.focus(); } else if(!e.shiftKey && document.activeElement === last){ first.focus(); } else used = document.activeElement !== box ? false : (first.focus(), true);
      } else used = false;
      if(used) e.preventDefault();
    });
  }

  document.addEventListener('DOMContentLoaded', function(){
    initViewer();
    initSelfChecks();
    var saved = 'both';
    try{ var l = JSON.parse(localStorage.getItem(NS + ':lang') || 'null'); if(l === 'en' || l === 'vi' || l === 'both') saved = l; }catch(e){}
    setLang(root.getAttribute('data-lang') || saved);
    [].forEach.call(document.querySelectorAll('[data-lang-set]'), function(b){
      b.addEventListener('click', function(){ setLang(b.getAttribute('data-lang-set')); });
    });
    var all = document.getElementById('solall');
    if(all) all.addEventListener('click', function(){ openAll(sols().some(function(d){ return !d.open; })); });
  });
  window.addEventListener('beforeprint', function(){ openAll(true); });
})();
