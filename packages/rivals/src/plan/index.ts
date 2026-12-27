/** What rulers believe, want and do. */
import type { Aim, Fact } from '@holds/contracts';
import { base, join, nothing, type C, type Half, type Out } from '../half.ts';
import { begin } from './realm.ts';
import { firstTurns, onDue, onNews } from './turn.ts';

export { see } from './realm.ts';

export const plan: Half = {
  begin(setup, c, cast) { return join(c, [begin(setup, c, cast), { ...nothing(c), dues: firstTurns(c) }]); },
  due: (d, c) => onDue(d, c),
  hear(f, c) {
    // Until the league half names an heir, whoever is `heir` follows at once.
    if (f.kind === 'person.died') for (const w of Object.values(c.mine.powers)) if (w.head !== null && f.who.includes(w.head)) { w.head = w.heir; w.heir = null; }
    if (f.kind === 'place.left' && f.data.from && f.where) {
      const w = c.mine.powers[f.data.from], left = Object.values(c.s.slices.land.places).filter((p) => p.answersTo === f.data.from && p.id !== f.where).map((p) => p.id).sort()[0];
      if (w && w.seat === f.where) { if (left) w.seat = left; else if (w.head !== c.s.slices.court.leader) w.head = null; }
    }
    return homewards(f, c);
  },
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
