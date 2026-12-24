/* Behaviour shared by lesson.txt lessons: voice, word banks, cards, timers, stage bar. */
(function () {
  'use strict';
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var synth = window.speechSynthesis;

  function voiceFor(i) {
    var list = synth.getVoices().filter(function (v) { return /^en([-_]|$)/i.test(v.lang); });
    return list.length ? list[i % list.length] : null;
  }
  function utter(text, v, rate) {
    var u = new SpeechSynthesisUtterance(text.replace(/\*\*/g, ''));
    u.lang = 'en-GB'; u.rate = rate || 0.95; u.pitch = v % 2 ? 0.85 : 1.1;
    var voice = voiceFor(v); if (voice) u.voice = voice;
    return u;
  }
  function say(text, v, rate) { if (!synth) return; synth.cancel(); synth.speak(utter(text, v || 0, rate)); }

  document.addEventListener('click', function (e) {
    var t = e.target.closest('button, .mean');
    if (!t) return;
    if (t.classList.contains('talk-card')) t.classList.toggle('open');
    else if (t.dataset.say != null) say(t.dataset.say, +t.dataset.voice || 0);
    else if (t.dataset.play) play(t.closest('.blk'), t.dataset.play);
    else if (t.hasAttribute('data-script')) {
      var s = t.closest('.blk').querySelector('.script');
      s.hidden = !s.hidden; t.textContent = s.hidden ? 'Show script' : 'Hide script';
    } else if (t.dataset.words === 'hide') {
      var w = t.closest('.blk').querySelector('.words');
      w.classList.toggle('hidden'); $$('.mean', w).forEach(function (m) { m.classList.remove('show'); });
      t.textContent = w.classList.contains('hidden') ? 'Show meanings' : 'Hide meanings';
    } else if (t.dataset.words === 'cards') flashcards(t.closest('.blk'));
    else if (t.classList.contains('mean')) t.classList.toggle('show');
  });

  function play(blk, how) {
    if (!synth) { var s = blk.querySelector('.script'); if (s) s.hidden = false; return; }
    synth.cancel();
    $$('.line', blk).forEach(function (l) { l.classList.remove('on'); });
    if (how === 'stop') return;
    $$('.line', blk).forEach(function (line) {
      var u = utter(line.dataset.say, +line.dataset.voice, +how === 1 ? 0.95 : 0.7);
      u.onstart = function () { line.classList.add('on'); };
      u.onend = u.onerror = function () { line.classList.remove('on'); };
      synth.speak(u);
    });
  }

  function flashcards(blk) {
    var cards = $$('.word', blk).map(function (w) { var ex = w.querySelector('i'); return { w: w.querySelector('b').textContent, m: w.querySelector('.mean').textContent, ex: ex ? ex.textContent : '' }; });
    cards.sort(function () { return Math.random() - 0.5; });
    var box = document.createElement('div'); box.className = 'flash'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Flashcards');
    box.innerHTML = '<p class="hint"></p><button type="button" class="face"></button><div class="row"><button type="button" class="btn" data-a="again">Again</button><button type="button" class="btn primary" data-a="know">I know it</button><button type="button" class="btn" data-a="close">Close</button></div>';
    document.body.appendChild(box);
    var face = box.querySelector('.face'), info = box.querySelector('.hint'), flipped = false, total = cards.length;
    function show() {
      var c = cards[0];
      info.textContent = c ? (total - cards.length) + ' of ' + total + ' learned · tap the card to turn it' : 'All ' + total + ' done.';
      face.textContent = c ? (flipped ? c.m : c.w) : '✓';
      if (c && flipped && c.ex) { var s = document.createElement('small'); s.textContent = c.ex; face.appendChild(s); }
    }
    face.onclick = function () { if (!cards.length) return; flipped = !flipped; show(); };
    box.addEventListener('click', function (e) {
      var a = e.target.dataset && e.target.dataset.a;
      if (a === 'close') box.remove();
      else if (a && cards.length) { var c = cards.shift(); if (a === 'again') cards.push(c); flipped = false; show(); }
    });
    box.addEventListener('keydown', function (e) { if (e.key === 'Escape') box.remove(); });
    show(); face.focus();
  }

  $$('.timer[data-sec]').forEach(function (t) {
    var total = +t.dataset.sec, left = total, iv = null;
    t.innerHTML = '<span class="t"></span><button type="button" class="btn">Start</button><button type="button" class="btn">Reset</button>';
    var out = t.querySelector('.t'), go = t.querySelectorAll('button')[0], rs = t.querySelectorAll('button')[1];
    function show() { out.textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'); t.classList.toggle('done', !left); }
    function stop() { clearInterval(iv); iv = null; go.textContent = 'Start'; }
    go.onclick = function () {
      if (iv) return stop();
      if (!left) left = total;
      go.textContent = 'Pause';
      iv = setInterval(function () { left--; show(); if (!left) stop(); }, 1000);
    };
    rs.onclick = function () { stop(); left = total; show(); };
    show();
  });

  var links = $$('.stages a'), ticking = false;
  function mark() {
    ticking = false;
    var on = null;
    links.forEach(function (a) { var s = document.getElementById(a.hash.slice(1)); if (s && s.getBoundingClientRect().top < 140) on = a; });
    links.forEach(function (a) { a.classList.toggle('on', a === on); });
  }
  addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(mark); } }, { passive: true });
  addEventListener('beforeunload', function () { if (synth) synth.cancel(); });
})();
