/**
 * When a ruler answers to another one from now on. It is one rule for everybody who is asked for it, by the leader or by anybody else. Whoever is
 * asked adds up reasons that they could say aloud. What they think of the other one, and how they were asked, is Mind's, and so is what they want most.
 */
import type { Act, Goal, Int, Kit, Person, PersonId, PlaceId, Power, PowerId, Reason, ReasonKind, State } from '@holds/contracts';
import { byId, DAY, headed, YEAR } from '../half.ts';
import { came, early } from './won.ts';
import { lately, NUMBERS, powerOf, turned } from './words.ts';

/** What a service is given: no view and no dice, because Mind asks in the middle of a decision. */
export type K = Pick<Kit, 'ask'> & { s: Readonly<State> };
type S = Pick<K, 's'>;

/** An act in which one ruler is to answer to another: who, to whom, and the marriage it is tied to. `seat`: nothing was said but that their own place goes over, and that is for Land to do. */
export interface Bow { who: PersonId; of: PowerId; to: PowerId; wed: [PersonId, PersonId] | null; seat: boolean }
const isPerson = (x: string | null): x is PersonId => x?.startsWith('p:') ?? false;
const wedding = (a: Act): [PersonId, PersonId] | null => { const g = [...a.give, ...a.want].find((x) => x.that === 'marries' && !x.not && isPerson(x.who) && isPerson(x.what)); return g ? [g.who as PersonId, g.what as PersonId] : null; };
/**
 * Whether this is such an act between its speaker and `other`. Two who both say that they stay with each other make a peace, and what is said
 * about a third power is a league. Whoever is asked for the place where they live is asked for everything too.
 */
export function bowIn(c: S, a: Act | null | undefined, other: PersonId): Bow | null {
  if (!a || !['offer', 'ask', 'promise', 'swear', 'threaten'].includes(a.verb)) return null;
  const mine = powerOf(c, a.by), theirs = powerOf(c, other);
  if (!mine || !theirs || mine === theirs || (a.about?.startsWith('w:') && a.about !== mine.id && a.about !== theirs.id)) return null;
  const all = [...a.give, ...a.want], under = (low: Power, high: Power): boolean => all.some((g) => g.that === 'stays' && !g.not && (g.who === low.head || g.who === low.id) && g.what === high.id);
  const gives = (low: Power, high: Power): boolean => under(low, high) || all.some((g) => g.that === 'gets' && !g.not && (g.who === high.id || g.who === high.head) && (g.what === low.id || g.what === low.seat));
  const [down, up] = [gives(theirs, mine), gives(mine, theirs)];
  if (down === up) return null;
  const [low, high] = down ? [theirs, mine] : [mine, theirs];
  return { who: low.head!, of: low.id, to: high.id, wed: wedding(a), seat: !under(low, high) };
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
  if (!x || !me || x.who !== who) return [];
  const { land, mind } = c.ask, out = [reason('want', 'own-rule', -NUMBERS.ownRule)], over = me.under && me.under !== x.to ? powers[me.under] : undefined;
  if (over) {
    const holds = mind.hold(who, over.id, land.ties(who, over.id, c.s), land.burdens(who, over.id, c.s), land.doors(who, c.s), [], c.s);
    if (holds.margin >= 0) out.push(reason('tie', 'bound', -1, holds.because.find((r) => r.fact)?.fact ?? null));
  }
  // Their own men and those under them, and whoever they answer to if he is near enough to be there in time.
  const ours = riders(c, withTheirs(c, me.id), me.seat, NUMBERS.reachDays) + (over ? riders(c, withTheirs(c, over.id), me.seat, NUMBERS.helpDays) - riders(c, new Set([me.id]), me.seat, NUMBERS.helpDays) : 0), theirs = riders(c, withTheirs(c, x.to), me.seat, NUMBERS.reachDays);
  const times = ours > 0 ? Math.floor(theirs / ours) : 6;
  if (times >= 3) out.push(reason('fear', 'stronger', times >= 6 ? 2 : 1));
  const loose = unloved(c, me);
  if (loose) out.push(reason('burden', 'unloved', 1, loose.fact));
  const foe = dreads(c, me, x.to);
  if (foe && riders(c, withTheirs(c, x.to), me.seat, NUMBERS.reachDays) >= riders(c, withTheirs(c, foe.of), me.seat, NUMBERS.reachDays)) out.push(reason('fear', 'kept-off', 1, foe.fact));
  if (x.wed) out.push(reason('tie', 'marriage', 1));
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
/** Whom this ruler is afraid of, or who has raided them or taken a place of theirs within a year. Not whoever they answer to. */
function dreads(c: S, me: Power, not: PowerId): { of: PowerId; fact: Reason['fact'] } | null {
  const { cards } = c.s.slices.mind, fear = me.head ? cards[me.head]?.fear : undefined, { powers } = c.s.slices.rivals, over = [not, me.under, powers[not]?.under], spared = (w: Power): boolean => w.id === me.id || [w.id, w.under].some((x) => x !== null && over.includes(x));
  for (const r of fear ? [fear.who, fear.what] : []) {
    const of = r?.startsWith('w:') ? powers[r as PowerId] : isPerson(r) ? headed(powers, r) : null;
    if (of && !spared(of)) return { of: of.id, fact: null };
  }
  for (const f of lately(c, me.id, c.s.slices.time.now - YEAR)) {
    const of = f.kind === 'raid.done' ? f.data.of : turned(f)?.from === me.id ? turned(f)!.to : null;
    const w = of ? powers[of] : undefined;
    if (w?.head && !spared(w)) return { of: w.id, fact: f.id };
  }
  return null;
}

/** What would move them if it were in the act: a marriage, if there is somebody on both sides who is grown and free. Null: nothing that could be named. */
export function lacks(c: K, who: PersonId, asked: Act): Goal | null {
  const x = bowIn(c, asked, asked.by === who ? asked.to[0] ?? who : who), other = x?.who === who ? c.s.slices.rivals.powers[x.to]?.head : null;
  if (!x || !other || x.wed) return null;
  const pair = couple(c, who, other);
  return pair ? { that: 'marries', who: pair[0], what: pair[1] } : null;
}
/** The first two of two houses who could marry: both grown, both free, and nobody's kin. Rulers themselves come last. */
export function couple(c: S, who: PersonId, other: PersonId): [PersonId, PersonId] | null {
  const { people } = c.s.slices.court, { now } = c.s.slices.time, taken = c.s.slices.war.taken;
  const free = (p: Person | undefined): p is Person => !!p && p.dead === null && !taken[p.id] && p.born <= now - 18 * YEAR && p.born > now - 45 * YEAR && !p.kin.some((k) => k.as === 'spouse' && people[k.who]?.dead === null);
  const house = (x: PersonId): Person[] => [...(people[x]?.kin ?? []).filter((k) => k.as !== 'spouse').map((k) => people[k.who]).filter(free).sort(byId), ...[people[x]].filter(free)];
  for (const a of house(who)) for (const b of house(other)) if (a.sex !== b.sex && Math.abs(a.born - b.born) < 15 * YEAR && !a.kin.some((k) => k.who === b.id)) return [a.id, b.id];
  return null;
}
