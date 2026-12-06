/* Formula cheat sheet: gives each A4 side the largest type size at which all its tiles still fit on the sheet, scales the sheets to the window
   (screen only) and prints both sides or just one. */
(function () {
  var root = document.getElementById('cheatsheet'); if (!root) return;
  var MM = 96 / 25.4, W = 210 * MM, MIN = 6.6, MAX = 10;
  var sheets = [].slice.call(root.querySelectorAll('.sheet'));
  function fits(s) { var b = s.querySelector('.cs-body'); return b.scrollWidth <= b.clientWidth + 1 && b.scrollHeight <= b.clientHeight + 1; }
  function fitFont(s) {
    var lo = MIN, hi = MAX; s.style.setProperty('--fs', lo + 'pt');
    if (!fits(s)) return false;
    for (var i = 0; i < 14; i++) { var mid = (lo + hi) / 2; s.style.setProperty('--fs', mid + 'pt'); if (fits(s)) lo = mid; else hi = mid; }
    s.style.setProperty('--fs', (Math.floor(lo * 20) / 20) + 'pt'); return true;
  }
  /* first the largest type that fits; if even the smallest type does not, shrink the figures step by step */
  function fit(s) {
    s.removeAttribute('data-overflow');
    for (var k = 1; k >= 0.55; k -= 0.025) { s.style.setProperty('--fk', k.toFixed(3)); if (fitFont(s)) { s.setAttribute('data-fk', k.toFixed(2)); return; } }
    s.setAttribute('data-overflow', '1');
  }
  /* free space left in a tile (rows share the height of their tallest tile): let the figures grow into it, never wider than the tile */
  function grow(s) {
    [].forEach.call(s.querySelectorAll('.tile'), function (t) {
      var svgs = [].slice.call(t.querySelectorAll('.fg svg')); if (!svgs.length) return;
      var fg = t.querySelector('.fg'), free = function () { return t.clientHeight - t.scrollHeight; };
      for (var i = 0; i < 40 && free() > 3; i++) {
        var done = true;
        svgs.forEach(function (v) { var w = v.getBoundingClientRect().width, max = t.clientWidth - 8; if (w < max - 1) { v.style.width = Math.min(max, w * 1.04) + 'px'; done = false; } });
        if (done || t.scrollHeight > t.clientHeight + 0.5) { if (t.scrollHeight > t.clientHeight + 0.5) svgs.forEach(function (v) { v.style.width = (v.getBoundingClientRect().width / 1.04) + 'px'; }); break; }
      }
    });
  }
  [].forEach.call(root.querySelectorAll('.fg svg'), function (v) { v.setAttribute('data-w', v.style.width); });
  function fitAll() { sheets.forEach(function (s) { [].forEach.call(s.querySelectorAll('.fg svg'), function (v) { v.style.width = v.getAttribute('data-w'); }); fit(s); grow(s); }); }
  function scale() { var avail = (root.parentNode.clientWidth || W) - 4; root.style.setProperty('--k', Math.min(1, avail / W)); }
  [].forEach.call(document.querySelectorAll('[data-print]'), function (b) {
    b.addEventListener('click', function () { var w = b.getAttribute('data-print'); fitAll(); if (w !== 'all') document.body.setAttribute('data-only', w); window.print(); setTimeout(function () { document.body.removeAttribute('data-only'); }, 1500); });
  });
  window.addEventListener('afterprint', function () { document.body.removeAttribute('data-only'); });
  window.addEventListener('beforeprint', fitAll);
  window.addEventListener('resize', scale);
  scale(); fitAll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAll);
  window.addEventListener('load', fitAll);
})();
