/** Is one mixture of ties always safe? Sixteen scripts, some odd ones and a reader, in the same worlds. */
import type { Int } from '@holds/contracts';
import { YEAR } from './realm.ts';
import { FIXED, RULERS, SPECIAL } from './rulers.ts';
import { answering, begin, type Setting } from './run.ts';

export const SIZE = 16;
export const NAMES: string[] = [...Object.keys(FIXED), ...Object.keys(SPECIAL), 'reader'];
interface Line { seed: Int; name: string; had: Int; at15: Int; at25: Int; road: Int; halved: boolean }
export function one(seed: Int, name: string, set: Omit<Setting, 'size'>): Line {
  const l = begin(seed, name, { ...set, size: SIZE }), had = answering(l);
  l.sim.run(16 * YEAR);
  const at15 = answering(l), road = l.own.road / 1440 / 15;
  l.sim.later(16 * YEAR, 'end');
  l.sim.run(26 * YEAR);
  return { seed, name, had, at15, at25: answering(l), road, halved: halved(l.own.lost, SIZE) };
}
/** Half of the realm went within sixty days, at some time in the first ten years. */
export function halved(lost: { day: Int }[], size: Int): boolean {
  const early = lost.filter((x) => x.day < 11 * 360);
  return early.some((x) => early.filter((y) => y.day >= x.day && y.day < x.day + 60).length >= size / 2);
}
export const mean = (ns: number[]): number => ns.reduce((a, b) => a + b, 0) / Math.max(1, ns.length);
export const per = (n: number): string => `${Math.round(n * 100)}`.padStart(4);

export function show(lines: Line[]): string[] {
  const seeds = [...new Set(lines.map((x) => x.seed))], by = new Map(lines.map((x) => [`${x.seed} ${x.name}`, x])), names = [...new Set(lines.map((x) => x.name))];
  const fixed = names.filter((n) => n in FIXED), score = (seed: Int, name: string): number => { const x = by.get(`${seed} ${name}`)!; return (x.at15 + x.at25) / x.had; };
  const best = new Map(seeds.map((s) => [s, Math.max(...fixed.map((n) => score(s, n)))]));
  const rows = names.map((name) => {
    const of = lines.filter((x) => x.name === name);
    const sole = mean(seeds.map((s) => { const top = fixed.filter((n) => score(s, n) >= best.get(s)! - 1e-9); return top.includes(name) ? 1 / top.length : 0; }));
    const near = mean(seeds.map((s) => (score(s, name) >= 0.9 * best.get(s)! ? 1 : 0)));
    return { name, a: mean(of.map((x) => x.at15 / x.had)), b: mean(of.map((x) => x.at25 / x.had)), sole, near, half: mean(of.map((x) => (x.halved ? 1 : 0))), road: mean(of.map((x) => x.road)) };
  });
  const out = [`${seeds.length} worlds, ${SIZE} places`, '', `${'ruler'.padEnd(14)} 15 y  25 y  best  near  half gone  days on the road`];
  for (const r of [...rows].sort((x, y) => y.a + y.b - x.a - x.b)) out.push(`${r.name.padEnd(14)}${per(r.a)}  ${per(r.b)}  ${per(r.sole)}  ${per(r.near)}  ${per(r.half)}       ${r.road.toFixed(0).padStart(4)}`);
  const on = rows.filter((r) => fixed.includes(r.name));
  if (on.length === 0) return out;
  const top = (worth: (r: (typeof on)[number]) => number): (typeof on)[number] => on.reduce((x, y) => (worth(y) > worth(x) ? y : x)), most = top((r) => r.sole), close = top((r) => r.near), first = top((r) => r.a + r.b);
  out.push('', `Worlds in which one mixture is best         ${per(most.sole)}  ${most.name}   pass at most 20, fail over 30`, `Worlds in which one is within a tenth       ${per(close.near)}  ${close.name}   pass at most 40, fail over 50`);
  if (names.includes('reader')) {
    const wins = (than: (s: Int) => number): string => per(mean(seeds.map((s) => (score(s, 'reader') > than(s) ? 1 : 0))));
    out.push(`Reader beats the best of all sixteen        ${wins((s) => best.get(s)!)}   pass at least 65, fail under 55`, `Reader beats it or is as good               ${wins((s) => best.get(s)! - 0.01)}`, `Reader beats ${first.name.padEnd(30)} ${wins((s) => score(s, first.name))}`);
  }
  for (const [name, says] of [['neighbours', 'Swearing to every neighbour'], ['grower', 'The even ruler who also does that']] as const)
    if (names.includes(name)) out.push(`${says.padEnd(34)} beats all of them ${per(mean(seeds.map((s) => (names.every((n) => n === 'neighbours' || n === 'grower' || score(s, name) > score(s, n)) ? 1 : 0))))}`);
  return out;
}
