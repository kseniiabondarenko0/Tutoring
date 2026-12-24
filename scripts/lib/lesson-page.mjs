// Renders a parsed lesson.txt into a standalone lesson page.
import { scene } from './scenes.mjs';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b class="hl">$1</b>');
const lines = (b) => b.body.map((l) => l.trim()).filter(Boolean);
const cells = (l) => l.split('|').map((c) => c.trim());
const items = (b) => lines(b).map((l) => l.replace(/^-\s*/, ''));
const paras = (b) => b.body.join('\n').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
export const SKILLS = { grammar: 'Grammar', vocabulary: 'Vocabulary', listening: 'Listening', reading: 'Reading', speaking: 'Speaking', writing: 'Writing' };

const DEFAULT_TITLE = { warmup: 'Warm-up', words: 'Word bank', speak: 'Speak', roles: 'Role play', write: 'Write', homework: 'Homework', teacher: 'Teacher notes', links: 'More practice', timed: '60-second round', quiz: 'Practice', dialogue: 'Dialogue', listen: 'Listen', reading: 'Read', taboo: 'Don’t say it', model: 'Model text', scenario: 'What would you say?' };

const voices = (b) => {
  const names = [];
  return lines(b).map((l) => {
    const m = l.match(/^([^:]{1,30}):\s*(.*)$/);
    if (!m) return { who: '', say: l, v: 0 };
    if (!names.includes(m[1])) names.push(m[1]);
    return { who: m[1], say: m[2], v: names.indexOf(m[1]) };
  });
};

const R = {
  warmup: (b) => `<div class="talk-cards">${items(b).map((l) => { const [q, help] = cells(l); return `<button type="button" class="talk-card"><span>${rich(q)}</span>${help ? `<em>${rich(help)}</em>` : ''}</button>`; }).join('')}</div><p class="hint">Tap a card for a way to start the answer.</p>`,
  text: (b) => paras(b).map((p) => `<p>${rich(p).replace(/\n/g, '<br>')}</p>`).join(''),
  rule: (b) => `<div class="rules">${lines(b).map((l) => { const [t, form, ex, note] = cells(l); return `<article class="rule"><h3>${rich(t)}</h3>${form ? `<p class="form">${rich(form)}</p>` : ''}${ex ? `<ul>${ex.split(';').map((e) => `<li>${rich(e.trim())}</li>`).join('')}</ul>` : ''}${note ? `<p class="note">${rich(note)}</p>` : ''}</article>`; }).join('')}</div>`,
  table: (b) => { const [h, ...rows] = lines(b).map(cells); return `<div class="scroll"><table><thead><tr>${h.map((c) => `<th>${rich(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${rich(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; },
  words: (b) => `<div class="word-tools"><button type="button" class="btn" data-words="hide">Hide meanings</button><button type="button" class="btn" data-words="cards">Flashcards</button></div><div class="words">${b.rows.map(([w, mean, ex]) => `<div class="word"><button type="button" class="say" data-say="${esc(w)}" aria-label="Say ${esc(w)}">▶</button><b>${esc(w)}</b><span class="mean">${esc(mean)}</span>${ex ? `<i>${rich(ex)}</i>` : ''}</div>`).join('')}</div>`,
  dialogue: (b) => `${player(b, false)}<div class="script">${voices(b).map((x) => `<p class="turn v${x.v % 2}"><b>${esc(x.who)}</b><button type="button" class="line" data-say="${esc(x.say)}" data-voice="${x.v}">${rich(x.say)}</button></p>`).join('')}</div><p class="hint">Tap a line to hear it. Then read it in pairs.</p>`,
  listen: (b) => `${player(b, true)}<div class="script" hidden>${voices(b).map((x) => `<p class="turn v${x.v % 2}">${x.who ? `<b>${esc(x.who)}</b>` : ''}<button type="button" class="line" data-say="${esc(x.say)}" data-voice="${x.v}">${rich(x.say)}</button></p>`).join('')}</div>`,
  reading: (b) => `<div class="passage">${paras(b).map((p) => `<p>${rich(p)}</p>`).join('')}</div>`,
  model: (b) => `<div class="passage model">${paras(b).map((p) => `<p>${rich(p).replace(/\n/g, '<br>')}</p>`).join('')}</div>`,
  speak: (b) => `<ol class="tasks">${items(b).map((l) => `<li>${rich(l)}</li>`).join('')}</ol>${timer(180)}`,
  roles: (b) => `<div class="roles">${lines(b).map((l) => { const m = l.match(/^([^:]{1,30}):\s*(.*)$/); return `<details class="role"><summary>${esc(m ? m[1] : 'Card')}</summary><p>${rich(m ? m[2] : l)}</p></details>`; }).join('')}</div><p class="hint">Each student opens only their own card.</p>${timer(300)}`,
  taboo: (b) => `<div class="taboo">${lines(b).map((l) => { const [w, no] = cells(l); return `<details class="role"><summary>${esc(w)}</summary><p>Don’t say: <b>${esc(no)}</b></p></details>`; }).join('')}</div>${timer(60)}`,
  homework: (b) => `<ul class="hw">${items(b).map((l) => `<li>${rich(l)}</li>`).join('')}</ul>`,
  teacher: (b) => `<ul class="hw">${items(b).map((l) => `<li>${rich(l)}</li>`).join('')}</ul>`,
  links: (b) => `<div class="links">${lines(b).map((l) => { const [label, url] = cells(l); return `<a href="${esc(url)}" target="_blank" rel="noopener"><b>${esc(label)}</b><span>${esc(new URL(url).hostname.replace(/^www\./, ''))} ↗</span></a>`; }).join('')}</div>`,
  quiz: (b) => `<div data-set="${b.set}"></div>`,
  scenario: (b) => `<div data-set="${b.set}"></div>`,
  write: (b) => `<div data-set="${b.set}"></div>`,
  timed: (b) => `<div data-set="${b.set}"></div>`,
};
const timer = (s) => `<div class="timer" data-sec="${s}"></div>`;
const player = (b, hidden) => `<div class="player"><button type="button" class="btn primary" data-play="1">▶ Play</button><button type="button" class="btn" data-play="0.7">Slower</button><button type="button" class="btn" data-play="stop">Stop</button>${hidden ? '<button type="button" class="btn" data-script>Show script</button>' : ''}<span class="hint">Computer voice.</span></div>`;

// paper version: every question once, key on its own page (printed only in teacher view)
function worksheet(blocks, bank) {
  const out = [], key = [];
  let n = 0;
  for (const b of blocks) {
    const set = b.set && bank.sets[b.set];
    if (!set || !set.items.length || b.type === 'scenario') continue;
    out.push(`<h3>${esc(b.title || DEFAULT_TITLE[b.type])}</h3>`);
    for (const it of set.items) {
      const num = ++n;
      let q = '', a = '';
      if (it.type === 'choice') { q = `${rich(it.prompt)}<br>${[...it.options].sort().map((o) => `☐ ${esc(o)}`).join(' &nbsp; ')}`; a = it.answer; }
      else if (it.type === 'gap') { q = rich(it.prompt); a = it.answers[0]; }
      else if (it.type === 'order') { q = `${rich(it.prompt)}<br>${[...it.words].sort((x, y) => x.localeCompare(y)).map(esc).join(' / ')}<br><span class="blank"></span>`; a = it.words.join(' '); }
      else if (it.type === 'spot') { q = `Correct the mistake: ${esc(it.sentence)}<br><span class="blank"></span>`; a = `${it.wrong.map((i) => it.sentence.split(' ')[i]).join(' ')} → ${it.fix[0]}`; }
      else if (it.type === 'match') { const right = it.pairs.map((p) => p[1]).sort(); q = `${rich(it.prompt)}<br>${it.pairs.map((p, i) => `${i + 1}. ${esc(p[0])} ___`).join('<br>')}<br>${right.map((r, i) => `${'abcdefgh'[i]}) ${esc(r)}`).join(' &nbsp; ')}`; a = it.pairs.map((p, i) => `${i + 1}${'abcdefgh'[right.indexOf(p[1])]}`).join(' '); }
      else if (it.type === 'sort') { q = `${rich(it.prompt)} (${it.columns.map(esc).join(' / ')})<br>${it.cards.map((c) => `${esc(c.text)} ____`).join('<br>')}`; a = it.cards.map((c) => `${c.text} — ${it.columns[c.column]}`).join('; '); }
      else if (it.type === 'produce') { q = `${rich(it.prompt)}<br><span class="blank"></span><span class="blank"></span><span class="blank"></span><span class="blank"></span>`; a = 'Open answer'; }
      out.push(`<p><b>${num}.</b> ${q}</p>`);
      key.push(`<li value="${num}">${esc(a)}</li>`);
    }
  }
  return n ? `<section class="worksheet">${out.join('')}<div class="teacher-only key"><h3>Answer key</h3><ol>${key.join('')}</ol></div></section>` : '';
}

export function lessonPage(l, parsed) {
  const { blocks, bank } = parsed;
  const sections = blocks.map((b, i) => {
    if (!R[b.type]) return null;
    const title = b.title || DEFAULT_TITLE[b.type] || '';
    const cls = `blk blk-${b.type}${b.type === 'teacher' ? ' teacher-only' : ''}`;
    return { id: `p${i + 1}`, title, cls, html: R[b.type](b), teacher: b.type === 'teacher' };
  }).filter(Boolean);
  const graded = Object.values(bank.sets).filter((s) => s.items.some((i) => i.type !== 'produce')).length;
  if (graded > 1) sections.push({ id: 'progress', title: 'How did it go?', cls: 'blk blk-summary', html: '<div data-ex-summary></div>' });
  const nav = sections.filter((s) => !s.teacher);
  const goals = (l.goals || '').split(';').map((g) => g.trim()).filter(Boolean);
  const hasBank = Object.keys(bank.sets).length > 0;
  return `<!doctype html>
<html lang="en" data-level="${esc(l.level)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(l.title)}</title>
<script>(function(){try{var d=document.documentElement,t=JSON.parse(localStorage.getItem('tutoring:v1:theme'));if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}d.setAttribute('data-theme',t);if(JSON.parse(localStorage.getItem('tutoring:v1:teacher')))d.setAttribute('data-teacher','on')}catch(e){}})()</script>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;1,9..144,400&family=Inter:wght@400;500;600;700&display=swap">
<link rel="stylesheet" href="../../assets/tokens.css">
<link rel="stylesheet" href="../../assets/lesson.css">
<link rel="stylesheet" href="../../assets/exercises/engine.css">
</head>
<body class="lesson skill-${esc(l.skill)}">
<nav class="stages" aria-label="Lesson stages"><div>${nav.map((s, i) => `<a href="#${s.id}"><i>${i + 1}</i>${esc(s.title)}</a>`).join('')}</div></nav>
<header class="hero">
<div class="hero-text"><p class="eyebrow"><span class="lv">${esc(l.levelLabel || l.level)}</span>${esc(SKILLS[l.skill] || '')}${l.minutes ? ` · ${l.minutes} min` : ''}</p>
<h1>${esc(l.title)}</h1><p class="lead">${esc(l.description)}</p>
${goals.length ? `<ul class="goals">${goals.map((g) => `<li>${rich(g)}</li>`).join('')}</ul>` : ''}</div>
<div class="art">${scene(l.scene)}</div>
</header>
<main>
${sections.map((s) => `<section class="${s.cls}" id="${s.id}"><h2><i>${s.teacher ? '★' : nav.indexOf(s) + 1}</i>${esc(s.title)}</h2>${s.html}</section>`).join('\n')}
</main>
${worksheet(blocks, bank)}
${hasBank ? `<script>window.TUTORING_EXERCISES=${JSON.stringify(bank).replace(/</g, '\\u003c')};</script>\n<script src="../../assets/exercises/engine.js"></script>` : ''}
<script src="../../assets/lesson.js"></script>
<script src="../../assets/lesson-bridge.js"></script>
</body>
</html>
`;
}
