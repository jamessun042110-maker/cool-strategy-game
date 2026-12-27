/**
 * For writers. Lines are written as plain text, one each: `key | text` or `key | text | fn=R letter=H did=judged type=LSI`. `#` begins a remark.
 *   node packages/voice/lab/lines.ts check draft.txt ...                       what a script can find
 *   node packages/voice/lab/lines.ts add content/lines/<file>.json draft.txt ... check, then put them into the game, sorted by key
 *   node packages/voice/lab/lines.ts show content/lines/<file>.json             back into plain text
 *   node packages/voice/lab/lines.ts count content/lines/<file>.json ...        how far the people lie apart, in hundredths of their lines
 * A line that is already there with the same key and words is replaced.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { VoiceLine } from '@holds/contracts';
import { check, spread, together } from './rules.ts';

export function parse(text: string): VoiceLine[] {
  return text.split('\n').filter((l) => l.trim() && !l.startsWith('#')).map((l) => {
    const [key = '', words = '', conditions = ''] = l.split(' | ').map((x) => x.trim());
    const when = Object.fromEntries(conditions.split(/\s+/).filter(Boolean).map((c) => { const [k = '', v = ''] = c.split('='); return [k, k === 'pos' ? Number(v) : v]; }));
    return { key, text: words, when: when as VoiceLine['when'], slots: [...new Set([...words.matchAll(/\{([^}]*)\}/g)].map((m) => m[1] as string))] };
  });
}
const read = (file: string): VoiceLine[] => (file.endsWith('.json') ? (JSON.parse(readFileSync(file, 'utf8')) as VoiceLine[]) : parse(readFileSync(file, 'utf8')));

const [verb, ...files] = process.argv.slice(2);
if (verb === 'show') for (const l of read(files[0] as string)) console.log([l.key, l.text, ...(Object.keys(l.when).length > 0 ? [Object.entries(l.when).map((c) => c.join('=')).join(' ')] : [])].join(' | '));
if (verb === 'count') for (const by of ['type', 'letter'] as const) console.log(spread(files.flatMap(read), by).join('\n'));
if (verb === 'check' || verb === 'add') {
  const lines = (verb === 'add' ? files.slice(1) : files).flatMap(read), found = [...lines.flatMap(check), ...together(lines)];
  for (const f of found) console.log(`${f.result.toUpperCase()}  ${f.says}${f.line ? `\n      ${f.line.key} | ${f.line.text}` : ''}`);
  console.log(`${lines.length} lines, ${found.filter((f) => f.result === 'fail').length} fail, ${found.filter((f) => f.result === 'look').length} to look at`);
  if (found.some((f) => f.result === 'fail')) process.exitCode = 1;
  else if (verb === 'add') {
    const target = files[0] as string, all = new Map((existsSync(target) ? read(target) : []).concat(lines).map((l) => [`${l.key}|${l.text}`, l]));
    const sorted = [...all.values()].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, `[\n${sorted.map((x) => `  ${JSON.stringify(x)}`).join(',\n')}\n]\n`);
    console.log(`${target}: ${sorted.length}`);
  }
}
