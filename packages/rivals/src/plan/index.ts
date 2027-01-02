/** What rulers believe, want and do. */
import type { Aim, Fact, Power } from '@holds/contracts';
import { base, join, nothing, type C, type Half, type Out } from '../half.ts';
import { begin } from './realm.ts';
import { begins, firstTurns, onDue, onNews, sign } from './turn.ts';

export { see } from './realm.ts';

export const plan: Half = {
  begin(setup, c, cast) { return join(c, [begin(setup, c, cast), { ...nothing(c), dues: firstTurns(c) }]); },
  due: (d, c) => onDue(d, c),
  hear(f, c) {
    if (f.kind === 'claim.made') return begins(f.data.as, c);
    if (f.kind === 'ruler.named') return begins(f.data.of, c);
    return f.kind === 'came' ? noticed(f, c) : homewards(f, c);
  },
  news: (who, h, c) => { const f = c.s.facts[h.fact]; return f ? onNews(who, h, f, c) : nothing(c); },
};

/** Whoever was sent to stay somewhere stays. Everybody else a ruler has sent out comes home when it is done, because nobody has a rider for each of them. */
const STAY: ReadonlySet<Aim> = new Set<Aim>(['hold', 'guard', 'govern', 'take', 'come-back', 'leave']);
function homewards(f: Fact, c: C): Out {
  if ((f.kind !== 'order.done' && f.kind !== 'order.bent') || STAY.has(f.data.aim) || !f.by || !f.where) return nothing(c);
  const by = f.by, w = Object.values(c.mine.powers).find((x) => x.council.includes(by));
  if (!w || w.head === c.s.slices.court.leader || base(f.where) === w.seat) return nothing(c);
  return { ...nothing(c), acts: [{ by, verb: 'go', to: [], venue: 'road', at: w.seat, before: [], about: null, say: null, give: [], want: [], until: null, cause: [f.id] }] };
}
/** Somebody asks questions in a town that is not theirs, or somebody who has lost everything comes to a ruler's house. */
function noticed(f: Fact, c: C): Out {
  const { by } = f, at = f.where && base(f.where), all = Object.values(c.mine.powers), { places } = c.s.slices.land, rules = (w: Power): boolean => Object.values(places).some((p) => p.answersTo === w.id);
  if (!by || !at) return nothing(c);
  const sent = f.act?.say?.aim === 'find-out' ? all.find((w) => w.council.includes(by) && w.head !== c.s.slices.court.leader) : undefined;
  if (sent && places[at]?.answersTo !== sent.id) return { ...nothing(c), facts: [sign(c, at, 'sign.rival.wait.stranger', [f.id])] };
  const guest = all.find((w) => w.head === by && !rules(w)), host = guest && all.find((w) => w !== guest && w.seat === at && w.head !== null && w.head !== c.s.slices.court.leader && rules(w));
  return host ? { ...nothing(c), facts: [sign(c, at, 'sign.rival.guest', [f.id])] } : nothing(c);
}
