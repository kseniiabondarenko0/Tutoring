// Plays every exercise in every bank the way a student would. Run after `npm run build`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { checkBank } from '../scripts/lib/exercises.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'lessons');
let failed = 0;
const ok = (cond, name) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}`); if (!cond) failed++; };

const bad = { lesson: 'x', skills: { s: 'S' }, sets: { a: { items: [
  { id: '1', type: 'choice', skill: 's', level: 1, prompt: 'Q', options: ['a'], answer: 'b', why: 'w' },
  { id: '1', type: 'choice', skill: 's', level: 1, prompt: 'Q', options: ['a'], answer: 'a', why: 'w' },
] } } };
const found = checkBank(bad, 'x').join('\n');
ok(/not among/.test(found) && /repeated/.test(found) && /same question/.test(found), 'validator rejects a broken bank');

const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

async function solve(card, item) {
  const exact = (t) => card.getByRole('button', { name: t, exact: true });
  if (item.type === 'choice') await exact(item.answer).click();
  if (item.type === 'gap') { await card.locator('input').fill(item.answers[0]); await card.getByRole('button', { name: 'Check', exact: true }).click(); }
  if (item.type === 'order') {
    for (const w of item.words) await card.locator('.ex-opts').getByRole('button', { name: w, exact: true }).first().click();
    await card.getByRole('button', { name: 'Check', exact: true }).click();
  }
  if (item.type === 'spot') {
    await card.locator('.ex-word').nth(item.wrong[0]).click();
    await card.locator('input').fill(item.fix[0]);
    await card.getByRole('button', { name: 'Check', exact: true }).click();
  }
  if (item.type === 'sort') for (const c of item.cards) await card.locator('.ex-sort', { hasText: c.text }).getByRole('button', { name: item.columns[c.column], exact: true }).click();
  if (item.type === 'match') for (const [a, b] of item.pairs) { await exact(a).click(); await exact(b).click(); }
  if (item.type === 'scenario') for (const s of item.steps.filter((x) => x.replies.length)) await exact(s.replies.find((r) => r.ok).text).click();
}

for (const id of fs.readdirSync(DIST)) {
  if (!fs.existsSync(path.join(DIST, id, 'exercises.js'))) continue;
  const url = pathToFileURL(path.join(DIST, id, 'index.html')).href;
  await page.goto(url);
  const bank = await page.evaluate(() => window.TUTORING_EXERCISES);
  let solved = 0, total = 0;
  for (const [name, set] of Object.entries(bank.sets)) {
    if (set.timed) continue;
    for (const item of set.items) {
      total++;
      // render this one item alone so that random draws do not hide any
      await page.evaluate(([name, id]) => {
        const s = window.TUTORING_EXERCISES.sets[name];
        const one = document.createElement('div'); one.dataset.set = name;
        const host = document.querySelector(`[data-set="${name}"]`);
        s.all = s.all || s.items; s.items = s.all.filter((x) => x.id === id); s.draw = 1;
        const btn = [...host.querySelectorAll('button')].find((b) => /New round|Start again/.test(b.textContent));
        if (btn && s.all.length > 1) btn.dataset.again = '1';
      }, [name, item.id]);
      const again = page.locator(`[data-set="${name}"] button[data-again]`);
      if (await again.count()) await again.click();
      const card = page.locator(`[data-set="${name}"] [data-id="${item.id}"]`);
      if (!(await card.count())) { console.log('     not rendered:', item.id); continue; }
      await solve(card, item);
      if (item.type === 'produce' || (await card.getAttribute('class')).includes('done')) solved++;
      else console.log('     not solved:', item.id);
      await page.reload();
    }
  }
  ok(solved === total, `${id}: every item can be completed with its own answer (${solved}/${total})`);

  await page.evaluate(() => localStorage.clear()); await page.reload();
  const has = async (sel) => (await page.locator(sel).count()) > 0;
  const drawn = await page.$$eval('[data-id]', (c) => c.map((x) => x.dataset.id));
  ok(new Set(drawn).size === drawn.length, `${id}: no item is shown twice`);

  if (await has('[data-type="gap"]')) {
    const card = page.locator('[data-type="gap"]').first();
    const gapId = await card.getAttribute('data-id');
    await card.locator('input').fill('nonsense'); await card.getByRole('button', { name: 'Check', exact: true }).click();
    ok(!/Answer:/.test(await card.innerText()), `${id}: first mistake gives a hint, not the answer`);
    await card.getByRole('button', { name: 'Check', exact: true }).click();
    ok(/Answer:/.test(await card.innerText()), `${id}: second mistake shows the answer`);
    const read = () => page.evaluate(([k, i]) => JSON.parse(localStorage.getItem(k))?.items[i], [`tutoring:v1:lesson:${id}`, gapId]);
    ok((await read())?.ok === false, `${id}: the miss is saved`);
    // headless Chromium occasionally drops a file:// localStorage write if the page reloads at once
    await page.waitForTimeout(150);
    await page.reload();
    ok((await read())?.ok === false, `${id}: the miss is remembered after reload`);
    ok((await page.locator(`[data-id="${gapId}"]`).count()) === 1, `${id}: a missed item comes back first`);
    if (await has('[data-ex-summary]')) ok(/to revise/.test(await page.locator('[data-ex-summary]').innerText()), `${id}: summary lists what to revise`);
  }

  if (await page.getByRole('button', { name: /Start \d+ seconds/ }).count()) {
    await page.getByRole('button', { name: /Start \d+ seconds/ }).click();
    ok(/score 0/.test(await page.locator('.ex-clock').last().innerText()), `${id}: timed round starts`);
  }

  await page.setViewportSize({ width: 390, height: 844 }); await page.reload();
  ok((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${id}: no sideways scroll on a phone`);
  await page.setViewportSize({ width: 1280, height: 800 });
}
ok(errors.length === 0, `no script errors ${errors.join('; ')}`);
await browser.close();
console.log(failed ? `\n${failed} FAILED` : '\nALL PASSED');
process.exit(failed ? 1 : 0);
