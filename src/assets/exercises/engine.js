/* Tutoring exercises — shared engine. Classic script (works from file://).
   A lesson ships exercises.json (built into exercises.js) and marks places with
   <div data-set="name"></div>, plus optional <div data-ex-summary></div> and <div data-ex-progress></div>.
   Item types: choice, gap, order, spot, sort, match, scenario, produce. A set can also be "timed". */
(function () {
  'use strict';
  var BANK = window.TUTORING_EXERCISES;
  if (!BANK) return;
  var KEY = 'tutoring:v1:lesson:' + BANK.lesson;

  // ───────── storage ─────────
  var state = { items: {}, drafts: {}, best: 0 };
  try { var raw = JSON.parse(localStorage.getItem(KEY)); if (raw && raw.items) state = raw; } catch (e) {}
  state.drafts = state.drafts || {};
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  // ───────── helpers ─────────
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function button(cls, text, fn) { var b = el('button', cls, text); b.type = 'button'; if (fn) b.onclick = fn; return b; }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  // Options in random order, but the right one never lands in the same place twice running.
  var lastSlot = -1;
  function mix(list, isRight) {
    var out = shuffle(list);
    if (list.length < 2 || !list.some(isRight)) return out;
    while (out.findIndex(isRight) === lastSlot) out = shuffle(list);
    lastSlot = out.findIndex(isRight);
    return out;
  }
  function norm(s) {
    return String(s).toLowerCase().replace(/[’‘`]/g, "'").replace(/[.!?,;:"“”]/g, ' ')
      .replace(/\bwon't\b/g, 'will not').replace(/\bcan't\b/g, 'cannot').replace(/n't\b/g, ' not')
      .replace(/\b(i|you|we|they|he|she|it)'d\b/g, '$1 had').replace(/'m\b/g, ' am').replace(/'re\b/g, ' are')
      .replace(/'ve\b/g, ' have').replace(/\s+/g, ' ').trim();
  }
  function accepted(list, value) { var v = norm(value); return list.some(function (a) { return norm(a) === v; }); }

  // Weakest first: missed, then never seen, then longest ago. No item twice.
  function draw(items, n) {
    function rank(it) { var s = state.items[it.id]; return !s ? 1 : s.ok ? 2 : 0; }
    return shuffle(items).sort(function (a, b) {
      return rank(a) - rank(b) || ((state.items[a.id] || {}).at || 0) - ((state.items[b.id] || {}).at || 0);
    }).slice(0, n);
  }
  // Only the first attempt counts towards mastery.
  function record(item, ok) {
    var s = state.items[item.id] || { tries: 0 };
    state.items[item.id] = { tries: s.tries + 1, ok: ok, at: Date.now() };
    delete state.drafts[item.id];
    save(); progress();
  }

  // ───────── feedback ─────────
  function makeFeedback(item, card) {
    var box = el('div', 'ex-fb'); box.setAttribute('role', 'status');
    card.appendChild(box);
    var misses = 0, recorded = false;
    function show(kind, title, text) {
      box.className = 'ex-fb ' + kind; box.textContent = '';
      box.appendChild(el('b', null, title));
      if (text) box.appendChild(el('span', null, ' ' + text));
    }
    function once(ok) { if (!recorded) { recorded = true; record(item, ok); } }
    return {
      box: box,
      right: function () { once(true); card.classList.add('done'); show('ok', '✓ Yes.', item.why); },
      // returns true when the answer has to be revealed
      wrong: function (note, answer) {
        once(false); misses++;
        if (misses < 2) { show('no', '✗ Not yet.', note || item.hint || 'Look again and try once more.'); return false; }
        card.classList.add('done');
        show('no', '✗ Answer: ' + answer + '.', item.why);
        return true;
      },
      note: function (text) { show('info', '→', text); },
    };
  }

  // ───────── item types ─────────
  var TYPES = {};

  TYPES.choice = function (item, card) {
    if (item.audio) listen(item, card);
    if (item.passage) card.appendChild(el('blockquote', 'ex-passage', item.passage));
    if (item.chat) item.chat.forEach(function (m) {
      var line = el('p', 'ex-bubble' + (m[0] === 'You' ? ' me' : ''));
      line.appendChild(el('b', null, m[0])); line.appendChild(el('span', null, m[1]));
      card.appendChild(line);
    });
    card.appendChild(el('p', 'ex-q', item.prompt));
    var row = el('div', 'ex-opts'); card.appendChild(row);
    var fb = makeFeedback(item, card);
    mix(item.options, function (t) { return t === item.answer; }).forEach(function (text) {
      var b = button('ex-opt', text, function () {
        if (card.classList.contains('done')) return;
        if (text === item.answer) { b.classList.add('ok'); fb.right(); return; }
        b.classList.add('no'); b.disabled = true;
        if (fb.wrong((item.notes || {})[text], item.answer)) {
          [].forEach.call(row.children, function (x) { if (x.textContent === item.answer) x.classList.add('ok'); });
        }
      });
      row.appendChild(b);
    });
  };

  function listen(item, card) {
    var synth = window.speechSynthesis, row = el('div', 'ex-row'), text = el('p', 'ex-transcript', item.audio);
    text.hidden = !!synth;
    if (synth) {
      var say = function (rate) {
        synth.cancel();
        var u = new SpeechSynthesisUtterance(item.audio); u.lang = 'en-GB'; u.rate = rate;
        u.onerror = function (e) { if (e.error !== 'interrupted' && e.error !== 'canceled') text.hidden = false; };
        synth.speak(u);
      };
      row.appendChild(button('ex-btn', '▶ Listen', function () { say(0.95); }));
      row.appendChild(button('ex-btn ghost', 'Slower', function () { say(0.7); }));
      row.appendChild(button('ex-btn ghost', 'Show text', function () { text.hidden = !text.hidden; }));
    }
    card.appendChild(row); card.appendChild(text);
  }

  TYPES.gap = function (item, card) {
    card.appendChild(el('p', 'ex-q', item.prompt));
    var form = el('form', 'ex-row'), input = el('input', 'ex-input');
    input.autocomplete = 'off'; input.spellcheck = false; input.setAttribute('autocapitalize', 'off');
    input.setAttribute('aria-label', item.prompt); input.placeholder = item.placeholder || 'Your answer';
    input.value = state.drafts[item.id] || '';
    input.oninput = function () { state.drafts[item.id] = input.value; save(); };
    var check = el('button', 'ex-btn', 'Check'); check.type = 'submit';
    form.appendChild(input); form.appendChild(check); card.appendChild(form);
    var fb = makeFeedback(item, card);
    // the list of accepted answers can miss a good one; the teacher has the last word
    var override = button('ex-link', 'Teacher: count it as correct', function () {
      state.items[item.id].ok = true; save(); progress();
      card.classList.add('done'); fb.note('Counted as correct.'); override.remove();
    });
    form.onsubmit = function (e) {
      e.preventDefault();
      if (!input.value.trim() || card.classList.contains('done')) return;
      if (accepted(item.answers, input.value)) { fb.right(); override.remove(); return; }
      fb.wrong(null, item.answers[0]);
      card.appendChild(override);
    };
  };

  TYPES.order = function (item, card) {
    card.appendChild(el('p', 'ex-q', item.prompt));
    var line = el('div', 'ex-line'), pool = el('div', 'ex-opts');
    line.setAttribute('aria-label', 'Your sentence');
    card.appendChild(line); card.appendChild(pool);
    var fb;
    function move(chip) {
      if (card.classList.contains('done')) return;
      (chip.parentNode === pool ? line : pool).appendChild(chip);
    }
    var words = item.words, mixed = shuffle(words);
    if (mixed.join(' ') === words.join(' ')) mixed.reverse();
    mixed.forEach(function (w) { var chip = button('ex-opt', w, function () { move(chip); }); pool.appendChild(chip); });
    var row = el('div', 'ex-row');
    row.appendChild(button('ex-btn', 'Check', function () {
      if (card.classList.contains('done')) return;
      if (pool.children.length) { fb.note('Use all the words first.'); return; }
      var made = [].map.call(line.children, function (c) { return c.textContent; }).join(' ');
      var good = [words.join(' ')].concat(item.also || []);
      if (accepted(good, made)) fb.right(); else fb.wrong(null, words.join(' ').replace(/^./, function (c) { return c.toUpperCase(); }));
    }));
    card.appendChild(row);
    fb = makeFeedback(item, card);
  };

  TYPES.spot = function (item, card) {
    card.appendChild(el('p', 'ex-hintline', 'Tap the mistake, then correct it.'));
    var line = el('p', 'ex-q ex-words'); card.appendChild(line);
    var form = el('form', 'ex-row'), input = el('input', 'ex-input'), check = el('button', 'ex-btn', 'Check');
    check.type = 'submit'; input.autocomplete = 'off'; input.spellcheck = false;
    input.setAttribute('autocapitalize', 'off'); input.setAttribute('aria-label', 'Correction');
    form.appendChild(input); form.appendChild(check); form.hidden = true;
    var words = item.sentence.split(' '), span = item.wrong;
    var wrongText = span.map(function (i) { return words[i]; }).join(' ');
    var buttons = words.map(function (w, i) {
      var b = button('ex-word', w, function () {
        if (card.classList.contains('done')) return;
        if (span.indexOf(i) < 0) { b.classList.add('no'); fb.wrong('That part is fine. The mistake is somewhere else.', '“' + wrongText + '” → “' + item.fix[0] + '”'); return; }
        span.forEach(function (k) { buttons[k].classList.add('pick'); });
        form.hidden = false; input.placeholder = 'Instead of “' + wrongText + '”'; input.focus();
      });
      line.appendChild(b); line.appendChild(document.createTextNode(' '));
      return b;
    });
    card.appendChild(form);
    var fb = makeFeedback(item, card);
    form.onsubmit = function (e) {
      e.preventDefault();
      if (!input.value.trim() || card.classList.contains('done')) return;
      if (accepted(item.fix, input.value)) fb.right(); else fb.wrong('You found it. Now check the form.', item.fix[0]);
    };
  };

  // sort: each card goes into one of the columns
  TYPES.sort = function (item, card) {
    card.appendChild(el('p', 'ex-q', item.prompt));
    var fb = null, left = item.cards.length, clean = true;
    shuffle(item.cards).forEach(function (c) {
      var row = el('div', 'ex-sort');
      row.appendChild(el('span', null, c.text));
      var opts = el('div', 'ex-opts');
      item.columns.forEach(function (name, i) {
        var b = button('ex-opt', name, function () {
          if (row.classList.contains('done')) return;
          if (i === c.column) {
            b.classList.add('ok'); row.classList.add('done'); left--;
            if (!left) { if (clean) fb.right(); else { card.classList.add('done'); fb.note(item.why); } } else fb.note(c.why);
          } else {
            b.classList.add('no'); b.disabled = true;
            if (clean) { clean = false; record(item, false); }
            fb.note(c.why);
          }
        });
        opts.appendChild(b);
      });
      row.appendChild(opts); card.appendChild(row);
    });
    fb = makeFeedback(item, card);
  };

  TYPES.match = function (item, card) {
    card.appendChild(el('p', 'ex-q', item.prompt));
    var grid = el('div', 'ex-match'), a = el('div'), b = el('div'), pick = null, left = item.pairs.length, clean = true, fb;
    function side(col, list, key) {
      shuffle(list).forEach(function (p) {
        var t = button('ex-opt', p[key], function () {
          if (t.classList.contains('ok')) return;
          if (key === 0) { [].forEach.call(a.children, function (x) { x.classList.remove('pick'); }); t.classList.add('pick'); pick = { el: t, pair: p }; return; }
          if (!pick) { fb.note('Choose a beginning on the left first.'); return; }
          if (pick.pair === p) {
            t.classList.add('ok'); pick.el.classList.remove('pick'); pick.el.classList.add('ok'); pick = null;
            if (!--left) { if (clean) fb.right(); else { card.classList.add('done'); fb.note(item.why); } }
          } else {
            if (clean) { clean = false; record(item, false); }
            fb.note(item.hint || 'Those two do not fit. Try another pair.');
          }
        });
        col.appendChild(t);
      });
    }
    side(a, item.pairs, 0); side(b, item.pairs, 1);
    grid.appendChild(a); grid.appendChild(b); card.appendChild(grid);
    fb = makeFeedback(item, card);
  };

  TYPES.scenario = function (item, card) {
    card.appendChild(el('p', 'ex-hintline', item.setup));
    var log = el('div'), opts = el('div', 'ex-stack'), step = 0, clean = true;
    card.appendChild(log); card.appendChild(opts);
    var fb = makeFeedback(item, card);
    function bubble(who, text) {
      var line = el('p', 'ex-bubble' + (who === 'You' ? ' me' : ''));
      line.appendChild(el('b', null, who)); line.appendChild(el('span', null, text)); log.appendChild(line);
    }
    function turn() {
      opts.textContent = '';
      var s = item.steps[step];
      if (!s) {
        if (clean) fb.right(); else { card.classList.add('done'); fb.note(item.why); }
        opts.appendChild(button('ex-link', 'Play it again', function () { log.textContent = ''; step = 0; card.classList.remove('done'); fb.box.textContent = ''; fb.box.className = 'ex-fb'; turn(); }));
        return;
      }
      bubble(s.who, s.say);
      if (!s.replies.length) { step++; return turn(); } // closing line
      mix(s.replies, function (r) { return r.ok; }).forEach(function (r) {
        var b = button('ex-opt', r.text, function () {
          if (r.ok) { bubble('You', r.text); fb.note(r.note); step++; turn(); }
          else { b.classList.add('no'); b.disabled = true; if (clean) { clean = false; record(item, false); } fb.note(r.note); }
        });
        opts.appendChild(b);
      });
    }
    turn();
  };

  // free production: the site does not grade it, a person does
  TYPES.produce = function (item, card) {
    card.appendChild(el('p', 'ex-q', item.prompt));
    var area = el('textarea', 'ex-input'); area.rows = 6; area.setAttribute('aria-label', item.prompt);
    area.placeholder = item.placeholder || ''; area.value = state.drafts[item.id] || '';
    area.oninput = function () { state.drafts[item.id] = area.value; save(); };
    card.appendChild(area);
    card.appendChild(el('p', 'ex-hintline', 'Tick what your answer has. A teacher checks whether it is correct.'));
    item.checklist.forEach(function (text) {
      var label = el('label', 'ex-check'), box = el('input'); box.type = 'checkbox';
      label.appendChild(box); label.appendChild(el('span', null, text)); card.appendChild(label);
    });
  };

  // ───────── sets ─────────
  function renderSet(host) {
    var set = BANK.sets[host.dataset.set];
    if (!set) { host.textContent = 'Missing exercise set: ' + host.dataset.set; return; }
    if (set.timed) return renderTimed(host, set);
    var n = set.draw || set.items.length, round = set.ordered ? set.items : draw(set.items, n);
    host.textContent = '';
    round.forEach(function (item, i) {
      var card = el('article', 'ex-card'); card.dataset.id = item.id; card.dataset.type = item.type;
      card.appendChild(el('span', 'ex-num', String(i + 1)));
      TYPES[item.type](item, card);
      host.appendChild(card);
    });
    if (set.items.length > 1) {
      var more = set.items.length > round.length;
      var row = el('div', 'ex-row');
      row.appendChild(button('ex-btn ghost', more ? '↻ New round (' + set.items.length + ' in the bank)' : '↻ Start again', function () {
        round.forEach(function (it) { delete state.drafts[it.id]; }); save(); renderSet(host);
      }));
      host.appendChild(row);
    }
  }

  function renderTimed(host, set) {
    var timer = null;
    host.textContent = '';
    var intro = el('div', 'ex-card');
    intro.appendChild(el('p', 'ex-q', set.intro));
    intro.appendChild(el('p', 'ex-hintline', state.best ? 'Best so far: ' + state.best : 'No record yet.'));
    intro.appendChild(button('ex-btn', 'Start ' + set.timed + ' seconds', start));
    host.appendChild(intro);
    function start() {
      var queue = [], score = 0, end = Date.now() + set.timed * 1000, pool = [];
      (set.from || []).forEach(function (name) { pool = pool.concat(BANK.sets[name].items.filter(function (x) { return x.type === 'choice' && !x.chat && !x.audio && !x.passage; })); });
      host.textContent = '';
      var card = el('article', 'ex-card'), head = el('p', 'ex-clock'), q = el('p', 'ex-q'), opts = el('div', 'ex-opts'), last = el('p', 'ex-hintline');
      card.appendChild(head); card.appendChild(q); card.appendChild(opts); card.appendChild(last); host.appendChild(card);
      function tick() {
        if (!card.isConnected) { clearInterval(timer); return; }
        var left = Math.max(0, Math.round((end - Date.now()) / 1000));
        head.textContent = left + ' s · score ' + score;
        if (!left) finish('Time!');
      }
      function finish(title) {
        clearInterval(timer);
        var record_ = score > state.best;
        if (record_) { state.best = score; save(); }
        renderTimed(host, set);
        host.firstChild.insertBefore(el('p', 'ex-clock', title + ' Score: ' + score + (record_ ? ' — a new record.' : '')), host.firstChild.firstChild);
      }
      function next() {
        if (!queue.length) queue = shuffle(pool);
        var item = queue.pop();
        q.textContent = item.prompt + (item.ask ? ' — ' + item.ask : ''); opts.textContent = '';
        mix(item.options, function (t) { return t === item.answer; }).forEach(function (text) {
          opts.appendChild(button('ex-opt', text, function () {
            if (text === item.answer) { score++; last.textContent = '✓'; } else last.textContent = '✗ ' + item.prompt.replace('___', item.answer);
            tick(); if (Date.now() < end) next();
          }));
        });
      }
      next(); tick(); timer = setInterval(tick, 250);
    }
  }

  // ───────── progress and summary ─────────
  function skills() {
    var out = {};
    Object.keys(BANK.sets).forEach(function (name) {
      (BANK.sets[name].items || []).forEach(function (it) {
        if (it.type === 'produce') return;
        var k = out[it.skill] || (out[it.skill] = { total: 0, ok: 0, missed: 0 });
        var s = state.items[it.id];
        k.total++; if (s) k[s.ok ? 'ok' : 'missed']++;
      });
    });
    return out;
  }
  function progress() {
    var all = skills(), total = 0, done = 0;
    Object.keys(all).forEach(function (k) { total += all[k].total; done += all[k].ok + all[k].missed; });
    [].forEach.call(document.querySelectorAll('[data-ex-progress]'), function (p) {
      p.textContent = done + ' / ' + total + ' tried';
      p.style.setProperty('--p', (total ? done / total * 100 : 0) + '%');
    });
    [].forEach.call(document.querySelectorAll('[data-ex-summary]'), function (host) {
      host.textContent = '';
      Object.keys(all).forEach(function (name) {
        var k = all[name], tried = k.ok + k.missed, row = el('div', 'ex-skill');
        var label = !tried ? 'not started' : k.missed ? k.missed + ' to revise' : tried >= 3 && k.ok / tried === 1 ? 'mastered' : 'going well';
        row.appendChild(el('b', null, BANK.skills[name] || name));
        row.appendChild(el('span', 'ex-tag ' + (k.missed ? 'no' : tried ? 'ok' : ''), label));
        row.appendChild(el('small', null, k.ok + ' right of ' + tried + ' tried'));
        host.appendChild(row);
      });
      var row = el('div', 'ex-row');
      row.appendChild(button('ex-btn ghost', 'Reset my results', function () {
        if (!confirm('Delete your answers for this lesson?')) return;
        state = { items: {}, drafts: {}, best: 0 }; save(); start();
      }));
      host.appendChild(row);
    });
  }

  function start() {
    [].forEach.call(document.querySelectorAll('[data-set]'), renderSet);
    progress();
  }
  start();
})();
