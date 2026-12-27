/**
 * What people talk about, from one place to the next. It goes on foot and rests a day at each stop. There somebody tells it who heard it at the
 * last one, and whoever speaks for the place hears it first and says it on, so each line in `heard` names who said it.
 */
import type { Fact, FactId, FactKind, Json, PersonId, PlaceId } from '@holds/contracts';
import { add, base, byId, type C, DAY, due, headOf, holdsPlace, isPlace, nothing, now, ofWeight, type Out, present, type S } from '../look.ts';
import type { Numbers } from '../numbers.ts';
import { lastHeard } from './heard.ts';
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

/** Whoever says it on in a place: its voice, its holder, or anybody of weight who knows it, the surest first. */
function teller(at: PlaceId, fact: FactId, s: S): PersonId | null {
  const p = s.slices.land.places[at], there = present(at, s), known = (x: PersonId | null): x is PersonId => x !== null && there.includes(x) && lastHeard(x, fact, s) !== null;
  const order = [p?.voice ?? null, p?.holder ?? null, ...there].filter(known);
  return order.find((x) => lastHeard(x, fact, s)!.how !== 'guessed') ?? order[0] ?? null;
}

export function arrives(l: Leg, c: C, n: Numbers): Out {
  const out = nothing(c), f = c.s.facts[l.fact], p = c.s.slices.land.places[l.at];
  if (!f || !p) return out;
  // Nothing gets through a ring of tents. It waits outside until they have gone.
  if (c.s.slices.war.sieges.some((x) => base(x.at) === l.at)) return { ...out, dues: [due('arrive.talk', now(c.s) + n.talkAgain * DAY, leg(l))] };
  // If nobody with a name was at the last stop, the one before that still counts, and in the end whoever was there when it happened.
  const wasThere = [f.by, ...f.seenBy].find((x): x is PersonId => { const h = x && lastHeard(x, f.id, c.s); return !!h && h.at <= f.at; });
  const from = teller(l.from, f.id, c.s) ?? (f.where ? teller(base(f.where), f.id, c.s) : null) ?? wasThere ?? null;
  if (!from) return out;
  const there = present(l.at, c.s).filter((x) => ofWeight(x, c.s) || f.who.includes(x)), first = ears(c, [p.voice, p.holder, ...there].filter((x): x is PersonId => x !== null && there.includes(x)), l.at)[0];
  if (!first) return out;
  add(out, tells(c, n, from, [first], [f.id]));
  add(out, tells(c, n, first, ears(c, there, l.at).filter((x) => x !== first), [f.id]));
  // Whoever has it from one side only listens for another voice.
  if (l.tries < n.talkTries && lastHeard(first, f.id, c.s)?.how === 'guessed') out.dues.push(due('arrive.again', now(c.s) + n.talkAgain * DAY, leg({ ...l, tries: l.tries + 1 })));
  return out;
}
/** Another voice may have come by since, from any place next to this one. */
export function again(l: Leg, c: C, n: Numbers): Out {
  const f = c.s.facts[l.fact], p = c.s.slices.land.places[l.at];
  if (!f || !p) return nothing(c);
  const next = c.s.slices.land.roads.flatMap((r) => (r.a === l.at ? [r.b] : r.b === l.at ? [r.a] : [])).filter((x) => x !== l.from).sort();
  const sure = [l.from, ...next].find((x) => { const t = teller(x, f.id, c.s); return t !== null && lastHeard(t, f.id, c.s)!.how !== 'guessed'; });
  return arrives({ ...l, from: sure ?? next[(l.tries - 1) % Math.max(1, next.length)] ?? l.from }, c, n);
}
export const legOf = (x: Json): Leg | null => {
  const l = x as unknown as Leg;
  return l && typeof l === 'object' && isPlace(l.at) ? l : null;
};
