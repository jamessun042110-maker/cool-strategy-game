/**
 * When a ruler answers to another one from now on. It is one rule for everybody who is asked for it, by the leader or by anybody else. Whoever is
 * asked adds up reasons that they could say aloud. What they think of the other one, and how they were asked, is Mind's, and so is what they want most.
 */
import type { Act, Fact, Goal, Int, Kit, Person, PersonId, PlaceId, Power, PowerId, Reason, ReasonKind, State } from '@holds/contracts';
import { byId, DAY, headed, YEAR } from '../half.ts';
import { came, early } from './won.ts';
import { lately, NUMBERS, powerOf, turned } from './words.ts';

/** What a service is given: no view and no dice, because Mind asks in the middle of a decision. */
export type K = Pick<Kit, 'ask'> & { s: Readonly<State> };
type S = Pick<K, 's'>;

/** An act in which one ruler is to answer to another: who, to whom, and the marriage it is tied to. `seat`: nothing was said but that their own place goes over, and that is for Land to do. */
export interface Bow { who: PersonId; of: PowerId; to: PowerId; wed: [PersonId, PersonId] | null; seat: boolean }
const isPerson = (x: string | null): x is PersonId => x?.startsWith('p:') ?? false;
/** Where only one of the two is named, the other one is whoever it is said to, or whoever says it. */
const wedding = (a: Act, other: PersonId): [PersonId, PersonId] | null => { const g = [...a.give, ...a.want].find((x) => x.that === 'marries' && !x.not && isPerson(x.who)); return g ? [g.who as PersonId, isPerson(g.what) ? g.what : g.who === a.by ? other : a.by] : null; };
/**
 * Whether this is such an act between its speaker and `other`. Two who both say that they stay with each other make a peace, and what is said
 * about a third power is a league. Whoever is asked for the place where they live is asked for everything too.
 */
export function bowIn(c: S, a: Act | null | undefined, other: PersonId): Bow | null {
  if (!a || !['offer', 'ask', 'promise', 'swear', 'threaten'].includes(a.verb)) return null;
  const mine = powerOf(c, a.by), theirs = powerOf(c, other);
  if (!mine || !theirs || mine === theirs || (a.about?.startsWith('w:') && a.about !== mine.id && a.about !== theirs.id)) return null;
  const all = [...a.give, ...a.want], under = (low: Power, high: Power): boolean => all.some((g) => g.that === 'stays' && !g.not && (g.who === low.head || g.who === low.id || g.who === low.seat) && g.what === high.id);
  const gives = (low: Power, high: Power): boolean => under(low, high) || all.some((g) => g.that === 'gets' && !g.not && (g.who === high.id || g.who === high.head) && (g.what === low.id || g.what === low.seat));
  const [down, up] = [gives(theirs, mine), gives(mine, theirs)];
  if (down === up) return null;
  const [low, high] = down ? [theirs, mine] : [mine, theirs];
  return { who: low.head!, of: low.id, to: high.id, wed: wedding(a, other), seat: !under(low, high) };
}

export const reason = (kind: ReasonKind, line: string, weight: Int, fact: Reason['fact'] = null): Reason => ({ kind, weight, fact, fn: null, line: `because.${line}` });
/** One man of so many households, of every place that answers to one of these and from which he could be there in so many days. */
export function riders(c: K, of: ReadonlySet<PowerId>, at: PlaceId, inDays: Int): Int {
  let n = 0;
  for (const p of Object.values(c.s.slices.land.places)) if (p.answersTo && of.has(p.answersTo) && far(c, p.id, at) <= inDays) n += Math.floor(p.households / NUMBERS.levy);
  return n;
}
const far = (c: K, from: PlaceId, to: PlaceId): Int => (from === to ? 0 : Math.floor((c.ask.land.travel(from, to, 'foot', c.s.slices.time.now, c.s)?.minutes ?? YEAR) / DAY));
/** A power and everybody who answers to it. */
export const withTheirs = (c: S, of: PowerId): Set<PowerId> => new Set([of, ...Object.values(c.s.slices.rivals.powers).filter((w) => w.under === of).map((w) => w.id)]);
/** The reasons of a ruler who is asked to answer to another one, or for the place where they live. Empty if the act asks for neither: then silver counts as it always does. */
export function bows(c: K, who: PersonId, asked: Act): Reason[] {
  const x = bowIn(c, asked, asked.by === who ? asked.to[0] ?? who : who), { powers } = c.s.slices.rivals, me = x ? powers[x.of] : undefined;
  if (!x || !me || x.who !== who || me.under === x.to) return [];
  const { land, mind } = c.ask, out = [reason('want', 'own-rule', -NUMBERS.ownRule)], over = me.under && me.under !== x.to ? powers[me.under] : undefined;
  if (over) {
    const holds = mind.hold(who, over.id, land.ties(who, over.id, c.s), land.burdens(who, over.id, c.s), land.doors(who, c.s), [], c.s);
    if (holds.margin >= 0) out.push(reason('tie', 'bound', -1, holds.because.find((r) => r.fact)?.fact ?? null));
  }
  // Their own men and those under them, and whoever they answer to if he is near enough to be there in time.
  const ours = riders(c, withTheirs(c, me.id), me.seat, NUMBERS.reachDays) + (over ? riders(c, withTheirs(c, over.id), me.seat, NUMBERS.helpDays) - riders(c, new Set([me.id]), me.seat, NUMBERS.helpDays) : 0), theirs = riders(c, withTheirs(c, x.to), me.seat, NUMBERS.reachDays);
  const times = theirs === 0 ? 0 : ours > 0 ? Math.floor(theirs / ours) : 6;
  if (times >= 3) out.push(reason('fear', 'stronger', times >= 6 ? 2 : 1));
  const loose = unloved(c, me);
  if (loose) out.push(reason('burden', 'unloved', 1, loose.fact));
  const foe = dreads(c, me, x.to);
  if (foe && theirs > 0 && theirs >= riders(c, withTheirs(c, foe.of), me.seat, NUMBERS.reachDays)) out.push(reason('fear', 'kept-off', 1, foe.fact));
  // A marriage that is offered holds as much as one that there is already.
  if (x.wed || wedTo(c, who, powers[x.to]!.head)) out.push(reason('tie', 'marriage', 1));
  const before = early(came(c, x.to, who));
  if (before.n !== 0) out.push(reason(before.n > 0 ? 'others-will' : 'others-punished', before.n > 0 ? 'early' : 'early-badly', before.n, before.fact));
  return out;
}
/** His own people would rather leave him: whoever speaks for the place where he lives, or for half of his places. */
function unloved(c: K, me: Power): { fact: Reason['fact'] } | null {
  const own = Object.values(c.s.slices.land.places).filter((p) => p.answersTo === me.id).sort(byId), loose = own.filter((p) => p.voice && p.voice !== me.head && c.ask.land.margins(p.id, c.s).voice < 0);
  if (!loose.some((p) => p.id === me.seat) && 2 * loose.length < Math.max(1, own.length)) return null;
  const voice = (loose.find((p) => p.id === me.seat) ?? loose[0])?.voice;
  return voice ? { fact: c.ask.land.burdens(voice, me.id, c.s)[0] ?? null } : null;
}
/** The ruler of whom somebody is afraid, by their card: it is about what the other one gets. To fear for somebody is something else. */
export function afraidOf(c: S, me: Power): Power | null {
  const fear = me.head ? c.s.slices.mind.cards[me.head]?.fear : undefined, { powers } = c.s.slices.rivals;
  if (!fear || fear.not || (fear.that !== 'gets' && fear.that !== 'holds')) return null;
  const w = fear.who.startsWith('w:') ? powers[fear.who as PowerId] : isPerson(fear.who) ? headed(powers, fear.who) : null;
  return w && w.head && w.id !== me.id ? w : null;
}
/** Whom this ruler is afraid of, or who has raided them or taken a place of theirs within a year. Not whoever they answer to. */
function dreads(c: S, me: Power, not: PowerId): { of: PowerId; fact: Reason['fact'] } | null {
  const { powers } = c.s.slices.rivals, over = [not, me.under, powers[not]?.under], since = c.s.slices.time.now - YEAR, spared = (w: Power): boolean => w.id === me.id || [w.id, w.under].some((x) => x !== null && over.includes(x));
  const first = afraidOf(c, me), done: Fact[] = [];
  if (first && !spared(first)) return { of: first.id, fact: null };
  // A raid is known by the place. A place that went over is known by whoever lost it.
  for (const p of Object.values(c.s.slices.land.places)) if (p.answersTo === me.id) for (const f of lately(c, p.id, since)) if (f.kind === 'raid.done') done.push(f);
  for (const f of lately(c, me.id, since)) if (turned(f)?.from === me.id) done.push(f);
  for (const f of done.sort((a, b) => b.at - a.at || (a.id < b.id ? -1 : 1))) {
    const of = f.kind === 'raid.done' ? f.data.of : turned(f)!.to, w = of ? powers[of] : undefined;
    if (w?.head && !spared(w)) return { of: w.id, fact: f.id };
  }
  return null;
}

/** Somebody of the one house is married to somebody of the other, and both are alive. */
export function wedTo(c: S, a: PersonId, b: PersonId | null): boolean {
  const { people } = c.s.slices.court, lives = (x: PersonId): boolean => people[x]?.dead === null, house = (x: PersonId): PersonId[] => [x, ...(people[x]?.kin ?? []).filter((k) => k.as !== 'spouse' && lives(k.who)).map((k) => k.who)], theirs = new Set(b ? house(b) : []);
  return house(a).some((x) => (people[x]?.kin ?? []).some((k) => k.as === 'spouse' && theirs.has(k.who) && lives(k.who)));
}

/** What would move them if it were in the act: a marriage, if there is somebody on both sides who is grown and free. Null: nothing that could be named. */
export function lacks(c: K, who: PersonId, asked: Act): Goal | null {
  const x = bowIn(c, asked, asked.by === who ? asked.to[0] ?? who : who), other = x?.who === who ? c.s.slices.rivals.powers[x.to]?.head : null;
  if (!x || !other || x.wed || wedTo(c, who, other)) return null;
  const pair = couple(c, who, other);
  return pair ? { that: 'marries', who: pair[0], what: pair[1] } : null;
}
/** Two of two houses who could marry: both grown, both free, and of no common blood that anybody remembers. Rulers themselves come last. */
export function couple(c: S, who: PersonId, other: PersonId): [PersonId, PersonId] | null {
  const { people } = c.s.slices.court, { now } = c.s.slices.time, taken = c.s.slices.war.taken;
  const free = (p: Person | undefined): p is Person => !!p && p.dead === null && !taken[p.id] && p.born <= now - 18 * YEAR && p.born > now - 45 * YEAR && !p.kin.some((k) => k.as === 'spouse' && people[k.who]?.dead === null);
  const kin = (x: PersonId): PersonId[] => (people[x]?.kin ?? []).filter((k) => k.as !== 'spouse').map((k) => k.who), blood = (x: PersonId): Set<PersonId> => new Set([x, ...kin(x), ...kin(x).flatMap(kin)]);
  const house = (x: PersonId): Person[] => [...new Set([...kin(x), x])].map((y) => people[y]).filter(free), found: { a: Person; b: Person; n: Int }[] = [];
  for (const a of house(who)) {
    const near = blood(a.id);
    for (const b of house(other)) if (a.sex !== b.sex && Math.abs(a.born - b.born) < 15 * YEAR && ![...blood(b.id)].some((x) => near.has(x))) found.push({ a, b, n: (a.id === who ? 1 : 0) + (b.id === other ? 1 : 0) });
  }
  const best = found.sort((x, y) => x.n - y.n || byId(x.a, y.a) || byId(x.b, y.b))[0];
  return best ? [best.a.id, best.b.id] : null;
}
