/**
 * Sheets for a blind judge: who somebody is, only from what they say and do (people.md 23, "Blind judge").
 *
 *   node accept/seen/judge.ts --out=/tmp/sheets                       96 people on 8 sheets, and key.json for whoever counts
 *   node accept/seen/judge.ts --out=/tmp/sheets --without=letter      the same people without the scenes by letter
 *   node accept/seen/judge.ts --out=/tmp/sheets --count=answers.json  how many were right: [{ "sheet": 1, "person": 1, "first": ["D", "C"], "type": ["SEE", "ESE"] }]
 *
 * People are dealt evenly over the sixteen types and the four first letters, and then shuffled, so a judge cannot reckon who is still missing.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { APART, LIFE, SCENES, play } from '@holds/lab/scenes';
import { LETTERS, TYPES, codes, dice, layers, mind } from '@holds/lab/stage';
import { WHERE, shown } from '@holds/lab/words';
import type { Code, Int, Venue } from '@holds/contracts';

/** Six people of every type, with every first letter equally often. */
export function dealt(seed: Int, rounds: Int = 6): Code[] {
  const d = dice(seed), all = codes();
  const list = TYPES.flatMap((type, t) => Array.from({ length: rounds }, (_, i) => {
    const first = LETTERS[(t + i) % 4]!, fit = all.filter((c) => { const l = layers(c); return l.type === type && l.letters[0] === first && !l.strained; });
    return d.pick(fit, 'judge', type, String(i));
  }));
  return list.map((code, i) => ({ code, at: d.int(0, 999_999, 'shuffle', String(i)) })).sort((a, b) => a.at - b.at).map((x) => x.code);
}
/** What can be seen and heard, and nothing that only the Lab knows, such as how somebody talks. */
export function sheet(people: readonly Code[], without: readonly Venue[] = []): string {
  const m = mind(), scenes = SCENES.filter((s) => !without.includes(s.where)), out = [LIFE, APART.replace('twelve', String(scenes.length)).replace('scenes do', 'situations do'), '', '# The situations'];
  scenes.forEach((s, i) => out.push('', `**${i + 1}. ${WHERE[s.where]}: ${s.title}.** ${s.stands} ${s.you}`));
  people.forEach((code, n) => {
    out.push('', `# Person ${n + 1}`, '');
    scenes.forEach((scene, i) => {
      const met = play(scene, code, m), { holds, says, does, gaps, after, ofYou } = shown(met, false);
      out.push(`${i + 1}. ${[holds, says, does, ...gaps.map((g) => `${g.gap}: ${g.with}.`), after, ofYou, met.why && `Asked why, they would say: "${met.why}"`].filter(Boolean).join(' ')}`);
    });
  });
  return `${out.join('\n')}\n`;
}
export interface Guess { sheet: Int; person: Int; first: string[]; type: string[] }
/** How many in a hundred were right at the first guess and at the second, and what the same answers would reach if they belonged to somebody else. */
export function count(key: readonly Code[][], guesses: readonly Guess[]): string {
  const rows = guesses.map((g) => ({ g, l: layers(key[g.sheet - 1]![g.person - 1]!) })), n = rows.length, pct = (x: Int): Int => Math.round((100 * x) / n);
  const right = (by: Int, of: 'first' | 'type', tries: Int): Int => rows.filter(({ g }, i) => { const { l } = rows[(i + by) % n]!; return g[of].slice(0, tries).includes(of === 'first' ? l.letters[0] : l.type); }).length;
  const chance = (of: 'first' | 'type'): Int => pct(Math.round(Array.from({ length: n - 1 }, (_, i) => right(i + 1, of, 1)).reduce((a, b) => a + b, 0) / (n - 1)));
  const by = <K extends string>(all: readonly K[], of: 'first' | 'type'): string => all.map((k) => {
    const its = rows.filter(({ l }) => (of === 'first' ? l.letters[0] : l.type) === k), ok = its.filter(({ g }) => g[of][0] === k).length, wrong: Record<string, Int> = {};
    for (const { g } of its) if (g[of][0] !== k) wrong[g[of][0]!] = (wrong[g[of][0]!] ?? 0) + 1;
    return `  ${k} ${ok} of ${its.length}${Object.keys(wrong).length > 0 ? `, taken for ${Object.entries(wrong).sort((a, b) => b[1] - a[1]).map(([w, x]) => `${w} ${x}`).join(', ')}` : ''}`;
  }).join('\n');
  return [
    `${n} people`, `First letter: ${pct(right(0, 'first', 1))} in 100, with a second guess ${pct(right(0, 'first', 2))}. The same answers given to somebody else: ${chance('first')}.`, by(LETTERS, 'first'),
    `Type: ${pct(right(0, 'type', 1))} in 100, with a second guess ${pct(right(0, 'type', 2))}. The same answers given to somebody else: ${chance('type')}.`, by(TYPES, 'type'),
  ].join('\n');
}

if (import.meta.main) {
  const arg = (name: string): string | undefined => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const out = arg('out'), SIZE = 12;
  if (!out) { console.error('judge: Say where: node accept/seen/judge.ts --out=/tmp/sheets'); process.exit(2); }
  const answers = arg('count');
  if (answers) console.log(count(JSON.parse(readFileSync(`${out}/key.json`, 'utf8')) as Code[][], JSON.parse(readFileSync(answers, 'utf8')) as Guess[]));
  else {
    const all = dealt(Number(arg('seed') ?? 1)), without = (arg('without')?.split(',') ?? []) as Venue[], sheets = Array.from({ length: Math.ceil(all.length / SIZE) }, (_, i) => all.slice(i * SIZE, (i + 1) * SIZE));
    mkdirSync(out, { recursive: true });
    sheets.forEach((people, i) => writeFileSync(`${out}/${i + 1}.md`, sheet(people, without)));
    writeFileSync(`${out}/key.json`, `${JSON.stringify(sheets, null, 1)}\n`);
    console.log(`${all.length} people on ${sheets.length} sheets in ${out}`);
  }
}
