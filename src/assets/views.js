/* Tutoring — views: every page is a function returning {title, html, wide?}. */
(function () {
  'use strict';
  var T = window.T, esc = T.esc, I = T.icon;
  var V = (window.V = {});

  var LVL_NONE = 'none';
  // материалы без уровня образуют категорию Guides; IELTS остаётся только в своей теме
  var lvlKey = function (l) { return l.level || (l.topic === 'ielts' ? '' : LVL_NONE); };
  var lvlText = function (l) { return l.levelLabel || l.level || ''; };
  var href = function (hash) { return '#/' + hash; };
  V.lessonHref = function (l) { return '#/lesson/' + l.id; };

  // ───────── building blocks ─────────
  function badges(l, withNew) {
    var b = [];
    if (lvlText(l)) b.push('<span class="badge lvl">' + esc(lvlText(l)) + '</span>');
    b.push('<span class="badge">' + esc(T.TYPE[l.type] || l.type) + '</span>');
    if (l.audience === 'teacher') b.push('<span class="badge teacher">Для преподавателя</span>');
    if (l.exercises) b.push('<span class="badge ex">Упражнения</span>');
    if (withNew !== false && T.isNew(l)) b.push('<span class="badge new">Новое</span>');
    return '<div class="badges">' + b.join('') + '</div>';
  }

  function card(l, o) {
    o = o || {};
    var s = T.subject(l.subject), t = T.topic(l.subject, l.topic);
    var done = T.done.has(l.id), fav = T.fav.has(l.id);
    var h = '<article class="card' + (done ? ' is-done' : '') + '" style="--c:' + esc(s.color) + '">';
    h += '<div class="cat"><span>' + esc(s.title) + '</span><span>›</span><span>' + esc(t.title) + '</span></div>';
    h += '<div class="acts">'
      + '<button class="icon-btn done' + (done ? ' on' : '') + '" data-act="done" data-id="' + l.id + '" aria-pressed="' + done + '" title="' + (done ? 'Снять отметку «пройдено»' : 'Отметить пройденным') + '" aria-label="Отметить пройденным">' + I('check', '') + '</button>'
      + '<button class="icon-btn fav' + (fav ? ' on' : '') + '" data-act="fav" data-id="' + l.id + '" aria-pressed="' + fav + '" title="' + (fav ? 'Убрать из избранного' : 'В избранное') + '" aria-label="В избранное">' + I('star', '') + '</button></div>';
    h += '<h3><a href="' + V.lessonHref(l) + '">' + (o.toks ? T.highlight(l.title, o.toks) : esc(l.title)) + '</a></h3>';
    if (o.snippet) h += '<p class="snip">' + o.snippet + '</p>';
    else h += '<p>' + (o.toks ? T.highlight(l.description, o.toks) : esc(l.description)) + '</p>';
    h += '<div class="foot-row">' + badges(l);
    if (o.print) h += '<a class="btn sm" href="#/lesson/' + l.id + '?print=1" title="Открыть версию для печати">' + I('printer') + ' Печать</a>';
    else if (o.date) h += '<span class="badge">' + esc(T.fmtDate(l.added)) + '</span>';
    h += '</div></article>';
    return h;
  }
  V.card = card;

  function grid(list, o) {
    return '<div class="grid">' + list.map(function (l) { return card(l, o); }).join('') + '</div>';
  }
  function empty(title, text, action) {
    return '<div class="empty"><b>' + esc(title) + '</b>' + esc(text || '') + (action ? '<div style="margin-top:14px">' + action + '</div>' : '') + '</div>';
  }
  function head(title, desc, crumbs) {
    var c = '';
    if (crumbs) c = '<nav class="crumbs" aria-label="Хлебные крошки">' + crumbs.map(function (x) {
      return x[1] ? '<a href="' + x[1] + '">' + esc(x[0]) + '</a>' : '<span aria-current="page">' + esc(x[0]) + '</span>';
    }).join('<span class="sep">›</span>') + '</nav>';
    return c + '<div class="page-head"><h1>' + esc(title) + '</h1>' + (desc ? '<p>' + esc(desc) + '</p>' : '') + '</div>';
  }
  function byDateDesc(a, b) { return b.added.localeCompare(a.added) || a.title.localeCompare(b.title); }
  V.byDateDesc = byDateDesc;
  function lessonCount(n) { return T.count(n, 'урок', 'урока', 'уроков'); }

  // ───────── filtering ─────────
  V.filter = function (p) {
    var list = T.lessons.slice();
    if (p.subject) list = list.filter(function (l) { return l.subject === p.subject; });
    if (p.topic) list = list.filter(function (l) { return l.topic === p.topic; });
    if (p.level) list = list.filter(function (l) { return lvlKey(l) === p.level; });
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
    var sort = p.sort;
    if (sort === 'new') list.sort(byDateDesc);
    else if (sort === 'title') list.sort(function (a, b) { return a.title.localeCompare(b.title, 'ru'); });
    else if (sort === 'level') list.sort(function (a, b) { return T.levelRank(a) - T.levelRank(b) || a.title.localeCompare(b.title, 'ru'); });
    return { list: list, toks: toks, hits: hits };
  };

  function uniq(arr) { return arr.filter(function (v, i) { return v && arr.indexOf(v) === i; }); }
  function opt(v, label, cur) { return '<option value="' + esc(v) + '"' + (String(cur || '') === String(v) ? ' selected' : '') + '>' + esc(label) + '</option>'; }

  function filterBar(p, fixedSubject) {
    var levels = T.LEVELS.filter(function (x) { return T.lessons.some(function (l) { return l.level === x; }); });
    var hasNone = T.lessons.some(function (l) { return lvlKey(l) === LVL_NONE; });
    var types = uniq(T.lessons.map(function (l) { return l.type; }));
    var langs = uniq(T.lessons.map(function (l) { return l.lang; }));
    var topics = [];
    if (p.subject) topics = T.subject(p.subject).topics;
    var h = '<form class="filters" id="filters" role="search" aria-label="Фильтры">';
    h += '<label class="q">Поиск<input type="search" name="q" value="' + esc(p.q || '') + '" placeholder="слово или фраза"></label>';
    if (!fixedSubject) {
      h += '<label>Предмет<select name="subject"><option value="">Все</option>' + T.subjects.map(function (s) { return opt(s.id, s.title, p.subject); }).join('') + '</select></label>';
      h += '<label>Тема<select name="topic"' + (p.subject ? '' : ' disabled') + '><option value="">Все</option>' + topics.map(function (t) { return opt(t.id, t.title, p.topic); }).join('') + '</select></label>';
    }
    h += '<label>Уровень<select name="level"><option value="">Любой</option>' + levels.map(function (x) { return opt(x, x, p.level); }).join('') + (hasNone ? opt(LVL_NONE, 'Guides', p.level) : '') + '</select></label>';
    h += '<label>Тип<select name="type"><option value="">Все</option>' + types.map(function (x) { return opt(x, T.TYPE[x] || x, p.type); }).join('') + '</select></label>';
    h += '<label>Язык<select name="lang"><option value="">Все</option>' + langs.map(function (x) { return opt(x, T.LANG[x] || x, p.lang); }).join('') + '</select></label>';
    h += '<label>Статус<select name="status">' + opt('', 'Все', p.status) + opt('new', 'Новые', p.status) + opt('todo', 'Не пройдено', p.status) + opt('done', 'Пройдено', p.status) + opt('fav', 'Избранное', p.status) + '</select></label>';
    h += '<label>Порядок<select name="sort">' + opt('', p.q ? 'По релевантности' : 'По программе', p.sort) + opt('new', 'Сначала новые', p.sort) + opt('title', 'По алфавиту', p.sort) + opt('level', 'По уровню', p.sort) + '</select></label>';
    h += '<button type="button" class="btn sm" data-act="reset-filters">Сбросить</button>';
    return h + '</form>';
  }

  // ───────── pages ─────────
  V.home = function () {
    var total = T.lessons.length, doneN = T.done.count();
    var hist = T.history.all()[0], cont = hist && T.byId[hist.id];
    var newest = T.lessons.slice().sort(byDateDesc).slice(0, 6);
    var favs = T.fav.ids().slice(0, 3).map(function (id) { return T.byId[id]; });
    var ex = T.lessons.filter(function (l) { return l.exercises; }).length;
    var h = '<section class="hero"><h1>Tutoring</h1><p>Уроки, конспекты и упражнения для занятий — всё в одном месте. Откройте урок прямо на занятии или распечатайте задания.</p><div class="row">';
    h += cont ? '<a class="btn primary" href="' + V.lessonHref(cont) + '">' + I('play') + ' Продолжить: ' + esc(cont.title.length > 38 ? cont.title.slice(0, 36) + '…' : cont.title) + '</a>'
      : '<a class="btn primary" href="#/catalog">' + I('grid') + ' Открыть каталог</a>';
    h += '<a class="btn" href="#/exercises">' + I('pencil') + ' Упражнения</a><a class="btn" href="#/new">' + I('zap') + ' Новое</a></div>';
    h += '<div class="stats"><div class="stat"><b>' + total + '</b><span>' + T.plural(total, 'урок', 'урока', 'уроков') + '</span></div>'
      + '<div class="stat"><b>' + T.subjects.length + '</b><span>' + T.plural(T.subjects.length, 'предмет', 'предмета', 'предметов') + '</span></div>'
      + '<div class="stat"><b>' + ex + '</b><span>с упражнениями</span></div>'
      + '<div class="stat"><b>' + doneN + ' / ' + total + '</b><span>пройдено</span></div></div></section>';
    h += '<section class="section"><h2>Предметы</h2><div class="tiles">' + T.subjects.map(function (s) {
      var n = T.lessons.filter(function (l) { return l.subject === s.id; }).length;
      return '<a class="tile" style="--c:' + esc(s.color) + '" href="#/subject/' + s.id + '"><span class="ico">' + esc(s.icon) + '</span><h3>' + esc(s.title) + '</h3><p>' + esc(s.description) + '</p><span class="meta">' + lessonCount(n) + ' · ' + T.count(s.topics.length, 'тема', 'темы', 'тем') + '</span></a>';
    }).join('') + '</div></section>';
    h += '<section class="section"><h2>Недавно добавлено <a class="more" href="#/new">Все новинки →</a></h2>' + grid(newest, { date: true }) + '</section>';
    if (favs.length) h += '<section class="section"><h2>Избранное <a class="more" href="#/favorites">Все →</a></h2>' + grid(favs) + '</section>';
    return { title: 'Главная', html: h };
  };

  V.catalog = function (p) {
    var r = V.filter(p);
    var h = head('Каталог', 'Все материалы: фильтруйте по предмету, теме, уровню и типу.', [['Главная', '#/'], ['Каталог']]);
    h += filterBar(p, false);
    h += '<p class="result-count" role="status" aria-live="polite">Найдено: ' + lessonCount(r.list.length) + (p.q && !T.searchReady() ? ' (идёт загрузка поиска по тексту…)' : '') + '</p>';
    h += r.list.length ? grid(r.list, { toks: r.toks }) : empty('Ничего не найдено', 'Попробуйте убрать часть фильтров.', '<button class="btn" data-act="reset-filters">Сбросить фильтры</button>');
    return { title: 'Каталог', html: h, needSearch: !!p.q };
  };

  V.subject = function (sid, tid, p) {
    var s = T.subjectById[sid];
    if (!s) return V.notFound();
    var topic = tid ? s.topics.filter(function (t) { return t.id === tid; })[0] : null;
    if (tid && !topic) return V.notFound();
    p = Object.assign({}, p, { subject: sid, topic: tid || '' });
    var r = V.filter(p);
    var all = T.lessons.filter(function (l) { return l.subject === sid; });
    var crumbs = [['Главная', '#/'], ['Каталог', '#/catalog'], topic ? [s.title, '#/subject/' + sid] : [s.title]];
    if (topic) crumbs.push([topic.title]);
    var h = head(topic ? s.title + ' · ' + topic.title : s.title, topic ? (topic.description || s.description) : s.description, crumbs);
    // topic + level chips
    h += '<div class="chips" aria-label="Темы"><a class="chip' + (!tid ? ' on' : '') + '" href="#/subject/' + sid + '">Все темы <span class="n">' + all.length + '</span></a>'
      + s.topics.map(function (t) {
        var n = all.filter(function (l) { return l.topic === t.id; }).length;
        return '<a class="chip' + (tid === t.id ? ' on' : '') + '" href="#/subject/' + sid + '/' + t.id + '">' + esc(t.title) + ' <span class="n">' + n + '</span></a>';
      }).join('') + '</div>';
    var scope = all.filter(function (l) { return !tid || l.topic === tid; });
    var lv = uniq(scope.map(lvlKey).filter(Boolean)).sort(function (a, b) {
      var ia = T.LEVELS.indexOf(a), ib = T.LEVELS.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
    var base = '#/subject/' + sid + (tid ? '/' + tid : '');
    h += '<div class="chips" aria-label="Уровни"><a class="chip' + (!p.level ? ' on' : '') + '" href="' + base + '">Любой уровень</a>'
      + lv.map(function (x) {
        var n = scope.filter(function (l) { return lvlKey(l) === x; }).length;
        return '<a class="chip' + (p.level === x ? ' on' : '') + '" href="' + base + '?level=' + x + '">' + (x === LVL_NONE ? 'Guides' : x) + ' <span class="n">' + n + '</span></a>';
      }).join('') + '</div>';
    if (!r.list.length) h += empty('Здесь пока пусто', 'В этом разделе нет материалов выбранного уровня.');
    else if (tid) h += grid(r.list);
    else s.topics.forEach(function (t) {
      var items = r.list.filter(function (l) { return l.topic === t.id; });
      if (!items.length) return;
      h += '<section class="section"><h2>' + esc(t.title) + ' <span class="n">' + lessonCount(items.length) + '</span><a class="more" href="#/subject/' + sid + '/' + t.id + '">Открыть тему →</a></h2>' + grid(items) + '</section>';
    });
    return { title: topic ? s.title + ' · ' + topic.title : s.title, html: h };
  };

  V.exercises = function () {
    var list = T.lessons.filter(function (l) { return l.exercises || l.type === 'homework'; });
    var h = head('Упражнения', 'Уроки с интерактивными заданиями и домашние задания. Кнопка «Печать» открывает урок и вызывает диалог печати.', [['Главная', '#/'], ['Упражнения']]);
    if (!list.length) return { title: 'Упражнения', html: h + empty('Пока нет упражнений', 'Отметьте урок как "exercises": true в lesson.json.') };
    T.subjects.forEach(function (s) {
      var items = list.filter(function (l) { return l.subject === s.id; });
      if (!items.length) return;
      h += '<section class="section"><h2>' + esc(s.title) + ' <span class="n">' + T.count(items.length, 'материал', 'материала', 'материалов') + '</span></h2>' + grid(items, { print: true }) + '</section>';
    });
    return { title: 'Упражнения', html: h };
  };

  V.newest = function () {
    var list = T.lessons.slice().sort(byDateDesc);
    var h = head('Недавно добавлено', 'Материалы по дате добавления.', [['Главная', '#/'], ['Новое']]);
    var cur = '';
    list.forEach(function (l) {
      var m = T.fmtMonth(l.added);
      if (m !== cur) { if (cur) h += '</div>'; cur = m; h += '<h2 class="month">' + esc(m) + '</h2><div class="grid">'; }
      h += card(l, { date: true });
    });
    if (cur) h += '</div>';
    return { title: 'Новое', html: h };
  };

  V.favorites = function () {
    var list = T.fav.ids().map(function (id) { return T.byId[id]; });
    var h = head('Избранное', 'Материалы, которые вы отметили звёздочкой.', [['Главная', '#/'], ['Избранное']]);
    h += list.length ? '<p><button class="btn sm" data-act="clear-fav">' + I('trash') + ' Очистить избранное</button></p>' + grid(list)
      : empty('Избранное пусто', 'Нажмите звёздочку на карточке или внутри урока.', '<a class="btn" href="#/catalog">Перейти в каталог</a>');
    return { title: 'Избранное', html: h };
  };

  V.history = function () {
    var hs = T.history.all();
    var h = head('Недавно открытые', 'Последние просмотренные материалы (хранятся только в этом браузере).', [['Главная', '#/'], ['История']]);
    h += hs.length ? '<p><button class="btn sm" data-act="clear-history">' + I('trash') + ' Очистить историю</button></p>' + grid(hs.map(function (x) { return T.byId[x.id]; }))
      : empty('История пуста', 'Здесь появятся уроки, которые вы откроете.', '<a class="btn" href="#/catalog">Перейти в каталог</a>');
    return { title: 'История', html: h };
  };

  V.search = function (q) {
    q = (q || '').trim();
    var h = head(q ? 'Поиск: «' + q + '»' : 'Поиск', q ? '' : 'Введите запрос в строке поиска сверху.', [['Главная', '#/'], ['Поиск']]);
    if (!q) return { title: 'Поиск', html: h };
    var res = T.search(q), toks = T.tokens(q);
    h += '<p class="result-count" role="status" aria-live="polite">Найдено: ' + lessonCount(res.length) + (!T.searchReady() ? ' (идёт загрузка поиска по тексту…)' : '') + '</p>';
    h += res.length ? '<div class="grid">' + res.map(function (r) {
      return card(r.lesson, { toks: toks, snippet: r.inBody ? T.snippet(r.lesson.id, toks) : '' });
    }).join('') + '</div>' : empty('Ничего не найдено', 'Проверьте написание или попробуйте другое слово.');
    return { title: 'Поиск: ' + q, html: h, needSearch: true };
  };

  V.notFound = function () {
    return { title: 'Не найдено', html: head('Страница не найдена', 'Такого адреса нет — возможно, урок переименован или удалён.') + '<p><a class="btn primary" href="#/catalog">Открыть каталог</a> <a class="btn" href="#/">На главную</a></p>' };
  };

  // ───────── lesson ─────────
  function lessonHead(l, backHref) {
    var s = T.subject(l.subject), t = T.topic(l.subject, l.topic);
    var fav = T.fav.has(l.id), done = T.done.has(l.id);
    var crumbs = [['Главная', '#/'], ['Каталог', '#/catalog'], [s.title, '#/subject/' + s.id], [t.title, '#/subject/' + s.id + '/' + t.id], [l.title]];
    var h = '<nav class="crumbs" aria-label="Хлебные крошки">' + crumbs.map(function (x) {
      return x[1] ? '<a href="' + x[1] + '">' + esc(x[0]) + '</a>' : '<span aria-current="page">' + esc(x[0]) + '</span>';
    }).join('<span class="sep">›</span>') + '</nav>';
    h += '<div class="lesson-top"><div style="min-width:0;flex:1 1 380px"><h1>' + esc(l.title) + '</h1><p class="desc">' + esc(l.description) + '</p>' + badges(l, true) + '</div>';
    h += '<div class="lesson-actions">'
      + '<a class="btn" href="' + esc(backHref) + '" data-role="back">' + I('left') + '<span class="lbl"> К каталогу</span></a>'
      + '<button class="btn' + (done ? ' on' : '') + '" data-act="done" data-id="' + l.id + '" aria-pressed="' + done + '">' + I('check') + '<span class="lbl">' + (done ? ' Пройдено' : ' Отметить пройденным') + '</span></button>'
      + '<button class="btn' + (fav ? ' on' : '') + '" data-act="fav" data-id="' + l.id + '" aria-pressed="' + fav + '">' + I('star') + '<span class="lbl">' + (fav ? ' В избранном' : ' В избранное') + '</span></button>'
      + '<button class="btn" data-act="fs">' + I('maximize') + '<span class="lbl"> На весь экран</span></button>'
      + '<button class="btn" data-act="print">' + I('printer') + '<span class="lbl"> Печать</span></button>'
      + '<a class="btn" href="' + esc(T.lessonSrc(l)) + '" target="_blank" rel="noopener" title="Открыть отдельной страницей">' + I('external') + '<span class="lbl"> Отдельно</span></a>'
      + '</div></div>';
    return h;
  }
  function lessonFoot(l) {
    var prev = l.prev && T.byId[l.prev], next = l.next && T.byId[l.next];
    var h = '<div class="pager">';
    h += prev ? '<a class="pn prev" href="' + V.lessonHref(prev) + '" rel="prev"><small>← Предыдущий</small><b>' + esc(prev.title) + '</b></a>' : '<span class="pn ph"></span>';
    h += '<div class="mid"><a class="btn" href="#/subject/' + l.subject + '/' + l.topic + '">' + I('grid') + ' Тема</a></div>';
    h += next ? '<a class="pn next" href="' + V.lessonHref(next) + '" rel="next"><small>Следующий →</small><b>' + esc(next.title) + '</b></a>' : '<span class="pn ph"></span>';
    h += '</div>';
    if (l.series) {
      var sib = T.lessons.filter(function (x) { return x.series === l.series; });
      if (sib.length > 1) h += '<div class="series"><b>Серия «' + esc(l.series) + '»:</b>' + sib.map(function (x) {
        return x.id === l.id ? '<span class="chip on">' + esc(x.title) + '</span>' : '<a class="chip" href="' + V.lessonHref(x) + '">' + esc(x.title) + '</a>';
      }).join('') + '</div>';
    }
    return h;
  }
  function fsBar(l) {
    var prev = l.prev && T.byId[l.prev], next = l.next && T.byId[l.next], done = T.done.has(l.id);
    return (prev ? '<a class="btn sm" href="' + V.lessonHref(prev) + '" data-fsnav title="' + esc(prev.title) + '">' + I('left') + '</a>' : '')
      + '<button class="btn sm' + (done ? ' on' : '') + '" data-act="done" data-id="' + l.id + '">' + I('check') + ' Пройдено</button>'
      + (next ? '<a class="btn sm" href="' + V.lessonHref(next) + '" data-fsnav title="' + esc(next.title) + '">' + I('right') + '</a>' : '')
      + '<button class="btn sm" data-act="fsx">' + I('minimize') + ' Выйти</button>';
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
