#!/usr/bin/env node
// Scaffold a lesson:  npm run new -- <subject>/<topic>/<lesson-id> [--title "…"] [--txt|--md]
// Creates content/<subject>/<topic>/<lesson-id>/{lesson.json,index.html|content.md}
// and _meta.json for a new subject/topic. Then run `npm run build`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const target = args.find((a) => !a.startsWith('--'));
const flag = (n) => { const i = args.indexOf('--' + n); return i < 0 ? null : args[i + 1]; };
const md = args.includes('--md');
const txt = args.includes('--txt');
const ID = /^[a-z0-9][a-z0-9-]*$/;

if (!target || target.split('/').length !== 3 || !target.split('/').every((p) => ID.test(p))) {
  console.error('Usage: npm run new -- <subject>/<topic>/<lesson-id> [--title "Title"] [--txt|--md]\n' +
    'Each part: lowercase latin letters, digits and dashes. Example: english/grammar/present-perfect');
  process.exit(1);
}
const [subject, topic, id] = target.split('/');
const title = flag('title') || id.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
const titleCase = (s) => s.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
const dir = path.join(ROOT, 'content', subject, topic, id);
if (fs.existsSync(dir)) { console.error('Already exists: ' + path.relative(ROOT, dir)); process.exit(1); }

const writeMeta = (p, meta) => { if (!fs.existsSync(p)) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(meta, null, 2) + '\n'); console.log('created ' + path.relative(ROOT, p) + ' — edit title/description/color'); } };
const sdir = path.join(ROOT, 'content', subject);
const siblings = fs.existsSync(sdir) ? fs.readdirSync(sdir).length : 0;
writeMeta(path.join(sdir, '_meta.json'), { title: titleCase(subject), description: '', order: 99, color: '#3b5bdb', icon: subject.slice(0, 2).toUpperCase() });
writeMeta(path.join(sdir, topic, '_meta.json'), { title: titleCase(topic), description: '', order: siblings + 1 });

const today = new Date().toISOString().slice(0, 10);
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'lesson.json'), JSON.stringify({
  title, description: 'One or two sentences about the lesson.', type: 'lesson', audience: 'student',
  level: '', levelLabel: '', lang: 'en', skill: '', minutes: 45, scene: 'idea', goals: '', tags: [], series: '', exercises: false, order: 50, added: today,
}, null, 2) + '\n');
if (txt) fs.writeFileSync(path.join(dir, 'lesson.txt'), `@warmup Start talking
A question to open the lesson | A way to begin the answer …
@rule The idea
Name | form | example; example | note
@quiz Check
? A question
+ the right answer
- a wrong answer | why it is wrong
! the explanation
= She ___ (go) to work. :: goes :: third person adds -s
@speak Your turn
- A speaking task
@homework
A task for later
`);
else if (md) fs.writeFileSync(path.join(dir, 'content.md'), `# ${title}\n\nТекст урока в Markdown.\n`);
else fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>body{font:17px/1.6 system-ui,sans-serif;max-width:820px;margin:2rem auto;padding:0 1rem}</style>
</head>
<body>
<h1>${title}</h1>
<p>Содержимое урока. Стили и скрипты урока изолированы — сайт показывает его во фрейме.</p>
</body>
</html>
`);
console.log('created ' + path.relative(ROOT, dir) + '/\nNext: edit lesson.json, write the lesson, then `npm run build` (or `npm run dev`).');
