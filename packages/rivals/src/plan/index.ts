/** What rulers believe, want and do. */
import type { Aim, Fact } from '@holds/contracts';
import { base, join, nothing, type C, type Half, type Out } from '../half.ts';
import { begin } from './realm.ts';
import { firstTurns, onDue, onNews } from './turn.ts';

export { see } from './realm.ts';

export const plan: Half = {
  begin(setup, c, cast) { return join(c, [begin(setup, c, cast), { ...nothing(c), dues: firstTurns(c) }]); },
  due: (d, c) => onDue(d, c),
  hear: (f, c) => homewards(f, c),
  news: (who, h, c) => { const f = c.s.facts[h.fact]; return f ? onNews(who, f, c) : nothing(c); },
};

/** Whoever was sent to stay somewhere stays. Everybody else a ruler has sent out comes home when it is done, because nobody has a rider for each of them. */
const STAY: ReadonlySet<Aim> = new Set<Aim>(['hold', 'guard', 'govern', 'take', 'come-back', 'leave']);
function homewards(f: Fact, c: C): Out {
  if ((f.kind !== 'order.done' && f.kind !== 'order.bent') || STAY.has(f.data.aim) || !f.by || !f.where) return nothing(c);
  const by = f.by, w = Object.values(c.mine.powers).find((x) => x.council.includes(by));
  if (!w || w.head === c.s.slices.court.leader || base(f.where) === w.seat) return nothing(c);
  return { ...nothing(c), acts: [{ by, verb: 'go', to: [], venue: 'road', at: w.seat, before: [], about: null, say: null, give: [], want: [], until: null, cause: [f.id] }] };
}
