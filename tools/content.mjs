/**
 * Reads every file in content/ and tuning/ and writes two modules that Node and the browser both import:
 * `@holds/contracts/content` for the rules and `@holds/contracts/drawn` for motifs and heads. Runs before check, test, dev and e2e.
 * Nobody keeps a list: one file is one thing (or a list of things of one kind), and the folder says which kind.
 * The modules end in `satisfies`, so `npm run check` refuses a field that a kind does not have.
 */
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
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
  tuning: 'knobs',
  // Not part of the rules. Cloth and Faces import these.
  'content/motifs': 'motifs',
  'content/heads': 'heads',
};
const DRAWN = { motifs: 'Motif[]', heads: 'Json[]' };

const folders = Object.keys(KINDS).sort((a, b) => b.length - a.length);
const found = Object.fromEntries(Object.values(KINDS).map((k) => [k, []]));
const wrong = [];
const seen = new Map();

for (const top of ['content', 'tuning']) for (const name of readdirSync(path.join(root, top), { recursive: true }).sort()) {
  const file = path.posix.join(top, name.split(path.sep).join('/'));
  if (!file.endsWith('.json')) continue;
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
    found[KINDS[folder]].push(`    /* ${file} */ ${JSON.stringify(item)},`);
  }
}
if (wrong.length > 0) {
  console.error(wrong.join('\n'));
  process.exit(1);
}

const list = (kind) => (found[kind].length > 0 ? `[\n${found[kind].join('\n')}\n  ]` : '[]');
const head = '// Written by tools/content.mjs. Do not edit it. The file named on a line is the one to repair.\n';
const folder = path.join(root, 'packages/contracts/.cache');
mkdirSync(folder, { recursive: true });

const rules = [...new Set(Object.values(KINDS))].filter((k) => !DRAWN[k]).sort();
writeFileSync(path.join(folder, 'content.ts'), `${head}import type { Content } from '@holds/contracts';

export const content = {
${rules.map((k) => `  ${k}: ${list(k)},`).join('\n')}
} satisfies Content as Content;
`);
writeFileSync(path.join(folder, 'drawn.ts'), `${head}import type { Json, Motif } from '@holds/contracts';

${Object.entries(DRAWN).map(([k, type]) => `export const ${k} = ${list(k)} satisfies ${type} as ${type};`).join('\n')}
`);
