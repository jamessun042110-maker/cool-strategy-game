/**
 * Reads every file in content/ and tuning/ and writes two modules that Node and the browser both import:
 * `@holds/contracts/content` for the rules and `@holds/contracts/drawn` for motifs and heads. Runs before check, test, dev and e2e.
 * Nobody keeps a list: one file is one thing (or a list of things of one kind), and the folder says which kind.
 * Every list says what it holds, so `npm run check` refuses a field that a kind does not have.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { read, root } from './lib.mjs';

/** Folder, then the field of `Content` it fills. A longer folder wins. */
const KINDS = {
  'content/affairs/first-night': 'firstNight',
  'content/affairs': 'affairs',
  'content/posts': 'posts',
  'content/lines': 'lines',
  'content/world/customs': 'usages',
  'content/world/peoples': 'peoples',
  'content/world/places': 'placeNames',
  'content/world/stones': 'stones',
  'content/world/omens': 'omens',
  'content/world/nuisances': 'nuisances',
  // The real country, one file for each map.
  'content/world/sheets': 'sheets',
  'content/world/lands': 'lands',
  'content/world/edges': 'edges',
  'content/world/marks': 'marks',
  'content/world/ways': 'ways',
  'content/world/realms': 'realms',
  'content/world/figures': 'figures',
  // What a camp of herders lives on, what it is made of, and what people can learn to make.
  'content/city/herds': 'herds',
  'content/city/quarters': 'quarters',
  'content/city/crafts': 'crafts',
  'content/city/know-how': 'knowHow',
  tuning: 'knobs',
  // Not part of the rules. Cloth and Faces import these.
  'content/motifs': 'motifs',
  'content/heads': 'heads',
};
/** They turn the dealt country into the real one. */
const REAL = ['sheets', 'lands', 'edges', 'marks', 'ways', 'realms', 'figures', 'herds', 'quarters', 'crafts', 'knowHow'];
const DRAWN = { motifs: 'Motif[]', heads: 'Json[]' };

const folders = Object.keys(KINDS).sort((a, b) => b.length - a.length);
const found = Object.fromEntries(Object.values(KINDS).map((k) => [k, []]));
const wrong = [];
const seen = new Map();

for (const top of ['content', 'tuning']) for (const name of readdirSync(path.join(root, top), { recursive: true }).sort()) {
  const file = path.posix.join(top, name.split(path.sep).join('/'));
  if (!file.endsWith('.json')) {
    if (statSync(path.join(root, file)).isFile() && !/(?:^|\/)\.gitkeep$|\.md$|\.test\.ts$/.test(file)) wrong.push(`${file}: content is JSON, one thing or a list of things, and beside it at most a *.test.ts or a page in Markdown. Nothing would ever read this file`);
    continue;
  }
  const folder = folders.find((f) => file.startsWith(`${f}/`));
  if (!folder) { wrong.push(`${file}: this folder is not in the table of tools/content.mjs`); continue; }
  let value;
  try { value = JSON.parse(read(file)); } catch (e) { wrong.push(`${file}: ${e.message}`); continue; }
  for (const item of Array.isArray(value) ? value : [value]) {
    const id = item?.id ?? item?.key;
    if (typeof id !== 'string') { wrong.push(`${file}: every item needs an id (a line needs a key)`); continue; }
    const key = `${KINDS[folder]} ${id}`;
    // Lines of one key are variants of one another, everything else exists once.
    if (KINDS[folder] !== 'lines' && seen.has(key)) wrong.push(`${file}: "${id}" also stands in ${seen.get(key)}`);
    seen.set(key, file);
    found[KINDS[folder]].push({ file, text: JSON.stringify(item) });
  }
}
if (wrong.length > 0) {
  console.error(wrong.join('\n'));
  process.exit(1);
}

/** Each content file becomes a list of its own, because the compiler gives up on one list of some thousand lines. */
const lists = [];
function list(kind, type) {
  const byFile = Map.groupBy(found[kind], (item) => item.file);
  const names = [...byFile].map(([file, items], i) => {
    lists.push(`// ${file}\nconst ${kind}${i}: ${type} = [\n${items.map((item) => `  /* ${file} */ ${item.text},`).join('\n')}\n];`);
    return `...${kind}${i}`;
  });
  return `[${names.join(', ')}]`;
}
const head = '// Written by tools/content.mjs. Do not edit it. The file named on a line is the one to repair.\n';
const folder = path.join(root, 'packages/contracts/.cache');
mkdirSync(folder, { recursive: true });

const fields = (kinds) => kinds.map((k) => `  ${k}: ${list(k, `NonNullable<Content['${k}']>`)},`).join('\n');
const rules = [...new Set(Object.values(KINDS))].filter((k) => !DRAWN[k] && !REAL.includes(k)).sort();
const dealt = fields(rules), real = fields(REAL);
write('content.ts', `${head}import type { Content } from '@holds/contracts';

${lists.splice(0).join('\n')}
export const content: Content = {
${dealt}
};
/** The same, in the real country. On the day on which every part can play there, \`content\` becomes this one. */
export const steppe: Content = {
  ...content,
${real}
};
`);
const drawn = Object.entries(DRAWN).map(([k, type]) => `export const ${k}: ${type} = ${list(k, type)};`);
write('drawn.ts', `${head}import type { Json, Motif } from '@holds/contracts';

${lists.splice(0).join('\n')}
${drawn.join('\n')}
`);

/** Leaves the file alone if nothing changed, so that an open page and the tests do not start again. */
function write(name, text) {
  const file = path.join(folder, name);
  if (!existsSync(file) || readFileSync(file, 'utf8') !== text) writeFileSync(file, text);
}
