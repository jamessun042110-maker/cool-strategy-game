/** Plays part of a reign with whoever does anything, and prints who is there and what happened. `node packages/court/lab/look.ts --seed=1 --days=60 [--stub=mind]` */
import type { FactKind } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { diceOf, stubsIn, whole } from '@holds/whole';
import { anything } from '@holds/whole/robot';

const words = process.argv.slice(2), number = (name: string, usual: number): number => Number(words.find((w) => w.startsWith(`--${name}=`))?.split('=')[1] ?? usual);
const seed = number('seed', 1), days = number('days', 60), k = whole(content, stubsIn(words), { watched: !words.includes('--fast') });
let s = k.begin(seed, { first: false, lastNight: [], rivals: 0 });
const { court } = s.slices, year = 518400;
if (words.includes('--people')) for (const p of Object.values(court.people)) {
  const post = Object.values(court.posts).filter((x) => x.who === p.id).map((x) => x.job).join(',');
  console.log(p.id.padEnd(28), p.name.padEnd(10), p.sex, String(Math.floor(-p.born / year)).padStart(3), p.home.padEnd(24), String(p.code).padEnd(12), post.padEnd(14), p.kin.map((x) => `${x.as}:${x.who.slice(2)}`).join(' '), p.dead === null ? '' : 'dead');
}
console.log(Object.keys(court.people).length, 'people', Object.keys(court.posts).length, 'posts', court.seats.map((x) => x?.slice(2) ?? '-').join(' '), 'door', court.doorkeeper);
const seen = new Set(Object.keys(s.facts)), counts = new Map<FactKind, number>();
let acts = 0;
while (s.slices.time.now < days * 1440 && !s.slices.chronicle.end) {
  const v = k.view(s, court.leader);
  const act = anything.choose(v, diceOf(seed + acts++));
  s = k.play(s, act).state;
  for (const id in s.facts) if (!seen.has(id)) {
    seen.add(id);
    const f = s.facts[id as `f:${string}`]!;
    counts.set(f.kind, (counts.get(f.kind) ?? 0) + 1);
    if (words.includes('--facts')) console.log((f.at / 1440).toFixed(2).padStart(8), f.kind.padEnd(14), (f.by ?? '-').slice(2).padEnd(18), f.who.map((x) => x.slice(2)).join(',').padEnd(24), f.where ?? 'road', f.act ? `${f.act.verb}/${f.act.venue}/${f.act.say?.aim ?? ''} ${f.act.about ?? ''}` : '', JSON.stringify(f.data));
  }
}
console.log(acts, 'acts, day', Math.floor(s.slices.time.now / 1440), [...counts].sort((a, b) => b[1] - a[1]).map(([x, n]) => `${x} ${n}`).join(', '));
const alive = Object.values(s.slices.court.people).filter((p) => p.dead === null).length, vows = Object.values(s.slices.court.vows);
console.log(alive, 'alive', vows.length, 'vows', JSON.stringify(s).length, 'bytes');
