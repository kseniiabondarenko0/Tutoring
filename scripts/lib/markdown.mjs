// Minimal, dependency-free Markdown → HTML converter.
// Supports what the lesson notes use: headings, paragraphs, bold/italic/strike/code,
// links, ordered/unordered/task lists with nesting, blockquotes, tables, code fences, hr.

export function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function inline(raw) {
  let s = esc(raw);
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  const lits = [];
  s = s.replace(/\\([\\`*_{}\[\]()#+\-.!|~])/g, (_, c) => { lits.push(c); return `\u0001${lits.length - 1}\u0001`; });
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${t}</a>`);
  s = s.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*\w])\*(?![\s*])(.+?)(?<![\s*])\*(?!\*)/g, '$1<em>$2</em>');
  s = s.replace(/~~(.+?)~~/g, '<del>$1</del>');
  s = s.replace(/\u0001(\d+)\u0001/g, (_, i) => esc(lits[+i]));
  s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[+i]}</code>`);
  return s;
}

const indentOf = (l) => /^\s*/.exec(l)[0].replace(/\t/g, '    ').length;
const LIST_RE = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const isBlockStart = (l) =>
  /^#{1,6}\s/.test(l) || /^```/.test(l) || /^>\s?/.test(l) || LIST_RE.test(l) ||
  /^(-{3,}|\*{3,}|_{3,})\s*$/.test(l) || /^\|.*\|\s*$/.test(l);

function splitRow(line) {
  let t = line.trim();
  if (t.startsWith('|')) t = t.slice(1);
  if (t.endsWith('|') && !t.endsWith('\\|')) t = t.slice(0, -1);
  const cells = [];
  let cur = '';
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '\\' && t[i + 1] === '|') { cur += '|'; i++; }
    else if (t[i] === '|') { cells.push(cur); cur = ''; }
    else cur += t[i];
  }
  cells.push(cur);
  return cells.map((c) => c.trim());
}

// Returns an array of {type, level?, html, text}
export function parseBlocks(lines) {
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }

    let m;
    if ((m = /^```(\w*)\s*$/.exec(l))) {
      const buf = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) buf.push(lines[i++]);
      i++;
      out.push({ type: 'code', html: `<pre><code>${esc(buf.join('\n'))}</code></pre>`, text: buf.join(' ') });
      continue;
    }
    if ((m = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(l))) {
      const level = m[1].length;
      out.push({ type: 'heading', level, raw: m[2], html: inline(m[2]), text: m[2] });
      i++;
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(l)) { out.push({ type: 'hr', html: '<hr>', text: '' }); i++; continue; }

    if (/^\|.*\|\s*$/.test(l) && i + 1 < lines.length && /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(lines[i + 1])) {
      const head = splitRow(l);
      i += 2;
      const rows = [];
      while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) rows.push(splitRow(lines[i++]));
      const th = head.map((c) => `<th>${inline(c)}</th>`).join('');
      const body = rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('');
      out.push({
        type: 'table',
        html: `<div class="table-wrap"><table><thead><tr>${th}</tr></thead><tbody>${body}</tbody></table></div>`,
        text: [head, ...rows].map((r) => r.join(' ')).join(' '),
      });
      continue;
    }
    if (/^>\s?/.test(l)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      const inner = renderBlocks(parseBlocks(buf));
      out.push({ type: 'quote', html: `<blockquote>${inner.html}</blockquote>`, text: inner.text });
      continue;
    }
    if (LIST_RE.test(l)) {
      const res = parseList(lines, i);
      i = res.next;
      out.push({ type: 'list', html: res.html, text: res.text });
      continue;
    }
    // paragraph
    const buf = [l];
    i++;
    while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) buf.push(lines[i++]);
    const html = buf
      .map((x, k) => (k < buf.length - 1 ? (/(\s{2,}|\\)$/.test(x) ? x.replace(/\\$/, '').trimEnd() + '\u0002' : x.trim() + ' ') : x.trim()))
      .join('');
    out.push({ type: 'p', html: `<p>${inline(html).replace(/\u0002/g, '<br>')}</p>`, text: buf.join(' ') });
  }
  return out;
}

function parseList(lines, start) {
  const first = LIST_RE.exec(lines[start]);
  const base = indentOf(lines[start]);
  const ordered = /\d/.test(first[2]);
  const items = [];
  let i = start;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) {
      // blank line: continue only if the next non-blank line still belongs to this list
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      if (j < lines.length && (indentOf(lines[j]) > base || (LIST_RE.test(lines[j]) && indentOf(lines[j]) === base && /\d/.test(LIST_RE.exec(lines[j])[2]) === ordered))) { i = j; continue; }
      break;
    }
    const m = LIST_RE.exec(l);
    const ind = indentOf(l);
    if (m && ind === base) {
      if (/\d/.test(m[2]) !== ordered) break;
      items.push({ first: m[3], rest: [] });
      i++;
      continue;
    }
    if (ind > base && items.length) {
      items[items.length - 1].rest.push(l);
      i++;
      continue;
    }
    break; // dedent or unrelated line
  }
  let text = '';
  const lis = items.map((it) => {
    let cls = '';
    let firstText = it.first;
    let m;
    if ((m = /^\[( |x|X)\]\s+(.*)$/.exec(firstText))) {
      cls = ' class="task"';
      const done = m[1] !== ' ';
      firstText = `<input type="checkbox" disabled${done ? ' checked' : ''}> ` + inline(m[2]);
    } else firstText = inline(firstText);
    const minInd = Math.min(...it.rest.filter((x) => x.trim()).map(indentOf), Infinity);
    const nested = it.rest.length ? renderBlocks(parseBlocks(it.rest.map((x) => (x.trim() ? x.replace(/\t/g, '    ').slice(minInd) : '')))) : { html: '', text: '' };
    text += ' ' + it.first + ' ' + nested.text;
    return `<li${cls}>${firstText}${nested.html}</li>`;
  });
  const tag = ordered ? 'ol' : 'ul';
  const startAttr = ordered && /^\d+/.test(first[2]) && +first[2].match(/\d+/)[0] !== 1 ? ` start="${first[2].match(/\d+/)[0]}"` : '';
  return { html: `<${tag}${startAttr}>${lis.join('')}</${tag}>`, text, next: i };
}

function renderBlocks(blocks) {
  return { html: blocks.map((b) => b.html).join('\n'), text: blocks.map((b) => b.text).join(' ') };
}

const KEY_RE = /(ключ|answer\s*key|answers?\b.*(teacher|only)|відповіді для|ключі|teacher\s+answer)/i;
const slugify = (s) => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'section';

/**
 * Convert Markdown into body HTML.
 * - first H1 is returned separately as `title`
 * - sections whose heading marks an answer key are wrapped in a collapsed <details class="teacher-only">
 * - a table of contents is produced for long documents
 */
export function markdownToDoc(md) {
  const lines = md.replace(/\r/g, '').split('\n');
  const blocks = parseBlocks(lines);
  let title = '';
  if (blocks[0] && blocks[0].type === 'heading' && blocks[0].level === 1) title = blocks.shift().text;
  // drop the "Date · @Author" byline exported from Docs
  if (blocks[0] && blocks[0].type === 'p' && /^[A-Z][a-z]{2} \d{1,2}, \d{4} · @/.test(blocks[0].text)) blocks.shift();

  const used = new Map();
  const toc = [];
  const html = [];
  const text = [];
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.type === 'heading') {
      let id = slugify(b.raw);
      const n = used.get(id) || 0;
      used.set(id, n + 1);
      if (n) id += '-' + (n + 1);
      if (b.level === 2) toc.push({ id, title: b.text.replace(/\*+/g, '') });
      if (KEY_RE.test(b.text) && b.level >= 2) {
        // collect section body until next heading of same or higher level
        const body = [];
        let j = i + 1;
        while (j < blocks.length && !(blocks[j].type === 'heading' && blocks[j].level <= b.level)) body.push(blocks[j++]);
        html.push(`<details class="teacher-only" id="${id}"><summary>${b.html}</summary>\n${body.map((x) => x.html).join('\n')}\n</details>`);
        text.push(b.text, ...body.map((x) => x.text));
        i = j - 1;
        continue;
      }
      html.push(`<h${b.level} id="${id}">${b.html}</h${b.level}>`);
      text.push(b.text);
      continue;
    }
    html.push(b.html);
    text.push(b.text);
  }
  return { title, html: html.join('\n'), toc, text: text.join(' ').replace(/[*_`\\]/g, '').replace(/\s+/g, ' ').trim() };
}
