/**
 * Somebody who presses whatever is there, for a minute at four tables at once. It finds what no careful player finds: errors, raw keys, dead and
 * covered buttons, cut words. At the end each reign is played through the rules again, so the page and the rules must agree about it.
 *
 *   node tools/play/wander.ts                      freezes the game as it stands here, and wanders for 60 seconds
 *   node tools/play/wander.ts --in=dist/play       in a folder that is frozen already
 *   node tools/play/wander.ts --seed=7 --seconds=300 --tables=2 --at='?rehearsal'
 *
 * The exit code is 1 if the page broke, hung, or did not agree with the rules. Everything else is a list for whoever draws the page.
 */
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Size } from './src/keep.ts';
import { Table } from './src/keeper.ts';
import { again, find } from './src/again.ts';

const root = fileURLToPath(new URL('../..', import.meta.url));
const o: Record<string, string> = { seed: '1', seconds: '60', tables: '4', at: '?rules' };
for (const word of process.argv.slice(2)) {
  const [, name, value] = word.match(/^--(in|out|seed|seconds|tables|at)=(.+)$/s) ?? [];
  if (!name) { console.error(`wander does not know ${word}`); process.exit(2); }
  o[name] = value!;
}
const out = path.resolve(o['out'] ?? mkdtempSync(path.join(tmpdir(), 'wander-')));
const from = path.resolve(o['in'] ?? path.join(out, 'game-of-now'));
if (!o['in']) {
  const made = spawnSync('node', ['tools/play/freeze.ts', `--out=${from}`, `--at=${o['at']}`], { cwd: root, encoding: 'utf8' });
  if (made.status !== 0) { console.error(made.stderr || made.stdout); process.exit(2); }
}
/** Desks as people have them. */
const DESKS: Size[] = [[1920, 1080, 1], [1536, 864, 1.25], [1280, 720, 1], [1440, 900, 2]];
/** What leads out of the reign, or only to the leaves about the game itself. */
const AWAY = /^(?:Report|Settings|Keys|Open a (?:saved )?copy|New (?:reign|game)|Go on|Continue|End it|Save|Copy|Give)/i;
const WORDS = ['Marrec', '12', 'grain', 'Because I said so.', '0', 'It was always like that, and nobody ever asked why.'];

interface Press { n: string; name: string; field: boolean }
/** Every control that can be pressed, as a reader finds it in the text. */
const presses = (text: string): Press[] =>
  [...text.matchAll(/\[(\d+)\] (.*?)(?= {3}\[|\. \[| \[|$)/gm)].filter((m) => !/cannot be pressed now|lies over it/.test(m[2]!)).map((m) => ({ n: m[1]!, name: m[2]!, field: /empty field|: "/.test(m[2]!) }));

interface Walk { who: string; steps: number; end: string; faults: Found[]; broke: string[]; agrees: string }
interface Found { kind: string; what: string; after: string; state: string | null }

async function walk(i: number): Promise<Walk> {
  const who = `wanderer-${i + 1}`, home = path.join(out, who), pick = chance(Number(o['seed']) * 1000 + i);
  mkdirSync(path.join(home, '.play'), { recursive: true });
  cpSync(path.join(from, 'build.json'), path.join(home, 'build.json'));
  const table = new Table(home), size = DESKS[i % DESKS.length]!, until = Date.now() + Number(o['seconds']) * 1000, broke: string[] = [];
  const say = async (cmd: string, ...words: string[]): Promise<string> => {
    const { text } = await table.answer({ cmd, words, ...(cmd === 'open' ? { opening: { as: who, size, save: null, still: true, frame: false } } : {}) });
    if (/Something on the page broke|has not answered|does not answer|went dark/.test(text) && cmd !== 'report') broke.push(`${cmd} ${words.join(' ')}: ${text.split('\n')[0]!}\n    ${await say('report', `After ${steps} steps, wandering with seed ${o['seed']}.`)}`);
    return text;
  };
  // Every other one is in a hurry, or nobody would see the second week.
  const hurry = i % 2 === 1 ? /^(?:Let (?:me sleep|time (?:run|pass))|Until )/ : /^$/;
  let steps = 0, before = new Set<string>(), end = '';
  await say('open');
  for (const words of [/^New (?:reign|game)/, /^Begin the first night/]) {
    const first = presses(await say('read')).find((p) => words.test(p.name));
    if (first) await say('click', first.n);
  }
  while (Date.now() < until && broke.length < 3) {
    const text = await say('read'), all = presses(text).filter((p) => !AWAY.test(p.name));
    if (all.length === 0) { end = `Nothing could be pressed any more:\n${text}`; break; }
    // Mostly on with what has just come up, or a sentence would never be finished.
    const fresh = all.filter((p) => !before.has(p.name)), on = all.filter((p) => hurry.test(p.name));
    const from = on.length > 0 && pick(10) < 4 ? on : fresh.length > 0 && pick(10) < 7 ? fresh : all, p = from[pick(from.length)]!;
    before = new Set(all.map((x) => x.name));
    if (p.field) await say('type', p.n, WORDS[pick(WORDS.length)]!); else await say('click', p.n);
    steps++;
  }
  end ||= (await say('read')).match(/DAYS AHEAD\n\s+(.*)/)?.[1] ?? '';
  await say('look');
  const report = (await say('report', `The end of ${steps} steps, wandering with seed ${o['seed']}.`)).match(/Saved: (.*\.json)/)?.[1];
  await say('done', 'bye');
  return { who: `${who} (${size[0]} x ${size[1]} at ${size[2]})`, steps, end, faults: faults(home, who), broke, agrees: report ? await agrees(path.resolve(home, report)) : 'No report could be made.' };
}
function faults(home: string, who: string): Found[] {
  const dir = path.join(home, 'kept', who);
  return readdirSync(dir).filter((f) => f.endsWith('-faults.jsonl')).flatMap((f) => readFileSync(path.join(dir, f), 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l) as Found));
}
async function agrees(file: string): Promise<string> {
  if (!existsSync(file)) return `No report at ${file}.`;
  const { whole } = await import('@holds/whole'), { content } = await import('@holds/contracts/content');
  try {
    const got = again(whole(content), find(JSON.parse(readFileSync(file, 'utf8'))));
    return got.how === 'same' ? 'same' : `${got.how === 'broke' ? `the rules break: ${got.broke!.error.split('\n')[0]!}` : 'the rules give another moment'}. node tools/play/replay.ts ${file} --here`;
  } catch (e) { return `${(e as Error).message} ${file}`; }
}
/** The same seed presses the same things, as long as the page is the same. */
function chance(seed: number): (n: number) => number {
  let x = seed + 1;
  return (n) => { x = (Math.imul(x, 1_664_525) + 1_013_904_223) >>> 0; return Math.floor((x / 2 ** 32) * n); };
}

process.env['PLAY_GAME'] = path.join(from, 'game');
process.env['PLAY_REPORTS'] ??= path.join(out, 'reports');
const walks = await Promise.all(Array.from({ length: Number(o['tables']) }, (_, i) => walk(i)));
for (const w of walks) console.log(`${w.who}: ${w.steps} steps, as far as ${w.end}. The rules agree: ${w.agrees}.${w.broke.map((b) => `\n  *** ${b}`).join('')}`);
// One line for each thing, however often it was met, the most frequent first.
const met = new Map<string, { n: number; first: Found }>();
for (const f of walks.flatMap((w) => w.faults)) {
  const what = f.kind === 'raw-key' || f.kind === 'code' ? f.what.split(' in "')[0]! : f.what.replace(/\d+/g, '0').slice(0, 70), key = `${f.kind}: ${what}`, one = met.get(key);
  if (one) one.n++; else met.set(key, { n: 1, first: f });
}
const kinds = Map.groupBy([...met.values()], (x) => x.first.kind);
/** The worst first. A name that says it in other words is a fault only for whoever listens or speaks to the page. */
const WORST = ['error', 'stuck', 'dialog', 'missing-file', 'empty-page', 'broken-text', 'raw-key', 'code', 'dead-click', 'covered', 'off-page', 'cut', 'no-name', 'same-name', 'slow', 'unsettled', 'small-text', 'other-name'];
const rank = (kind: string) => (WORST.includes(kind) ? WORST.indexOf(kind) : -1);
for (const [kind, all] of [...kinds].sort((a, b) => rank(a[0]) - rank(b[0]))) {
  console.log(`\n${kind} (${all.length})`);
  for (const { n, first } of all.sort((a, b) => b.n - a.n).slice(0, 12)) console.log(`  ${n} x ${first.what.split('\n')[0]!.slice(0, 150)}   [${first.state ?? ''}, after ${first.after}]`);
  if (all.length > 12) console.log(`  and ${all.length - 12} more`);
}
console.log(`\nEverything lies in ${out}`);
process.exit(walks.some((w) => w.broke.length > 0 || w.agrees !== 'same') ? 1 : 0);
