// Parser for lesson.txt, the plain-text lesson format (see docs/LESSON-FORMAT.md).
// parseLesson(text) → { meta, blocks, bank, words }

const lines = (body) => body.map((l) => l.trim()).filter(Boolean);
const cells = (line) => line.split('|').map((c) => c.trim());
const parts = (line) => line.split('::').map((c) => c.trim());

export function parseLesson(text, id) {
  const meta = {}, blocks = [];
  let block = null;
  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const head = raw.match(/^@([a-z]+)\s*(.*)$/);
    if (head) { block = { type: head[1], title: head[2].trim(), body: [] }; blocks.push(block); continue; }
    if (block) { block.body.push(raw); continue; }
    const m = raw.match(/^([a-z]+):\s*(.*)$/);
    if (m) meta[m[1]] = m[2].trim();
  }

  const bank = { lesson: id, skills: {}, sets: {} };
  const words = [];
  const errors = [];
  let sets = 0;

  function addSet(b, items, extra = {}) {
    const name = 's' + ++sets;
    bank.skills[name] = b.title || 'Practice';
    items.forEach((it, i) => { it.id = `${name}-${i + 1}`; it.skill = name; it.level = 2; });
    bank.sets[name] = { items, ...extra };
    b.set = name;
  }

  for (const b of blocks) {
    const L = lines(b.body);
    if (b.type === 'words') { b.rows = L.map(cells); words.push(...b.rows); }
    else if (b.type === 'quiz') {
      // questions about a text or a recording follow its order
      const before = blocks[blocks.indexOf(b) - 1];
      const ordered = /\bordered\b/.test(b.title) || ['listen', 'reading'].includes(before?.type);
      b.title = b.title.replace(/\s*\bordered\b/, '');
      addSet(b, quizItems(L, errors), ordered ? { ordered: true } : {});
    } else if (b.type === 'scenario') {
      const item = { type: 'scenario', setup: '', steps: [], why: '' };
      for (const line of L) {
        let m;
        if ((m = line.match(/^setup:\s*(.*)/))) item.setup = m[1];
        else if ((m = line.match(/^!\s*(.*)/))) item.why = m[1];
        else if ((m = line.match(/^([+-])\s*(.*)/))) { const [t, note] = cells(m[2]); item.steps.at(-1)?.replies.push({ text: t, ok: m[1] === '+', note: note || '' }); }
        else if ((m = line.match(/^([^:]{1,24}):\s*(.*)/))) item.steps.push({ who: m[1], say: m[2], replies: [] });
        else errors.push(`scenario: cannot read "${line}"`);
      }
      if (item.steps.some((s, i) => !(i && i === item.steps.length - 1 && !s.replies.length) && s.replies.filter((r) => r.ok).length !== 1)) errors.push(`scenario "${b.title}": every turn needs exactly one + reply`);
      addSet(b, [item]);
    } else if (b.type === 'write') {
      const prompt = L.filter((l) => !l.startsWith('- ')).join(' ');
      const checklist = L.filter((l) => l.startsWith('- ')).map((l) => l.slice(2));
      addSet(b, [{ type: 'produce', prompt, checklist }]);
    }
  }
  const timed = blocks.find((b) => b.type === 'timed');
  if (timed) {
    bank.sets.timed = { timed: 60, intro: 'How many can you get right in one minute?', from: blocks.filter((b) => b.type === 'quiz').map((b) => b.set), items: [] };
    timed.set = 'timed';
  }
  return { meta, blocks, bank, words, errors };
}

function quizItems(L, errors) {
  const items = [];
  let q = null;
  for (const line of L) {
    const mark = line[0], rest = line.slice(1).trim();
    if (mark === '?') { q = { type: 'choice', prompt: rest, options: [], answer: '', notes: {}, why: '' }; items.push(q); }
    else if (mark === '+' && q) { q.answer = rest; q.options.push(rest); }
    else if (mark === '-' && q) { const [t, note] = cells(rest); q.options.push(t); if (note) q.notes[t] = note; }
    else if (mark === '!' && q) q.why = rest;
    else if (mark === '=') {
      const [prompt, ans, why, hint] = parts(rest);
      items.push({ type: 'gap', prompt, answers: (ans || '').split(';').map((s) => s.trim()).filter(Boolean), why, hint: hint || 'Check the form again: subject, tense and spelling.' });
      q = null;
    } else if (mark === '~') {
      const [prompt, sentence, why, also] = parts(rest);
      items.push({ type: 'order', prompt, words: (sentence || '').replace(/[.?!]+$/, '').split(/\s+/).map((w) => w.replace(/_/g, ' ')), why, also: also ? also.split(';').map((s) => s.trim()) : undefined, hint: 'Find the subject and the verb first.' });
      q = null;
    } else if (mark === '^') {
      // ^ She *go* to work. :: goes :: why
      const [sentence, fix, why] = parts(rest);
      const tokens = sentence.split(' ');
      const wrong = [];
      let open = false;
      tokens.forEach((t, i) => { if (t.startsWith('*')) open = true; if (open) wrong.push(i); if (/\*[.,!?]?$/.test(t)) open = false; });
      if (!wrong.length) errors.push(`mark the mistake with *stars*: "${line}"`);
      items.push({ type: 'spot', sentence: tokens.join(' ').replace(/\*/g, ''), wrong, fix: (fix || '').split(';').map((s) => s.trim()).filter(Boolean), why });
      q = null;
    } else if (mark === '&') {
      const [prompt, pairs, why] = parts(rest);
      items.push({ type: 'match', prompt, pairs: (pairs || '').split('|').map((p) => p.split('=').map((s) => s.trim())), why });
      q = null;
    } else if (mark === '%') {
      const [prompt, cols, cards, why] = parts(rest);
      const columns = (cols || '').split('/').map((s) => s.trim());
      items.push({ type: 'sort', prompt, columns, why, cards: (cards || '').split('|').map((c) => { const [t, n] = c.split('>').map((s) => s.trim()); return { text: t, column: Number(n) - 1, why: `It goes under “${columns[Number(n) - 1]}”.` }; }) });
      q = null;
    } else errors.push(`quiz: cannot read "${line}"`);
  }
  return items;
}
