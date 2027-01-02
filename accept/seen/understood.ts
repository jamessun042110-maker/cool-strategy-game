/**
 * Does somebody who has never seen the game understand what they read? Line by line, and a right guess counts as not understood.
 *
 *   node accept/seen/understood.ts --pages=night.json --pictures=/tmp/night --out=/tmp/sit --desks=6     a folder for every reader
 *   /tmp/sit/1/page [answers.json]                                                                       what a reader runs: one page after the other, and no way back
 *   node accept/seen/understood.ts --pages=night.json --at=/tmp/sit --marks=marks.json                   how many were understood, and the lines that were not
 *
 * `night.json` is a list of Page. `truth` says what a line means: who, what, and what the speaker wants. A reader never sees it, a marker does.
 * The file is copied into every reader's folder, so it needs nothing from the rest of the game.
 */
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const KINDS = { says: 'SOMEBODY SAYS OR WRITES', button: 'BUTTON', screen: 'ON THE SCREEN', you: 'YOU' } as const;
export const HOW = ['told', 'worked out', 'guess', 'no idea'] as const;
export interface Item { id: number; kind: keyof typeof KINDS; words: string; truth: string }
/** A page without items is only read. One with `gone` has no picture: what was on the page before it is asked about from memory. */
export interface Page { page: string; before?: string; gone?: boolean; items: Item[] }
export interface Answer { id: number; means: string; wants?: string; how: (typeof HOW)[number]; from?: string }
export interface Mark { id: number; desk: number; mark: 'right' | 'half' | 'wrong' | 'none'; missing?: string }
interface Kept { at: number; answers: Answer[] }

const read = <T>(file: string): T => JSON.parse(readFileSync(file, 'utf8')) as T;
const two = (n: number): string => String(n).padStart(2, '0');

/** A folder for one reader: the pictures in the order of play, the questions without the truth, and the one command. */
export function desk(where: string, pages: readonly Page[], pictures: string): void {
  mkdirSync(where, { recursive: true });
  pages.forEach((p, i) => p.gone || copyFileSync(join(pictures, `${p.page}.png`), join(where, `${two(i + 1)}.png`)));
  writeFileSync(join(where, '.pages.json'), JSON.stringify(pages.map((p) => ({ ...p, items: p.items.map(({ truth: _, ...rest }) => rest) }))));
  copyFileSync(fileURLToPath(import.meta.url), join(where, '.page.ts'));
  writeFileSync(join(where, 'page'), '#!/bin/bash\nexec node "$(dirname "$(readlink -f "$0")")/.page.ts" --next "$@" </dev/null\n');
  chmodSync(join(where, 'page'), 0o755);
}

/** Takes the answers for the page that lies open, if there are any, and shows the next one. */
export function next(where: string, given?: readonly Partial<Answer>[]): string {
  const pages = read<Page[]>(join(where, '.pages.json')), file = join(where, '.kept.json'), kept: Kept = existsSync(file) ? read<Kept>(file) : { at: 0, answers: [] };
  const open = pages[kept.at];
  if (open && given) {
    const fits = (i: Item): Partial<Answer> | undefined => given.find((g) => g.id === i.id && typeof g.means === 'string' && HOW.includes(g.how as Answer['how']));
    const missing = open.items.filter((i) => !fits(i));
    if (missing.length > 0) return `Still missing, or "how" is not one of ${HOW.join(', ')}: ${missing.map((i) => i.id).join(', ')}`;
    kept.answers.push(...open.items.map((i) => fits(i) as Answer)); kept.at += 1;
    writeFileSync(file, JSON.stringify(kept, null, 1));
  }
  const p = pages[kept.at];
  if (!p) return `That was the last page. All ${kept.answers.length} answers are kept. Say in two or three sentences what it was like to read this, and end.`;
  return [
    ...(p.before ? [p.before, ''] : []), `PAGE ${kept.at + 1} of ${pages.length}.${p.gone ? '' : ` Picture: ${join(where, `${two(kept.at + 1)}.png`)}`}`,
    p.items.length === 0 ? 'Look at the picture and read it once, as one reads in a game. Nothing is asked about it here. Hand in an empty list, [], to go on.'
      : p.gone ? 'The page is gone. Answer from memory, and do not open it again:' : 'Look at the picture, read it once as one reads in a game, and answer for these words on it:', '',
    ...p.items.map((i) => `  ${i.id}. ${KINDS[i.kind]}: ${i.words}`), '', `Hand in: ${join(where, 'page')} answers.json   with [{"id":..,"means":"..","wants":"..","how":"${HOW.join('|')}","from":".."}]`,
  ].join('\n');
}

/** Understood is what is marked right and was told by the words. Everything else has cost the reader something. */
export function count(pages: readonly Page[], desks: ReadonlyMap<number, readonly Answer[]>, marks: readonly Mark[]): string {
  const items = pages.flatMap((p) => p.items), markOf = (id: number, d: number): Mark | undefined => marks.find((m) => m.id === id && m.desk === d);
  const all = [...desks].flatMap(([d, answers]) => answers.map((a) => ({ d, a, item: items.find((i) => i.id === a.id)!, m: markOf(a.id, d) }))).filter((x) => x.item && x.m);
  const pct = (x: typeof all, yes: (r: (typeof all)[number]) => boolean): string => (x.length === 0 ? '-' : `${Math.round((100 * x.filter(yes).length) / x.length)}`);
  // Nobody can be told what they themselves would do, so there it is enough that it fits.
  const clear = (r: (typeof all)[number]): boolean => r.m!.mark === 'right' && (r.a.how === 'told' || r.item.kind === 'you'), right = (r: (typeof all)[number]): boolean => r.m!.mark === 'right';
  const row = (name: string, x: typeof all): string => `| ${name} | ${pct(x, clear)} | ${pct(x, right)} | ${pct(x, (r) => r.m!.mark === 'half')} | ${pct(x, (r) => r.m!.mark === 'wrong')} | ${pct(x, (r) => r.m!.mark === 'none')} |`;
  const out = [`${items.length} lines on ${pages.length} pages, ${desks.size} readers. In a hundred:`, '', '| | told and right | right at all | half | wrong | no idea |', '|---|---|---|---|---|---|', row('**All**', all)];
  const names = { says: 'What people say', button: 'Buttons', screen: 'Words of the page', you: 'What they would do' };
  for (const k of Object.keys(KINDS) as Item['kind'][]) if (all.some((r) => r.item.kind === k)) out.push(row(names[k], all.filter((r) => r.item.kind === k)));
  for (const d of desks.keys()) out.push(row(`Reader ${d}`, all.filter((r) => r.d === d)));
  const lines = items.map((item) => ({ item, x: all.filter((r) => r.item === item) })).filter(({ x }) => x.length > 0).map(({ item, x }) => ({ item, x, ok: x.filter(clear).length }));
  const missed = lines.filter(({ x, ok }) => x.length - ok > 1 || ok === 0).sort((a, b) => a.ok / a.x.length - b.ok / b.x.length);
  out.push('', `Lines that more than one reader did not get: ${missed.length} of ${lines.length}.`);
  for (const { item, x, ok } of missed) {
    out.push('', `**${item.id}. ${item.words}**  (${KINDS[item.kind].toLowerCase()}; told and right ${ok} of ${x.length}, right ${x.filter(right).length})`, `Meant: ${item.truth}`);
    for (const r of x.filter((y) => !clear(y))) out.push(`- ${r.m!.mark}, ${r.a.how}: "${r.a.means}"${r.a.wants ? ` Wants: "${r.a.wants}"` : ''}${r.m!.missing ? ` (${r.m!.missing})` : ''}`);
  }
  return `${out.join('\n')}\n`;
}

if (import.meta.main) {
  const arg = (name: string): string | undefined => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const pages = arg('pages'), out = arg('out'), at = arg('at'), marks = arg('marks');
  if (process.argv[2] === '--next') {
    const file = process.argv[3];
    let given: Partial<Answer>[] | undefined, wrong = '';
    if (file) try { given = read<Partial<Answer>[]>(file); } catch (e) { wrong = `That file cannot be read: ${(e as Error).message}`; }
    console.log(wrong || next(dirname(fileURLToPath(import.meta.url)), given));
  } else if (pages && out) {
    const n = Number(arg('desks') ?? 6);
    for (let i = 1; i <= n; i++) desk(join(out, String(i)), read<Page[]>(pages), arg('pictures') ?? dirname(pages));
    console.log(`${n} desks in ${out}`);
  } else if (pages && at && marks) {
    const desks = new Map<number, Answer[]>();
    for (let i = 1; existsSync(join(at, String(i), '.kept.json')); i++) desks.set(i, read<Kept>(join(at, String(i), '.kept.json')).answers);
    console.log(count(read<Page[]>(pages), desks, read<Mark[]>(marks)));
  } else { console.error('understood: See the head of this file for what it needs.'); process.exit(2); }
}
