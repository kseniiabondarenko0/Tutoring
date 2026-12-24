#!/usr/bin/env node
// Tutoring build: scans content/, validates metadata, renders Markdown lessons,
// generates the lesson registry + search index, and assembles the static site in dist/.
//
//   node scripts/build.mjs            → build into dist/
//   node scripts/build.mjs --out x    → build into x/
//   node scripts/build.mjs --check    → validate only (no output)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { markdownToDoc, esc } from './lib/markdown.mjs';
import { checkBank, bankText } from './lib/exercises.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const CHECK_ONLY = args.includes('--check');
const outIdx = args.indexOf('--out');
const OUT = path.resolve(ROOT, outIdx >= 0 ? args[outIdx + 1] : 'dist');
const CONTENT = path.join(ROOT, 'content');
const SRC = path.join(ROOT, 'src');

const TYPES = ['lesson', 'notes', 'homework', 'reference'];
const AUDIENCES = ['student', 'teacher'];
const LEVEL_ORDER = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const ID_RE = /^[a-z0-9][a-z0-9-]*$/;

const errors = [];
const warnings = [];
const err = (m) => errors.push(m);
const warn = (m) => warnings.push(m);

const readJson = (file, fallback = null) => {
  if (!fs.existsSync(file)) return fallback;
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { err(`${rel(file)}: invalid JSON (${e.message})`); return fallback; }
};
const rel = (p) => path.relative(ROOT, p);
const titleCase = (s) => s.replace(/[-_]+/g, ' ').replace(/\b\p{L}/gu, (c) => c.toUpperCase());
const dirs = (p) => fs.readdirSync(p, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('_') && !d.name.startsWith('.')).map((d) => d.name).sort();

function stripHtml(html) {
  return html
    .replace(/<(script|style|svg|noscript)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/\s+/g, ' ').trim();
}

function copyDir(from, to, filter = () => true) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (!filter(a, e)) continue;
    if (e.isDirectory()) copyDir(a, b, filter); else fs.copyFileSync(a, b);
  }
}

// ───────────────────────────── scan ─────────────────────────────
if (!fs.existsSync(CONTENT)) { console.error('content/ not found'); process.exit(1); }

const subjects = [];
const lessons = [];
const seen = new Map();

for (const sid of dirs(CONTENT)) {
  const sdir = path.join(CONTENT, sid);
  const sm = readJson(path.join(sdir, '_meta.json'), {});
  if (!ID_RE.test(sid)) err(`${rel(sdir)}: subject folder must match ${ID_RE}`);
  const subject = {
    id: sid, title: sm.title || titleCase(sid), description: sm.description || '',
    color: sm.color || '#3b5bdb', icon: sm.icon || sid.slice(0, 2).toUpperCase(), order: sm.order ?? 100, topics: [],
  };
  for (const tid of dirs(sdir)) {
    const tdir = path.join(sdir, tid);
    const tm = readJson(path.join(tdir, '_meta.json'), {});
    if (!ID_RE.test(tid)) err(`${rel(tdir)}: topic folder must match ${ID_RE}`);
    subject.topics.push({ id: tid, title: tm.title || titleCase(tid), description: tm.description || '', order: tm.order ?? 100 });
    for (const lid of dirs(tdir)) {
      const ldir = path.join(tdir, lid);
      const file = path.join(ldir, 'lesson.json');
      if (!fs.existsSync(file)) { err(`${rel(ldir)}: missing lesson.json`); continue; }
      const m = readJson(file, {});
      if (!ID_RE.test(lid)) err(`${rel(ldir)}: lesson folder (the stable ID) must match ${ID_RE}`);
      if (seen.has(lid)) err(`${rel(ldir)}: duplicate lesson id "${lid}" (also in ${seen.get(lid)})`);
      seen.set(lid, rel(ldir));
      for (const k of ['title', 'description']) if (!m[k] || typeof m[k] !== 'string') err(`${rel(file)}: "${k}" is required`);
      const entry = m.entry || (fs.existsSync(path.join(ldir, 'content.md')) ? 'content.md' : 'index.html');
      if (!fs.existsSync(path.join(ldir, entry))) err(`${rel(ldir)}: entry file "${entry}" not found`);
      const type = m.type || 'lesson';
      if (!TYPES.includes(type)) err(`${rel(file)}: "type" must be one of ${TYPES.join(', ')}`);
      const audience = m.audience || 'student';
      if (!AUDIENCES.includes(audience)) err(`${rel(file)}: "audience" must be one of ${AUDIENCES.join(', ')}`);
      let added = m.added;
      if (!added) { added = fs.statSync(file).mtime.toISOString().slice(0, 10); warn(`${rel(file)}: no "added" date, using ${added} (set it explicitly to keep it stable)`); }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(added)) err(`${rel(file)}: "added" must be YYYY-MM-DD`);
      const level = m.level || '';
      if (level && !LEVEL_ORDER.includes(level) && !m.levelLabel) warn(`${rel(file)}: level "${level}" is not a CEFR code (A1–C2)`);
      lessons.push({
        id: lid, subject: sid, topic: tid, dir: ldir, entry,
        title: m.title, description: m.description, type, audience, level, levelLabel: m.levelLabel || level,
        lang: m.lang || '', tags: Array.isArray(m.tags) ? m.tags : [], series: m.series || '',
        exercises: !!m.exercises, order: m.order ?? 100, added,
      });
    }
  }
  subject.topics.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  subjects.push(subject);
}
subjects.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));

// stable ordering used for prev/next: subject → topic → order → title
const sIdx = Object.fromEntries(subjects.map((s, i) => [s.id, i]));
const tIdx = {};
subjects.forEach((s) => s.topics.forEach((t, i) => (tIdx[s.id + '/' + t.id] = i)));
lessons.sort((a, b) => sIdx[a.subject] - sIdx[b.subject] || tIdx[a.subject + '/' + a.topic] - tIdx[b.subject + '/' + b.topic] || a.order - b.order || a.title.localeCompare(b.title));
lessons.forEach((l, i) => {
  const prev = lessons[i - 1], next = lessons[i + 1];
  l.prev = prev && prev.subject === l.subject ? prev.id : null;
  l.next = next && next.subject === l.subject ? next.id : null;
});

// ───────────────────────────── render ─────────────────────────────
// exercise banks: exercises.json next to a lesson, checked here and shipped as exercises.js
const banks = new Map();
for (const l of lessons) {
  const file = path.join(l.dir, 'exercises.json');
  const bank = readJson(file);
  if (!bank) continue;
  checkBank(bank, l.id).forEach((m) => err(`${rel(file)}: ${m}`));
  banks.set(l.id, bank);
}

const searchIndex = {};
const rendered = new Map(); // id → html (for md lessons)

for (const l of lessons) {
  const entryPath = path.join(l.dir, l.entry);
  if (!fs.existsSync(entryPath)) continue;
  const raw = fs.readFileSync(entryPath, 'utf8');
  const subj = subjects.find((s) => s.id === l.subject);
  const topic = subj.topics.find((t) => t.id === l.topic);
  if (l.entry.endsWith('.md')) {
    const doc = markdownToDoc(raw);
    const tocHtml = doc.toc.length >= 4
      ? `<details class="toc"><summary>Содержание</summary><ol>${doc.toc.map((t) => `<li><a href="#${t.id}">${esc(t.title)}</a></li>`).join('')}</ol></details>`
      : '';
    const metaBits = [subj.title, topic.title, l.levelLabel].filter(Boolean).map(esc).join(' · ');
    rendered.set(l.id, `<!doctype html>
<html lang="${esc(l.lang || 'en')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(l.title)}</title>
<script>(function(){try{var t=JSON.parse(localStorage.getItem('tutoring:v1:theme'));if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.setAttribute('data-theme',t)}catch(e){}})()</script>
<link rel="stylesheet" href="../../assets/lesson-doc.css">
</head>
<body class="doc">
<article class="doc-article">
<header class="doc-head"><p class="eyebrow">${metaBits}</p><h1>${esc(doc.title || l.title)}</h1></header>
${tocHtml}
${doc.html}
</article>
<script src="../../assets/lesson-bridge.js"></script>
</body>
</html>
`);
    searchIndex[l.id] = doc.text;
  } else {
    searchIndex[l.id] = stripHtml(raw);
  }
  // exercise text lives in exercises.json, so add it to the full-text search
  if (banks.has(l.id)) searchIndex[l.id] += ' ' + bankText(banks.get(l.id));
  searchIndex[l.id] = searchIndex[l.id].slice(0, 40000);
}

// ───────────────────────────── report / validate ─────────────────────────────
const summary = subjects.map((s) => `${s.title}: ${lessons.filter((l) => l.subject === s.id).length}`).join(', ');
for (const w of warnings) console.warn('warn  ' + w);
if (errors.length) {
  for (const e of errors) console.error('error ' + e);
  console.error(`\nBuild failed with ${errors.length} error(s).`);
  process.exit(1);
}
if (CHECK_ONLY) {
  console.log(`OK — ${lessons.length} lessons validated (${summary}).`);
  process.exit(0);
}

// ───────────────────────────── write ─────────────────────────────
fs.rmSync(OUT, { recursive: true, force: true });
copyDir(SRC, OUT);
fs.mkdirSync(path.join(OUT, 'data'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'lessons'), { recursive: true });

const BRIDGE_TAG = '<script src="../../assets/lesson-bridge.js"></script>';
for (const l of lessons) {
  const out = path.join(OUT, 'lessons', l.id);
  if (rendered.has(l.id)) {
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(path.join(out, 'index.html'), rendered.get(l.id));
    // copy any assets that sit next to the markdown (images etc.)
    copyDir(l.dir, out, (a) => !/(lesson\.json|content\.md)$/.test(a));
  } else {
    copyDir(l.dir, out, (a) => !/(lesson|exercises)\.json$/.test(a));
    if (banks.has(l.id)) fs.writeFileSync(path.join(out, 'exercises.js'), `window.TUTORING_EXERCISES=${JSON.stringify(banks.get(l.id))};\n`);
    const target = path.join(out, l.entry);
    if (l.entry.endsWith('.html')) {
      let html = fs.readFileSync(target, 'utf8');
      // Inject the tiny bridge (print/theme messages from the shell) into the *built copy* only.
      // Lesson depth is fixed (lessons/<id>/…), so the relative path is stable for the entry file.
      const tag = l.entry.includes('/') ? BRIDGE_TAG.replace('../../', '../'.repeat(l.entry.split('/').length + 1)) : BRIDGE_TAG;
      html = /<\/body>/i.test(html) ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, tag + '</body>') : html + tag;
      fs.writeFileSync(target, html);
    }
    if (l.entry !== 'index.html') fs.writeFileSync(path.join(out, 'index.html'), `<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${esc(l.entry)}">`);
  }
}

const registry = {
  generated: new Date().toISOString(),
  subjects: subjects.map(({ id, title, description, color, icon, topics }) => ({ id, title, description, color, icon, topics: topics.map(({ id, title, description }) => ({ id, title, description })) })),
  lessons: lessons.map((l) => ({
    id: l.id, title: l.title, description: l.description, subject: l.subject, topic: l.topic,
    type: l.type, audience: l.audience, level: l.level, levelLabel: l.levelLabel, lang: l.lang, tags: l.tags,
    series: l.series, exercises: l.exercises, added: l.added, url: `lessons/${l.id}/`, prev: l.prev, next: l.next,
  })),
};
fs.writeFileSync(path.join(OUT, 'data', 'registry.js'), `window.TUTORING_REGISTRY=${JSON.stringify(registry)};\n`);
fs.writeFileSync(path.join(OUT, 'data', 'registry.json'), JSON.stringify(registry, null, 2));
fs.writeFileSync(path.join(OUT, 'data', 'search-index.js'), `window.TUTORING_SEARCH=${JSON.stringify(searchIndex)};\n`);
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');

console.log(`Built ${lessons.length} lessons into ${path.relative(ROOT, OUT) || '.'}/  (${summary})`);
if (warnings.length) console.log(`${warnings.length} warning(s).`);
