/** What rulers believe, want and do. */
import type { Act, Aim, Fact, FactId, Goal, Int, PersonId, PlaceId, Power, PowerId } from '@holds/contracts';
import { base, DAY, due, join, nothing, type C, type Half, type Out } from '../half.ts';
import { begin } from './realm.ts';
import { begins, firstTurns, onDue, onNews, sign } from './turn.ts';

export { see } from './realm.ts';

export const plan: Half = {
  begin(setup, c, cast) { return join(c, [begin(setup, c, cast), { ...nothing(c), dues: firstTurns(c) }]); },
  due: (d, c) => (d.what === 'scout.tells' ? tells(d.data as unknown as Counted, c) : d.what === 'scout.goes' ? { ...nothing(c), acts: [d.data as unknown as Act] } : onDue(d, c)),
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
/** What somebody saw at a gate where they were sent, and to whom they will tell it. */
interface Counted { who: PersonId; of: PowerId; at: PlaceId; men: Int; seen: FactId; left: Int }
/** Whoever has been somewhere for a ruler has seen who stands at the gate there. A stranger who asks questions is noticed, and so is somebody who has lost everything and comes to a ruler's house. */
function noticed(f: Fact, c: C): Out {
  const { by } = f, at = f.where && base(f.where), all = Object.values(c.mine.powers), { places } = c.s.slices.land, { leader } = c.s.slices.court, rules = (w: Power): boolean => Object.values(places).some((p) => p.answersTo === w.id);
  if (!by || !at) return nothing(c);
  const sent = f.act?.say ? all.find((w) => w.council.includes(by) && w.head !== leader) : undefined, place = places[at];
  if (sent && place && place.answersTo !== null && place.answersTo !== sent.id && (f.act!.say!.aim === 'find-out' ? f.act!.say!.about === at : all.some((w) => w.seat === at))) {
    const men = Object.values(c.s.slices.war.bands).reduce((n, b) => n + (b.of === place.answersTo && b.at === at ? b.men : 0), 0), back = c.ask.land.travel(at, sent.seat, 'rider', c.s.slices.time.now, c.s)?.minutes ?? 0;
    return { ...nothing(c), facts: f.act!.say!.aim === 'find-out' ? [sign(c, at, 'sign.rival.wait.stranger', [f.id])] : [], dues: [due('scout.tells', c.s.slices.time.now + back + DAY, { who: by, of: sent.id, at, men, seen: f.id, left: 6 })] };
  }
  const guest = all.find((w) => w.head === by && !rules(w)), host = guest && all.find((w) => w !== guest && w.seat === at && w.head !== null && w.head !== leader && rules(w));
  return host ? { ...nothing(c), facts: [sign(c, at, 'sign.rival.guest', [f.id])] } : nothing(c);
}
/** Back home they say how many men they have counted. */
function tells(x: Counted, c: C): Out {
  const { bodies, now } = c.s.slices.time, head = c.mine.powers[x.of]?.head, here = bodies[x.who]?.at, there = head ? bodies[head]?.at : null;
  if (!head || c.s.slices.court.people[x.who]?.dead !== null) return nothing(c);
  if (typeof here !== 'string' || typeof there !== 'string' || base(here) !== base(there)) return x.left > 0 ? { ...nothing(c), dues: [due('scout.tells', now + 3 * DAY, { ...x, left: x.left - 1 })] } : nothing(c);
  const claims: Goal = x.men > 0 ? { that: 'holds', who: x.at, what: 's:hands', n: x.men } : { that: 'loses', who: x.at, what: 's:hands' };
  return { ...nothing(c), acts: [{ by: x.who, verb: 'tell', to: [head], venue: 'table', at: base(here), before: [], about: x.at, say: null, claims, give: [], want: [], until: null, cause: c.s.facts[x.seen] ? [x.seen] : [] }] };
}
