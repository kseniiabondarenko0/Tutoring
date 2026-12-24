/* Tutoring — app shell: router, sidebar, topbar, search, fullscreen, events. */
(function () {
  'use strict';
  var T = window.T, V = window.V, esc = T.esc, I = T.icon;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var view = $('#view'), appEl = $('#app'), sidebar = $('#sidebar');
  var mqMobile = window.matchMedia('(max-width: 980px)');
  var lastList = '#/catalog', current = { name: '', hash: '' };

  // ───────── routing ─────────
  function parseHash() {
    var raw = location.hash.replace(/^#\/?/, '');
    var qi = raw.indexOf('?'), path = qi >= 0 ? raw.slice(0, qi) : raw, qs = qi >= 0 ? raw.slice(qi + 1) : '';
    var params = {};
    qs.split('&').forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf('='), k = decodeURIComponent(i < 0 ? kv : kv.slice(0, i)), v = i < 0 ? '' : decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' '));
      params[k] = v;
    });
    return { parts: path.split('/').filter(Boolean).map(decodeURIComponent), params: params };
  }
  function buildQuery(p) {
    var out = [];
    ['q', 'subject', 'topic', 'level', 'type', 'lang', 'status', 'sort'].forEach(function (k) {
      if (p[k]) out.push(k + '=' + encodeURIComponent(p[k]));
    });
    return out.length ? '?' + out.join('&') : '';
  }

  function render(opts) {
    opts = opts || {};
    var r = parseHash(), p = r.parts, name = p[0] || 'home', res, keepScroll = !!opts.keepScroll;
    var isLesson = name === 'lesson';
    var stage = $('#stage');
    // keep fullscreen while moving between lessons: update parts in place
    if (isLesson && stage && p[1] && T.byId[p[1]] && (document.fullscreenElement === stage || stage.classList.contains('fs')) && $('#frame').dataset.id !== p[1]) {
      var nl = T.byId[p[1]];
      $('#lessonHead').innerHTML = V.lessonParts.head(nl, lastList);
      $('#lessonFoot').innerHTML = V.lessonParts.foot(nl);
      $('#fsbar').innerHTML = V.lessonParts.fsBar(nl);
      var fr = $('#frame'); fr.dataset.id = nl.id; fr.title = nl.title; fr.src = T.lessonSrc(nl);
      document.title = nl.title + ' — Tutoring'; current = { name: 'lesson', hash: location.hash, id: nl.id };
      T.history.push(nl.id);
      renderSidebar(); return;
    }
    switch (name) {
      case 'home': res = V.home(); break;
      case 'catalog': res = V.catalog(r.params); break;
      case 'subject': res = p[1] ? V.subject(p[1], p[2], r.params) : V.notFound(); break;
      case 'exercises': res = V.exercises(); break;
      case 'new': res = V.newest(); break;
      case 'favorites': res = V.favorites(); break;
      case 'history': res = V.history(); break;
      case 'search': res = V.search(r.params.q); break;
      case 'lesson': res = V.lesson(p[1], r.params, lastList); break;
      default: res = V.notFound();
    }
    if (document.fullscreenElement && !isLesson) document.exitFullscreen && document.exitFullscreen();
    if (['catalog', 'subject', 'exercises', 'new', 'favorites', 'history', 'search'].indexOf(name) >= 0) lastList = location.hash;
    var focusName = document.activeElement && document.activeElement.closest && document.activeElement.closest('#filters') ? document.activeElement.name : null;
    var caret = focusName === 'q' ? document.activeElement.selectionStart : null;
    var prevY = window.scrollY;
    view.innerHTML = res.html;
    view.classList.toggle('wide', !!res.wide);
    document.title = res.title + ' — Tutoring';
    current = { name: name, hash: location.hash, id: res.lesson && res.lesson.id };
    if (focusName) {
      var el = $('#filters [name="' + focusName + '"]');
      if (el) { el.focus(); if (caret != null && el.setSelectionRange) try { el.setSelectionRange(caret, caret); } catch (e) {} }
    }
    window.scrollTo(0, keepScroll ? prevY : 0);
    if (res.lesson) {
      T.history.push(res.lesson.id);
      bindFrame(r.params.print === '1');
    }
    if (res.needSearch && !T.searchReady()) T.loadSearch().then(function () { if (current.hash === location.hash) render({ keepScroll: true }); });
    renderSidebar();
    if (mqMobile.matches) setSidebar(false);
    if (!opts.keepScroll && !focusName) { view.focus({ preventScroll: true }); }
  }

  function bindFrame(autoPrint) {
    var fr = $('#frame');
    if (!fr) return;
    fr.addEventListener('load', function () {
      post(fr, { type: 'theme', theme: T.theme.get() });
      if (autoPrint) { autoPrint = false; setTimeout(function () { printFrame(); }, 400); }
    });
  }
  function post(fr, msg) {
    msg.source = 'tutoring';
    try { fr.contentWindow.postMessage(msg, '*'); } catch (e) {}
  }
  function printFrame() {
    var fr = $('#frame');
    if (!fr) return;
    post(fr, { type: 'print' });
  }

  // ───────── sidebar ─────────
  function renderSidebar() {
    var r = parseHash(), name = r.parts[0] || 'home', sid = null, tid = null, lesson = null;
    if (name === 'subject') { sid = r.parts[1]; tid = r.parts[2]; }
    if (name === 'lesson' && T.byId[r.parts[1]]) { lesson = T.byId[r.parts[1]]; sid = lesson.subject; tid = lesson.topic; }
    var doneN = T.done.count(), total = T.lessons.length;
    var item = function (h, icon, label, key, n) {
      return '<a class="nav-item' + (name === key ? ' active' : '') + '" href="' + h + '"' + (name === key ? ' aria-current="page"' : '') + '>' + I(icon) + '<span>' + label + '</span>' + (n != null ? '<span class="n">' + n + '</span>' : '') + '</a>';
    };
    var h = '<a class="brand" href="#/"><span class="brand-mark">T</span>Tutoring</a>';
    h += item('#/', 'home', 'Главная', 'home');
    h += item('#/catalog', 'grid', 'Каталог', 'catalog', total);
    h += item('#/exercises', 'pencil', 'Упражнения', 'exercises', T.lessons.filter(function (l) { return l.exercises || l.type === 'homework'; }).length);
    h += item('#/new', 'zap', 'Новое', 'new');
    h += '<div class="nav-label">Предметы</div>';
    T.subjects.forEach(function (s) {
      var cnt = T.lessons.filter(function (l) { return l.subject === s.id; }).length, open = sid === s.id;
      h += '<a class="nav-item' + (open && !tid && name === 'subject' ? ' active' : '') + '" style="--c:' + esc(s.color) + '" href="#/subject/' + s.id + '"><span class="dot"></span><span>' + esc(s.title) + '</span><span class="n">' + cnt + '</span></a>';
      if (open) {
        h += '<div class="subnav">' + s.topics.map(function (t) {
          var n = T.lessons.filter(function (l) { return l.subject === s.id && l.topic === t.id; }).length;
          return '<a class="nav-item' + (tid === t.id ? ' active' : '') + '" href="#/subject/' + s.id + '/' + t.id + '"><span>' + esc(t.title) + '</span><span class="n">' + n + '</span></a>';
        }).join('') + '</div>';
      }
    });
    h += '<div class="nav-label">Моё</div>';
    h += item('#/favorites', 'star', 'Избранное', 'favorites', T.fav.ids().length);
    h += item('#/history', 'clock', 'Недавно открытые', 'history');
    h += '<div class="side-foot"><div>Пройдено: <b>' + doneN + '</b> из ' + total + '</div><div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + total + '" aria-valuenow="' + doneN + '"><i style="width:' + (total ? Math.round(doneN / total * 100) : 0) + '%"></i></div><button class="link-btn" data-act="reset-progress">Сбросить прогресс</button></div>';
    sidebar.innerHTML = h;
  }

  function setSidebar(open) {
    if (mqMobile.matches) appEl.classList.toggle('sb-open', open);
    else { appEl.classList.toggle('sb-collapsed', !open); T.store.set('sbCollapsed', !open); }
    $('#menuBtn').setAttribute('aria-expanded', String(open));
  }
  function sidebarOpen() { return mqMobile.matches ? appEl.classList.contains('sb-open') : !appEl.classList.contains('sb-collapsed'); }

  // ───────── topbar ─────────
  $('#menuBtn').innerHTML = I('menu');
  $('#searchIc').innerHTML = I('search');
  function themeIcon() { $('#themeBtn').innerHTML = I(T.theme.get() === 'dark' ? 'sun' : 'moon'); $('#themeBtn').title = T.theme.get() === 'dark' ? 'Светлая тема' : 'Тёмная тема'; }
  themeIcon();
  $('#menuBtn').addEventListener('click', function () { setSidebar(!sidebarOpen()); });
  $('#scrim').addEventListener('click', function () { setSidebar(false); });
  $('#themeBtn').addEventListener('click', function () { T.theme.toggle(); });

  var input = $('#searchInput'), sug = $('#suggest'), selIdx = -1, sugItems = [];
  function hideSuggest() { sug.hidden = true; selIdx = -1; }
  function showSuggest() {
    var q = input.value.trim();
    if (!q) { hideSuggest(); return; }
    var res = T.search(q), toks = T.tokens(q);
    sugItems = res.slice(0, 6);
    var h = sugItems.map(function (r, i) {
      var s = T.subject(r.lesson.subject);
      return '<a role="option" href="' + V.lessonHref(r.lesson) + '" data-i="' + i + '"><span class="t">' + T.highlight(r.lesson.title, toks) + '</span><span class="s">' + esc(s.title) + '</span></a>';
    }).join('');
    h += res.length ? '<a class="all" href="#/search?q=' + encodeURIComponent(q) + '">Все результаты (' + res.length + ') →</a>' : '<a class="all" href="#/search?q=' + encodeURIComponent(q) + '">Ничего не найдено — открыть поиск</a>';
    sug.innerHTML = h; sug.hidden = false; selIdx = -1;
  }
  input.addEventListener('focus', function () { T.loadSearch().then(function () { if (document.activeElement === input) showSuggest(); }); });
  input.addEventListener('input', function () { T.loadSearch(); showSuggest(); });
  input.addEventListener('keydown', function (e) {
    var items = sug.querySelectorAll('a');
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!items.length) return; e.preventDefault();
      selIdx = (selIdx + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items.forEach(function (a, i) { a.classList.toggle('sel', i === selIdx); });
    } else if (e.key === 'Escape') { hideSuggest(); input.blur(); }
  });
  $('#searchForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var sel = sug.querySelector('a.sel'), q = input.value.trim();
    hideSuggest();
    if (sel) location.hash = sel.getAttribute('href');
    else if (q) location.hash = '#/search?q=' + encodeURIComponent(q);
    input.blur();
  });
  document.addEventListener('click', function (e) { if (!e.target.closest('#searchForm')) hideSuggest(); else if (e.target.closest('#suggest a')) { hideSuggest(); input.value = ''; } });

  // ───────── fullscreen ─────────
  var fsHint = null;
  function enterFs() {
    var st = $('#stage'); if (!st) return;
    if (st.requestFullscreen) st.requestFullscreen().catch(function () { st.classList.add('fs'); });
    else st.classList.add('fs');
  }
  function exitFs() {
    var st = $('#stage');
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
    if (st) st.classList.remove('fs');
  }
  function toast(msg) {
    var t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2200);
  }

  // ───────── events ─────────
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (!b) return;
    var act = b.dataset.act, id = b.dataset.id;
    if (act === 'fav') { e.preventDefault(); toast(T.fav.toggle(id) ? 'Добавлено в избранное' : 'Убрано из избранного'); }
    else if (act === 'done') { e.preventDefault(); toast(T.done.toggle(id) ? 'Отмечено как пройденное' : 'Отметка снята'); }
    else if (act === 'fs') enterFs();
    else if (act === 'fsx') exitFs();
    else if (act === 'print') printFrame();
    else if (act === 'reset-filters') { history.replaceState(null, '', '#/catalog'); render({ keepScroll: true }); }
    else if (act === 'clear-fav') { if (confirm('Очистить избранное?')) T.fav.clear(); }
    else if (act === 'clear-history') { if (confirm('Очистить историю?')) T.history.clear(); }
    else if (act === 'reset-progress') { if (confirm('Сбросить отметки «пройдено», избранное, историю и результаты упражнений?')) { T.resetProgress(); toast('Прогресс сброшен'); } }
  });

  var fdebounce;
  function filtersChanged(ev) {
    var f = $('#filters'); if (!f) return;
    var p = {};
    ['q', 'subject', 'topic', 'level', 'type', 'lang', 'status', 'sort'].forEach(function (k) { if (f.elements[k]) p[k] = f.elements[k].value; });
    if (ev && ev.target.name === 'subject') p.topic = '';
    history.replaceState(null, '', '#/catalog' + buildQuery(p));
    render({ keepScroll: true });
  }
  document.addEventListener('input', function (e) {
    if (e.target.closest('#filters') && e.target.name === 'q') { clearTimeout(fdebounce); fdebounce = setTimeout(function () { filtersChanged(e); T.loadSearch(); }, 180); }
  });
  document.addEventListener('change', function (e) { if (e.target.closest('#filters') && e.target.tagName === 'SELECT') filtersChanged(e); });
  document.addEventListener('submit', function (e) { if (e.target.id === 'filters') e.preventDefault(); });

  document.addEventListener('keydown', function (e) {
    var tag = (e.target.tagName || '').toLowerCase();
    if (e.key === '/' && tag !== 'input' && tag !== 'select' && tag !== 'textarea' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); input.focus(); }
    else if (e.key === 'Escape') {
      var st = $('#stage'); if (st && st.classList.contains('fs')) exitFs();
      else if (mqMobile.matches && sidebarOpen()) setSidebar(false);
    }
  });
  document.addEventListener('fullscreenchange', function () {
    var st = $('#stage'); if (!st) return;
    var on = document.fullscreenElement === st;
    var b = $('[data-act="fs"]'); if (b) b.setAttribute('aria-pressed', String(on));
  });

  // keep iframe lessons in sync with the shell theme
  T.onChange(function () {
    themeIcon();
    var fr = $('#frame'); if (fr) post(fr, { type: 'theme', theme: T.theme.get() });
    if (current.name === 'lesson') {
      var l = T.byId[current.id];
      if (l) { $('#lessonHead').innerHTML = V.lessonParts.head(l, lastList); $('#fsbar').innerHTML = V.lessonParts.fsBar(l); }
      renderSidebar();
    } else render({ keepScroll: true });
  });

  window.addEventListener('hashchange', function () { render(); });
  mqMobile.addEventListener && mqMobile.addEventListener('change', function () { appEl.classList.remove('sb-open'); });

  // ───────── init ─────────
  T.theme.apply();
  if (T.store.get('sbCollapsed', false) && !mqMobile.matches) appEl.classList.add('sb-collapsed');
  $('#menuBtn').setAttribute('aria-expanded', String(!mqMobile.matches && !appEl.classList.contains('sb-collapsed')));
  render();
})();
