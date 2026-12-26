// Turns the scripts (markdown tables) into episode data: node tools/compile.mjs
// Each line gets an id, its beat and both languages. Group lines are recorded by several characters together.
import fs from 'node:fs';
const CAST = { // Gemini voice, acting note
  tango: ['Puck', 'Tango, a young stray dog, brave and breathless. He smiles while he talks and always rushes.'],
  oliva: ['Kore', 'Oliva, an elegant cat inventor. Dry, precise, deadpan. She never admits a mistake.'],
  bento: ['Algenib', 'Bento, a huge calm capybara. Very deep, slow and warm, almost asleep. Never in a hurry.'],
  pip: ['Leda', 'Pip, a tiny baby raccoon. High, sweet, eager and fast, never shrill.'],
  rosa: ['Gacrux', 'Rosa, a warm baker in her sixties who laughs easily.'],
  leo: ['Zephyr', 'Leo, a confident and kind seven year old boy.'],
  mayor: ['Iapetus', 'The Mayor, pompous and nasal, always one step from panic.'],
  cuca: ['Aoede', 'Cuca, a proud magpie who is secretly worried.'],
};
const GROUP = { all: ['pip', 'tango', 'leo', 'oliva'], 'tango and pip': ['tango', 'pip'] }, bad = [];
for (const f of fs.readdirSync('scripts').filter(f => /^(ep|sh)\d+.*\.md$/.test(f))) {
  const old = `episodes/${f.replace('.md', '.json')}`; if (fs.existsSync(old) && fs.readFileSync(old, 'utf8').includes('"act"')) { console.log(f, '| already directed (has acting notes), kept'); continue; }
  const src = fs.readFileSync('scripts/' + f, 'utf8').split(/\r?\n/), id = f.replace('.md', ''), [, en, es] = src[0].match(/"([^"]+)" \/ "([^"]+)"/), lines = [], beats = []; let n = 0;
  for (const l of src) { let m; if ((m = l.match(/^### (\d+):(\d+) (.+)/))) beats.push({ at: m[1] * 60 + +m[2], name: m[3] });
    if ((m = l.match(/^\| ([^|]+) \| ([^|]+) \| ([^|]+) \|$/)) && m[1] !== 'Who' && beats.length) { const w = m[1].toLowerCase(), who = GROUP[w] || [w]; n++; who.forEach(x => CAST[x] || bad.push(`${id}: unknown character ${x}`)); lines.push({ id: 'l' + n, who, beat: beats.length - 1, en: m[2], es: m[3] }); } }
  beats.forEach((b, i) => { if (i && b.at <= beats[i - 1].at) bad.push(`${id}: beat order`); }); if (lines.some(l => !l.en || !l.es)) bad.push(id + ': missing language');
  const cast = Object.fromEntries([...new Set(lines.flatMap(l => l.who))].map(w => [w, CAST[w]]));
  fs.writeFileSync(`episodes/${id}.json`, JSON.stringify({ id, title: { en, es }, cast, beats, lines }, null, 1)); console.log(id, '| lines', lines.length, '| voices', Object.keys(cast).join(' '));
}
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
