/* Tutoring — views: every page is a function returning {title, html, wide?}. */
(function () {
  'use strict';
  var T = window.T, esc = T.esc, I = T.icon;
  var V = (window.V = {});
  var SCENES = window.TUTORING_SCENES || {};
  var WORDS = window.TUTORING_WORDS || [];
  var LEVELS = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1'];
  var band = function (l) { return l.level === 'C2' ? 'C1' : l.level; };

  V.lessonHref = function (l) { return '#/lesson/' + l.id; };
  var scene = function (name) { return SCENES[name] || SCENES.idea || ''; };
  var lessons = function (n) { return T.count(n, 'lesson'); };
  var at = function (level) { return T.lessons.filter(function (l) { return band(l) === level; }); };
  function pill(l) { return l.level ? '<span class="pill">' + esc(l.levelLabel || l.level) + '</span>' : l.levelLabel ? '<span class="pill">' + esc(l.levelLabel) + '</span>' : ''; }
  function skillName(l) { return T.SKILLS[l.skill] || T.topic(l.subject, l.topic).title; }

  // ───────── building blocks ─────────
  function card(l, o) {
    o = o || {};
    var s = T.subject(l.subject);
    var done = T.done.has(l.id), fav = T.fav.has(l.id);
    var h = '<article class="card' + (done ? ' is-done' : '') + '" data-level="' + esc(band(l)) + '">';
    h += '<div class="top"><div class="meta">' + pill(l) + '<span>' + esc(s.id === 'english' ? skillName(l) : s.title) + '</span></div>'
      + (l.scene ? '<span class="thumb">' + scene(l.scene) + '</span>' : '') + '</div>';
    h += '<h3><a href="' + V.lessonHref(l) + '">' + (o.toks ? T.highlight(l.title, o.toks) : esc(l.title)) + '</a></h3>';
    h += '<p>' + (o.snippet || (o.toks ? T.highlight(l.description, o.toks) : esc(l.description))) + '</p>';
    h += '<div class="bottom">';
    if (l.minutes) h += '<span>' + l.minutes + ' min</span>';
    if (l.type !== 'lesson') h += '<span class="tag">' + esc(T.TYPE[l.type]) + '</span>';
    if (l.audience === 'teacher') h += '<span class="tag teacher">For teachers</span>';
    if (o.date) h += '<span>' + esc(T.fmtDate(l.added)) + '</span>';
    if (o.print) h += '<a class="btn sm" href="#/lesson/' + l.id + '?print=1">' + I('printer') + ' Print</a>';
    h += '<span class="acts">'
      + '<button type="button" class="icon-btn done' + (done ? ' on' : '') + '" data-act="done" data-id="' + l.id + '" aria-pressed="' + done + '" title="Mark as taught" aria-label="Mark as taught">' + I('check') + '</button>'
      + '<button type="button" class="icon-btn fav' + (fav ? ' on' : '') + '" data-act="fav" data-id="' + l.id + '" aria-pressed="' + fav + '" title="Save" aria-label="Save">' + I('star') + '</button></span>';
    return h + '</div></article>';
  }
  V.card = card;
  function grid(list, o) { return '<div class="grid">' + list.map(function (l) { return card(l, o); }).join('') + '</div>'; }
  function empty(title, text, action) {
    return '<div class="empty"><b>' + esc(title) + '</b>' + esc(text || '') + (action ? '<div style="margin-top:14px">' + action + '</div>' : '') + '</div>';
  }
  function crumbs(list) {
    return '<nav class="crumbs" aria-label="Breadcrumbs">' + list.map(function (x) {
      return x[1] ? '<a href="' + x[1] + '">' + esc(x[0]) + '</a>' : '<span aria-current="page">' + esc(x[0]) + '</span>';
    }).join('<span class="sep">›</span>') + '</nav>';
  }
  function head(title, desc, trail) {
    return (trail ? crumbs(trail) : '') + '<div class="page-head"><h1>' + esc(title) + '</h1>' + (desc ? '<p>' + esc(desc) + '</p>' : '') + '</div>';
  }
  function section(title, n, body, more) {
    return '<section class="section"><h2>' + esc(title) + (n != null ? ' <span class="n">' + lessons(n) + '</span>' : '') + (more ? '<a class="more" href="' + more[1] + '">' + esc(more[0]) + ' →</a>' : '') + '</h2>' + body + '</section>';
  }
  function byDateDesc(a, b) { return b.added.localeCompare(a.added) || a.title.localeCompare(b.title); }
  function uniq(arr) { return arr.filter(function (v, i) { return v && arr.indexOf(v) === i; }); }
  function chip(href, label, on, n, level) {
    return '<a class="chip' + (on ? ' on' : '') + '"' + (level ? ' data-level="' + level + '"' : '') + ' href="' + href + '"' + (on ? ' aria-current="true"' : '') + '>' + esc(label) + (n != null ? ' <span class="n">' + n + '</span>' : '') + '</a>';
  }

  // ───────── filtering ─────────
  var KEYS = ['q', 'level', 'skill', 'subject', 'topic', 'type', 'lang', 'status', 'sort'];
  V.query = function (p) {
    var out = [];
    KEYS.forEach(function (k) { if (p[k]) out.push(k + '=' + encodeURIComponent(p[k])); });
    return out.length ? '?' + out.join('&') : '';
  };
  V.filter = function (p) {
    var list = T.lessons.slice();
    if (p.subject) list = list.filter(function (l) { return l.subject === p.subject; });
    if (p.topic) list = list.filter(function (l) { return l.topic === p.topic; });
    if (p.level) list = list.filter(function (l) { return band(l) === p.level; });
    if (p.skill) list = list.filter(function (l) { return l.skill === p.skill; });
    if (p.type) list = list.filter(function (l) { return l.type === p.type; });
    if (p.lang) list = list.filter(function (l) { return l.lang === p.lang; });
    if (p.status === 'new') list = list.filter(T.isNew);
    else if (p.status === 'done') list = list.filter(function (l) { return T.done.has(l.id); });
    else if (p.status === 'todo') list = list.filter(function (l) { return !T.done.has(l.id); });
    else if (p.status === 'fav') list = list.filter(function (l) { return T.fav.has(l.id); });
    var toks = null, hits = null;
    if (p.q) {
      toks = T.tokens(p.q);
      hits = {};
      T.search(p.q).forEach(function (r) { hits[r.lesson.id] = r; });
      list = list.filter(function (l) { return hits[l.id]; });
      if (!p.sort) list.sort(function (a, b) { return hits[b.id].score - hits[a.id].score; });
    }
    if (p.sort === 'new') list.sort(byDateDesc);
    else if (p.sort === 'title') list.sort(function (a, b) { return a.title.localeCompare(b.title); });
    else if (p.sort === 'level') list.sort(function (a, b) { return T.levelRank(a) - T.levelRank(b) || a.title.localeCompare(b.title); });
    return { list: list, toks: toks, hits: hits };
  };

  function opt(v, label, cur) { return '<option value="' + esc(v) + '"' + (String(cur || '') === String(v) ? ' selected' : '') + '>' + esc(label) + '</option>'; }
  function select(name, label, options, cur) {
    return '<label>' + label + '<select name="' + name + '">' + opt('', 'All', cur) + options.map(function (o) { return opt(o[0], o[1], cur); }).join('') + '</select></label>';
  }

  function filterBar(p) {
    var link = function (key, value) {
      var next = Object.assign({}, p); next[key] = value;
      return '#/catalog' + V.query(next);
    };
    var h = '<form class="filters" id="filters" data-base="catalog" role="search" aria-label="Filters">';
    h += '<div class="chips" aria-label="Level">' + chip(link('level', ''), 'All levels', !p.level)
      + LEVELS.map(function (x) { return chip(link('level', x), x, p.level === x, null, x); }).join('') + '</div>';
    h += '<div class="chips" aria-label="Skill">' + chip(link('skill', ''), 'All skills', !p.skill)
      + Object.keys(T.SKILLS).map(function (k) { return chip(link('skill', k), T.SKILLS[k], p.skill === k); }).join('') + '</div>';
    h += '<input type="hidden" name="level" value="' + esc(p.level || '') + '"><input type="hidden" name="skill" value="' + esc(p.skill || '') + '">';
    h += '<div class="fields"><label class="q">Filter<input type="search" name="q" value="' + esc(p.q || '') + '" placeholder="word or phrase"></label>';
    h += select('subject', 'Subject', T.subjects.map(function (s) { return [s.id, s.title]; }), p.subject);
    if (p.subject) h += select('topic', 'Topic', T.subject(p.subject).topics.map(function (t) { return [t.id, t.title]; }), p.topic);
    h += select('type', 'Type', uniq(T.lessons.map(function (l) { return l.type; })).map(function (x) { return [x, T.TYPE[x] || x]; }), p.type);
    h += select('status', 'Status', [['new', 'New'], ['todo', 'Not taught yet'], ['done', 'Taught'], ['fav', 'Saved']], p.status);
    h += select('sort', 'Order', [['new', 'Newest'], ['title', 'A to Z'], ['level', 'By level']], p.sort);
    h += '<button type="button" class="btn" data-act="reset-filters">Reset</button></div>';
    return h + '</form>';
  }

  // ───────── pages ─────────
  V.home = function () {
    var total = T.lessons.length, doneN = T.done.count();
    var words = WORDS.reduce(function (n, b) { return n + b.words.length; }, 0);
    var recent = T.history.all().slice(0, 4).map(function (x) { return T.byId[x.id]; });
    var saved = T.fav.ids().slice(0, 4).map(function (id) { return T.byId[id]; });
    var h = '<section class="home-hero"><div><h1>What are you <em>teaching</em> today?</h1><p>' + total + ' ready-to-use materials from A0 to C1+: exercises that check themselves, listening, ' + words + ' words in word banks and printable worksheets.</p>'
      + '<div class="row"><a class="btn primary" href="#/catalog">Browse the library</a><a class="btn" href="#/words">Word banks</a><a class="btn" href="#/exercises">Practice sheets</a></div></div>'
      + '<div class="art">' + scene('school') + '</div></section>';
    h += section('Choose a level', null, '<div class="ladder">' + LEVELS.map(function (x) {
      var info = T.LEVEL_INFO[x];
      return '<a class="step" data-level="' + x + '" href="#/level/' + x + '"><b>' + x + '</b><strong>' + info[0] + '</strong><span>' + info[1] + '</span><small>' + lessons(at(x).length) + '</small></a>';
    }).join('') + '</div>');
    var art = { grammar: 'idea', vocabulary: 'letter', listening: 'music', reading: 'news', speaking: 'talk', writing: 'work' };
    h += section('Or a skill', null, '<div class="skills">' + Object.keys(T.SKILLS).map(function (k) {
      var n = T.lessons.filter(function (l) { return l.skill === k; }).length;
      return '<a class="skill" href="#/catalog?skill=' + k + '">' + scene(art[k]) + '<b>' + T.SKILLS[k] + '</b><small>' + lessons(n) + '</small></a>';
    }).join('') + '</div>');
    if (recent.length) h += section('Pick up where you left off', null, grid(recent), ['History', '#/history']);
    if (saved.length) h += section('Saved', null, grid(saved), ['All saved', '#/favorites']);
    h += section('Recently added', null, grid(T.lessons.slice().sort(byDateDesc).slice(0, 8), {}), ['All new', '#/new']);
    h += section('Subjects', null, '<div class="subjects">' + T.subjects.map(function (s) {
      var n = T.lessons.filter(function (l) { return l.subject === s.id; }).length;
      return '<a class="subj" style="--c:' + esc(s.color) + '" href="#/subject/' + s.id + '"><i>' + esc(s.icon) + '</i><span><b>' + esc(s.title) + '</b><small>' + lessons(n) + '</small></span></a>';
    }).join('') + '</div>' + '<p class="result-count">Taught so far: <b>' + doneN + '</b> of ' + total + '</p>');
    return { title: 'Home', html: h };
  };

  V.level = function (id) {
    if (LEVELS.indexOf(id) < 0) return V.notFound();
    var info = T.LEVEL_INFO[id], list = at(id);
    var h = crumbs([['Home', '#/'], ['Library', '#/catalog'], [id]]);
    h += '<div class="page-head level-head" data-level="' + id + '"><h1><b>' + id + '</b> ' + info[0] + '</h1><p>' + info[1] + ' ' + lessons(list.length) + '.</p></div>';
    h += '<div class="chips" aria-label="Levels">' + LEVELS.map(function (x) { return chip('#/level/' + x, x, x === id, at(x).length, x); }).join('') + '</div>';
    var english = list.filter(function (l) { return l.subject === 'english'; });
    Object.keys(T.SKILLS).concat('').forEach(function (k) {
      var items = english.filter(function (l) { return (T.SKILLS[l.skill] ? l.skill : '') === k; });
      if (items.length) h += section(T.SKILLS[k] || 'More', items.length, grid(items));
    });
    var other = list.filter(function (l) { return l.subject !== 'english'; });
    if (other.length) h += section('Other subjects', other.length, grid(other));
    if (!list.length) h += empty('Nothing here yet', 'No materials at this level.');
    return { title: id + ' ' + info[0], html: h };
  };

  V.words = function (p) {
    var level = p.level || '', q = T.norm((p.q || '').trim());
    var link = function (x) { return '#/words' + V.query({ level: x, q: p.q }); };
    var h = head('Word banks', 'Every word list in the library. Tap a word to see what it means, or copy a whole list for your board or flashcard app.', [['Home', '#/'], ['Word banks']]);
    h += '<form class="filters" id="filters" data-base="words" role="search" aria-label="Filters"><div class="chips">' + chip(link(''), 'All levels', !level)
      + LEVELS.map(function (x) { return chip(link(x), x, level === x, null, x); }).join('') + '</div>'
      + '<input type="hidden" name="level" value="' + esc(level) + '"><div class="fields"><label class="q">Find a word or topic<input type="search" name="q" value="' + esc(p.q || '') + '" placeholder="airport, happy, make…"></label></div></form>';
    var shown = 0, total = 0, banks = '';
    WORDS.filter(function (b) { return T.byId[b.id]; })
      .sort(function (a, b) { return T.levelRank(T.byId[a.id]) - T.levelRank(T.byId[b.id]); })
      .forEach(function (b) {
        var l = T.byId[b.id];
        if (level && band(l) !== level) return;
        var whole = !q || T.norm(l.title).indexOf(q) >= 0;
        var list = whole ? b.words : b.words.filter(function (w) { return T.norm(w[0] + ' ' + (w[1] || '')).indexOf(q) >= 0; });
        if (!list.length) return;
        shown++; total += list.length;
        banks += '<article class="bank" data-level="' + esc(band(l)) + '"><div class="hd">' + pill(l) + '<button type="button" class="btn sm" data-act="copy-words" data-id="' + l.id + '">Copy list</button></div>'
          + '<h3><a href="' + V.lessonHref(l) + '">' + esc(l.title) + '</a></h3><div class="wchips">' + list.map(function (w) {
            return '<button type="button" class="wchip" aria-expanded="false"><b>' + esc(w[0]) + '</b><span> — ' + esc(w[1] || '') + '</span></button>';
          }).join('') + '</div></article>';
      });
    h += '<p class="result-count" role="status">' + T.count(total, 'word') + ' in ' + T.count(shown, 'list') + '</p>';
    h += shown ? '<div class="banks">' + banks + '</div>' : empty('No words found', 'Try another word or level.');
    return { title: 'Word banks', html: h };
  };

  V.catalog = function (p) {
    var r = V.filter(p);
    var h = head('Library', 'Filter by level, skill or subject.', [['Home', '#/'], ['Library']]);
    h += filterBar(p);
    h += '<p class="result-count" role="status" aria-live="polite">Found: ' + lessons(r.list.length) + (p.q && !T.searchReady() ? ' (loading full-text search…)' : '') + '</p>';
    h += r.list.length ? grid(r.list, { toks: r.toks }) : empty('Nothing found', 'Try removing a filter.', '<button type="button" class="btn" data-act="reset-filters">Reset filters</button>');
    return { title: 'Library', html: h, needSearch: !!p.q };
  };

  V.subject = function (sid, tid, p) {
    var s = T.subjectById[sid];
    if (!s) return V.notFound();
    var topic = tid ? s.topics.filter(function (t) { return t.id === tid; })[0] : null;
    if (tid && !topic) return V.notFound();
    var all = T.lessons.filter(function (l) { return l.subject === sid; });
    var scope = all.filter(function (l) { return !tid || l.topic === tid; });
    var list = scope.filter(function (l) { return !p.level || band(l) === p.level; });
    var trail = [['Home', '#/'], ['Library', '#/catalog'], topic ? [s.title, '#/subject/' + sid] : [s.title]];
    if (topic) trail.push([topic.title]);
    var title = topic ? s.title + ' · ' + topic.title : s.title;
    var h = head(title, topic ? (topic.description || s.description) : s.description, trail);
    h += '<div class="chips" aria-label="Topics">' + chip('#/subject/' + sid, 'All topics', !tid, all.length)
      + s.topics.map(function (t) { return chip('#/subject/' + sid + '/' + t.id, t.title, tid === t.id, all.filter(function (l) { return l.topic === t.id; }).length); }).join('') + '</div>';
    var base = '#/subject/' + sid + (tid ? '/' + tid : '');
    var lv = LEVELS.filter(function (x) { return scope.some(function (l) { return band(l) === x; }); });
    if (lv.length > 1) h += '<div class="chips" aria-label="Levels" style="margin-top:8px">' + chip(base, 'All levels', !p.level)
      + lv.map(function (x) { return chip(base + '?level=' + x, x, p.level === x, scope.filter(function (l) { return band(l) === x; }).length, x); }).join('') + '</div>';
    if (!list.length) h += empty('Nothing here yet', 'No materials at this level.');
    else if (tid) h += '<section class="section">' + grid(list) + '</section>';
    else s.topics.forEach(function (t) {
      var items = list.filter(function (l) { return l.topic === t.id; });
      if (items.length) h += section(t.title, items.length, grid(items), ['Open topic', '#/subject/' + sid + '/' + t.id]);
    });
    return { title: title, html: h };
  };

  V.exercises = function (p) {
    var level = p.level || '';
    var all = T.lessons.filter(function (l) { return l.exercises || l.type === 'homework'; });
    var list = all.filter(function (l) { return !level || band(l) === level; });
    var h = head('Practice', 'Lessons with interactive tasks, and homework. “Print” opens the paper version; turn on Teacher view to add the answer key.', [['Home', '#/'], ['Practice']]);
    h += '<div class="chips" style="margin-bottom:16px">' + chip('#/exercises', 'All levels', !level, all.length)
      + LEVELS.map(function (x) { return chip('#/exercises?level=' + x, x, level === x, all.filter(function (l) { return band(l) === x; }).length, x); }).join('') + '</div>';
    h += list.length ? grid(list, { print: true }) : empty('No practice here yet', 'Choose another level.');
    return { title: 'Practice', html: h };
  };

  V.newest = function () {
    var h = head('Recently added', 'Materials by date added.', [['Home', '#/'], ['New']]);
    var groups = {}, order = [];
    T.lessons.slice().sort(byDateDesc).forEach(function (l) {
      var m = T.fmtMonth(l.added);
      if (!groups[m]) { groups[m] = []; order.push(m); }
      groups[m].push(l);
    });
    order.forEach(function (m) { h += section(m, groups[m].length, grid(groups[m], { date: true })); });
    return { title: 'New', html: h };
  };

  V.favorites = function () {
    var list = T.fav.ids().map(function (id) { return T.byId[id]; });
    var h = head('Saved', 'Your shortlist. It stays in this browser.', [['Home', '#/'], ['Saved']]);
    h += '<div class="row" style="margin-bottom:16px"><a class="btn sm" href="#/history">Recently opened</a>' + (list.length ? '<button type="button" class="btn sm" data-act="clear-fav">Clear saved</button>' : '') + '</div>';
    h += list.length ? grid(list) : empty('Nothing saved yet', 'Tap the star on any lesson.', '<a class="btn" href="#/catalog">Browse the library</a>');
    return { title: 'Saved', html: h };
  };

  V.history = function () {
    var hs = T.history.all();
    var h = head('Recently opened', 'The last materials you looked at, stored only in this browser.', [['Home', '#/'], ['History']]);
    h += hs.length ? '<p><button type="button" class="btn sm" data-act="clear-history">Clear history</button></p>' + grid(hs.map(function (x) { return T.byId[x.id]; }))
      : empty('No history yet', 'Lessons you open appear here.', '<a class="btn" href="#/catalog">Browse the library</a>');
    return { title: 'History', html: h };
  };

  V.search = function (q) {
    q = (q || '').trim();
    var h = head(q ? 'Search: “' + q + '”' : 'Search', q ? '' : 'Type in the search box at the top.', [['Home', '#/'], ['Search']]);
    if (!q) return { title: 'Search', html: h };
    var res = T.search(q), toks = T.tokens(q);
    h += '<p class="result-count" role="status" aria-live="polite">Found: ' + lessons(res.length) + (!T.searchReady() ? ' (loading full-text search…)' : '') + '</p>';
    h += res.length ? '<div class="grid">' + res.map(function (r) {
      return card(r.lesson, { toks: toks, snippet: r.inBody ? T.snippet(r.lesson.id, toks) : '' });
    }).join('') + '</div>' : empty('Nothing found', 'Check the spelling or try another word.');
    return { title: 'Search: ' + q, html: h, needSearch: true };
  };

  V.notFound = function () {
    return { title: 'Not found', html: head('Page not found', 'There is nothing at this address.') + '<p><a class="btn primary" href="#/catalog">Open the library</a> <a class="btn" href="#/">Home</a></p>' };
  };

  // ───────── lesson ─────────
  function lessonHead(l, backHref) {
    var s = T.subject(l.subject), t = T.topic(l.subject, l.topic);
    var fav = T.fav.has(l.id), done = T.done.has(l.id), teach = T.teacher.get();
    var h = crumbs([['Home', '#/'], ['Library', '#/catalog'], [s.title, '#/subject/' + s.id], [t.title, '#/subject/' + s.id + '/' + t.id], [l.title]]);
    h += '<div class="lesson-top" data-level="' + esc(band(l)) + '"><div style="min-width:0;flex:1 1 360px"><h1>' + esc(l.title) + '</h1><div class="meta">'
      + (l.level ? '<a class="pill" href="#/level/' + band(l) + '">' + esc(l.levelLabel || l.level) + '</a>' : pill(l))
      + '<span>' + esc(skillName(l)) + '</span>' + (l.minutes ? '<span>· ' + l.minutes + ' min</span>' : '') + (l.audience === 'teacher' ? '<span class="tag teacher">For teachers</span>' : '') + '</div></div>';
    h += '<div class="lesson-actions">'
      + '<a class="btn" href="' + esc(backHref) + '" data-role="back">' + I('left') + 'Back</a>'
      + '<button type="button" class="btn' + (done ? ' on' : '') + '" data-act="done" data-id="' + l.id + '" aria-pressed="' + done + '">' + I('check') + (done ? 'Taught' : 'Mark taught') + '</button>'
      + '<button type="button" class="btn' + (fav ? ' on' : '') + '" data-act="fav" data-id="' + l.id + '" aria-pressed="' + fav + '">' + I('star') + (fav ? 'Saved' : 'Save') + '</button>'
      + '<button type="button" class="btn" data-act="fs">' + I('maximize') + 'Present</button>'
      + '<button type="button" class="btn" data-act="print" title="' + (teach ? 'Worksheet with answer key' : 'Worksheet') + '">' + I('printer') + 'Print</button>'
      + '<a class="btn" href="' + esc(T.lessonSrc(l)) + '" target="_blank" rel="noopener">' + I('external') + 'New tab</a>'
      + '</div></div>';
    return h;
  }
  function lessonFoot(l) {
    var prev = l.prev && T.byId[l.prev], next = l.next && T.byId[l.next];
    var h = '<div class="pager">';
    h += prev ? '<a class="pn prev" href="' + V.lessonHref(prev) + '" rel="prev"><small>← Previous' + (prev.level ? ' · ' + prev.level : '') + '</small><b>' + esc(prev.title) + '</b></a>' : '<span class="pn ph"></span>';
    h += next ? '<a class="pn next" href="' + V.lessonHref(next) + '" rel="next"><small>Next' + (next.level ? ' · ' + next.level : '') + ' →</small><b>' + esc(next.title) + '</b></a>' : '<span class="pn ph"></span>';
    h += '</div>';
    if (l.series) {
      var sib = T.lessons.filter(function (x) { return x.series === l.series; });
      if (sib.length > 1) h += '<div class="series"><b>Series “' + esc(l.series) + '”:</b>' + sib.map(function (x) {
        return x.id === l.id ? '<span class="chip on">' + esc(x.title) + '</span>' : '<a class="chip" href="' + V.lessonHref(x) + '">' + esc(x.title) + '</a>';
      }).join('') + '</div>';
    }
    if (l.level) {
      var same = at(band(l)).filter(function (x) { return x.id !== l.id && x.subject === l.subject && x.skill !== l.skill; });
      var pick = [], seen = {};
      same.forEach(function (x) { if (!seen[x.skill] && pick.length < 4) { seen[x.skill] = 1; pick.push(x); } });
      if (pick.length) h += section('Pair it with, at ' + band(l), null, grid(pick), ['All of ' + band(l), '#/level/' + band(l)]);
    }
    return h;
  }
  function fsBar(l) {
    var prev = l.prev && T.byId[l.prev], next = l.next && T.byId[l.next], done = T.done.has(l.id);
    return (prev ? '<a class="btn sm" href="' + V.lessonHref(prev) + '" data-fsnav title="' + esc(prev.title) + '">' + I('left') + '</a>' : '')
      + '<button type="button" class="btn sm' + (done ? ' on' : '') + '" data-act="done" data-id="' + l.id + '">' + I('check') + 'Taught</button>'
      + (next ? '<a class="btn sm" href="' + V.lessonHref(next) + '" data-fsnav title="' + esc(next.title) + '">' + I('right') + '</a>' : '')
      + '<button type="button" class="btn sm" data-act="fsx">' + I('minimize') + 'Exit</button>';
  }
  V.lessonParts = { head: lessonHead, foot: lessonFoot, fsBar: fsBar };

  V.lesson = function (id, p, backHref) {
    var l = T.byId[id];
    if (!l) return V.notFound();
    var h = '<div id="lessonHead">' + lessonHead(l, backHref) + '</div>'
      + '<div class="stage" id="stage"><iframe id="frame" src="' + esc(T.lessonSrc(l)) + '" title="' + esc(l.title) + '" allow="fullscreen; autoplay; clipboard-write" data-id="' + l.id + '"></iframe><div class="fsbar" id="fsbar">' + fsBar(l) + '</div></div>'
      + '<div id="lessonFoot">' + lessonFoot(l) + '</div>';
    return { title: l.title, html: h, wide: true, lesson: l };
  };
})();
