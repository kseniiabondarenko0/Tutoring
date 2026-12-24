// Validation of exercises.json. Returns a list of problems (empty = fine).
const REQUIRED = {
  choice: ['prompt', 'options', 'answer', 'why'],
  gap: ['prompt', 'answers', 'why', 'hint'],
  order: ['prompt', 'words', 'why'],
  spot: ['sentence', 'wrong', 'fix', 'why'],
  sort: ['prompt', 'columns', 'cards', 'why'],
  match: ['prompt', 'pairs', 'why'],
  scenario: ['setup', 'steps', 'why'],
  produce: ['prompt', 'checklist'],
};

export function checkBank(bank, lessonId) {
  const out = [];
  if (bank.lesson !== lessonId) out.push(`"lesson" must be "${lessonId}"`);
  const ids = new Set(), texts = new Map();
  for (const [name, set] of Object.entries(bank.sets || {})) {
    for (const from of set.from || []) if (!bank.sets[from]) out.push(`set "${name}": unknown source "${from}"`);
    for (const item of set.items || []) {
      const at = `item "${item.id}"`;
      if (!item.id || ids.has(item.id)) out.push(`${at}: id is missing or repeated`);
      ids.add(item.id);
      if (!REQUIRED[item.type]) { out.push(`${at}: unknown type "${item.type}"`); continue; }
      for (const k of REQUIRED[item.type]) if (item[k] == null || item[k].length === 0) out.push(`${at}: "${k}" is missing`);
      if (!(bank.skills || {})[item.skill]) out.push(`${at}: unknown skill "${item.skill}"`);
      if (![1, 2, 3].includes(item.level)) out.push(`${at}: "level" must be 1, 2 or 3`);
      if (item.type === 'choice') {
        if (!(item.options || []).includes(item.answer)) out.push(`${at}: the answer is not among the options`);
        if (new Set(item.options).size !== (item.options || []).length) out.push(`${at}: repeated option`);
      }
      if (item.type === 'spot' && (item.wrong || []).some((i) => !(item.sentence || '').split(' ')[i])) out.push(`${at}: "wrong" points outside the sentence`);
      // the same question twice (matching and sorting share their instruction, so compare what is asked)
      const asked = item.sentence || item.words?.join(' ') || item.pairs?.join(' ') || item.cards?.map((c) => c.text).join(' ')
        || (item.prompt || item.setup || '') + (item.passage || item.audio || item.chat?.join(' ') || '');
      const key = item.type + ':' + asked.toLowerCase();
      if (texts.has(key)) out.push(`${at}: same question as "${texts.get(key)}"`);
      texts.set(key, item.id);
    }
  }
  return out;
}

// The sentences a student sees, for the search index.
export function bankText(bank) {
  return Object.values(bank.sets || {}).flatMap((set) => set.items || [])
    .map((i) => [i.prompt, i.sentence, i.words?.join(' '), i.setup, i.passage, i.audio, i.cards?.map((c) => c.text).join(' '), i.pairs?.flat().join(' ')].filter(Boolean).join(' '))
    .join(' ');
}
