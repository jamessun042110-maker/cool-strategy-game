/**
 * Something the leader wants and nobody asked for (time-and-trouble.md, section 6, "Undertakings"). An affair like any other, whose `of` is the leader.
 * Whoever is in charge tries one step a season and comes to the leader first for what it takes.
 */
import type { Act, Affair, AffairId, Aim, Fact, Goal, PersonId, PlaceId, Ref, Stock, Verb } from '@holds/contracts';
import { end } from './birth.ts';
import { isTrue, works } from './goals.ts';
import { act, alive, base, type C, DAY, grown, headed, isPerson, isPlace, lately, near, overPlace, sameGoal, seatOf, sort, spotOf, whereIs } from './look.ts';
import type { Out } from './out.ts';
import { plan, take, type Try } from './step.ts';

/** What serves a wish of this sort, beside what others would try who want the like. */
const SERVES: Partial<Record<string, readonly (readonly [Verb, Aim | null])[]>> = {
  'holds l': [['go', 'build'], ['go', 'find-out']], 'gets l': [['go', 'win-over'], ['go', 'find-out'], ['offer', null], ['go', 'take']],
  'comes r': [['go', 'build'], ['ask', null]], 'comes w': [['go', 'settle'], ['offer', null]], 'stays p': [['offer', null], ['go', 'settle'], ['ask', null]],
  'marries p': [['go', 'marry'], ['offer', null], ['ask', null]], 'returns p': [['go', 'bring'], ['ask', null], ['offer', null]], 'moves n': [['go', 'settle'], ['offer', null]],
};
/** What each way takes from the leader's store. Works by the table in land-and-rivals.md, section 4: Land itself takes the silver when it begins. */
const WORKS: Record<string, readonly [Stock, number]> = { granary: ['silver', 40], bank: ['hands', 50], bridge: ['silver', 150], wall: ['silver', 400] };
const COSTS: Partial<Record<Aim | Verb, readonly [Stock, number]>> = { take: ['hands', 40], offer: ['silver', 10], marry: ['silver', 15], settle: ['grain', 30], 'win-over': ['silver', 5] };

const sortOf = (g: Goal): string => sort(g.what ?? g.who);
/** Who can say yes to it: the person it is about, or whoever rules or holds the place. */
function other(a: Affair, c: C): PersonId | null {
  const { who, what } = a.wish, leader = c.s.slices.court.leader, power = [what, who].find((x) => x && sort(x) === 'w' && x !== headed(leader, c.s)) as `w:${string}` | undefined;
  const at = isPlace(what) ? what : isPlace(who) ? who : null, land = at ? c.s.slices.land.places[base(at)] : undefined;
  return [what, who, power && c.s.slices.rivals.powers[power]?.head, land?.holder, at ? overPlace(at, c.s) : null].find((x): x is PersonId => isPerson(x as Ref) && x !== leader && x !== a.inCharge) ?? null;
}
const nameOf = (verb: Verb, aim: Aim | null): string => `${verb} ${aim ?? '-'}`;
export function ways(a: Affair, c: C): Try[] {
  const found = new Map<string, Try>(), to = other(a, c), about = sortOf(a.wish) === 'w' ? (to ?? a.wish.who) : (a.wish.what ?? a.wish.who);
  const add = (verb: Verb, aim: Aim | null, sign: string) => {
    const key = nameOf(verb, aim);
    if (found.has(key) || (verb !== 'go' && !to) || a.roles?.[`no ${key}`]) return;
    found.set(key, { verb, aim, about, needs: [], sign, ...(verb === 'go' || !to ? {} : { to }) });
  };
  for (const [verb, aim] of SERVES[`${a.wish.that} ${sortOf(a.wish)}`] ?? [['go', 'find-out'], ['ask', null]] as const) add(verb, aim, `sign.undertaking.${aim ?? verb}`);
  for (const k of c.content.affairs) if (k.wish && k.wish.that === a.wish.that && sortOf(k.wish) === sortOf(a.wish)) for (const w of k.ways) if (['go', 'offer', 'ask'].includes(w.verb) && w.aim !== 'collect' && w.aim !== 'govern') add(w.verb, w.aim, w.sign);
  return [...found.values()];
}
export const mineOpen = (c: C): Affair[] => Object.values(c.mine.open).filter((a) => a.kind === 'undertaking');

/** What the next step takes, as whoever is in charge would ask for it. */
const priceOf = (a: Affair): Goal | null => {
  const about = a.next?.say?.about, x = a.next?.say?.aim === 'build' ? WORKS[isPlace(about) ? spotOf(about) : ''] : COSTS[(a.next?.say?.aim ?? a.next?.verb) as Aim];
  return x && a.inCharge ? { that: 'gets', who: a.inCharge, what: `s:${x[0]}`, n: x[1] } : null;
};
/** They have come and asked, and nobody has given it yet. */
export const stillWanted = (a: Affair, c: C): Goal[] => (a.next && asked(a, c) ? a.needs : []);
const asked = (a: Affair, c: C): Fact | null => {
  if (a.inCharge) for (const f of lately(a.inCharge, { s: c.s, since: a.moved })) if (f.by === a.inCharge && f.act?.verb === 'ask' && f.act.about === a.id) return f;
  return null;
};
/** Called when a step has been chosen: what it takes becomes its need. */
export function costs(a: Affair): void { const x = priceOf(a); if (x) a.needs = [x]; }
/** The day of the step has come. True if they have to ask for something first. */
export function asksFirst(a: Affair, c: C, o: Out): boolean {
  const want = a.needs, by = a.inCharge;
  if (!by) return true;
  if (want.length === 0) return false;
  if (!asked(a, c)) {
    const leader = c.s.slices.court.leader, seat = seatOf(leader, c.s), here = whereIs(by, c.s);
    if (seat && here) o.acts.push(act({ by, verb: 'ask', to: [leader], at: here === base(seat) ? seat : here, venue: here === base(seat) ? 'hall' : 'letter', about: a.id, want, cause: a.since ? [a.since] : [] }));
  }
  return true;
}
/** What was given goes along. */
export function withMeans(a: Affair, x: Act): Act {
  const price = COSTS[(x.say?.aim ?? x.verb) as Aim];
  return x.say && price ? { ...x, say: { ...x.say, means: { ...x.say.means, stock: { [price[0]]: price[1] } } } } : x;
}

/**
 * "Somebody ought to build a bridge here, and it is you." Said to one person with others listening. It begins once they have answered, and with nobody
 * in charge if the answer was no.
 */
export function begins(f: Fact, c: C, o: Out): void {
  const a = f.act, leader = c.s.slices.court.leader, { now } = c.s.slices.time;
  if (a?.by !== leader || a.verb !== 'order') return;
  if (f.kind === 'order.given' && f.by === leader && a.say?.aim === 'leave' && a.say.about) { const u = c.mine.open[a.say.about as AffairId]; if (u?.kind === 'undertaking') end(u, c); return; }
  if (f.kind === 'order.given' && f.by === leader && a.say?.aim === 'build' && a.to[0]) {
    const at = a.say.about ?? a.at, u = isPlace(at) ? start({ that: 'holds', who: at, what: null }, a.to[0], f, c) : null;
    // They are told to do it at once, so the first step is the order itself.
    if (u) { u.next = act({ by: a.to[0], verb: 'go', at: isPlace(at) ? at : a.at, venue: 'road', about: a.say.about, say: a.say }); u.notBefore = now; }
    return;
  }
  const wish = a.want[0];
  if (f.kind !== 'answered' || a.say || !wish || a.before.length === 0 || !f.by) return;
  const yes = f.data.does !== 'refuses' && f.data.does !== 'leaves', old = mineOpen(c).find((u) => sameGoal(u.wish, wish));
  if (old) { if (yes) { old.inCharge = f.by; plan(old, c, o); } return; }
  const u = start(wish, yes ? f.by : null, c.s.facts[f.cause[0] as `f:${string}`] ?? f, c);
  if (u) plan(u, c, o);
}
function start(wish: Goal, who: PersonId | null, f: Fact, c: C): Affair | null {
  if (mineOpen(c).length >= c.tune('undertaking.most')) return null;
  const { now } = c.s.slices.time, id = `a:${now}.undertaking.${sort(wish.what ?? wish.who)}${mineOpen(c).length}` as AffairId;
  return (c.mine.open[id] = { id, kind: 'undertaking', of: c.s.slices.court.leader, inCharge: who, wish, next: null, notBefore: now, needs: [], signs: [], since: f.id, moved: now, tried: [], roles: {} });
}
const GIVES: ReadonlySet<Verb> = new Set(['promise', 'offer', 'share', 'order', 'swear']);
/** The leader has answered whoever is in charge. A yes is enough: what it takes goes with them. After a no they try another way, or none. */
export function given(f: Fact, c: C, o: Out): void {
  const a = f.act, leader = c.s.slices.court.leader;
  if (!a || f.by !== leader || a.by !== leader) return;
  for (const u of mineOpen(c)) {
    if (!u.inCharge || !a.to.includes(u.inCharge) || !u.next || u.needs.length === 0 || !asked(u, c)) continue;
    if (GIVES.has(a.verb)) { u.needs = []; u.notBefore = c.s.slices.time.now; take(u, c, o); }
    else if (a.verb === 'refuse') { u.roles = { ...u.roles, [`no ${nameOf(u.next.verb, u.next.say?.aim ?? null)}`]: f.id }; plan(u, c, o); }
  }
}
/** Whoever was in charge has died, been taken or gone: it stands still until somebody else is named. */
export function orphaned(c: C): void {
  for (const a of mineOpen(c)) if (a.inCharge && (!alive(a.inCharge, c.s) || c.s.slices.war.taken[a.inCharge])) { a.inCharge = null; a.next = null; a.needs = []; }
}

/** It is being built, and somebody looks after it. Until it stands, or stands still, there is nothing to decide. */
export function isBuilding(a: Affair, c: C): boolean {
  const at = a.wish.who, what = isPlace(at) ? works[spotOf(at)] : undefined;
  return !!what && c.s.slices.land.places[base(at as PlaceId)]?.works.some((w) => w.what === what && w.left > 0 && w.inCharge !== null) === true;
}
/** What somebody in the leader's place could want. Only what is not so already, the nearest places first. */
export function wishes(c: C): Goal[] {
  const me = c.s.slices.court.leader, seat = seatOf(me, c.s), own = headed(me, c.s), { places } = c.s.slices.land, now = c.s.slices.time.now;
  if (!seat || !own) return [];
  const close = near(seat, 4, c.s), wish = (that: Goal['that'], who: Ref, what: Ref | null, not?: true): Goal => ({ that, who, what, ...(not ? { not } : {}) });
  const kin = (c.s.slices.court.people[me]?.kin ?? []).map((k) => k.who).filter((x) => grown(x, c.s));
  const powers = [...new Set(near(seat, 8, c.s).map((x) => places[x]?.answersTo))].filter((x): x is `w:${string}` => !!x && x !== own).slice(0, 3);
  const all = [
    ...close.filter((x) => places[x]?.answersTo !== own).slice(0, 4).map((x) => wish('gets', me, x)),
    ...(c.s.slices.land.roads.some((r) => r.kind === 'river' && (r.a === seat || r.b === seat)) ? (['bridge'] as const) : []).map((x) => wish('holds', `${seat}/${x}`, null)),
    ...(['granary', 'bank', 'wall'] as const).filter((x) => x !== 'wall' || (places[seat]?.wall ?? 0) > 0).map((x) => wish('holds', `${seat}/${x}`, null)),
    ...close.filter((x) => places[x]?.answersTo === own).slice(0, 2).map((x) => wish('holds', `${x}/bank`, null)),
    ...powers.map((x) => wish('comes', x, seat, true)),
    ...kin.map((x) => wish('marries', x, null)), ...kin.map((x) => wish('returns', x, seat)),
  ];
  const look = { s: c.s, ask: c.ask, since: now - 30 * DAY };
  return all.filter((g) => !isTrue(g, look) && !mineOpen(c).some((u) => sameGoal(u.wish, g)));
}
