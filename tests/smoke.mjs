// End-to-end smoke test: node tests/smoke.mjs  (needs a built dist/ and playwright)
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, process.env.DIST || 'dist');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(DIST, p);
  if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const base = `http://localhost:${server.address().port}/`;
const reg = JSON.parse(fs.readFileSync(path.join(DIST, 'data/registry.json'), 'utf8'));
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
page.on('requestfailed', (r) => { if (!/fonts\.(googleapis|gstatic)/.test(r.url())) errs.push('reqfail: ' + r.url()); });
page.on('response', (r) => { if (r.status() >= 400 && !/fonts\./.test(r.url())) errs.push(r.status() + ' ' + r.url()); });

await page.goto(base);
await page.waitForSelector('.home-hero');
ok(await page.locator('.ladder .step').count() === 6, 'home: six level steps');
ok(await page.locator('.skills .skill').count() === 6, 'home: six skills');
ok(await page.locator('.subj').count() === reg.subjects.length, 'home: subject tiles = ' + reg.subjects.length);
ok(await page.locator('#nav a').count() === 5, 'header navigation rendered');

// content: every CEFR level and every skill has material
for (const lv of ['A0', 'A1', 'A2', 'B1', 'B2', 'C1']) for (const sk of ['grammar', 'vocabulary', 'listening', 'reading', 'speaking', 'writing']) {
  if (!reg.lessons.some((l) => l.level === lv && l.skill === sk)) ok(false, `no ${sk} lesson at ${lv}`);
}
ok(reg.lessons.length >= 100, `library size ${reg.lessons.length}`);

// every route
for (const h of ['#/catalog', '#/words', '#/exercises', '#/new', '#/favorites', '#/history', '#/search?q=passive', ...['A0', 'A1', 'A2', 'B1', 'B2', 'C1'].map((x) => '#/level/' + x), ...reg.subjects.map((s) => '#/subject/' + s.id), ...reg.subjects.flatMap((s) => s.topics.map((t) => `#/subject/${s.id}/${t.id}`))]) {
  await page.goto(base + h); await page.waitForTimeout(100);
  const h1 = await page.locator('#view h1').first().textContent().catch(() => '');
  ok(!!h1 && !/not found/i.test(h1), `route ${h} → "${h1}"`);
}
await page.goto(base + '#/nonsense'); ok(/not found/i.test(await page.locator('#view h1').textContent()), '404 page');

// catalogue total, chips and filters
await page.goto(base + '#/catalog'); await page.waitForSelector('.card');
ok(await page.locator('.card').count() === reg.lessons.length, `library shows all ${reg.lessons.length} lessons`);
await page.click('#filters a.chip:text-is("A2")'); await page.waitForTimeout(150);
await page.click('#filters a.chip:text-is("Listening")'); await page.waitForTimeout(150);
ok(await page.locator('.card').count() === reg.lessons.filter((l) => l.level === 'A2' && l.skill === 'listening').length, 'level and skill chips combine');
await page.selectOption('[name=subject]', 'english');
ok(page.url().includes('level=A2') && page.url().includes('skill=listening') && page.url().includes('subject=english'), 'select keeps the chips');
await page.click('#filters [data-act=reset-filters]'); await page.waitForTimeout(150);
ok(await page.locator('.card').count() === reg.lessons.length, 'reset filters');
await page.goto(base + '#/catalog?q=dopelniacz'); await page.waitForTimeout(500);
ok(await page.locator('.card').count() >= 2, 'library text query');
await page.goto(base + '#/search?q=dopełniacz'); await page.waitForTimeout(700);
ok(await page.locator('.card').count() >= 2, 'search with Polish diacritics');

// word banks
await page.goto(base + '#/words'); await page.waitForSelector('.bank');
const banks = await page.locator('.bank').count();
ok(banks >= 15, `word banks listed (${banks})`);
await page.fill('#filters [name=q]', 'boarding pass'); await page.waitForTimeout(400);
ok(await page.locator('.wchip').count() === 1, 'word search narrows to the word');
await page.locator('.wchip').first().click();
ok(await page.locator('.wchip.open span').isVisible(), 'tapping a word shows its meaning');
await page.goto(base + '#/words?level=C1'); await page.waitForSelector('.bank');
ok(await page.locator('.bank:not([data-level=C1])').count() === 0, 'word banks filter by level');

// topbar search suggest
await page.goto(base + '#/'); await page.keyboard.press('/');
await page.fill('#searchInput', 'canterville'); await page.waitForTimeout(500);
ok(await page.locator('#suggest a').count() >= 2, 'suggest dropdown');
await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
ok(page.url().includes('#/lesson/'), 'suggest → lesson');

// each lesson: loads, no console errors in frame, prev/next, breadcrumbs
let bad = 0;
for (const l of reg.lessons) {
  await page.goto(base + '#/lesson/' + l.id);
  await page.waitForFunction((id) => { const f = document.getElementById('frame'); return f && f.src.includes('/lessons/' + id + '/'); }, l.id);
  let frame;
  for (let i = 0; i < 40 && !frame; i++) { frame = page.frames().find((f) => f.url().includes('/lessons/' + l.id + '/')); if (!frame) await page.waitForTimeout(50); }
  await frame?.waitForLoadState('load');
  const body = frame ? (await frame.evaluate(() => document.body.innerText.length)) : 0;
  const good = body > 100 && await page.locator('.crumbs a').count() >= 4
    && await page.locator('.pager a.next').count() === (l.next ? 1 : 0) && await page.locator('.pager a.prev').count() === (l.prev ? 1 : 0);
  if (!good) { bad++; ok(false, `lesson ${l.id}: content, breadcrumbs or pager (${body} chars)`); }
}
ok(bad === 0, `all ${reg.lessons.length} lessons open with content, breadcrumbs and prev/next`);

// lesson actions
const l0 = reg.lessons[0];
await page.goto(base + '#/lesson/' + l0.id); await page.waitForSelector('#frame');
await page.click('.lesson-actions [data-act=fav]'); await page.waitForTimeout(100);
ok(await page.locator('.lesson-actions [data-act=fav].on').count() === 1, 'save toggles');
await page.click('.lesson-actions [data-act=done]'); await page.waitForTimeout(100);
ok(await page.locator('.lesson-actions [data-act=done].on').count() === 1, 'taught toggles');
await page.goto(base + '#/favorites'); ok(await page.locator('.card').count() === 1, 'saved page lists it');
await page.goto(base + '#/history'); ok(await page.locator('.card').count() >= 1, 'history page lists it');
const foot = () => page.locator('#foot').innerText();
ok(/Taught: 1 of/.test(await foot()), 'progress = 1');
await page.reload(); await page.waitForTimeout(200);
ok(/Taught: 1 of/.test(await foot()), 'progress persists after reload');

await page.goto(base + '#/catalog?subject=english&level=C1'); await page.waitForSelector('.card');
await page.locator('.card h3 a').first().click(); await page.waitForSelector('#frame');
await page.click('[data-role=back]'); await page.waitForTimeout(200);
ok(page.url().includes('subject=english') && page.url().includes('level=C1'), 'back keeps filters');

// theme and teacher view reach the lesson
const frameOf = async (id) => { await page.goto(base + '#/lesson/' + id); await page.waitForTimeout(500); return page.frames().find((f) => f.url().includes(`/lessons/${id}/`)); };
let frm = await frameOf('passive-voice');
await page.click('#themeBtn'); await page.waitForTimeout(200);
const th = await page.getAttribute('html', 'data-theme');
ok((await frm.evaluate(() => document.documentElement.getAttribute('data-theme'))) === th, `theme reaches the lesson (${th})`);
await page.click('#themeBtn');
frm = await frameOf('present-simple-routines');
ok(!(await frm.locator('.blk-teacher').isVisible()), 'teacher notes hidden by default');
await page.click('#teachBtn'); await page.waitForTimeout(200);
ok(await frm.locator('.blk-teacher').isVisible(), 'teacher view shows notes in the open lesson');
frm = await frameOf('am-is-are');
ok(await frm.locator('.blk-teacher').isVisible(), 'teacher view is remembered for the next lesson');
await page.emulateMedia({ media: 'print' });
ok(await frm.locator('.worksheet .key').isVisible(), 'printed worksheet has the answer key in teacher view');
await page.emulateMedia({ media: 'screen' }); await page.click('#teachBtn'); await page.waitForTimeout(200);
await page.emulateMedia({ media: 'print' });
ok(await frm.locator('.worksheet').isVisible() && !(await frm.locator('.worksheet .key').isVisible()), 'student worksheet has no answer key');
await page.emulateMedia({ media: 'screen' });

// fullscreen (pseudo or native)
await page.click('[data-act=fs]'); await page.waitForTimeout(300);
ok(await page.evaluate(() => !!document.fullscreenElement || document.getElementById('stage').classList.contains('fs')), 'present mode enters');
await page.click('#fsbar [data-act=fsx]'); await page.waitForTimeout(200);
ok(await page.evaluate(() => !document.fullscreenElement && !document.getElementById('stage').classList.contains('fs')), 'present mode exits');
await page.goto(base + '#/exercises'); ok(await page.locator('a:has-text("Print")').count() >= 3, 'practice page has print links');

// mobile
const m = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
const mp = await m.newPage(); mp.on('pageerror', (e) => errs.push('mobile pageerror: ' + e.message));
await mp.goto(base); await mp.waitForSelector('.home-hero');
ok(!(await mp.locator('#nav').isVisible()), 'mobile: menu closed by default');
await mp.click('#menuBtn');
ok(await mp.locator('#nav').isVisible(), 'mobile: menu opens');
await mp.click('#nav a[href="#/catalog"]'); await mp.waitForTimeout(200);
ok(!(await mp.locator('#nav').isVisible()), 'mobile: menu closes after navigation');
const wide = () => mp.evaluate(() => document.documentElement.scrollWidth - innerWidth);
for (const h of ['#/', '#/catalog', '#/words', '#/level/B1', '#/lesson/passive-voice', '#/lesson/first-coffee']) {
  await mp.goto(base + h); await mp.waitForTimeout(250);
  ok((await wide()) <= 1, 'mobile: no sideways scroll on ' + h);
}
const over = [];
for (const l of reg.lessons) {
  await mp.goto(base + l.url + 'index.html');
  const w = await wide();
  if (w > 1) over.push(`${l.id} +${w}`);
}
ok(over.length === 0, 'mobile: no lesson scrolls sideways' + (over.length ? ': ' + over.join(', ') : ''));

ok(errs.length === 0, 'no JS/network errors' + (errs.length ? '\n  ' + [...new Set(errs)].slice(0, 15).join('\n  ') : ''));
await browser.close(); server.close();
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
process.exit(fails ? 1 : 0);
