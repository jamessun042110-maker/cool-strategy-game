/**
 * Writers write plain text and this turns it into content:
 *   node packages/voice/lab/add.mjs content/lines/because/owed.json < draft.txt
 * One line each: `key | text`, or `key | text | fn=R pos=4 letter=H did=share`. Lines that begin with # are left out. An item that is already
 * there with the same key and text is replaced. Items are sorted by key and stand one on a line, so that changes can be read.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const file = process.argv[2];
const old = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
const items = new Map(old.map((x) => [`${x.key}|${x.text}`, x]));
for (const line of readFileSync(0, 'utf8').split('\n')) {
  if (!line.trim() || line.startsWith('#')) continue;
  const [key, text, conditions = ''] = line.split(' | ').map((x) => x.trim());
  if (!text) throw new Error(`no text: ${line}`);
  const when = Object.fromEntries(conditions.split(/\s+/).filter(Boolean).map((c) => { const [k, v] = c.split('='); return [k, k === 'pos' ? Number(v) : v]; }));
  items.set(`${key}|${text}`, { key, text, when, slots: [...new Set([...text.matchAll(/\{([^}]*)\}/g)].map((m) => m[1]))] });
}
const sorted = [...items.values()].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
mkdirSync(path.dirname(file), { recursive: true });
writeFileSync(file, `[\n${sorted.map((x) => `  ${JSON.stringify(x)}`).join(',\n')}\n]\n`);
console.log(`${file}: ${sorted.length}`);
