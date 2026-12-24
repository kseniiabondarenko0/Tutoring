// Verifies that a brand-new lesson (in a brand-new subject/topic) shows up everywhere automatically.
// Creates a temp lesson, builds into a temp dir, checks in a browser, then removes everything it created.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const run = (f, a) => execFileSync(process.execPath, [path.join(ROOT, f), ...a], { cwd: ROOT, stdio: 'pipe' }).toString();
const SUBJ = 'zz-test-subject';
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'tutoring-add-'));
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const cleanup = () => { fs.rmSync(path.join(ROOT, 'content', SUBJ), { recursive: true, force: true }); fs.rmSync(out, { recursive: true, force: true }); };
try {
  run('scripts/new-lesson.mjs', [`${SUBJ}/zz-topic/zz-lesson-one`, '--title', 'Zebra Quokka Lesson']);
  run('scripts/new-lesson.mjs', [`${SUBJ}/zz-topic/zz-lesson-two`, '--title', 'Second Test Lesson', '--md']);
  const lj = path.join(ROOT, 'content', SUBJ, 'zz-topic/zz-lesson-one/lesson.json');
  const j = JSON.parse(fs.readFileSync(lj, 'utf8')); j.exercises = true; j.order = 1; fs.writeFileSync(lj, JSON.stringify(j));
  fs.writeFileSync(path.join(ROOT, 'content', SUBJ, 'zz-topic/zz-lesson-one/index.html'), '<!doctype html><title>x</title><body><h1>Zebra Quokka Lesson</h1><p>unmistakableword-xyzzy and enough text to count as real content for the iframe check, repeated twice over for safety margin.</p></body>');
  run('scripts/new-lesson.mjs', [`${SUBJ}/zz-topic/zz-lesson-txt`, '--title', 'Zz Plain Text Lesson', '--txt']);
  run('scripts/build.mjs', ['--out', out]);
  ok(/TUTORING_EXERCISES/.test(fs.readFileSync(path.join(out, 'lessons/zz-lesson-txt/exercises.js'), 'utf8')), 'a lesson.txt template builds with its exercises');
  const reg = JSON.parse(fs.readFileSync(path.join(out, 'data/registry.json'), 'utf8'));
  ok(reg.subjects.some((s) => s.id === SUBJ), 'new subject in registry');
  const one = reg.lessons.find((l) => l.id === 'zz-lesson-one'), two = reg.lessons.find((l) => l.id === 'zz-lesson-two');
  ok(one && two && one.next === 'zz-lesson-two' && two.prev === 'zz-lesson-one', 'prev/next wired automatically');
  ok(fs.existsSync(path.join(out, 'lessons/zz-lesson-one/index.html')) && fs.existsSync(path.join(out, 'lessons/zz-lesson-two/index.html')), 'lesson pages built at stable URLs');

  const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(out, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } const m = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }; r.writeHead(200, { 'content-type': m[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
  await new Promise((r) => srv.listen(0, r));
  const base = `http://localhost:${srv.address().port}/`;
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto(base + '#/catalog'); await p.waitForSelector('.card');
  ok(await p.locator('.card h3 a:has-text("Zebra Quokka Lesson")').count() === 1, 'appears in library');
  await p.goto(base + '#/'); await p.waitForSelector('.subj');
  ok(await p.locator(`a.subj[href="#/subject/${SUBJ}"]`).count() === 1, 'new subject on the home page');
  await p.goto(base + `#/subject/${SUBJ}`); await p.waitForSelector('.card');
  ok(await p.locator('.card').count() === 3, 'subject page lists all three lessons');
  await p.goto(base + '#/exercises'); await p.waitForSelector('.card');
  ok(await p.locator('.card h3 a:has-text("Zebra Quokka Lesson")').count() === 1, 'appears on Practice (exercises:true)');
  await p.goto(base + '#/new'); await p.waitForSelector('.card');
  ok(await p.locator('.card h3 a:has-text("Zebra Quokka Lesson")').count() === 1, 'appears on New');
  await p.goto(base + '#/search?q=unmistakableword-xyzzy'); await p.waitForSelector('.card', { timeout: 5000 }).catch(() => {});
  ok(await p.locator('.card h3 a:has-text("Zebra Quokka Lesson")').count() === 1, 'found by full-text search');
  await p.goto(base + '#/search?q=quokka'); await p.waitForSelector('.card');
  ok(await p.locator('.card').count() === 1, 'found by title search');
  await p.goto(base + '#/lesson/zz-lesson-one'); await p.waitForSelector('#frame');
  ok(await p.locator('.pager a.next').count() === 1, 'lesson page: next link');
  await b.close(); srv.close();
} catch (e) { fails++; console.log('FAIL exception:', e.stderr ? e.stderr.toString() : e); }
finally { cleanup(); }
ok(!fs.existsSync(path.join(ROOT, 'content', SUBJ)), 'temp content removed');
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
process.exit(fails ? 1 : 0);
