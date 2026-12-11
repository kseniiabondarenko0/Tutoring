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
await page.waitForSelector('.hero');
ok(await page.locator('.tile').count() === reg.subjects.length, 'home: subject tiles = ' + reg.subjects.length);
ok(await page.locator('#sidebar .nav-item').count() > 8, 'sidebar rendered');

// every route
for (const h of ['#/catalog', '#/exercises', '#/new', '#/favorites', '#/history', '#/search?q=passive', ...reg.subjects.map((s) => '#/subject/' + s.id), ...reg.subjects.flatMap((s) => s.topics.map((t) => `#/subject/${s.id}/${t.id}`))]) {
  await page.goto(base + h); await page.waitForTimeout(150);
  const h1 = await page.locator('#view h1').first().textContent().catch(() => '');
  ok(!!h1 && !/не найдена/i.test(h1), `route ${h} → "${h1}"`);
}
await page.goto(base + '#/nonsense'); ok(/не найдена/i.test(await page.locator('#view h1').textContent()), '404 page');

// catalog total + counts consistency
await page.goto(base + '#/catalog'); await page.waitForSelector('.card');
ok(await page.locator('.card').count() === reg.lessons.length, `catalog shows all ${reg.lessons.length} lessons`);
// filter
await page.selectOption('[name=subject]', 'polish');
ok(await page.locator('.card').count() === reg.lessons.filter((l) => l.subject === 'polish').length, 'filter by subject');
await page.selectOption('[name=level]', 'A2');
ok(await page.locator('.card').count() === reg.lessons.filter((l) => l.subject === 'polish' && l.level === 'A2').length, 'filter by level');
await page.click('#filters [data-act=reset-filters]'); await page.waitForTimeout(150);
ok(await page.locator('.card').count() === reg.lessons.length, 'reset filters');
// text filter w/ diacritics
await page.goto(base + '#/catalog?q=dopelniacz'); await page.waitForTimeout(500);
ok(await page.locator('.card').count() >= 2, 'catalog text query');
await page.goto(base + '#/search?q=dopełniacz'); await page.waitForTimeout(700);
ok(await page.locator('.card').count() >= 2, 'search with Polish diacritics');

// topbar search suggest
await page.goto(base + '#/'); await page.keyboard.press('/');
await page.fill('#searchInput', 'canterville'); await page.waitForTimeout(500);
ok(await page.locator('#suggest a').count() >= 2, 'suggest dropdown');
await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
ok(page.url().includes('#/lesson/'), 'suggest → lesson');

// each lesson: loads, no console errors in frame, prev/next, breadcrumbs
for (const l of reg.lessons) {
  await page.goto(base + '#/lesson/' + l.id);
  await page.waitForSelector('#frame');
  const fr = page.frameLocator('#frame');
  await page.waitForFunction((id) => { const f = document.getElementById('frame'); return f && f.src.includes('/lessons/' + id + '/'); }, l.id);
  await page.waitForTimeout(300);
  const frame = page.frames().find((f) => f.url().includes('/lessons/' + l.id + '/'));
  if (frame) await frame.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(250);
  const body = frame ? (await frame.evaluate(() => document.body.innerText.length)) : 0;
  ok(body > 100, `lesson ${l.id}: content in iframe (${body} chars)`);
  ok(await page.locator('.crumbs a').count() >= 4, `lesson ${l.id}: breadcrumbs`);
  ok((await page.locator('.pager a.next').count() === (l.next ? 1 : 0)) && (await page.locator('.pager a.prev').count() === (l.prev ? 1 : 0)), `lesson ${l.id}: prev/next`);
}
// lesson interactions
const l0 = reg.lessons[0];
await page.goto(base + '#/lesson/' + l0.id); await page.waitForSelector('#frame');
await page.click('.lesson-actions [data-act=fav]'); await page.waitForTimeout(100);
ok(await page.locator('.lesson-actions [data-act=fav].on').count() === 1, 'favorite toggles');
await page.click('.lesson-actions [data-act=done]'); await page.waitForTimeout(100);
ok(await page.locator('.lesson-actions [data-act=done].on').count() === 1, 'done toggles');
await page.goto(base + '#/favorites'); ok(await page.locator('.card').count() === 1, 'favorites page lists it');
await page.goto(base + '#/history'); ok(await page.locator('.card').count() >= 1, 'history page lists it');
ok(/1\s*<\/b>\s*из/.test(await page.locator('.side-foot').innerHTML()), 'sidebar progress = 1');
// reload keeps state
await page.reload(); await page.waitForTimeout(200);
ok(/1\s*<\/b>\s*из/.test(await page.locator('.side-foot').innerHTML()), 'progress persists after reload');
// back to catalog remembers filters
await page.goto(base + '#/catalog?subject=english&level=C1'); await page.waitForSelector('.card');
await page.locator('.card h3 a').first().click(); await page.waitForSelector('#frame');
await page.click('[data-role=back]'); await page.waitForTimeout(200);
ok(page.url().includes('subject=english') && page.url().includes('level=C1'), 'back-to-catalog keeps filters');
// theme
await page.click('#themeBtn'); const th = await page.getAttribute('html', 'data-theme');
await page.goto(base + '#/lesson/passive-voice'); await page.waitForTimeout(400);
const frm = page.frames().find((f) => f.url().includes('/lessons/passive-voice/'));
const ft = await frm.evaluate(() => document.documentElement.getAttribute('data-theme'));
ok(ft === th, `theme propagates to markdown lesson (${th} / ${ft})`);
await page.click('#themeBtn'); await page.waitForTimeout(200);
ok((await frm.evaluate(() => document.documentElement.getAttribute('data-theme'))) !== th, 'theme toggle updates iframe live');
// fullscreen (pseudo or native)
await page.click('[data-act=fs]'); await page.waitForTimeout(300);
const inFs = await page.evaluate(() => !!document.fullscreenElement || document.getElementById('stage').classList.contains('fs'));
ok(inFs, 'fullscreen enters');
await page.click('#fsbar [data-act=fsx]'); await page.waitForTimeout(200);
ok(await page.evaluate(() => !document.fullscreenElement && !document.getElementById('stage').classList.contains('fs')), 'fullscreen exits');
// print flow
await page.evaluate(() => { window.__printed = 0; });
await page.goto(base + '#/exercises'); ok(await page.locator('a:has-text("Печать")').count() >= 3, 'exercises page has print links');

// mobile
const m = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
const mp = await m.newPage(); mp.on('pageerror', (e) => errs.push('mobile pageerror: ' + e.message));
await mp.goto(base); await mp.waitForSelector('.hero');
ok(!(await mp.locator('#sidebar').isVisible()), 'mobile: sidebar hidden by default');
await mp.click('#menuBtn'); await mp.waitForTimeout(350);
ok(await mp.locator('#sidebar').isVisible(), 'mobile: drawer opens');
await mp.click('#sidebar a[href="#/catalog"]'); await mp.waitForTimeout(350);
ok(!(await mp.locator('#sidebar').isVisible()), 'mobile: drawer closes after nav');
ok(await mp.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'mobile: no horizontal overflow (catalog)');
await mp.goto(base + '#/lesson/passive-voice'); await mp.waitForTimeout(300);
ok(await mp.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'mobile: no horizontal overflow (lesson)');

ok(errs.length === 0, 'no JS/network errors' + (errs.length ? '\n  ' + [...new Set(errs)].slice(0, 15).join('\n  ') : ''));
await browser.close(); server.close();
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
process.exit(fails ? 1 : 0);
