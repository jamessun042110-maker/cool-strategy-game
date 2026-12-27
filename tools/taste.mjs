/**
 * Tries a line on Taste's list before you argue with it, or proves the list itself. Taste wrote it, and Harbour keeps it.
 *
 *   npm run taste -- "He put the coin in his pocket."      what the list says of this line
 *   npm run taste -- --in=content/motifs/hem/x.json "..."  the same in another place: a caption, a motif, code
 *   npm run taste --                                        every example in cases.json: what must be refused, and what must pass
 */
import { json } from './lib.mjs';
import { banned } from './checks/banned.mjs';

const here = (file) => json(`docs/taste/${file}`);
const list = here('banned.json');
// A share asks how often something happens in many lines, and there is only one here.
list.patterns = list.patterns.filter((p) => p.share === undefined);
const SPOKEN = 'content/lines/x.json';

/** What the list says of one text, as { rule, result, says }. */
function said(text, file = SPOKEN) {
  const lines = file.startsWith('content/') && file.endsWith('.json') && !/^\s*[[{]/.test(text);
  const source = { file, text: lines ? JSON.stringify([{ key: 'x', text }], null, 1) : text };
  const out = banned([file], [source], list);
  return [['refused', out.wrong], ['look', out.look]].flatMap(([result, all]) => all.map((x) => ({ result, rule: x.says.match(/\(([a-z0-9-]+)\)\. /)?.[1], says: x.says })));
}

const words = process.argv.slice(2);
const where = words.find((w) => w.startsWith('--in='))?.slice(5);
const texts = words.filter((w) => !w.startsWith('--'));
if (texts.length > 0) {
  for (const t of texts) {
    const all = said(t, where);
    console.log(`${JSON.stringify(t)}: ${all.length === 0 ? 'passes' : ''}`);
    for (const x of all) console.log(`  ${x.result === 'refused' ? 'REFUSED' : 'a look '} ${x.says}`);
  }
} else {
  const cases = here('cases.json');
  const pair = (c) => (typeof c === 'string' ? [c, undefined] : c);
  const wrong = [];
  let n = 0;
  for (const [result, rules] of [['refused', cases.refused], ['look', cases.look]]) for (const [rule, all] of Object.entries(rules)) {
    if (![...list.words, ...list.patterns, ...list.paths, ...list.counts].some((r) => r.id === rule)) wrong.push(`cases.json names a rule that is not in the list: ${rule}`);
    for (const c of all) { n++; if (!said(...pair(c)).some((x) => x.rule === rule && x.result === result)) wrong.push(`${rule} misses: ${JSON.stringify(c)}`); }
  }
  for (const c of cases.passes) { n++; for (const x of said(...pair(c))) wrong.push(`${x.rule} ${x.result === 'refused' ? 'refuses' : 'notes'} a good text: ${JSON.stringify(c)}`); }
  for (const c of cases.notRefused) { n++; for (const x of said(...pair(c))) if (x.result === 'refused') wrong.push(`${x.rule} refuses a good text: ${JSON.stringify(c)}`); }
  console.log(wrong.length === 0 ? `the list does what it says, on ${n} examples` : `${wrong.join('\n')}\n${wrong.length} of ${n} examples go wrong`);
  process.exitCode = wrong.length === 0 ? 0 : 1;
}
