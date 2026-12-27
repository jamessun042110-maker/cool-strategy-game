/**
 * What people talk about, from one place to the next. It goes on foot and rests a day at each stop. There somebody tells it who heard it at the
 * last one, and whoever speaks for the place hears it first and says it on, so each line in `heard` names who said it.
 */
import type { Fact, FactId, FactKind, Json, PersonId, PlaceId } from '@holds/contracts';
import { add, base, byId, type C, DAY, due, headOf, holdsPlace, isPlace, leaderOf, nothing, now, ofWeight, once, type Out, present, type S } from '../look.ts';
import type { Numbers } from '../numbers.ts';
import { isAnother, lastHeard } from './heard.ts';
import { ears, tells } from './tell.ts';

/** Everybody in the country speaks of these sooner or later. */
const FAR: ReadonlySet<FactKind> = new Set<FactKind>([
  'place.left', 'place.joined', 'place.burned', 'field.won', 'field.lost', 'war.called', 'war.over', 'ruler.named', 'claim.made', 'league.made', 'league.ended', 'person.taken',
]);
/** And of these only a few days round. */
const NEAR: ReadonlySet<FactKind> = new Set<FactKind>([
  'raid.done', 'siege.set', 'gate.opened', 'starved', 'fire', 'field.refused', 'field.none', 'person.died', 'person.married', 'person.fostered', 'post.given', 'post.taken',
  'vow.broken', 'judged', 'person.born', 'shared', 'work.done', 'left-service',
]);

/** Something said between two people is nobody's talk. What a hall full of people has heard is. */
function isTalk(f: Fact, s: S): 'far' | 'near' | null {
  if (f.kind === 'person.died') return f.who.some((x) => headOf(x, s) || holdsPlace(x, s)) ? 'far' : f.who.some((x) => ofWeight(x, s)) ? 'near' : null;
  if (FAR.has(f.kind)) return 'far';
  if (!NEAR.has(f.kind)) return null;
  if (f.kind === 'vow.broken' || f.kind === 'judged' || f.kind === 'shared') return f.act?.venue === 'hall' || f.seenBy.length >= 4 ? 'near' : null;
  if (f.kind === 'person.born' || f.kind === 'person.married' || f.kind === 'person.fostered') return [...f.who, f.by].some((x) => x !== null && ofWeight(x, s)) ? 'near' : null;
  return 'near';
}
interface Leg { fact: FactId; at: PlaceId; from: PlaceId; tries: number }
const leg = (l: Leg): Json => ({ ...l });

/** Sets out for every place it will reach. The way is worked out once, with a day of rest wherever it stops. */
export function setsOff(f: Fact, c: C, n: Numbers): Out {
  const out = nothing(c), wide = isTalk(f, c.s), here = f.where && base(f.where);
  if (!wide || !here || !c.s.slices.land.places[here]) return out;
  for (const p of Object.values(c.s.slices.land.places).sort(byId)) {
    const way = p.id === here ? null : c.ask.land.travel(here, p.id, 'foot', now(c.s), c.s);
    if (!way || (wide === 'near' && way.minutes > n.talkNear * DAY)) continue;
    out.dues.push(due('arrive.talk', now(c.s) + way.minutes + way.via.length * n.talkRest * DAY, leg({ fact: f.id, at: p.id, from: way.via.at(-1) ?? here, tries: 0 })));
  }
  return out;
}

/** Whoever says it on in a place: its voice, its holder, or anybody of weight who knows it, the surest first. The leader never does, because nobody else says what the leader says. */
function teller(at: PlaceId, fact: FactId, s: S): PersonId | null {
  const p = s.slices.land.places[at], there = present(at, s).filter((x) => x !== leaderOf(s)), known = (x: PersonId | null): x is PersonId => x !== null && there.includes(x) && lastHeard(x, fact, s) !== null;
  const order = [p?.voice ?? null, p?.holder ?? null, ...there].filter(known);
  return order.find((x) => lastHeard(x, fact, s)!.how !== 'guessed') ?? order[0] ?? null;
}

/** Whoever hears it first there, and all who hear it from them. */
function listeners(at: PlaceId, f: Fact, c: C): PersonId[] {
  const p = c.s.slices.land.places[at], there = present(at, c.s).filter((x) => ofWeight(x, c.s) || f.who.includes(x)), all = ears(c, once([p?.voice, p?.holder, ...there].filter((x): x is PersonId => !!x && there.includes(x))), at);
  return [...all.filter((x) => x !== leaderOf(c.s)), ...all.filter((x) => x === leaderOf(c.s))];
}
export function arrives(l: Leg, c: C, n: Numbers): Out {
  const f = c.s.facts[l.fact];
  if (!f || !c.s.slices.land.places[l.at]) return nothing(c);
  if (shut(l.at, c.s)) return waits(l, c, n);
  // If nobody with a name was at the last stop, the one before that still counts, and in the end whoever was there when it happened.
  const wasThere = [f.by, ...f.seenBy].find((x): x is PersonId => { const h = x && x !== leaderOf(c.s) ? lastHeard(x, f.id, c.s) : null; return !!h && h.at <= f.at; });
  const from = teller(l.from, f.id, c.s) ?? (f.where ? teller(base(f.where), f.id, c.s) : null) ?? wasThere ?? null;
  return from ? goesRound(from, l, f, c, n) : nothing(c);
}
/** Nothing gets through a ring of tents. It waits outside until they have gone. */
const shut = (at: PlaceId, s: S): boolean => s.slices.war.sieges.some((x) => base(x.at) === at);
const waits = (l: Leg, c: C, n: Numbers, what = 'arrive.talk'): Out => ({ ...nothing(c), dues: [due(what, now(c.s) + n.talkAgain * DAY, leg(l))] });
function goesRound(from: PersonId, l: Leg, f: Fact, c: C, n: Numbers): Out {
  const [first, ...others] = listeners(l.at, f, c);
  if (!first) return nothing(c);
  const out = tells(c, n, from, [first], [f.id]);
  add(out, tells(c, n, first, others, [f.id]));
  // Whoever has it from one side only listens for another voice.
  return l.tries < n.talkTries && lastHeard(first, f.id, c.s)?.how === 'guessed' ? add(out, waits({ ...l, tries: l.tries + 1 }, c, n, 'arrive.again')) : out;
}
/** Another voice may have come by since, from here or from any place next to this one. */
export function again(l: Leg, c: C, n: Numbers): Out {
  const f = c.s.facts[l.fact], first = f && listeners(l.at, f, c)[0], old = first && lastHeard(first, f.id, c.s);
  if (!f || !first || old?.how !== 'guessed') return nothing(c);
  const places = [l.at, ...c.s.slices.land.roads.flatMap((r) => (r.a === l.at ? [r.b] : r.b === l.at ? [r.a] : [])).sort()];
  const voices = shut(l.at, c.s) ? [] : places.flatMap((x) => present(x, c.s)).filter((x) => x !== leaderOf(c.s) && ofWeight(x, c.s) && lastHeard(x, f.id, c.s) !== null && isAnother(x, old, f, first, c.s));
  const from = voices.find((x) => lastHeard(x, f.id, c.s)!.how !== 'guessed') ?? voices[0];
  return from ? goesRound(from, l, f, c, n) : l.tries < n.talkTries ? waits({ ...l, tries: l.tries + 1 }, c, n, 'arrive.again') : nothing(c);
}
export const legOf = (x: Json): Leg | null => {
  const l = x as unknown as Leg;
  return l && typeof l === 'object' && isPlace(l.at) ? l : null;
};
