/* Tutoring — app shell: router, header, search, fullscreen, events. */
(function () {
  'use strict';
  var T = window.T, V = window.V, esc = T.esc, I = T.icon;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var view = $('#view'), topbar = $('#topbar');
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
      renderChrome(); return;
    }
    switch (name) {
      case 'home': res = V.home(); break;
      case 'catalog': res = V.catalog(r.params); break;
      case 'subject': res = p[1] ? V.subject(p[1], p[2], r.params) : V.notFound(); break;
      case 'exercises': res = V.exercises(r.params); break;
      case 'level': res = V.level(p[1]); break;
      case 'words': res = V.words(r.params); break;
      case 'new': res = V.newest(); break;
      case 'favorites': res = V.favorites(); break;
      case 'history': res = V.history(); break;
      case 'search': res = V.search(r.params.q); break;
      case 'lesson': res = V.lesson(p[1], r.params, lastList); break;
      default: res = V.notFound();
    }
    if (document.fullscreenElement && !isLesson) document.exitFullscreen && document.exitFullscreen();
    if (['catalog', 'subject', 'level', 'words', 'exercises', 'new', 'favorites', 'history', 'search'].indexOf(name) >= 0) lastList = location.hash;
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
    renderChrome();
    setMenu(false);
    if (!opts.keepScroll && !focusName) { view.focus({ preventScroll: true }); }
  }

  function bindFrame(autoPrint) {
    var fr = $('#frame');
    if (!fr) return;
    fr.addEventListener('load', function () {
      post(fr, { type: 'theme', theme: T.theme.get() });
      post(fr, { type: 'teacher', on: T.teacher.get() });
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

  // ───────── header and footer ─────────
  function renderChrome() {
    var r = parseHash(), name = r.parts[0] || 'home';
    var item = function (h, label, keys, n) {
      var on = keys.indexOf(name) >= 0;
      return '<a class="' + (on ? 'active' : '') + '" href="' + h + '"' + (on ? ' aria-current="page"' : '') + '>' + label + (n ? '<span class="n">' + n + '</span>' : '') + '</a>';
    };
    $('#nav').innerHTML = item('#/catalog', 'Library', ['catalog', 'subject', 'level']) + item('#/words', 'Word banks', ['words'])
      + item('#/exercises', 'Practice', ['exercises']) + item('#/new', 'New', ['new']) + item('#/favorites', 'Saved', ['favorites', 'history'], T.fav.ids().length);
    $('#teachBtn').setAttribute('aria-pressed', String(T.teacher.get()));
    $('#foot').innerHTML = '<div><span>Tutoring · progress is stored only in this browser</span><span>Taught: <b>' + T.done.count() + '</b> of ' + T.lessons.length + '</span><button type="button" class="link-btn" data-act="reset-progress">Reset progress</button></div>';
  }
  function setMenu(open) {
    topbar.classList.toggle('open', open);
    $('#menuBtn').setAttribute('aria-expanded', String(open));
  }

  // ───────── topbar ─────────
  $('#menuBtn').innerHTML = I('menu');
  $('#searchIc').innerHTML = I('search');
  function themeIcon() { $('#themeBtn').innerHTML = I(T.theme.get() === 'dark' ? 'sun' : 'moon'); $('#themeBtn').title = T.theme.get() === 'dark' ? 'Light theme' : 'Dark theme'; }
  themeIcon();
  $('#menuBtn').addEventListener('click', function () { setMenu(!topbar.classList.contains('open')); });
  $('#themeBtn').addEventListener('click', function () { T.theme.toggle(); });
  $('#teachBtn').addEventListener('click', function () { T.teacher.toggle(); toast(T.teacher.get() ? 'Teacher view on: notes and answer keys' : 'Teacher view off'); });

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
    h += res.length ? '<a class="all" href="#/search?q=' + encodeURIComponent(q) + '">All results (' + res.length + ') →</a>' : '<a class="all" href="#/search?q=' + encodeURIComponent(q) + '">Nothing found — open search</a>';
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
    if (act === 'fav') { e.preventDefault(); toast(T.fav.toggle(id) ? 'Saved' : 'Removed from saved'); }
    else if (act === 'done') { e.preventDefault(); toast(T.done.toggle(id) ? 'Marked as taught' : 'Mark removed'); }
    else if (act === 'fs') enterFs();
    else if (act === 'fsx') exitFs();
    else if (act === 'print') printFrame();
    else if (act === 'reset-filters') { history.replaceState(null, '', '#/catalog'); render({ keepScroll: true }); }
    else if (act === 'copy-words') copyWords(id);
    else if (act === 'clear-fav') { if (confirm('Clear your saved list?')) T.fav.clear(); }
    else if (act === 'clear-history') { if (confirm('Clear history?')) T.history.clear(); }
    else if (act === 'reset-progress') { if (confirm('Reset taught marks, saved lessons, history and exercise results?')) { T.resetProgress(); toast('Progress reset'); } }
  });

  function copyWords(id) {
    var bank = (window.TUTORING_WORDS || []).filter(function (b) { return b.id === id; })[0];
    if (!bank) return;
    var text = bank.words.map(function (w) { return w[0] + (w[1] ? ' — ' + w[1] : ''); }).join('\n');
    var fail = function () { window.prompt('Copy the list:', text); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast('List copied'); }, fail);
    else fail();
  }
  document.addEventListener('click', function (e) {
    var w = e.target.closest('.wchip');
    if (w) w.setAttribute('aria-expanded', String(w.classList.toggle('open')));
  });

  var fdebounce;
  function filtersChanged(ev) {
    var f = $('#filters'); if (!f) return;
    var p = {};
    ['q', 'level', 'skill', 'subject', 'topic', 'type', 'lang', 'status', 'sort'].forEach(function (k) { if (f.elements[k]) p[k] = f.elements[k].value; });
    if (ev && ev.target.name === 'subject') p.topic = '';
    history.replaceState(null, '', '#/' + f.dataset.base + V.query(p));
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
      else setMenu(false);
    }
  });
  document.addEventListener('fullscreenchange', function () {
    var st = $('#stage'); if (!st) return;
    var on = document.fullscreenElement === st;
    var b = $('[data-act="fs"]'); if (b) b.setAttribute('aria-pressed', String(on));
  });

  // keep iframe lessons in sync with the shell theme and teacher view
  T.onChange(function () {
    themeIcon();
    var fr = $('#frame'); if (fr) { post(fr, { type: 'theme', theme: T.theme.get() }); post(fr, { type: 'teacher', on: T.teacher.get() }); }
    if (current.name === 'lesson') {
      var l = T.byId[current.id];
      if (l) { $('#lessonHead').innerHTML = V.lessonParts.head(l, lastList); $('#fsbar').innerHTML = V.lessonParts.fsBar(l); }
      renderChrome();
    } else render({ keepScroll: true });
  });

  window.addEventListener('hashchange', function () { render(); });

  // ───────── init ─────────
  T.theme.apply();
  render();
})();
