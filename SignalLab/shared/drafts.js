/* Written questions: drafts, machine-checked numbers, self-marking. Also exposes the number
   grader (window.SLGrade) used by quick/. No backend; keys are prefixed "ae2019v1:".
     ae2019v1:draft:<mod>:<question>     free text draft
     ae2019v1:num:<mod>:<question>       typed numbers and whether they were checked
     ae2019v1:selfmark:<mod>:<question>  the learner's own marks per rubric criterion */
(function(){
  'use strict';

  /* accepted spellings -> factor to the unit the answer is stored in */
  var DEG = {'deg': 1, '\u00b0': 1, '\u0111\u1ed9': 1, 'degree': 1, 'degrees': 1, 'rad': 180 / Math.PI};
  var UNITS = {
    'V': {V: 1, v: 1, mV: 1e-3, mv: 1e-3},
    'V^2': {'V^2': 1, 'v^2': 1, 'V2': 1, 'v2': 1},
    'g': {g: 1, mg: 1e-3},
    'mg': {mg: 1, g: 1e3},
    'g^2': {'g^2': 1, g2: 1},
    'g^2/Hz': {'g^2/Hz': 1, 'g^2/hz': 1, 'g2/Hz': 1, 'g2/hz': 1},
    'Hz': {Hz: 1, hz: 1, HZ: 1, kHz: 1e3, khz: 1e3},
    's': {s: 1, ms: 1e-3},
    'ms': {ms: 1, s: 1e3},
    'dB': {dB: 1, db: 1, DB: 1},
    'samples': {samples: 1, sample: 1, 'm\u1eabu': 1, mau: 1},
    'B': {B: 1, byte: 1, bytes: 1, kB: 1e3, KB: 1e3, MB: 1e6},
    'm': {m: 1, cm: 0.01, mm: 0.001},
    '%': {'%': 1},
    '1/s': {'1/s': 1, 's^-1': 1, '/s': 1},
    'deg': DEG
  };

  function cleanUnit(u){
    return String(u || '').normalize('NFC').replace(/\s+/g, '').replace(/\u00b2/g, '^2').replace(/\u207b\u00b9/g, '^-1').replace(/\u2212/g, '-');
  }
  /* comma or point as decimal mark, any minus sign, spaces as thousands separators */
  function parseNumber(s){
    var t = String(s).replace(/\s+/g, '').replace(/[\u2212\u2013]/g, '-');
    if(t === '') return {code: 'empty'};
    if(!/^[+-]?(\d+([.,]\d*)?|[.,]\d+)([eE][+-]?\d+)?$/.test(t)) return {code: 'nan'};
    var x = Number(t.replace(',', '.'));
    return isFinite(x) ? {code: 'num', x: x} : {code: 'nan'};
  }
  /* spec: {v: value, u: unit ('' = no unit), tol: absolute tolerance in that unit} */
  function grade(valueText, unitText, spec){
    var p = parseNumber(valueText);
    if(p.code !== 'num') return p.code;
    var u = cleanUnit(unitText), factor = 1;
    if(spec.u){
      if(u === '') return 'nounit';
      var table = UNITS[spec.u] || {};
      if(!Object.prototype.hasOwnProperty.call(table, u)) return 'badunit';
      factor = table[u];
    } else if(u !== '') return 'badunit';
    return Math.abs(p.x * factor - spec.v) <= spec.tol * (1 + 1e-9) + 1e-12 ? 'ok' : 'no';
  }

  function bi(en, vi){ return '<span class="l-en">' + en + '</span><span class="l-sep"> &middot; </span><span class="l-vi">' + vi + '</span>'; }
  var MSG = {
    ok: ['\u2713 Matches', '\u2713 Kh\u1edbp \u0111\u00e1p s\u1ed1'],
    no: ['\u2715 Does not match', '\u2715 Ch\u01b0a kh\u1edbp'],
    empty: ['Nothing entered yet', 'Ch\u01b0a nh\u1eadp s\u1ed1'],
    nan: ['Not a number: type digits only, comma or point for decimals, no thousands separators', 'Kh\u00f4ng ph\u1ea3i s\u1ed1: ch\u1ec9 g\u00f5 ch\u1eef s\u1ed1, d\u1ea5u ph\u1ea9y ho\u1eb7c ch\u1ea5m th\u1eadp ph\u00e2n, kh\u00f4ng d\u00f9ng d\u1ea5u ng\u0103n h\u00e0ng ngh\u00ecn'],
    nounit: ['The unit is missing', 'Thi\u1ebfu \u0111\u01a1n v\u1ecb'],
    badunit: ['Unit not accepted for this quantity', '\u0110\u01a1n v\u1ecb kh\u00f4ng h\u1ee3p v\u1edbi \u0111\u1ea1i l\u01b0\u1ee3ng n\u00e0y']
  };
  function message(code){ return bi(MSG[code][0], MSG[code][1]); }

  window.SLGrade = {parseNumber: parseNumber, grade: grade, message: message, units: UNITS};

  var holder = document.getElementById('written-data');
  if(!holder) return;
  var D = JSON.parse(holder.textContent), NS = 'ae2019v1:', blocked = false;

  function read(key){ try{ return localStorage.getItem(NS + key); }catch(e){ blocked = true; return null; } }
  function write(key, value){
    try{ if(value === null) localStorage.removeItem(NS + key); else localStorage.setItem(NS + key, value); return true; }
    catch(e){ blocked = true; warn(); return false; }
  }
  function readJSON(key){ try{ return JSON.parse(read(key)); }catch(e){ return null; } }
  function warn(){
    var w = document.getElementById('storewarn');
    if(w) w.hidden = false;
  }
  function all(root, sel){ return [].slice.call(root.querySelectorAll(sel)); }

  all(document, '.exq').forEach(function(box){
    var q = box.id, tail = D.mod + ':' + q;

    var area = box.querySelector('textarea.draft'), status = box.querySelector('.saved');
    var old = read('draft:' + tail);
    if(old !== null) area.value = old;
    area.addEventListener('input', function(){
      var ok = write('draft:' + tail, area.value === '' ? null : area.value);
      status.innerHTML = ok ? bi('Saved in this browser', '\u0110\u00e3 l\u01b0u tr\u00ean tr\u00ecnh duy\u1ec7t n\u00e0y') : bi('Not saved: storage is blocked', 'Ch\u01b0a l\u01b0u \u0111\u01b0\u1ee3c: tr\u00ecnh duy\u1ec7t ch\u1eb7n l\u01b0u tr\u1eef');
    });

    var specs = D.q[q], fields = all(box, '.nf');
    if(specs){
      var saved = readJSON('num:' + tail);
      var checked = !!(saved && saved.checked);
      var values = function(){ return fields.map(function(f){ var u = f.querySelector('.nu'); return [f.querySelector('.nv').value, u ? u.value : '']; }); };
      var store = function(){ write('num:' + tail, JSON.stringify({vals: values(), checked: checked})); };
      var show = function(){
        values().forEach(function(v, i){
          var out = fields[i].querySelector('.nr');
          var code = grade(v[0], v[1], specs[i]);
          out.className = 'nr ' + code;
          out.innerHTML = message(code) + (code === 'ok' || code === 'no' ? ' <small>(\u00b1' + specs[i].tol + ' ' + specs[i].u.replace('^2', '\u00b2') + ')</small>' : '');
        });
      };
      if(saved && Array.isArray(saved.vals)) fields.forEach(function(f, i){
        var v = saved.vals[i] || ['', ''], u = f.querySelector('.nu');
        f.querySelector('.nv').value = v[0];
        if(u) u.value = v[1];
      });
      var check = function(){ checked = true; store(); show(); };
      box.querySelector('.ncheck').addEventListener('click', check);
      fields.forEach(function(f){
        all(f, 'input').forEach(function(inp){
          inp.addEventListener('input', function(){ var out = f.querySelector('.nr'); out.textContent = ''; out.className = 'nr'; checked = false; store(); });
          inp.addEventListener('keydown', function(e){ if(e.key === 'Enter'){ e.preventDefault(); check(); } });
        });
      });
      if(checked) show();
    }

    var marks = readJSON('selfmark:' + tail), selects = all(box, 'select.sm'), total = box.querySelector('.smtot');
    if(!Array.isArray(marks)) marks = [];
    function sum(){
      var s = 0, n = 0;
      selects.forEach(function(sel){ if(sel.value !== ''){ s += Number(sel.value); n++; } });
      total.innerHTML = bi('Your own mark: ' + s + '/10 (' + n + '/' + selects.length + ' criteria marked). Self-assessed, not verified by the machine.',
        'Điểm tự chấm: ' + s + '/10 (đã chấm ' + n + '/' + selects.length + ' ý). Do bạn tự đánh giá, không phải máy xác nhận.');
    }
    selects.forEach(function(sel, i){
      if(typeof marks[i] === 'string') sel.value = marks[i];
      sel.addEventListener('change', function(){
        write('selfmark:' + tail, JSON.stringify(selects.map(function(x){ return x.value; })));
        sum();
      });
    });
    sum();
  });
  if(blocked) warn();
})();
