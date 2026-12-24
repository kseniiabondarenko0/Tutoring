/* Tutoring — core: registry access, storage, helpers, icons, search. Classic script (works from file://). */
(function () {
  'use strict';
  var R = window.TUTORING_REGISTRY || { subjects: [], lessons: [] };
  var T = (window.T = { R: R });

  // ───────── lookups ─────────
  T.subjects = R.subjects;
  T.lessons = R.lessons;
  T.byId = {};
  R.lessons.forEach(function (l) { T.byId[l.id] = l; });
  T.subjectById = {};
  R.subjects.forEach(function (s) { T.subjectById[s.id] = s; });
  T.subject = function (id) { return T.subjectById[id] || { id: id, title: id, color: '#3b5bdb', icon: '?', topics: [] }; };
  T.topic = function (sid, tid) {
    var s = T.subject(sid);
    for (var i = 0; i < s.topics.length; i++) if (s.topics[i].id === tid) return s.topics[i];
    return { id: tid, title: tid };
  };
  T.lessonSrc = function (l) { return l.url + 'index.html'; };

  T.TYPE = { lesson: 'Lesson', notes: 'Notes', homework: 'Homework', reference: 'Reference' };
  T.LANG = { en: 'English', ru: 'Русский', uk: 'Українська', pl: 'Polski', de: 'Deutsch' };
  T.LEVELS = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  T.LEVEL_INFO = {
    A0: ['Starter', 'The alphabet, numbers, greetings. First words and fixed phrases.'],
    A1: ['Beginner', 'Says simple things about themselves, family and daily life.'],
    A2: ['Elementary', 'Manages everyday situations: shops, travel, past events.'],
    B1: ['Intermediate', 'Tells stories, gives opinions, copes with most travel.'],
    B2: ['Upper-intermediate', 'Argues a point, follows films and longer texts.'],
    C1: ['Advanced, C1+', 'Precise, flexible English for study and work.'],
  };
  T.SKILLS = { grammar: 'Grammar', vocabulary: 'Vocabulary', listening: 'Listening', reading: 'Reading', speaking: 'Speaking', writing: 'Writing' };

  // ───────── helpers ─────────
  T.esc = function (s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  };
  T.count = function (n, one, many) { return n + ' ' + (n === 1 ? one : many || one + 's'); };
  T.fmtDate = function (iso) {
    var d = new Date(iso + 'T12:00:00');
    return isNaN(d) ? iso : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  };
  T.fmtMonth = function (iso) {
    var d = new Date(iso + 'T12:00:00');
    var s = isNaN(d) ? iso : d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    return s.charAt(0).toUpperCase() + s.slice(1);
  };
  T.isNew = function (l) {
    var d = new Date(l.added + 'T12:00:00');
    return Date.now() - d.getTime() < 21 * 864e5 && Date.now() >= d.getTime() - 864e5;
  };
  T.levelRank = function (l) {
    var i = T.LEVELS.indexOf(l.level);
    return i < 0 ? 99 : i;
  };

  // normalisation keeps string length so match offsets stay valid
  T.norm = function (s) {
    var o = '';
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i), n = c.toLowerCase();
      if (n === 'ł') n = 'l';
      else if (n === 'ё') n = 'е';
      else if (n === 'ß') n = 's';
      else if (n.charCodeAt(0) > 127) {
        var d = n.normalize('NFD').charAt(0);
        n = d || n;
      }
      o += n.length === 1 ? n : c;
    }
    return o;
  };

  // ───────── storage ─────────
  var PREFIX = 'tutoring:v1:';
  var mem = {};
  var ls = null;
  try { window.localStorage.setItem(PREFIX + '_t', '1'); window.localStorage.removeItem(PREFIX + '_t'); ls = window.localStorage; } catch (e) { ls = null; }
  T.store = {
    get: function (k, d) {
      try {
        var raw = ls ? ls.getItem(PREFIX + k) : mem[k];
        return raw == null ? d : JSON.parse(raw);
      } catch (e) { return d; }
    },
    set: function (k, v) {
      try { var raw = JSON.stringify(v); if (ls) ls.setItem(PREFIX + k, raw); else mem[k] = raw; } catch (e) { mem[k] = JSON.stringify(v); }
    },
    remove: function (k) { try { if (ls) ls.removeItem(PREFIX + k); } catch (e) {} delete mem[k]; },
  };

  var listeners = [];
  T.onChange = function (fn) { listeners.push(fn); };
  T.emit = function () { listeners.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } }); };

  function clean(obj) { // drop ids that no longer exist in the registry
    var out = {};
    Object.keys(obj || {}).forEach(function (id) { if (T.byId[id]) out[id] = obj[id]; });
    return out;
  }
  T.done = {
    all: function () { return clean(T.store.get('done', {})); },
    has: function (id) { return !!T.done.all()[id]; },
    toggle: function (id) {
      var all = T.store.get('done', {});
      if (all[id]) delete all[id]; else all[id] = Date.now();
      T.store.set('done', all); T.emit(); return !!all[id];
    },
    count: function () { return Object.keys(T.done.all()).length; },
    clear: function () { T.store.remove('done'); T.emit(); },
  };
  T.fav = {
    all: function () { return clean(T.store.get('fav', {})); },
    has: function (id) { return !!T.fav.all()[id]; },
    toggle: function (id) {
      var all = T.store.get('fav', {});
      if (all[id]) delete all[id]; else all[id] = Date.now();
      T.store.set('fav', all); T.emit(); return !!all[id];
    },
    ids: function () {
      var a = T.fav.all();
      return Object.keys(a).sort(function (x, y) { return a[y] - a[x]; });
    },
    clear: function () { T.store.remove('fav'); T.emit(); },
  };
  T.history = {
    all: function () { return T.store.get('history', []).filter(function (h) { return T.byId[h.id]; }); },
    push: function (id) {
      var h = T.store.get('history', []).filter(function (x) { return x.id !== id; });
      h.unshift({ id: id, ts: Date.now() });
      T.store.set('history', h.slice(0, 40)); T.emit();
    },
    clear: function () { T.store.remove('history'); T.emit(); },
  };
  T.resetProgress = function () {
    ['done', 'fav', 'history'].forEach(function (k) { T.store.remove(k); });
    // results saved by lessons: tutoring:v1:lesson:<id>
    try { Object.keys(ls || {}).forEach(function (k) { if (k.indexOf(PREFIX + 'lesson:') === 0) ls.removeItem(k); }); } catch (e) {}
    T.emit();
  };

  T.teacher = {
    get: function () { return !!T.store.get('teacher', false); },
    toggle: function () { T.store.set('teacher', !T.teacher.get()); T.emit(); },
  };

  // ───────── theme ─────────
  T.theme = {
    get: function () {
      var t = T.store.get('theme', null);
      if (t === 'light' || t === 'dark') return t;
      return window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    },
    apply: function () {
      document.documentElement.setAttribute('data-theme', T.theme.get());
      var m = document.querySelector('meta[name="theme-color"]');
      if (m) m.setAttribute('content', T.theme.get() === 'dark' ? '#121115' : '#FAF8F4');
    },
    toggle: function () { T.store.set('theme', T.theme.get() === 'dark' ? 'light' : 'dark'); T.theme.apply(); T.emit(); },
  };

  // ───────── icons ─────────
  var P = {
    menu: '<path d="M3 12h18M3 6h18M3 18h18"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    star: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    maximize: '<path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>',
    minimize: '<path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/>',
    printer: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"/>',
    left: '<path d="M15 18l-6-6 6-6"/>',
    right: '<path d="M9 18l6-6-6-6"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
    pencil: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    zap: '<path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/>',
    play: '<polygon points="5 3 19 12 5 21 5 3"/>',
  };
  T.icon = function (name, cls) {
    return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (P[name] || '') + '</svg>';
  };

  // ───────── search ─────────
  var bodies = null, bodiesNorm = null, loading = null;
  T.loadSearch = function () {
    if (bodies) return Promise.resolve();
    if (loading) return loading;
    loading = new Promise(function (resolve) {
      var s = document.createElement('script');
      s.src = 'data/search-index.js';
      s.onload = function () {
        bodies = window.TUTORING_SEARCH || {};
        bodiesNorm = {};
        Object.keys(bodies).forEach(function (id) { bodiesNorm[id] = T.norm(bodies[id]); });
        resolve();
      };
      s.onerror = function () { bodies = {}; bodiesNorm = {}; resolve(); };
      document.head.appendChild(s);
    });
    return loading;
  };
  T.searchReady = function () { return !!bodies; };

  T.tokens = function (q) { return T.norm(q).split(/[\s,.;:!?()"«»]+/).filter(Boolean); };

  T.search = function (q) {
    var toks = T.tokens(q);
    if (!toks.length) return [];
    var out = [];
    T.lessons.forEach(function (l) {
      var s = T.subject(l.subject), t = T.topic(l.subject, l.topic);
      var title = T.norm(l.title), desc = T.norm(l.description), tags = T.norm(l.tags.join(' ')),
        cat = T.norm([s.title, t.title, T.TYPE[l.type] || '', T.SKILLS[l.skill] || '', l.level, l.levelLabel, l.series, T.LANG[l.lang] || ''].join(' ')),
        body = bodiesNorm ? bodiesNorm[l.id] || '' : '';
      var score = 0, ok = true, inBody = false;
      for (var i = 0; i < toks.length; i++) {
        var k = toks[i], hit = false;
        if (title.indexOf(k) >= 0) { score += /(^|[^a-zа-я0-9])/.test(title.charAt(Math.max(0, title.indexOf(k) - 1))) ? 12 : 8; hit = true; }
        if (tags.indexOf(k) >= 0) { score += 6; hit = true; }
        if (desc.indexOf(k) >= 0) { score += 4; hit = true; }
        if (cat.indexOf(k) >= 0) { score += 3; hit = true; }
        if (body && body.indexOf(k) >= 0) {
          var c = 0, p = -1;
          while (c < 5 && (p = body.indexOf(k, p + 1)) >= 0) c++;
          score += c; hit = true; inBody = true;
        }
        if (!hit) { ok = false; break; }
      }
      if (ok) out.push({ lesson: l, score: score, inBody: inBody });
    });
    out.sort(function (a, b) { return b.score - a.score || a.lesson.title.localeCompare(b.lesson.title); });
    return out;
  };

  T.highlight = function (text, toks) {
    var n = T.norm(text), marks = [];
    toks.forEach(function (k) {
      var p = -1;
      while ((p = n.indexOf(k, p + 1)) >= 0) marks.push([p, p + k.length]);
    });
    marks.sort(function (a, b) { return a[0] - b[0]; });
    var out = '', pos = 0;
    marks.forEach(function (m) {
      if (m[0] < pos) { if (m[1] > pos) { out += '<mark>' + T.esc(text.slice(pos, m[1])) + '</mark>'; pos = m[1]; } return; }
      out += T.esc(text.slice(pos, m[0])) + '<mark>' + T.esc(text.slice(m[0], m[1])) + '</mark>';
      pos = m[1];
    });
    return out + T.esc(text.slice(pos));
  };

  T.snippet = function (id, toks) {
    if (!bodies || !bodies[id]) return '';
    var text = bodies[id], n = bodiesNorm[id], best = -1;
    for (var i = 0; i < toks.length; i++) { var p = n.indexOf(toks[i]); if (p >= 0 && (best < 0 || p < best)) best = p; }
    if (best < 0) return '';
    var from = Math.max(0, best - 60), to = Math.min(text.length, best + 140);
    var piece = text.slice(from, to);
    return (from > 0 ? '… ' : '') + T.highlight(piece, toks) + (to < text.length ? ' …' : '');
  };
})();
