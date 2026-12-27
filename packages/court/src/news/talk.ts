/**
 * What people talk about, from one place to the next. It goes on foot and rests a day at each stop. There somebody tells it who heard it at the
 * last one, and whoever speaks for the place hears it first and says it on, so each line in `heard` names who said it.
 */
import type { Aim, Fact, FactId, FactKind, Json, PersonId, PlaceId } from '@holds/contracts';
import { about, add, base, byId, type C, DAY, due, headOf, holdsPlace, isPlace, leaderOf, nothing, now, ofWeight, once, type Out, placeOf, powerOf, present, type S, seatOf, shut, YEAR } from '../look.ts';
import type { Numbers } from '../numbers.ts';
import { gains } from './gain.ts';
import { couldBring, isAnother, lastHeard } from './heard.ts';
import { reports } from './riders.ts';
import { ears, tells } from './tell.ts';

/** Everybody in the country speaks of these sooner or later. */
const FAR: ReadonlySet<FactKind> = new Set<FactKind>([
  'place.left', 'place.joined', 'place.burned', 'field.won', 'field.lost', 'war.called', 'war.over', 'ruler.named', 'claim.made', 'league.made', 'league.ended', 'person.taken',
]);
/** And of these only a few days round. */
const NEAR: ReadonlySet<FactKind> = new Set<FactKind>([
  'raid.done', 'siege.set', 'gate.opened', 'starved', 'fire', 'field.refused', 'field.none', 'person.died', 'person.married', 'person.fostered', 'post.given', 'post.taken',
  'vow.broken', 'judged', 'person.born', 'shared', 'work.done', 'left-service', 'post.empty', 'place.split', 'band.arrived', 'band.left', 'waited',
]);

/** What people do of their own accord where others can see it: they take a field, a toll or a hostage, or sit down as if the place were theirs. */
const OPENLY: ReadonlySet<Aim> = new Set<Aim>(['take', 'collect', 'bring', 'govern', 'hold', 'open', 'burn', 'raid']);
const isDeed = (f: Fact, s: S): boolean => (f.kind === 'order.done' || f.kind === 'order.bent') && OPENLY.has(f.data.aim) && !f.cause.some((x) => s.facts[x]?.kind === 'order.given');
/** What the ruler of a place wants to know the day it happens there. */
const URGENT: ReadonlySet<FactKind> = new Set<FactKind>(['raid.done', 'gate.opened', 'place.burned', 'enemy-in-sight', 'starved', 'fire', 'place.split', 'siege.set', 'store.short', 'person.taken', 'field.lost']);
/** What somebody may come for without having been sent by that ruler. */
const UNASKED: ReadonlySet<string> = new Set<Aim>([...OPENLY, 'chase', 'cross', 'win-over', 'find-out']);
/** Whoever holds a place, speaks for it or counts for something there sends word to the ruler it answers to, unless they gain by saying nothing. */
export function writesHome(f: Fact, c: C, n: Numbers): Out {
  const s = c.s, at = f.where && base(f.where), p = at ? s.slices.land.places[at] : undefined, ruler = p?.answersTo ? s.slices.rivals.powers[p.answersTo]?.head : null;
  if (!p || !ruler || f.by === ruler || f.seenBy.includes(ruler)) return nothing(c);
  const does = f.kind === 'order.done' || f.kind === 'order.bent' || f.kind === 'came';
  if (does ? !UNASKED.has(f.act?.say?.aim ?? '') || f.cause.some((x) => { const o = s.facts[x]; return o?.kind === 'order.given' && o.by === ruler; }) : !URGENT.has(f.kind)) return nothing(c);
  const by = once([p.holder, p.voice, ...present(p.id, s).filter((x) => ofWeight(x, s))]).find((x): x is PersonId => x !== null && x !== f.by && x !== ruler && placeOf(x, s) === p.id && lastHeard(x, f.id, s) !== null && !gains(x, f, ruler, s));
  return by ? reports(c, n, by, ruler, [f.id]) : nothing(c);
}

/** Something said between two people is nobody's talk. What a hall full of people has heard is. */
function isTalk(f: Fact, s: S): 'far' | 'near' | null {
  if (f.kind === 'person.died') return f.who.some((x) => headOf(x, s) || holdsPlace(x, s)) ? 'far' : f.who.some((x) => ofWeight(x, s)) ? 'near' : null;
  if (FAR.has(f.kind)) return 'far';
  if (isDeed(f, s)) return 'near';
  if (!NEAR.has(f.kind)) return null;
  // Men who only spend the night somewhere on a long march are no news.
  if (f.kind === 'band.arrived') return f.by !== null && placeOf(f.by, s) === (f.where && base(f.where)) ? 'near' : null;
  if (f.kind === 'band.left') { for (const x of about(f.by, s)) { if (x.at < f.at) break; if (x.kind === 'band.arrived' && x.by === f.by) return null; } return 'near'; }
  // A ruler who sits in the market for a morning, or somebody who does it for them, is worth a word next door.
  if (f.kind === 'waited') { const at = f.where && s.slices.land.places[base(f.where)]?.answersTo; return at && f.by && powerOf(f.by, s) === at && (headOf(f.by, s) || seatOf(f.by, s) !== base(f.where!)) ? 'near' : null; }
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
  for (const p of Object.values(c.s.slices.land.places).sort(byId)) if (p.id !== here) out.dues.push(...leaves({ fact: f.id, at: p.id, from: here, tries: 0 }, here, wide, c, n));
  return out;
}
/** Where snow lies on every road, or tents stand round the town, it waits and tries again, for up to a year. */
function leaves(l: Leg, here: PlaceId, wide: 'far' | 'near', c: C, n: Numbers): Out['dues'] {
  const t = now(c.s), way = shut(here, c.s) ? null : c.ask.land.travel(here, l.at, 'foot', t, c.s);
  if (!way) return l.tries < YEAR / (LATER * n.talkAgain * DAY) ? [due('arrive.later', t + LATER * n.talkAgain * DAY, leg({ ...l, tries: l.tries + 1 }))] : [];
  if (wide === 'near' && way.minutes > n.talkNear * DAY) return [];
  return [due('arrive.talk', t + way.minutes + way.via.length * n.talkRest * DAY, leg({ ...l, from: way.via.at(-1) ?? here, tries: 0 }))];
}
const LATER = 3;
export function later(l: Leg, c: C, n: Numbers): Out {
  const f = c.s.facts[l.fact], here = f?.where && base(f.where);
  return f && here ? { ...nothing(c), dues: leaves(l, here, FAR.has(f.kind) || f.kind === 'person.died' ? 'far' : 'near', c, n) } : nothing(c);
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
  const wasThere = [f.by, ...f.seenBy].find((x): x is PersonId => { const h = x && x !== leaderOf(c.s) ? lastHeard(x, f.id, c.s) : null; return !!h && h.at <= f.at && couldBring(x, f.id, l.at, c); });
  const from = teller(l.from, f.id, c.s) ?? (f.where ? teller(base(f.where), f.id, c.s) : null) ?? wasThere ?? null;
  return from ? goesRound(from, l, f, c, n) : nothing(c);
}
/** It waits outside until the tents have gone. */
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
