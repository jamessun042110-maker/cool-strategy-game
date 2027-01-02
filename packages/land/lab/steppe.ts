/**
 * The real country, left alone. Run with node from the root of the repository.
 *   node packages/land/lab/steppe.ts --seed=3 --years=5 [--figures=<file>]     how many tents, animals and facts there are in every land, year by year
 * `--figures`: World's page with the winter grass of every land, as long as it is not in the content.
 */
import { readFileSync } from 'node:fs';
import type { Act, Content, Int, State } from '@holds/contracts';
import { steppe } from '@holds/contracts/content';
import { PARTS, whole } from '@holds/whole';
import { cityContent, totalOf, type Quarter } from '@holds/city';

const arg = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('='))) as Record<string, string | undefined>;
interface Figure { id: string; tents: Int; riders: Int; winter: Int; summer: Int; herds: never[]; gifts: never[] }
export function withFigures(content: Content, file: string | undefined): Content {
  if (!file) return content;
  const by = new Map((JSON.parse(readFileSync(file, 'utf8')) as { lands: Figure[] }).lands.map((l) => [`l:${l.id}`, l]));
  return { ...content, lands: content.lands!.map((l) => { const f = by.get(l.id); return f ? { ...l, tents: f.tents, riders: f.riders, winter: f.winter, summer: f.summer, herds: f.herds } : l; }) };
}
export const waitUntil = (at: Int): Act => ({ by: 'p:you', verb: 'wait', to: [], venue: 'hall', at: 'l:blue-lake', before: [], about: null, say: null, give: [], want: [], until: at });

const content = withFigures(steppe, arg.figures), c = cityContent(content, (id) => content.knobs.find((x) => x.id === id)!.value)!, YEAR = 518400, base = (id: string): string => id.split('/')[0]!;
const k = whole(content, PARTS.filter((x) => x !== 'land')), begin = (seed: Int): State => k.begin(seed, { first: true, lastNight: [], rivals: 0 } as never);
const on = (s: State, until: Int): State => { while (s.slices.time.now < until) s = k.play(s, waitUntil(until)).state; return s; };
interface Row { tents: Int; each: Int; full: Int; worst: Int }
function look(s: State): Record<string, Row> {
  const { places, city } = s.slices.land;
  return Object.fromEntries(Object.values(places).filter((p) => Object.values(city!.camps).some((x) => base(x.at) === p.id)).map((p) => {
    const all = Object.values(city!.quarters).filter((q: Quarter) => base(q.at) === p.id), grass = Object.values(city!.camps).filter((x) => base(x.at) === p.id).reduce((n, x) => n + x.grass, 0), has = totalOf(all, c);
    return [p.id, { tents: p.households, each: Math.floor(has / p.households), full: Math.floor((has * 100) / grass), worst: Math.max(...all.map((q) => q.rung)) }];
  }));
}
const kindsOf = (s: State): Map<string, Int> => { const n = new Map<string, Int>(); for (const f of Object.values(s.facts)) if (f && f.at > 0) n.set(f.kind, (n.get(f.kind) ?? 0) + 1); return n; };

if (process.argv[1]?.endsWith('steppe.ts')) {
  const years = Number(arg.years ?? 5), began = process.hrtime.bigint(), took = (): string => `${Number((process.hrtime.bigint() - began) / 1_000_000n)} ms`;
  if (arg.seeds) {
    // Many reigns: how each land stands at the end beside its beginning, and how many months of 100 somebody there had thin soup or less.
    const all: Record<string, { grew: Int[]; each: Int[]; full: Int[]; thin: Int; worse: Int; months: Int }> = {}, pc = (xs: Int[], p: Int): Int => [...xs].sort((a, b) => a - b)[Math.floor(((xs.length - 1) * p) / 100)]!;
    let moved = 0, left = 0, hard = 0, dry = 0;
    for (let seed = 1; seed <= Number(arg.seeds); seed++) {
      let s = begin(seed); const first = look(s);
      for (let m = 2; m <= years * 12; m++) {
        s = on(s, m * 43200);
        for (const [id, r] of Object.entries(look(s))) { const a = (all[id] ??= { grew: [], each: [], full: [], thin: 0, worse: 0, months: 0 }); a.months++; if (r.worst >= 2) a.thin++; if (r.worst >= 3) a.worse++; }
        for (const f of Object.values(s.facts)) if (f && f.at >= (m - 1) * 43200 && f.at < m * 43200) { if (f.kind === 'moved-house') moved += f.data.households; if (f.kind === 'camp.left') left++; if (f.kind === 'sky.hard-winter') hard++; if (f.kind === 'sky.drought') dry++; }
      }
      const end = look(s);
      for (const id in end) { const a = all[id]!; a.grew.push(Math.floor((end[id]!.tents * 100) / first[id]!.tents)); a.each.push(end[id]!.each); a.full.push(end[id]!.full); }
    }
    console.log(`${arg.seeds} reigns of ${years} years. Each column: 10 in 100, the middle, 90 in 100.\n${'land'.padEnd(16)}tents, 100 at first     sheep for a tent       grass eaten, of 100    months of 100 with thin soup, or ewes killed`);
    for (const id in all) { const a = all[id]!, row = (xs: Int[]): string => [10, 50, 90].map((p) => String(pc(xs, p)).padStart(6)).join('') + '     '; console.log(id.padEnd(16) + row(a.grew) + row(a.each) + row(a.full) + `${Math.round((a.thin * 100) / a.months)} ${Math.round((a.worse * 100) / a.months)}`); }
    console.log(`In one reign ${Math.round(moved / Number(arg.seeds))} tents moved to another land, ${Math.round((hard * 10) / Number(arg.seeds)) / 10} hard winters, ${Math.round((dry * 10) / Number(arg.seeds)) / 10} droughts. ${took()}`);
  } else {
    let s = begin(Number(arg.seed ?? 1)); const rows = [look(s)];
    for (let y = 1; y <= years; y++) { s = on(s, y * YEAR - 30 * 1440); rows.push(look(s)); }
    console.log('tents / animals of a tent, counted in sheep / how much of the winter grass is eaten, at the end of January');
    for (const id in rows[0]) console.log(id.padEnd(18), (s.slices.land.places[id as 'l:']!.answersTo ?? '').padEnd(12), rows.map((r) => `${r[id]?.tents ?? 0}/${r[id]?.each ?? 0}/${r[id]?.full ?? 0}%`.padStart(15)).join(''));
    console.log([...kindsOf(s)].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([kind, n]) => `${kind} ${n}`).join(', '));
    console.log(`${Object.keys(s.slices.court.people).length} people, ${Object.keys(s.facts).length} facts kept, ${took()}, state ${Math.floor(JSON.stringify(s).length / 1024)} KB, camps ${Math.floor(JSON.stringify(s.slices.land.city).length / 1024)} KB`);
  }
}
