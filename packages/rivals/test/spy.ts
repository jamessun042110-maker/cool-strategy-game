/** For whoever wants to know why a ruler did something: every plan they weigh, on each day on which they think. `SPY=w:white-well npx vitest run … --reporter=verbose` */
import type { Ctx, Due, Fact, PowerId } from '@holds/contracts';
import type { Half } from '../src/half.ts';
import { consent, liking } from '../src/plan/council.ts';
import { grip, look } from '../src/plan/know.ts';
import { weigh } from '../src/plan/turn.ts';

const DAY = 1440, who = process.env.SPY as PowerId | undefined;
export function weighed(d: Due, c: Ctx<'rivals'>, of: PowerId): string[] {
  const w = c.mine.powers[of], x = d.data as { who?: string } | string | null, k = w && (typeof x === 'string' ? x : x?.who) === of && (d.what.startsWith('turn') || d.what === 'blow') ? look(c, w) : null;
  if (!k) return [];
  return [`DAY ${Math.floor(k.now / DAY)} ${d.what} begun ${JSON.stringify(c.mine.moods?.[of]?.begun ?? null)} said ${JSON.stringify(c.mine.plans[of]?.[0] ?? null)} refused ${[...k.refused].join(' ')} wrongs ${[...k.wrongs.keys()].join(' ')} fears ${[...k.fears.keys()].join(' ')} friends ${[...k.friends].join(' ')} lost ${[...k.lost.keys()].join(' ')}`, `  own: ${k.places.filter((i) => i.whose === of).map((i) => `${i.id} ${i.holder} ${i.voice} ${i.days} grip ${grip(k, i, c)}`).join('; ')}`, ...weigh(k, c, 6, null).map((p) => {
    const says = consent(p, k, c), i = k.of(p.at)!;
    return `  ${p.points} ${p.kind} ${p.say.aim} ${p.say.about} at ${p.at} of ${i.whose} in ${p.ready}+${p.days} days, men ${p.men} against ${i.men}, ${i.households} homes, wall ${i.wall}, grip ${grip(k, i, c)}, odds ${p.odds}, liking ${liking(p, k, c).points}, carrier ${says.carrier.does} ${says.carrier.because.map((r) => r.kind + r.weight).join(',')}, against ${says.no.length}/${k.power.council.length} ${says.no.map((n) => `${n.does} ${n.because[0].kind}`).join('; ')}`;
  })];
}
const TOLD = new Set<Fact['kind']>(['order.given', 'asked', 'answered', 'order.done', 'order.bent', 'field.won', 'field.lost', 'raid.done', 'place.joined', 'place.left', 'cannot', 'vow.made', 'war.called', 'mustered', 'gate.opened']);
export const told = (f: Fact): string | null => (TOLD.has(f.kind) ? `${Math.floor(f.at / DAY)} ${f.kind} ${f.where} ${f.by} ${f.act?.verb ?? ''} ${f.act?.say?.aim ?? ''} ${f.act?.say?.about ?? f.act?.about ?? ''} ${JSON.stringify(f.data)} ${f.because?.map((r) => `${r.kind}${r.weight} ${r.line}`).join(',') ?? ''}` : null);
/** The same half, which says aloud what it thinks if somebody has asked it to. */
export const spied = (half: Half): Half => (who ? {
  ...half,
  due(d, c) { for (const line of weighed(d, c, who)) console.log(line); return half.due!(d, c); },
  hear(f, c) { const line = told(f); if (line) console.log(line); return half.hear!(f, c); },
} : half);
