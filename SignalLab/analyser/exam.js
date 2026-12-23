/* Exam analyser: weak topics from the learner's REAL history. This script only reads localStorage
   (practice banks and the last submitted exam); it never writes or removes any key. */
(function () {
  'use strict';
  var D = JSON.parse(document.getElementById('analyser-data').textContent);
  var box = document.getElementById('mine');
  var EXAM = 'ae2019v1:exam:attempt', MIN_N = 3, WEAK = 70;
  var byId = {};
  D.items.forEach(function (r) { byId[r[0]] = { id: r[0], m: r[1], topic: r[2], bank: r[3], exam: r[4], ref: r[5] }; });

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function bi(en, vi) { return '<span class="l-en">' + en + '</span><span class="l-sep"> &middot; </span><span class="l-vi">' + vi + '</span>'; }
  function p(en, vi) { return '<p>' + bi(en, vi) + '</p>'; }
  function mm(m) { return (m < 10 ? '0' : '') + m; }
  function isChoice(v) { return v === 0 || v === 1 || v === 2 || v === 3; }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function table(head, rows) {
    return '<div class="tw"><table><thead><tr>' + head.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
  }
  function tr(cells, cls) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '>' + cells.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }

  function read(key, state) {
    var raw;
    try { raw = window.localStorage.getItem(key); } catch (e) { state.blocked = true; return null; }
    if (raw === null) return null;
    try { return JSON.parse(raw); } catch (e) { state.broken.push(key); return null; }
  }

  /* one record per (module, topic); "seen" keeps the distinct ids with at least one real answer */
  function collect() {
    var state = { blocked: false, broken: [], stale: 0, topics: {}, seen: {}, practice: 0, exam: 0, blank: 0, overlap: 0, attempt: 'none' };
    function topic(it) {
      var k = it.m + '|' + it.topic;
      if (!state.topics[k]) state.topics[k] = { m: it.m, topic: it.topic, ref: it.ref, pn: 0, pc: 0, en: 0, ec: 0, blank: 0, ids: {} };
      return state.topics[k];
    }
    var inBank = {};
    Object.keys(D.keys).forEach(function (mod) {
      var saved = read(D.keys[mod], state);
      var ans = saved && saved.ans;
      if (!ans || typeof ans !== 'object') return;
      Object.keys(ans).forEach(function (id) {
        if (!has(byId, id) || 'm' + mm(byId[id].m) !== mod || !isChoice(ans[id])) { state.stale++; return; }
        var it = byId[id], t = topic(it);
        t.pn++; if (ans[id] === it.bank) t.pc++;
        t.ids[id] = 1; state.seen[id] = 1; inBank[id] = 1; state.practice++;
      });
    });
    var att = read(EXAM, state);
    if (att && att.ids && att.ids.forEach) {
      if (!att.end) state.attempt = 'open';
      else {
        state.attempt = 'submitted';
        att.ids.forEach(function (id) {
          if (!has(byId, id) || byId[id].exam < 0) { state.stale++; return; }
          var it = byId[id], a = att.ans ? att.ans[id] : undefined, t = topic(it);
          if (!isChoice(a)) { t.blank++; state.blank++; return; }
          t.en++; if (a === it.exam) t.ec++;
          t.ids[id] = 1; state.seen[id] = 1; state.exam++;
          if (inBank[id]) state.overlap++;
        });
      }
    }
    return state;
  }

  function lesson(t) {
    return '<a href="' + esc(t.ref) + '">' + bi('lesson', 'bài học') + '</a> | <a href="../practice/m' + mm(t.m) + '.html">' + bi('practice', 'luyện') + '</a>';
  }

  function moduleList() {
    var seen = {};
    return '<ul>' + D.items.filter(function (r) { if (seen[r[1]]) return false; seen[r[1]] = 1; return true; }).map(function (r) {
      var m = r[1];
      var href = m < 4 ? '../lectures/L' + mm(m) + '.html' : '../modules/m' + mm(m) + '.html';
      return '<li><b>M' + mm(m) + '</b>: <a href="' + href + '">' + bi('lesson', 'bài học') + '</a> | <a href="../practice/m' + mm(m) + '.html">' + bi('practice questions', 'câu luyện tập') + '</a></li>';
    }).join('') + '</ul>';
  }

  function render() {
    var s = collect(), h = '';
    if (s.blocked) h += '<div class="callout warn">' + p('This browser blocks storage, so no history can be read.', 'Trình duyệt đang chặn lưu trữ nên không đọc được lịch sử.') + '</div>';
    if (s.broken.length) h += '<div class="callout warn">' + p('Saved data that cannot be read was skipped (nothing was changed): ' + esc(s.broken.join(', ')), 'Bỏ qua dữ liệu đã lưu bị hỏng (không sửa gì): ' + esc(s.broken.join(', '))) + '</div>';
    if (s.stale) h += '<div class="callout warn">' + p(s.stale + ' saved answer(s) no longer match the current bank and are not counted.', s.stale + ' câu trả lời đã lưu không còn khớp ngân hàng hiện tại nên không được tính.') + '</div>';
    if (s.attempt === 'open') h += '<div class="callout">' + p('An exam attempt has not been submitted, so it is not counted. <a href="../exams/index.html">Go to Exams</a>.', 'Có một đề chưa nộp nên chưa được tính. <a href="../exams/index.html">Mở trang Đề luyện</a>.') + '</div>';

    var list = Object.keys(s.topics).map(function (k) { return s.topics[k]; });
    list.forEach(function (t) { t.n = t.pn + t.en; t.c = t.pc + t.ec; t.pct = t.n ? Math.round(100 * t.c / t.n) : null; });
    var answered = s.practice + s.exam;

    if (!answered) {
      h += '<div class="callout" id="nodata">' + p('<b>No answered question found in this browser yet</b>, so weak topics cannot be identified and none are guessed. Read a lesson, answer some practice questions or submit a practice exam, then come back.',
        '<b>Trình duyệt này chưa có câu trả lời nào</b>, nên chưa thể xác định chủ đề yếu và trang không đoán thay. Hãy đọc bài, làm vài câu luyện tập hoặc nộp một đề luyện rồi quay lại.') + '</div>' + moduleList();
      box.innerHTML = h; return;
    }

    h += '<p id="summary" data-practice="' + s.practice + '" data-exam="' + s.exam + '" data-blank="' + s.blank + '">' +
      bi('Practice banks: ' + s.practice + ' answers. Last submitted exam: ' + s.exam + ' answers, ' + s.blank + ' blank. ' + s.overlap + ' question(s) appear in both.',
        'Ngân hàng luyện tập: ' + s.practice + ' câu trả lời. Đề nộp gần nhất: ' + s.exam + ' câu trả lời, ' + s.blank + ' câu bỏ trống. ' + s.overlap + ' câu có ở cả hai.') + '</p>';
    h += p('A topic is marked <b>weak</b> when it has at least ' + MIN_N + ' answers and fewer than ' + WEAK + ' % are correct. Both numbers are a chosen rule of thumb, not a validated threshold. Blank exam answers are shown but not scored here. A question answered in both places counts twice. The banks keep only your latest choice (retry and reset erase the older one), and question-level detail exists only for the last exam.',
      'Một chủ đề bị đánh dấu <b>yếu</b> khi có ít nhất ' + MIN_N + ' câu trả lời và tỉ lệ đúng dưới ' + WEAK + ' %. Hai con số này là quy tắc tự chọn, chưa được kiểm chứng. Câu bỏ trống trong đề được hiển thị nhưng không tính vào tỉ lệ. Câu trả lời ở cả hai nơi được tính hai lần. Ngân hàng chỉ giữ lựa chọn gần nhất (làm lại hoặc xóa sẽ mất lựa chọn cũ), và chỉ đề gần nhất còn chi tiết từng câu.');

    var rated = list.filter(function (t) { return t.n >= MIN_N; }).sort(function (a, b) { return a.pct - b.pct || b.n - a.n || a.m - b.m; });
    var weak = rated.filter(function (t) { return t.pct < WEAK; });
    var few = list.filter(function (t) { return t.n < MIN_N && (t.n || t.blank); }).sort(function (a, b) { return a.m - b.m || a.topic.localeCompare(b.topic); });
    var head = [bi('Module · topic', 'Module · chủ đề'), bi('Practice', 'Luyện tập'), bi('Exam', 'Đề thi'), bi('Blank', 'Bỏ trống'), '%', bi('Revise', 'Ôn lại')];
    function row(t, mark) {
      return tr(['M' + mm(t.m) + ' · ' + esc(t.topic), t.pn ? t.pc + '/' + t.pn : '·', t.en ? t.ec + '/' + t.en : '·', t.blank || '·', t.pct === null ? '·' : t.pct, lesson(t)], mark ? 'weak' : '');
    }
    h += '<h3 id="weakcount" data-n="' + weak.length + '">' + bi('Weak topics: ' + weak.length + ' of ' + rated.length + ' with enough answers', 'Chủ đề yếu: ' + weak.length + ' trên ' + rated.length + ' chủ đề đủ dữ liệu') + '</h3>';
    if (rated.length) h += table(head, rated.map(function (t) { return row(t, t.pct < WEAK); }));
    else h += p('No topic has ' + MIN_N + ' answers yet.', 'Chưa chủ đề nào đủ ' + MIN_N + ' câu trả lời.');
    if (few.length) h += '<details><summary>' + bi('Not enough data to judge (' + few.length + ' topics)', 'Chưa đủ dữ liệu để đánh giá (' + few.length + ' chủ đề)') + '</summary>' + table(head, few.map(function (t) { return row(t, false); })) + '</details>';

    var mods = {};
    D.items.forEach(function (r) { if (!mods[r[1]]) mods[r[1]] = [0, 0]; mods[r[1]][0]++; if (s.seen[r[0]]) mods[r[1]][1]++; });
    h += '<h3>' + bi('Your coverage of the bank', 'Bạn đã làm được bao nhiêu phần ngân hàng') + '</h3>' + table(['Module', bi('Answered', 'Đã trả lời'), bi('In bank', 'Trong ngân hàng'), '%'],
      Object.keys(mods).map(Number).sort(function (a, b) { return a - b; }).map(function (m) {
        return tr(['<a href="../practice/m' + mm(m) + '.html">M' + mm(m) + '</a>', mods[m][1], mods[m][0], Math.round(100 * mods[m][1] / mods[m][0])]);
      }));
    box.innerHTML = h;
  }

  render();
  window.addEventListener('storage', render);
  window.addEventListener('pageshow', function (e) { if (e.persisted) render(); });
})();
